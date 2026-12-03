import React from 'react';

import type { WipBucket } from '@/types/api';
import { LEVELS, levelVars, money, num } from '@/constants/wip';
import { T, getLanguage } from '@/constants/wipLabels';

interface AgeCardsProps {
  buckets: WipBucket[];
  activeLevel: number | null;
  onSelect: (level: number) => void;
}

/** Four age buckets, aggregated across every stage. */
const AgeCards = ({ buckets, activeLevel, onSelect }: AgeCardsProps) => {
  const totalQty = LEVELS.reduce((sum, _, index) => sum + (buckets.find(item => item.level === index)?.qty ?? 0), 0);
  const percent = new Intl.NumberFormat(getLanguage(), { style: 'percent', maximumFractionDigits: 1 });
  return (
  <div className="color-grid">
    {LEVELS.map((tone, index) => {
      const bucket = buckets.find((item) => item.level === index);
      const active = activeLevel === index;
      const styles = bucket?.styles ?? 0;
      return (
        <button
          key={tone.key}
          type="button"
          className={`color-card${active ? ' is-on' : ''}`}
          style={{ ...levelVars(index), '--card-accent': ['#22c55e', '#fbbf24', '#ff7a18', '#ff334f'][index] } as React.CSSProperties}
          aria-pressed={active}
          title={`${tone.label} — ${tone.legend}`}
          onClick={() => onSelect(index)}
        >
          <svg className="color-waves" viewBox="0 0 500 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 87C120 75 230 105 350 89S450 83 500 78V100H0Z" fill="currentColor" />
          </svg>
          <div className="color-top">
            <span className="color-kicker">
              <i />
              {tone.label}
            </span>
            <span className={`color-status${active ? ' is-selected' : ''}`} aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                {index === 0 ? (
                  <><circle cx="10" cy="10" r="7" /><path d="m6.5 10 2.3 2.3 4.7-4.6" /></>
                ) : index === 1 ? (
                  <><circle cx="10" cy="10" r="7" /><path d="M10 9v4M10 6.5v.2" /></>
                ) : index === 2 ? (
                  <><path d="m10 3 8 14H2L10 3Z" /><path d="M10 8v4M10 14.5v.2" /></>
                ) : (
                  <><path d="M7 2.5h6L17.5 7v6L13 17.5H7L2.5 13V7L7 2.5Z" /><path d="M10 6v5M10 13.5v.2" /></>
                )}
              </svg>
            </span>
          </div>
          <div className="color-summary">
            <div className="color-value"><span className="color-amount">{money(bucket?.usd ?? 0)}</span><span className="color-currency">USD</span></div>
            <div className="color-meta">
              <span className="color-stat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" /></svg><b>{num(styles)}</b> {T.styleUnit(styles)}</span>
              <span className="color-meta-divider" aria-hidden="true" />
              <span className="color-stat" title={T.qtyShare}><b>{percent.format(totalQty > 0 ? (bucket?.qty ?? 0) / totalQty : 0)}</b> of WIP</span>
            </div>
          </div>
        </button>
      );
    })}
  </div>
  );
};

export default AgeCards;
