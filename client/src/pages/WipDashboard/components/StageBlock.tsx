import React from "react";
import { Link, useNavigate } from "react-router-dom";

import type { WipLot, WipStageSummary } from "@/types/api";
import { dmy, levelVars, money, num } from "@/constants/wip";
import { T } from "@/constants/wipLabels";

import RemarkCell from "./RemarkCell";

interface StageBlockProps {
  stage: WipStageSummary;
  lots: WipLot[];
  page: number;
  pageSize: number;
  asOf: string;
  savingId: number | null;
  onPage: (page: number) => void;
  onRemark: (lot: WipLot, value: string) => void;
}

const Chevron = ({ dir = "right" }: { dir?: "left" | "right" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{ transform: dir === "left" ? "rotate(180deg)" : "none" }}
  >
    <path d="m9 18 6-6-6-6" />
  </svg>
);

const IdleDays = ({ lot }: { lot: WipLot }) => {
  if (lot.idleDays === null) {
    return <span className="idle-none">—</span>;
  }

  const tone =
    lot.idleDays >= 7 ? " is-stuck" : lot.idleDays >= 3 ? " is-slow" : "";

  return (
    <span className={`idle-val${tone}`} title={T.idleHeadTip}>
      {lot.idleDays}
      <em>d</em>
    </span>
  );
};

const StageBlock = ({
  stage,
  lots,
  page,
  pageSize,
  asOf,
  savingId,
  onPage,
  onRemark,
}: StageBlockProps) => {
  const navigate = useNavigate();
  const pages = Math.max(1, Math.ceil(lots.length / pageSize));
  const safePage = Math.min(page, pages);
  const from = (safePage - 1) * pageSize;
  const visible = lots.slice(from, from + pageSize);

  const qty = lots.reduce((sum, lot) => sum + lot.qty, 0);
  const usd = lots.every((lot) => lot.usd !== null)
    ? lots.reduce((sum, lot) => sum + (lot.usd ?? 0), 0)
    : null;

  const knownLevels = lots.flatMap((lot) =>
    lot.level === null ? [] : [lot.level],
  );
  const maxLevel = knownLevels.length ? Math.max(...knownLevels) : null;

  const styleCount = new Set(lots.map((lot) => lot.style).filter(Boolean)).size;

  const detailUrl = (lot: WipLot) => {
    if (!lot.style || !lot.wo) return null;
    return `/style/${encodeURIComponent(lot.style)}?wo=${encodeURIComponent(lot.wo)}`;
  };

  const open = (lot: WipLot) => {
    const url = detailUrl(lot);
    if (url) navigate(url);
  };

  return (
    <section className="stage-block">
      <div className="stage-block-head">
        <span className="sb-no" style={levelVars(maxLevel)} aria-hidden="true">
          {String(stage.seq).padStart(2, "0")}
        </span>
        <h3>{stage.nameEn}</h3>
        <span className="sb-meta">
          {styleCount} {T.styleUnit(styleCount)} · {num(qty)} {T.pcs}
          {usd !== null ? ` · ${money(usd)}` : ""}
        </span>
        {pages > 1 ? (
          <div className="pager sb-pager">
            <button
              type="button"
              className="pager-btn"
              aria-label={T.prevPage}
              disabled={safePage === 1}
              onClick={() => onPage(safePage - 1)}
            >
              <Chevron dir="left" />
            </button>
            <span className="pager-label">
              <b>{safePage}</b> {T.pageOfText(pages)}
            </span>
            <button
              type="button"
              className="pager-btn"
              aria-label={T.nextPage}
              disabled={safePage === pages}
              onClick={() => onPage(safePage + 1)}
            >
              <Chevron dir="right" />
            </button>
          </div>
        ) : null}
      </div>

      <table className="dept">
        <colgroup>
          <col style={{ width: "12%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "8%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "6%" }} />
          <col style={{ width: "5%" }} />
          <col style={{ width: "17%" }} />
          <col style={{ width: "7%" }} />
        </colgroup>
        <thead>
          <tr>
            <th>{T.cols.style}</th>
            <th>{T.cols.po}</th>
            <th>{T.cols.buyer}</th>
            <th>{T.cols.type}</th>
            <th className="r">{T.cols.qty}</th>
            <th>{T.cols.start}</th>
            <th className="sd-th-swipe" title={T.latestHeadTip}>
              {T.cols.latest}
            </th>
            <th>{T.cols.step}</th>
            <th className="r" title={T.idleHeadTip}>
              {T.cols.idle}
            </th>
            <th className="r">{T.cols.smv}</th>
            <th>{T.cols.remark}</th>
            <th title={T.ageHeadTip}>{T.cols.alert}</th>
          </tr>
        </thead>
        <tbody key={`${stage.id}-p${safePage}`}>
          {visible.map((lot, index) => (
            <tr
              key={`${lot.mo}|${lot.wo ?? "NO-WO"}|${lot.deptId}`}
              className={`is-clickable${lot.isDuplicate ? " is-dup" : ""}`}
              style={{ animationDelay: `${Math.min(index, 9) * 22}ms` }}
              onClick={() => open(lot)}
            >
              <td>
                {lot.style && lot.wo ? (
                  <Link
                    to={detailUrl(lot)!}
                    className="cell-style"
                    aria-label={`Open ${lot.style} - ${lot.wo}`}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <b>
                      {lot.style}
                      {lot.isDuplicate ? (
                        <span className="dup-tag">{T.dupTag}</span>
                      ) : null}
                    </b>
                    <span>{lot.wo}</span>
                  </Link>
                ) : (
                  <div className="cell-style">
                    <b>{lot.style ?? lot.customerStyle ?? "—"}</b>
                    <span>{lot.wo ?? lot.mo}</span>
                  </div>
                )}
              </td>
              <td className="po">{lot.po ?? "—"}</td>
              <td>{lot.buyer ?? "—"}</td>
              <td className="c-type">{lot.productType}</td>
              <td className="r qty">
                {num(lot.qty)}
                <em>{lot.unit === "pcs" ? T.pcs : lot.unit}</em>
              </td>
              <td className="date">{dmy(lot.stageStartDate)}</td>
              <td
                className={`date${lot.idleDays ? " is-idle" : ""}`}
                title={T.swipeTitle}
              >
                {dmy(lot.lastSwipeDate)}
              </td>
              <td>
                <span className="step-cell">
                  <i />
                  {lot.stepName ?? "—"}
                </span>
              </td>
              <td className="r">
                <IdleDays lot={lot} />
              </td>
              <td className="smv">
                {lot.smv === null ? "—" : lot.smv.toFixed(1)}
              </td>
              <td
                className="c-remark"
                onClick={(event) => event.stopPropagation()}
              >
                {lot.wo && lot.deptId !== "UNCLASSIFIED" ? (
                  <RemarkCell
                    value={lot.remark ?? ""}
                    saving={savingId !== null && savingId === lot.stockId}
                    onSave={(next) => onRemark(lot, next)}
                  />
                ) : (
                  <span>—</span>
                )}
              </td>
              <td>
                {lot.level !== null && lot.ageDays !== null ? (
                  <span
                    className={`alert-cell lv-${lot.level}`}
                    title={T.ageTitle(
                      lot.ageDays,
                      dmy(lot.issueDate),
                      dmy(asOf),
                    )}
                  >
                    {T.ageCell(lot.ageDays)}
                  </span>
                ) : (
                  <span className="idle-none">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};

export default StageBlock;
