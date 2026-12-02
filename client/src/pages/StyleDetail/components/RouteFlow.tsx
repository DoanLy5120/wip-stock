import React from "react";

import type { WipFlowNode } from "@/types/api";
import { WIP_BLOCK_MIN_DAYS } from "@/types/api";
import { ymd } from "@/constants/wip";

const CheckIcon = () => (
  <svg
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M2.3 6.4 4.9 9 9.7 3.3" />
  </svg>
);

const BoxIcon = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M8 2 13 5v6l-5 3-5-3V5l5-3Z" />
    <path d="m3 5 5 3 5-3M8 8v6" />
  </svg>
);

const ClockIcon = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="8" cy="8" r="6" />
    <path d="M8 4.5V8l2.5 1.5" />
  </svg>
);

const AlertIcon = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M8 2 15 14H1L8 2Z" />
    <path d="M8 6v3M8 11.5v.2" />
  </svg>
);

const formatQty = (qty: number) =>
  qty.toLocaleString("en-US", {
    maximumFractionDigits: 3,
  });

const isActiveProcess = (node: WipFlowNode) =>
  (node.kind === "now" || node.kind === "started") &&
  node.remainingQty != null &&
  node.remainingQty > 0;

interface FlowStepProps {
  node: WipFlowNode;
  index: number;
  next: WipFlowNode | undefined;
}

const FlowStep = ({ node, index, next }: FlowStepProps) => {
  const gapDays = next?.gapDays ?? null;
  const maxIdle = node.maxIdle ?? null;
  const idleDays = node.idleDays ?? null;
  const remainingQty = node.remainingQty ?? null;

  const isDone = node.kind === "done";
  const isIssue = node.kind === "issue";
  const isCurrent = node.kind === "now";

  const hasRemaining =
    !isDone &&
    !isIssue &&
    node.kind !== "todo" &&
    remainingQty !== null &&
    remainingQty > 0;

  const isBlocked =
    hasRemaining &&
    node.blockedDays != null &&
    node.blockedDays > WIP_BLOCK_MIN_DAYS;

  const hasHistory = maxIdle !== null && maxIdle > WIP_BLOCK_MIN_DAYS;

  const remark = node.reason?.trim() || "";
  const hasRemark = Boolean(remark);
  const hasWarning = isBlocked || hasHistory || hasRemark;

  const className = [
    "fr",
    `is-${node.kind}`,
    index === 0 ? "is-first" : "",
    !next ? "is-last" : "",
    isBlocked ? "is-blocked" : "",
    hasWarning ? "is-flagged" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={className}>
      {/* Remaining quantity above the timeline */}
      <div className="fr-top">
        {hasRemaining && remainingQty !== null ? (
          <span className="fr-remaining">
            <BoxIcon />
            {formatQty(remainingQty)} pcs left
          </span>
        ) : null}
      </div>

      {/* Gap between consecutive process start dates */}
      {next && gapDays !== null ? (
        <span className="fr-gap">{gapDays}d</span>
      ) : null}

      {/* Process node */}
      <span className="fr-dot">
        <span className="fr-no">{String(index + 1).padStart(2, "0")}</span>

        {isDone ? (
          <span className="fr-badge">
            <CheckIcon />
          </span>
        ) : null}

        {hasWarning && !isBlocked ? <span className="fr-history-dot" /> : null}
      </span>

      <span className="fr-name">{node.label}</span>

      <span className="fr-date">
        {isIssue
          ? ymd(node.date)
          : node.firstSwipeDate && node.lastSwipeDate
            ? `${ymd(node.firstSwipeDate)} - ${ymd(node.lastSwipeDate)}`
            : ymd(node.firstSwipeDate ?? null)}
      </span>

      {/* Idle and remark are always visible */}
      {hasWarning ? (
        <div className={`fr-block${isBlocked ? " is-current-block" : ""}`}>
          <div className="fr-block-days">
            {isBlocked ? <AlertIcon /> : <ClockIcon />}

            <span>
              {isBlocked
                ? `${node.blockedDays}D BLOCKED`
                : hasHistory
                  ? `MAX IDLE: ${maxIdle}D`
                  : "REMARK"}
            </span>
          </div>

          {isBlocked && hasHistory ? (
            <span className="fr-block-meta">Max idle: {maxIdle}d</span>
          ) : null}

          {hasRemark ? <span className="fr-block-why">{remark}</span> : null}
        </div>
      ) : null}
    </div>
  );
};

const RouteFlow = ({ nodes }: { nodes: WipFlowNode[] }) => {
  const activeIndexes = nodes
    .map((node, index) => (isActiveProcess(node) ? index : -1))
    .filter((index) => index >= 0);

  const hasParallel = activeIndexes.length > 1;

  const firstActive = activeIndexes[0];
  const lastActive = activeIndexes[activeIndexes.length - 1];

  return (
    <section className="sd-card sd-flow">
      <div className="fr-wrap">
        <div
          className="fr-track"
          style={{
            minWidth: Math.max(900, nodes.length * 170),
          }}
        >
          {/* Parallel process bracket */}
          {hasParallel ? (
            <div
              className="fr-parallel"
              style={{
                left: `${((firstActive + 0.5) / nodes.length) * 100}%`,
                width: `${((lastActive - firstActive) / nodes.length) * 100}%`,
              }}
            >
              {/* <span className="fr-parallel-label">Ⅱ PARALLEL</span> */}
            </div>
          ) : null}

          {nodes.map((node, index) => (
            <FlowStep
              key={node.key}
              node={node}
              index={index}
              next={nodes[index + 1]}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default RouteFlow;
