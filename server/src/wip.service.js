import { getPool, sql } from './db.js';

export const WIP_LEVEL_KEYS = ['green', 'yellow', 'orange', 'red'];
export const WIP_BLOCK_MIN_DAYS = 2;
export const WIP_REMARK_MAX = 120;

// const LEVEL_CASE = `CASE
//     WHEN DATEDIFF(day, s.IssueDate, @asOf) >= 29 THEN 3
//     WHEN DATEDIFF(day, s.IssueDate, @asOf) >= 22 THEN 2
//     WHEN DATEDIFF(day, s.IssueDate, @asOf) >= 15 THEN 1
//     ELSE 0 END`;

// const STOCK_COLUMNS = `
//   s.StockID AS stockId,
//   s.DeptID AS deptId,
//   d.NameEN AS deptName,
//   d.Seq AS seq,
//   s.Style AS style,
//   s.WO AS wo,
//   s.PO AS po,
//   s.Buyer AS buyer,
//   s.FamilyCode AS familyCode,
//   pt.ProductType AS productType,
//   s.Qty AS qty,
//   s.Unit AS unit,
//   s.SMV AS smv,
//   s.StepName AS stepName,
//   CONVERT(char(10), s.IssueDate, 23) AS issueDate,
//   CONVERT(char(10), s.StageStartDate, 23) AS stageStartDate,
//   CONVERT(char(10), s.LastSwipeDate, 23) AS lastSwipeDate,
//   CONVERT(char(10), s.LastestDate, 23) AS lastestDate,
//   CONVERT(char(10), s.ClosedAt, 23) AS closedAt,
//   DATEDIFF(day, s.IssueDate, @asOf) AS ageDays,
//   CASE WHEN s.LastSwipeDate IS NULL THEN 0
//        ELSE DATEDIFF(day, s.LastSwipeDate, @asOf) END AS idleDays,
//   DATEDIFF(day, s.LastestDate, @asOf) AS lateDays,
//   CAST(CAST(s.Qty * ISNULL(s.UnitPrice, 0) AS decimal(18, 2)) AS float) AS usd,
//   ${LEVEL_CASE} AS ageLevel,
//   CAST(s.IsDuplicate AS int) AS isDuplicate,
//   NULLIF(LTRIM(RTRIM(s.Remark)), '') AS remark`;

// const FROM_STOCK = `
//   FROM wip.bi_stock s
//   JOIN dim.department d ON d.DeptID = s.DeptID
//   JOIN dim.product_type pt ON pt.FamilyCode = s.FamilyCode`;

const number = (value) => (value === null || value === undefined ? 0 : Number(value));

const nullableNumber = (value) =>
  value == null ? null : Number(value);


const toLot = (row) => ({
  stockId: nullableNumber(row.stockId),
  mo: row.mo,
  deptId: row.process,
  deptName: row.process,
  seq: null,

  style: row.style,
  customerStyle: row.customerStyle,
  wo: row.wo,
  po: row.po,
  buyer: row.buyer,
  familyCode: null,
  productType: row.productType,

  qty: nullableNumber(row.qty),
  unit: row.unit,
  smv: nullableNumber(row.smv),
  stepNo: nullableNumber(row.stepNo),
  stepName: row.stepName,
  stepSMV: nullableNumber(row.stepSMV),

  issueDate: row.issueDate,
  stageStartDate: row.stageStartDate,
  lastSwipeDate: row.lastSwipeDate,
  lastestDate: row.lastSwipeDate,
  shipDate: row.shipDate,

  ageDays: nullableNumber(row.ageDays),
  idleDays: nullableNumber(row.idleDays),
  lateDays: null,
  level: nullableNumber(row.ageLevel),

  usd: null,
  moWipValue: nullableNumber(row.moWipValue),

  inputQty: nullableNumber(row.inputQty),
  outputQty: nullableNumber(row.outputQty),
  pendingQty: nullableNumber(row.pendingQty),
  stepPendingQty: nullableNumber(row.stepPendingQty),

  isDuplicate: false,
  remark: row.remark ?? null,
  remarkDate: row.remarkDate ?? null,
  remarkBy: row.remarkBy ?? null
});


const dayDiff = (from, to) => {
  if (!from || !to) return null;

  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) -
     Date.parse(`${from}T00:00:00Z`)) / 86400000
  );
};


