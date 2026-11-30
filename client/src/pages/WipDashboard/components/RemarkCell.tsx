import React, { useEffect, useRef, useState } from "react";

import { T } from "@/constants/wipLabels";

interface RemarkCellProps {
  value: string;
  saving: boolean;
  onSave: (next: string) => void;
}

/** Operator note on the blockage: seeded from the row, saved on blur / Enter. */
const RemarkCell = ({ value, saving, onSave }: RemarkCellProps) => {
  const [draft, setDraft] = useState(value);
  const escaped = useRef(false);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const commit = () => {
    if (escaped.current) {
      escaped.current = false;
      setDraft(value);
      return;
    }

    if (saving) return;

    const next = draft.trim();
    setDraft(next);

    if (next !== value) {
      onSave(next);
    }
  };

  return (
    <input
      className={`remark-input${draft ? " has-note" : ""}${saving ? " is-saving" : ""}`}
      type="text"
      value={draft}
      maxLength={T.remarkMax}
      placeholder={T.remarkPlaceholder}
      title={draft || "Click to add a note"}
      aria-label={`Remark for ${value ? "this style" : "this stage"}`}
      spellCheck={false}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      disabled={saving}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          escaped.current = true;
          event.currentTarget.blur();
        }
      }}
    />
  );
};

export default RemarkCell;
