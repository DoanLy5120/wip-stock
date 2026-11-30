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

interface FlowStepProps {
  node: WipFlowNode;
  index: number;
  next: WipFlowNode | undefined;
}

const FlowStep = ({ node, index, next }: FlowStepProps) => {
  const gapDays = next?.gapDays ?? null;
  const maxIdle = node.maxIdle ?? null;

  const hasIdle = maxIdle !== null && maxIdle >= WIP_BLOCK_MIN_DAYS;
  const hasRemark = Boolean(node.reason);
  const flagged = hasIdle || hasRemark;

  const className =
    `fr is-${node.kind}` +
    (index === 0 ? " is-first" : "") +
    (next ? "" : " is-last") +
    (flagged ? " is-flagged" : "");

  return (
    <div className={className}>
      {next ? (
        <span
          className={`fr-gap${gapDays === null ? " is-unknown" : ""}`}
          title={
            gapDays === null
              ? "No start date available"
              : "Difference between consecutive start dates"
          }
        >
          {gapDays === null ? "" : `${gapDays}d`}
        </span>
      ) : null}

      <span className="fr-dot">
        <span className="fr-no">{String(index + 1).padStart(2, "0")}</span>

        {node.kind === "done" ? (
          <span className="fr-badge" aria-hidden="true">
            <CheckIcon />
          </span>
        ) : null}
      </span>

      <span className="fr-name">{node.label}</span>
      <span className="fr-date">{ymd(node.date)}</span>

      {node.kind !== "issue" && node.lastSwipeDate ? (
        <span className="fr-last-swipe">
          Last swipe: {ymd(node.lastSwipeDate)}
        </span>
      ) : null}

      {flagged ? (
        <span className="fr-block">
          {hasIdle ? (
            <i className="fr-block-days">Max Idle: {maxIdle}d</i>
          ) : null}

          {hasRemark ? (
            <span className="fr-block-why">{node.reason}</span>
          ) : null}
        </span>
      ) : null}
{/* 
      {history.length > 0 ? (
        <details className="fr-history">
          <summary>History ({history.length})</summary>

          {history.map((log) => (
            <div className="fr-history-item" key={log.id}>
              <b>{log.remark || "(Remark cleared)"}</b>

              <span>Idle: {log.idleDays ?? "—"} days</span>

              <span>Last swipe: {ymd(log.lastSwipeDate)}</span>

              <span>
                {log.createdBy} · {log.createdAt.replace("T", " ").slice(0, 19)}
              </span>
            </div>
          ))}
        </details>
      ) : null} */}
    </div>
  );
};

const RouteFlow = ({ nodes }: { nodes: WipFlowNode[] }) => (
  <section className="sd-card sd-flow">
    <div className="fr-wrap">
      <div className="fr-track">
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

export default RouteFlow;