export async function getAsOf() {
  const pool = await getPool();

  const result = await pool.request().query(`
    SELECT CONVERT(char(10), GETDATE(), 23) AS asOf
  `);

  return result.recordset[0].asOf;
}


async function getOverviewData(asOf) {
    const pool = await getPool();

    const result = await pool.request()
        .input('asOf', sql.Date, asOf)
        .batch(`
            SET NOCOUNT ON;

            DROP TABLE IF EXISTS #WIP_MO, #IssueData, #WOData, #RoutingData, #ScanData, #StepData;

            -- 1. WIP Value
            SELECT mo_no, SUM(end_usd) AS WIPValue
            INTO #WIP_MO
            FROM (
                SELECT mo_no, goods_type_desc, goods_no, goods_name, effect_no, unit_no, goods_no_cip,
                       SUM(end_qty) AS end_qty, SUM(end_usd) AS end_usd
                FROM [RDS].erp_t8_GI.dbo.sfc_mo_ctrl_WIP_IT
                WHERE mo_no = 'MOGIB261030006'
                GROUP BY mo_no, goods_type_desc, goods_no, goods_name, effect_no, unit_no, goods_no_cip
                HAVING SUM(end_qty) > 0 AND SUM(end_usd) > 0
            ) d
            GROUP BY mo_no;

            -- 2. Material Issue Date
            SELECT d.mo_no, CAST(MIN(h.check_date) AS DATE) AS IssueDate
            INTO #IssueData
            FROM [RDS].erp_t8_GI.dbo.scm_out2 d
            JOIN [RDS].erp_t8_GI.dbo.scm_out1 h ON h.sheet_no = d.sheet_no
            WHERE h.sheet_type = 'WLAGI' AND h.check_date IS NOT NULL AND d.mo_no = 'MOGIB261030006'
            GROUP BY d.mo_no;

            -- 3. Work Order
            SELECT * INTO #WOData
            FROM OPENQUERY(IGARMENT, '
                SELECT WrkOrderID, TRIM(ExtField07) AS MO, TRIM(WrkOrder) AS WrkOrder, TRIM(Style) AS Style,
                       TRIM(ExtField10) AS CustomerStyle, OrderNo AS PO, Buyer, ExtField01 AS ProductType,
                       ExtField09 AS ItemCode, Qty AS OrderQty, ShipDate
                FROM pywrkord
                WHERE ExtField07 = ''MOGIB261030006''
            ');

            -- 4. Production Routing
            SELECT * INTO #RoutingData
            FROM OPENQUERY(IGARMENT, '
                SELECT TRIM(WrkOrder) AS WrkOrder, TRIM(Process) AS Process, StepNo, NextStep,
                       Description AS StepName, FirstStep, LastStep, StepTime AS SMV
                FROM pywrkstp
                WHERE WrkOrder = ''1X539210C#689-1-T8''
            ');

            -- 5. Scan Data
            SELECT TRIM(WrkOrder) AS WrkOrder, StepNo,
                   CAST(MIN(RegDate) AS DATE) AS FirstDate, CAST(MAX(RegDate) AS DATE) AS LastDate,
                   SUM(Qty) AS ScanQty
            INTO #ScanData
            FROM OPENQUERY(IGARMENT, '
                SELECT WrkOrder, StepNo, RegDate, Qty
                FROM pyregsum
                WHERE WrkOrder = ''1X539210C#689-1-T8''
            ')
            GROUP BY TRIM(WrkOrder), StepNo;

            -- 6. Combine WO, Routing and Scan Data
            SELECT w.WrkOrderID, w.MO, w.WrkOrder, w.Style, w.CustomerStyle, w.PO, w.Buyer,
                   w.ProductType, w.ItemCode, w.OrderQty, w.ShipDate,
                   s.Process, s.StepNo, s.NextStep, s.StepName, s.FirstStep, s.LastStep, s.SMV,
                   r.FirstDate, r.LastDate, ISNULL(r.ScanQty, 0) AS ScanQty
            INTO #StepData
            FROM #WOData w
            LEFT JOIN #RoutingData s ON w.WrkOrder COLLATE DATABASE_DEFAULT = s.WrkOrder COLLATE DATABASE_DEFAULT
            LEFT JOIN #ScanData r ON s.WrkOrder COLLATE DATABASE_DEFAULT = r.WrkOrder COLLATE DATABASE_DEFAULT
                AND s.StepNo = r.StepNo;

            -- 7. Calculate Process and Bottleneck Step
            ;WITH ProcessData AS (
                SELECT WrkOrder, Process, OrderQty, MIN(FirstDate) AS FirstDate, MAX(LastDate) AS LastDate,
                       SUM(SMV) AS StageSMV,
                       SUM(CASE WHEN FirstStep = 1 THEN ScanQty ELSE 0 END) AS InputQty,
                       SUM(CASE WHEN LastStep = 1 THEN ScanQty ELSE 0 END) AS OutputQty,
                       SUM(CASE WHEN FirstStep = 1 THEN 1 ELSE 0 END) AS FirstStepCount,
                       SUM(CASE WHEN LastStep = 1 THEN 1 ELSE 0 END) AS LastStepCount
                FROM #StepData
                WHERE Process IS NOT NULL
                GROUP BY WrkOrder, Process, OrderQty
            ),
            StageRanked AS (
                SELECT *, InputQty - OutputQty AS PendingQty, DATEDIFF(day, LastDate, @asOf) AS IdleDays,
                       ROW_NUMBER() OVER (PARTITION BY WrkOrder ORDER BY InputQty - OutputQty DESC,
                           DATEDIFF(day, LastDate, @asOf) DESC, FirstDate, Process) AS rn
                FROM ProcessData
                WHERE FirstDate IS NOT NULL AND FirstStepCount = 1 AND LastStepCount = 1
                  AND OrderQty > 0 AND OutputQty < OrderQty AND InputQty > OutputQty
                  AND Process NOT LIKE 'WAREHOUSE%'
            ),
            StepRanked AS (
                SELECT c.WrkOrder, c.Process, c.StepNo, c.StepName, c.SMV AS StepSMV,
                       p.ScanQty - c.ScanQty AS StepPendingQty,
                       ROW_NUMBER() OVER (PARTITION BY c.WrkOrder, c.Process ORDER BY p.ScanQty - c.ScanQty DESC,
                           DATEDIFF(day, c.LastDate, @asOf) DESC, c.StepNo) AS rn
                FROM #StepData c
                JOIN #StepData p ON p.WrkOrder = c.WrkOrder AND p.Process = c.Process AND p.NextStep = c.StepNo
                WHERE p.ScanQty > c.ScanQty
            )

            -- 8. Final Overview
            SELECT w.WrkOrderID AS stockId, m.mo_no AS mo, w.Style AS style, w.CustomerStyle AS customerStyle,
                   w.WrkOrder AS wo, w.PO AS po, w.Buyer AS buyer, w.ProductType AS productType,
                   w.ItemCode AS itemCode, w.OrderQty AS qty, 'PCS' AS unit,
                   COALESCE(s.Process, 'UNCLASSIFIED') AS process, s.StageSMV AS smv,
                   b.StepNo AS stepNo, b.StepName AS stepName, b.StepSMV AS stepSMV,
                   CONVERT(char(10), i.IssueDate, 23) AS issueDate,
                   CONVERT(char(10), CASE WHEN s.Process IN ('CUT','CUT#CUT') THEN i.IssueDate ELSE s.FirstDate END, 23) AS stageStartDate,
                   CONVERT(char(10), s.LastDate, 23) AS lastSwipeDate, CONVERT(char(10), w.ShipDate, 23) AS shipDate,
                   DATEDIFF(day, i.IssueDate, @asOf) AS ageDays, s.IdleDays AS idleDays,
                   s.InputQty AS inputQty, s.OutputQty AS outputQty, s.PendingQty AS pendingQty,
                   b.StepPendingQty AS stepPendingQty, m.WIPValue AS moWipValue,
                   h.remark AS remark, h.created_at AS remarkDate, h.created_by AS remarkBy,
                   CASE WHEN i.IssueDate IS NULL OR i.IssueDate > @asOf THEN NULL
                        WHEN DATEDIFF(day, i.IssueDate, @asOf) >= 29 THEN 3
                        WHEN DATEDIFF(day, i.IssueDate, @asOf) >= 22 THEN 2
                        WHEN DATEDIFF(day, i.IssueDate, @asOf) >= 15 THEN 1
                        ELSE 0 END AS ageLevel
            FROM #WIP_MO m
            LEFT JOIN #WOData w ON m.mo_no COLLATE DATABASE_DEFAULT = w.MO COLLATE DATABASE_DEFAULT
            LEFT JOIN #IssueData i ON m.mo_no = i.mo_no
            LEFT JOIN StageRanked s ON w.WrkOrder = s.WrkOrder AND s.rn = 1
            LEFT JOIN StepRanked b ON s.WrkOrder = b.WrkOrder AND s.Process = b.Process AND b.rn = 1
            OUTER APPLY (
                SELECT TOP 1 h.remark, h.created_at, h.created_by
                FROM dbo.bi_wip_bottleneck_history h
                WHERE h.wrk_order = w.WrkOrder COLLATE DATABASE_DEFAULT AND h.process = s.Process COLLATE DATABASE_DEFAULT
                ORDER BY h.created_at DESC, h.id DESC
            ) h
            ORDER BY ageDays DESC, idleDays DESC;

            -- 9. Cleanup
            DROP TABLE IF EXISTS #StepData, #ScanData, #RoutingData, #WOData, #IssueData, #WIP_MO;
        `);

    return result.recordset;
}


