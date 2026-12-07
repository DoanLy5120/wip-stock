import { getPool, sql } from './db.js';
import { moScope } from './report-scope.js';

// Names used by the snapshot; retain compatibility with older remark records.
export function snapshotProcess(value) {
  const key = String(value || '').trim().toUpperCase();
  return ({
    'CUT#CUT': 'Cut - before print & emb', CUT: 'Cut - before print & emb',
    PRINT: 'Print', PRI: 'Print', EMB: 'Embroidery',
    SEW: 'Sew', SOCK: 'Sock', SOCKS: 'Sock', PACKING: 'Packing',
    'FIN#FINISHING': 'Finishing',
  })[key] || (/^EMB-[A-Z]$/.test(key) ? 'Embroidery' : String(value || '').trim());
}

const dateOnly = value => value ? new Date(value).toISOString().slice(0, 10) : null;
const normalizedStyle = value => String(value || '').replace(/\s+/g, '').toUpperCase();

export function resolveSnapshotUnit(moUnits, style) {
  const units = [...new Set(moUnits.map(row => row.unit).filter(Boolean))];
  if (units.length === 1) return units[0];
  const matches = moUnits.filter(row => row.style && normalizedStyle(style).startsWith(normalizedStyle(row.style)));
  const longest = Math.max(0, ...matches.map(row => normalizedStyle(row.style).length));
  const matchedUnits = [...new Set(matches.filter(row => normalizedStyle(row.style).length === longest).map(row => row.unit).filter(Boolean))];
  return matchedUnits.length === 1 ? matchedUnits[0] : null;
}

export async function loadSnapshotOverview() {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT id AS stockId, mo_no AS mo, item_code AS itemCode, wo, style,
           cust_po AS po, buyer, product_type AS productType,
           cust_style AS customerStyle, wo_qty AS qty,
           COALESCE(NULLIF(LTRIM(RTRIM(proc_name)), ''), 'UNCLASSIFIED') AS process,
           seq, smv, step_no AS stepNo, step_name AS stepName,
           iss_date AS issueDate, st_date AS stageStartDate, lst_date AS lastSwipeDate,
           age AS ageDays, idle AS idleDays,
           qty_in AS inputQty, qty_out AS outputQty, qty_rem AS pendingQty,
           is_cur AS isCurrent, proc_done AS processDone, wo_done AS woDone,
           status, stock_sync AS stockSync, ig_sync AS igSync, synced_at AS syncedAt
    FROM dbo.bi_wip_data
    WHERE is_ov = 1 AND ISNULL(wo_done, 0) = 0
      AND NULLIF(LTRIM(RTRIM(REPLACE(REPLACE(REPLACE(wo, CHAR(9), ''), CHAR(10), ''), CHAR(13), ''))), '') IS NOT NULL
      -- No issue-date restriction: include the full snapshot history.
    ORDER BY age DESC, idle DESC, mo_no, wo, id;
  `);
  const rows = result.recordset;
  const mos = [...new Set(rows.map(row => row.mo).filter(Boolean))];
  const unitsByMo = new Map();
  const valuesByMo = new Map();
  for (let offset = 0; offset < mos.length; offset += 100) {
    const scope = moScope(mos.slice(offset, offset + 100));
    const enrichment = await pool.request().query(`
      SELECT * FROM OPENQUERY([RDS], '
        SELECT DISTINCT sheet_no AS mo, LTRIM(RTRIM(def02)) AS style,
               NULLIF(LTRIM(RTRIM(unit_no)), '''') AS unit
        FROM erp_t8_GI.dbo.sfc_mo2 WHERE sheet_no IN (${scope.remote})
      ');
      SELECT mo_no AS mo, SUM(value) AS value FROM (
        SELECT mo_no, SUM(end_usd) AS value
        FROM [RDS].erp_t8_GI.dbo.sfc_mo_ctrl_WIP_IT
        WHERE mo_no IN (${scope.local})
        GROUP BY mo_no, goods_type_desc, goods_no, goods_name, effect_no, unit_no, goods_no_cip
        HAVING SUM(end_qty) > 0 AND SUM(end_usd) > 0
      ) d GROUP BY mo_no;
    `);
    for (const row of enrichment.recordsets[0]) {
      const list = unitsByMo.get(row.mo) || []; list.push(row); unitsByMo.set(row.mo, list);
    }
    enrichment.recordsets[1].forEach(row => valuesByMo.set(row.mo, row.value));
  }
  // A single read of remark history, bounded to WOs in the current snapshot.
  const remarks = await pool.request().query(`
    SELECT h.id, h.wrk_order AS wo, h.process, h.last_swipe_date AS lastSwipeDate,
           h.remark, h.created_by AS remarkBy, h.created_at AS remarkDate
    FROM dbo.bi_wip_bottleneck_history h
    WHERE h.resolved_date IS NULL AND EXISTS (
      SELECT 1 FROM dbo.bi_wip_data d WHERE d.wo = h.wrk_order AND d.is_ov = 1
    ) ORDER BY h.created_at DESC, h.id DESC;
  `);
  return rows.map(row => {
    const remark = remarks.recordset.find(h => h.wo === row.wo &&
      snapshotProcess(h.process).toUpperCase() === row.process.toUpperCase() &&
      dateOnly(h.lastSwipeDate) === dateOnly(row.lastSwipeDate));
    const age = row.ageDays;
    return {
      ...row,
      // Delivery date is not present in the snapshot; never invent it.
      shipDate: null,
      unit: resolveSnapshotUnit(unitsByMo.get(row.mo) || [], row.style),
      moWipValue: valuesByMo.get(row.mo) ?? null,
      issueDate: dateOnly(row.issueDate), stageStartDate: dateOnly(row.stageStartDate), lastSwipeDate: dateOnly(row.lastSwipeDate),
      ageLevel: age == null || age < 0 ? null : age >= 29 ? 3 : age >= 22 ? 2 : age >= 15 ? 1 : 0,
      remark: remark?.remark ?? null, remarkBy: remark?.remarkBy ?? null, remarkDate: remark?.remarkDate ?? null,
    };
  });
}

export async function loadSnapshotTimeline(wo, mo) {
  const pool = await getPool();
  const result = await pool.request().input('wo', sql.VarChar(100), wo).input('mo', sql.VarChar(50), mo).query(`
    SELECT proc_name AS process, seq, step_no AS stepNo, st_date AS startDate, fst_date AS firstDate, lst_date AS lastDate,
           qty_in AS inputQty, qty_out AS completedQty, qty_rem AS remainingQty,
           idle AS idleDays, max_idle AS maxIdle, idle_fr AS idleFrom, idle_to AS idleTo,
           gap AS gapDays, swipe_dates AS swipeDates, is_cur AS isCurrent,
           proc_done AS processDone, has_data AS hasData, status,
           synced_at AS syncedAt
    FROM dbo.bi_wip_data
    WHERE wo = @wo AND mo_no = @mo AND NULLIF(LTRIM(RTRIM(proc_name)), '') IS NOT NULL
    ORDER BY CASE WHEN fst_date IS NULL THEN 1 ELSE 0 END,
             fst_date,
             CASE WHEN fst_date IS NULL AND step_no IS NULL THEN 1 ELSE 0 END,
             CASE WHEN fst_date IS NULL THEN step_no END,
             id;
  `);
  return result.recordset.map(row => ({ ...row,
    process: row.process.trim(), startDate: dateOnly(row.startDate),
    firstDate: dateOnly(row.firstDate), lastDate: dateOnly(row.lastDate),
    idleFrom: dateOnly(row.idleFrom), idleTo: dateOnly(row.idleTo),
  }));
}
