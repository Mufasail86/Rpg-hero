import { useEffect, useRef } from "react";
import { describeRoll } from "../play/sheet-roll";
import type { RollEntry } from "../types";

/** Последний бросок и три предыдущих. Стоит в потоке листа, экран не закрывает. */
export function RollStrip({ rolls }: { rolls?: RollEntry[] }) {
  const list = rolls ?? [];
  const latest = list[list.length - 1];
  const history = list.slice(-4, -1).reverse();
  const node = useRef<HTMLDivElement>(null);
  const seen = useRef<string | null>(null);

  useEffect(() => {
    const id = latest?.id ?? null;
    if (seen.current && id && id !== seen.current) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      node.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
    }
    seen.current = id;
  }, [latest?.id]);

  if (!latest) return null;
  const now = describeRoll(latest);
  return (
    <div className="sheet-roll" data-testid="sheet-roll" data-sheet-roll ref={node} role="status" aria-live="polite">
      <p className={`sheet-roll-now ${now.tone}`}>
        {now.action}. {now.faces}. {now.bonus}. Итог <b>{now.total}</b>.
        {now.verdict ? <span className="sheet-roll-note"> {now.verdict}</span> : null}
      </p>
      {history.length > 0 && (
        <ul className="sheet-roll-log" data-testid="sheet-roll-history">
          {history.map((entry) => (
            <li key={entry.id}>{describeRoll(entry).text}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