async function openRowsAuditFilter(audit) {
  return audit ? '' : 'AND s.IsDuplicate = 0';
}


export async function getSummary(audit) {
  const asOf = await getAsOf();
  const rows = (await getOverviewData(asOf)).map(toLot);

  const summarize = (items) => ({
    styles: new Set(items.map(r => r.style).filter(Boolean)).size,
    qty: items.reduce((sum, r) => sum + number(r.qty), 0)
  });

  const sumMoValue = (items) => {
    const moValues = new Map();
    items.forEach(r => {
      if (r.mo) moValues.set(r.mo, number(r.moWipValue));
    });
    return [...moValues.values()].reduce((sum, v) => sum + v, 0);
  };

  const buckets = WIP_LEVEL_KEYS.map((key, level) => {
    const items = rows.filter(r => r.level === level);

    return {
      level, key,
      ...summarize(items),
      usd: sumMoValue(items),
      stageCount: new Set(items.map(r => r.deptId)).size
    };
  });

  const processList = [...new Set(rows.map(r => r.deptId))];

  const stages = processList.map((id, index) => {
    const items = rows.filter(r => r.deptId === id);
    const levels = WIP_LEVEL_KEYS.map((_, level) =>
      items.filter(r => r.level === level).length
    );

    return {
      id,
      seq: index + 1,
      nameEn: id,
      steps: [],
      ...summarize(items),
      usd: null,
      levels,
      dupCount: 0,
      maxLevel: Math.max(0, ...items.map(r => r.level ?? 0))
    };
  });

  return {
    asOf,
    buckets,
    stages,
    dupCount: 0,
    totalStyles: summarize(rows).styles,
    totalUsd: sumMoValue(rows)
  };
}



