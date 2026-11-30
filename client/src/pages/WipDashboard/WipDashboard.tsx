import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import type { WipLot } from "@/types/api";
import { LEVELS, money, num } from "@/constants/wip";
import { T } from "@/constants/wipLabels";
import { apiErrorMessage } from "@/utils/apiError";

import AgeCards from "./components/AgeCards";
import DashboardSkeleton from "./components/DashboardSkeleton";
import StageBlock from "./components/StageBlock";
import {
  useSaveRemark,
  useWipLots,
  useWipSummary,
} from "./hooks/useWipDashboard";

const PAGE_SIZES = [5, 10, 20, 999];

const SearchIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.6-3.6" />
  </svg>
);

const CloseIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

const WipDashboard = () => {
  const [params, setParams] = useSearchParams();

  const levelParam = params.get("level");
  const level =
    levelParam !== null && /^[0-3]$/.test(levelParam)
      ? Number(levelParam)
      : null;
  const audit = params.get("audit") === "1";
  const query = params.get("q") ?? "";

  const [draft, setDraft] = useState(query);
  const [perStage, setPerStage] = useState(5);
  const [pages, setPages] = useState<Record<string, number>>({});

  useEffect(() => {
    setDraft(query);
  }, [query]);

  useEffect(() => {
    if (draft === query) return undefined;
    const timer = setTimeout(() => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (draft.trim()) next.set("q", draft.trim());
          else next.delete("q");
          return next;
        },
        { replace: true },
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [draft, query, setParams]);

  useEffect(() => {
    setPages({});
  }, [level, query, audit, perStage]);

  const summaryQuery = useWipSummary(audit);
  const lotsQuery = useWipLots({
    level: level ?? undefined,
    q: query || undefined,
    audit,
  });
  const remarkMutation = useSaveRemark();

  const summary = summaryQuery.data;
  const asOf = summary?.asOf ?? lotsQuery.data?.asOf ?? "";

  const groups = useMemo(() => {
    const rows: WipLot[] = lotsQuery.data?.rows ?? [];
    const byDept = new Map<string, WipLot[]>();
    rows.forEach((row: WipLot) => {
      const list = byDept.get(row.deptId) ?? [];
      list.push(row);
      byDept.set(row.deptId, list);
    });

    return (summary?.stages ?? [])
      .filter((stage) => (byDept.get(stage.id)?.length ?? 0) > 0)
      .map((stage) => {
        const lots = (byDept.get(stage.id) ?? [])
          .slice()
          .sort(
            (a: WipLot, b: WipLot) =>
              (b.level ?? -1) - (a.level ?? -1) ||
              (b.ageDays ?? -1) - (a.ageDays ?? -1) ||
              (b.idleDays ?? -1) - (a.idleDays ?? -1),
          );
        return { stage, lots };
      });
  }, [lotsQuery.data, summary]);

  const rows = useMemo(
    () =>
      groups.reduce(
        (all: WipLot[], group) => all.concat(group.lots),
        [] as WipLot[],
      ),
    [groups],
  );
  const rowsQty = rows.reduce((sum, lot) => sum + lot.qty, 0);

  const rowsStyleCount = new Set(rows.map((lot) => lot.style).filter(Boolean))
    .size;

  const rowsUsd = rows.every((lot) => lot.usd !== null)
    ? rows.reduce((sum, lot) => sum + (lot.usd ?? 0), 0)
    : null;

  const totalStages = summary?.stages.length ?? 0;
  const activeTone = level === null ? null : LEVELS[level];
  const activeLabel = level === null ? T.allAges : LEVELS[level].label;

  const setLevel = (next: number | null) => {
    setParams(
      (prev) => {
        const copy = new URLSearchParams(prev);
        if (next === null) copy.delete("level");
        else copy.set("level", String(next));
        return copy;
      },
      { replace: true },
    );
  };

  const clearSearch = () => {
    setDraft("");
    setParams(
      (prev) => {
        const copy = new URLSearchParams(prev);
        copy.delete("q");
        return copy;
      },
      { replace: true },
    );
  };

  const saveRemark = (lot: WipLot, value: string) => {
  if (!lot.wo || lot.deptId === 'UNCLASSIFIED') {
    toast.error('WO or Process is not available');
    return;
  }

  remarkMutation.mutate(
    {
      stockId: lot.stockId,
      wo: lot.wo,
      process: lot.deptId,
      remark: value,
      user: 'TestUser',
    },
    {
      onError: (error) => toast.error(apiErrorMessage(error, T.remarkError)),
      onSuccess: () => toast.success('Remark saved'),
    },
  );
};

  const isLoading = summaryQuery.isLoading || lotsQuery.isLoading;
  const isError = summaryQuery.isError || lotsQuery.isError;
  const savingId = remarkMutation.isPending
    ? (remarkMutation.variables?.stockId ?? null)
    : null;

  return (
    <div className="app">
      <header className="topbar">
        <h1 className="brand-title">{T.titleMain}</h1>
      </header>

      <main className="main">
        {isLoading ? (
          <DashboardSkeleton />
        ) : isError ? (
          <section className="detail is-on">
            <div className="detail-card">
              <div className="detail-body">
                <div className="table-empty">
                  <b>{T.loadError}</b>
                  <span>
                    {apiErrorMessage(
                      summaryQuery.error ?? lotsQuery.error,
                      T.retry,
                    )}
                  </span>
                  <button
                    type="button"
                    className="scope-reset"
                    onClick={() => {
                      void summaryQuery.refetch();
                      void lotsQuery.refetch();
                    }}
                  >
                    {T.retry}
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <>
            <AgeCards
              buckets={summary?.buckets ?? []}
              activeLevel={level}
              onSelect={(next) => setLevel(level === next ? null : next)}
            />

            <section className="detail is-on">
              <div className="detail-card">
                <div className="detail-head">
                  <div className="detail-title">
                    <h2>
                      <i
                        className="detail-dot"
                        style={{
                          background: activeTone
                            ? activeTone.color
                            : "var(--ink-3)",
                        }}
                        aria-hidden="true"
                      />
                      {activeLabel}
                      <span className="detail-scope">
                        · {T.stagesCount(groups.length, totalStages)}
                      </span>
                    </h2>
                  </div>

                  <div className={`search${query ? " is-filled" : ""}`}>
                    <span className="search-ico" aria-hidden="true">
                      <SearchIcon />
                    </span>
                    <input
                      type="text"
                      className="search-input"
                      value={draft}
                      placeholder={T.searchPlaceholder}
                      aria-label={T.searchAria}
                      spellCheck={false}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") clearSearch();
                      }}
                    />
                    {draft ? (
                      <button
                        type="button"
                        className="search-clear"
                        aria-label={T.searchClear}
                        onClick={clearSearch}
                      >
                        <CloseIcon />
                      </button>
                    ) : null}
                  </div>

                  <div className="detail-head-right">
                    {level !== null ? (
                      <button
                        type="button"
                        className="scope-reset"
                        onClick={() => setLevel(null)}
                      >
                        {T.clearScope}
                      </button>
                    ) : null}
                  </div>
                </div>

                {audit ? (
                  <div className="audit-banner">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 9v4" />
                      <path d="M12 17h.01" />
                      <path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
                    </svg>
                    {T.auditBanner(summary?.dupCount ?? 0)}
                  </div>
                ) : null}

                <div className="detail-body">
                  <div className="stage-groups">
                    {groups.length === 0 ? (
                      <div className="table-empty">
                        <b>{T.emptyTitle}</b>
                        <span>
                          {query
                            ? T.emptySearch(query)
                            : T.emptyBody(activeLabel)}
                        </span>
                      </div>
                    ) : (
                      groups.map((group) => (
                        <StageBlock
                          key={group.stage.id}
                          stage={group.stage}
                          lots={group.lots}
                          page={pages[group.stage.id] ?? 1}
                          pageSize={perStage}
                          asOf={asOf}
                          savingId={savingId}
                          onPage={(next) =>
                            setPages((prev) => ({
                              ...prev,
                              [group.stage.id]: Math.max(1, next),
                            }))
                          }
                          onRemark={saveRemark}
                        />
                      ))
                    )}
                  </div>

                  <div className="table-total">
                    <span className="total-lbl">{T.total}</span>
                    <span className="total-main">
                      {T.stagesCount(groups.length, totalStages)} ·{" "}
                      {rowsStyleCount} {T.styleUnit(rowsStyleCount)} ·{" "}
                      {num(rowsQty)} {T.pcs}
                      {rowsUsd !== null ? ` · ${money(rowsUsd)}` : ""}
                    </span>
                    <label className="total-size">
                      {T.rowsPerStage}
                      <select
                        value={perStage}
                        aria-label={T.rowsPerStage}
                        onChange={(event) =>
                          setPerStage(Number(event.target.value))
                        }
                      >
                        {PAGE_SIZES.map((size) => (
                          <option key={size} value={size}>
                            {size === 999 ? T.rowsAll : size}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default WipDashboard;
