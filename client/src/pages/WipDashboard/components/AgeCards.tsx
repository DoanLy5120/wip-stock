import React from 'react';

import type { WipBucket } from '@/types/api';
import { LEVELS, levelVars, money, num } from '@/constants/wip';
import { T } from '@/constants/wipLabels';

interface AgeCardsProps {
  buckets: WipBucket[];
  activeLevel: number | null;
  onSelect: (level: number) => void;
}

/** Four age buckets, aggregated across every stage. */
const AgeCards = ({ buckets, activeLevel, onSelect }: AgeCardsProps) => (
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
          style={levelVars(index)}
          aria-pressed={active}
          title={`${tone.label} — ${tone.legend}`}
          onClick={() => onSelect(index)}
        >
          <div className="color-top">
            <span className="color-kicker">
              <i />
              {tone.label}
            </span>
            <span className="color-count">{styles}</span>
          </div>
          <div className="color-amount">{money(bucket?.usd ?? 0)}</div>
          <div className="color-meta">
            {styles} {T.styleUnit(styles)} · {num(bucket?.qty ?? 0)} {T.pcs}
          </div>
        </button>
      );
    })}
  </div>
);

export default AgeCards;