export async function getLots({ level, q, audit } = {}) {
  const asOf = await getAsOf();
  let rows = (await getOverviewData(asOf)).map(toLot);

  const keyword = String(q || '').trim().toLowerCase();
  const levelValue = level == null || level === ''
    ? null : Number(level);

  if (levelValue !== null && !Number.isNaN(levelValue)) {
    rows = rows.filter(row => row.level === levelValue);
  }

  if (keyword) {
    rows = rows.filter(row =>
      [row.style, row.wo, row.po, row.mo, row.customerStyle]
        .some(value => String(value || '').toLowerCase().includes(keyword))
    );
  }

  rows.sort((a, b) =>
    (b.level ?? -1) - (a.level ?? -1) ||
    (b.ageDays ?? -1) - (a.ageDays ?? -1) ||
    (b.idleDays ?? -1) - (a.idleDays ?? -1)
  );

  return { asOf, rows };
}


async function getNplData(mo, current) {
  const pool = await getPool();

  const result = await pool.request()
    .input('mo', sql.VarChar(50), mo)
    .query(`
      SELECT goods_type_desc AS category, goods_no AS itemCode,
             goods_name AS itemName, NULL AS lotNo, unit_no AS unit,
             SUM(end_qty) AS qty, SUM(end_usd) AS amount
      FROM [RDS].erp_t8_GI.dbo.sfc_mo_ctrl_WIP_IT
      WHERE mo_no = @mo
      GROUP BY goods_type_desc, goods_no, goods_name,
               effect_no, unit_no, mo_no, goods_no_cip
      HAVING SUM(end_qty) > 0 AND SUM(end_usd) > 0
      ORDER BY goods_type_desc, goods_no
    `);

  const lines = result.recordset.map((r, index) => ({
    seq: index + 1,
    category: r.category,
    itemCode: r.itemCode,
    itemName: r.itemName,
    lotNo: r.lotNo,
    unit: r.unit,
    qty: number(r.qty),
    amount: number(r.amount)
  }));

  return {
    mo,
    scope: 'MO',
    style: current.style,
    orderQty: current.qty,
    lines,
    totalAmount: Math.round(
      lines.reduce((sum, r) => sum + r.amount, 0) * 100
    ) / 100,
    categoryCount: new Set(lines.map(r => r.category)).size
  };
}


async function getTimelineData(wo) {
  const pool = await getPool();

  const result = await pool.request()
    .input('wo', sql.VarChar(100), wo)
    .query(`
      ;WITH Routing AS (
        SELECT * FROM OPENQUERY(IGARMENT, '
          SELECT WrkOrder, SeqNo, StepNo, TRIM(Process) AS Process,
                 Description AS StepName, StepTime AS SMV
          FROM pywrkstp
          WHERE WrkOrder = ''1X539210C#689-1-T8''
        ')
      ),
      Swipe AS (
        SELECT * FROM OPENQUERY(IGARMENT, '
          SELECT DISTINCT WrkOrder, StepNo, DATE(RegDate) AS SwipeDate
          FROM pyregsum
          WHERE WrkOrder = ''1X539210C#689-1-T8''
        ')
      ),
      ProcessDate AS (
        SELECT r.WrkOrder, r.Process, MIN(r.SeqNo) AS seq,
               MIN(s.SwipeDate) AS firstDate, MAX(s.SwipeDate) AS lastDate
        FROM Routing r
        LEFT JOIN Swipe s ON r.WrkOrder = s.WrkOrder AND r.StepNo = s.StepNo
        GROUP BY r.WrkOrder, r.Process
      ),
      Daily AS (
        SELECT DISTINCT r.WrkOrder, r.Process, s.SwipeDate
        FROM Routing r
        JOIN Swipe s ON r.WrkOrder = s.WrkOrder AND r.StepNo = s.StepNo
      ),
      GapData AS (
        SELECT *, LAG(SwipeDate) OVER (
          PARTITION BY WrkOrder, Process ORDER BY SwipeDate
        ) AS previousDate
        FROM Daily
      ),
      GapRanked AS (
        SELECT *, DATEDIFF(day, previousDate, SwipeDate) AS maxIdle,
               ROW_NUMBER() OVER (PARTITION BY WrkOrder, Process
                 ORDER BY DATEDIFF(day, previousDate, SwipeDate) DESC,
                          SwipeDate DESC) AS rn
        FROM GapData WHERE previousDate IS NOT NULL
      )
      SELECT p.Process AS process, p.seq,
             CONVERT(char(10), p.firstDate, 23) AS firstDate,
             CONVERT(char(10), p.lastDate, 23) AS lastDate,
             g.maxIdle,
             CONVERT(char(10), g.previousDate, 23) AS idleFrom,
             CONVERT(char(10), g.SwipeDate, 23) AS idleTo
      FROM ProcessDate p
      LEFT JOIN GapRanked g ON p.WrkOrder = g.WrkOrder
        AND p.Process = g.Process AND g.rn = 1
      WHERE p.WrkOrder = @wo
      ORDER BY p.seq
    `);

  return result.recordset;
}

async function getBottleneckHistory(wo) {
  const pool = await getPool();

  const result = await pool.request()
    .input('wo', sql.VarChar(100), wo)
    .query(`
      SELECT id, process, step_no AS stepNo, idle_days AS idleDays,
             remark, created_by AS createdBy, created_at AS createdAt,
             CONVERT(char(10), last_swipe_date, 23) AS lastSwipeDate
      FROM dbo.bi_wip_bottleneck_history
      WHERE wrk_order = @wo
      ORDER BY created_at DESC, id DESC
    `);

  return result.recordset;
}


export async function getStyleDetail(style, wo = null) {
  const asOf = await getAsOf();
  const rows = (await getOverviewData(asOf)).map(toLot);

  const matches = rows.filter(r =>
    r.style === style && (!wo || r.wo === wo)
  );

  if (!matches.length) {
    const error = new Error(`Style ${style} is not currently in WIP`);
    error.status = 404;
    error.code = 'NOT_FOUND';
    throw error;
  }

  if (matches.length > 1) {
    const error = new Error('Please specify WO');
    error.status = 400;
    error.code = 'WO_REQUIRED';
    throw error;
  }

  const current = matches[0];

  const [timeline, npl, history] = await Promise.all([
    getTimelineData(current.wo),
    getNplData(current.mo, current),
    getBottleneckHistory(current.wo)
  ]);

  return {
    asOf,
    lot: current,
    sittingIn: current.deptName,
    flow: buildFlow(current, timeline, history),
    npl
  };
}


function buildFlow(current, timeline, history = []) {
  const nodes = [{
    key: 'issue',
    kind: 'issue',
    label: 'Material issue',
    date: current.issueDate,
    gapDays: null,
    blockedDays: null,
    reason: null,
    note: null,
    stepName: null,
    lastSwipeDate: null
  }];

  timeline.forEach(row => {
    const isCurrent = row.process === current.deptId;
    const isCut = ['CUT', 'CUT#CUT'].includes(row.process);

    const logs = history.filter(h => h.process === row.process);
    const latestLog = logs[0] || null;

    nodes.push({
      key: row.process,
      kind: isCurrent ? 'now' : row.firstDate ? 'started' : 'todo',
      label: row.process,

      date: isCut ? current.issueDate : row.firstDate,
      firstSwipeDate: row.firstDate,
      lastSwipeDate: row.lastDate,
      gapDays: null,

      maxIdle: nullableNumber(row.maxIdle),
      idleFrom: row.idleFrom,
      idleTo: row.idleTo,

      blockedDays: null,
      reason: latestLog?.remark ?? null,
      remarkIdleDays: nullableNumber(latestLog?.idleDays),
      remarkDate: latestLog?.createdAt ?? null,
      remarkBy: latestLog?.createdBy ?? null,

      note: isCurrent ? current.remark : null,
      stepName: isCurrent ? current.stepName : null,

      history: logs
    });
  });

  for (let i = 1; i < nodes.length; i++) {
    nodes[i].gapDays = dayDiff(
      nodes[i - 1].firstSwipeDate ?? nodes[i - 1].date,
      nodes[i].firstSwipeDate ?? nodes[i].date
    );
  }

  return nodes;
}



export async function updateRemark({ wo, process, remark, user }) {
  const pool = await getPool();
  const trimmed = String(remark ?? '').trim();

  if (!wo || !process || !user || trimmed.length > WIP_REMARK_MAX) {
    const error = new Error('Invalid remark information');
    error.status = 400;
    throw error;
  }

  const asOf = await getAsOf();
  const rows = await getOverviewData(asOf);

  const current = rows.find(r =>
    r.wo === wo && r.process === process
  );

  if (!current || current.process === 'UNCLASSIFIED') {
    const error = new Error('WO or Process not found in current WIP');
    error.status = 404;
    throw error;
  }

  const result = await pool.request()
    .input('mo', sql.VarChar(50), current.mo)
    .input('wo', sql.VarChar(100), current.wo)
    .input('process', sql.NVarChar(100), current.process)
    .input('stepNo', sql.Int, current.stepNo ?? null)
    .input('idleDays', sql.Int, current.idleDays ?? null)
    .input('lastSwipeDate', sql.Date, current.lastSwipeDate ?? null)
    .input('remark', sql.NVarChar(1000), trimmed)
    .input('user', sql.NVarChar(100), user)
    .query(`
      INSERT INTO dbo.bi_wip_bottleneck_history
        (mo_no, wrk_order, process, step_no, idle_days,
         last_swipe_date, remark, created_by)
      OUTPUT INSERTED.id, INSERTED.remark,
             INSERTED.created_by AS remarkBy,
             INSERTED.created_at AS remarkDate
      VALUES (@mo, @wo, @process, @stepNo, @idleDays,
              @lastSwipeDate, @remark, @user)
    `);

  return {
    stockId: Number(current.stockId),
    wo: current.wo,
    process: current.process,
    ...result.recordset[0]
  };
}

