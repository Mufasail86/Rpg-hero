import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ArtButton } from "./lightbox";
import { learningNote } from "../data/learning";
import { choiceFace } from "./choice-face";

const InfoContext = createContext<(title: string, text: string) => void>(() => {});

export function InfoProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<{ title: string; text: string } | null>(null);
  return (
    <InfoContext.Provider value={(title, text) => setInfo({ title, text })}>
      {children}
      {info && (
        <div className="sheet-layer" role="dialog" aria-modal="true" aria-label={info.title}>
          <button type="button" className="backdrop" aria-label="Закрыть справку" onClick={() => setInfo(null)} />
          <div className="info-card">
            <div className="row-between">
              <h2>{info.title}</h2>
              <button type="button" className="text-btn" onClick={() => setInfo(null)}>
                Закрыть
              </button>
            </div>
            <p className="prose">{info.text}</p>
          </div>
        </div>
      )}
    </InfoContext.Provider>
  );
}

export function useInfo(): (title: string, text: string) => void {
  return useContext(InfoContext);
}

export function Info({ title, text }: { title: string; text: string }) {
  const open = useInfo();
  return (
    <button type="button" className="info-btn" aria-label={`Справка: ${title}`} onClick={(event) => { event.stopPropagation(); open(title, text); }}>
      ℹ️
    </button>
  );
}

export function money(copper: number): string {
  const sign = copper < 0 ? "−" : "";
  let rest = Math.abs(Math.round(copper));
  const gp = Math.floor(rest / 100);
  rest %= 100;
  const sp = Math.floor(rest / 10);
  const cp = rest % 10;
  const parts: string[] = [];
  if (gp) parts.push(`${gp} зм`);
  if (sp) parts.push(`${sp} см`);
  if (cp || parts.length === 0) parts.push(`${cp} мм`);
  return sign + parts.join(" ");
}

export function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash || "#/");
  useEffect(() => {
    const onChange = () => setHash(window.location.hash || "#/");
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return hash;
}

export function go(hash: string) {
  if (window.location.hash === hash) window.dispatchEvent(new HashChangeEvent("hashchange"));
  else window.location.hash = hash;
  requestAnimationFrame(() => {
    window.scrollTo(0, 0);
    document.querySelector(".screen")?.scrollTo(0, 0);
  });
}

/** Компактный бой включён, пока игрок сам не выключит его в этой вкладке. */
export function useCompact(): [boolean, () => void] {
  const [on, setOn] = useState(() => {
    try {
      return sessionStorage.getItem("rpg-compact") !== "0";
    } catch {
      return true;
    }
  });
  function toggle() {
    setOn((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem("rpg-compact", next ? "1" : "0");
      } catch {
        /* приватный режим */
      }
      return next;
    });
  }
  return [on, toggle];
}

export function QuietFold({
  title,
  note,
  children,
  startOpen = false,
  testId,
}: {
  title: string;
  note?: string;
  children: ReactNode;
  startOpen?: boolean;
  testId?: string;
}) {
  const [open, setOpen] = useState(startOpen);
  return (
    <details className="quiet-fold" open={open} data-testid={testId} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{title}</summary>
      {open && note ? <p className="tiny">{note}</p> : null}
      {open ? children : null}
    </details>
  );
}

export function Choice({
  id,
  name,
  hint,
  info,
  short,
  line,
  art,
  on,
  onPick,
  testId,
  disabled,
  reason,
  chips,
  facts,
  details,
  onDetails,
  children,
}: {
  id: string;
  name: string;
  hint?: string;
  english?: string;
  info: string;
  short?: string;
  /** Готовая короткая строка. Если её нет, она собирается из пояснения. */
  line?: string;
  art?: string;
  on: boolean;
  onPick: () => void;
  testId?: string;
  disabled?: boolean;
  reason?: string;
  chips?: string[];
  facts?: string;
  details?: boolean;
  onDetails?: (open: boolean) => void;
  children?: ReactNode;
}) {
  const lesson = learningNote(id);
  const face = line || choiceFace({ reason, hint, short, info });
  const showDetails = Boolean(details || children || facts || (chips && chips.length > 0) || info || (short && short !== face) || (hint && hint !== face) || lesson);
  return (
    <div className="choice-entry">
      <div className={`option ${on ? "on" : ""} ${disabled ? "locked" : ""}`}>
        {art ? <ArtButton src={art} label={name} description={face || short || hint || reason} onPick={disabled ? undefined : onPick} /> : null}
        <button type="button" className="option-main" data-testid={testId ?? `opt-${id}`} aria-pressed={on} disabled={disabled} onClick={onPick}>
          <b>{name}</b>
          {face ? <small>{face}</small> : null}
        </button>
      </div>
      {showDetails && (
        <details className="choice-more" onToggle={(event) => onDetails?.(event.currentTarget.open)}>
          <summary>Подробнее</summary>
          <div className="choice-more-body">
            {chips && chips.length > 0 ? (
              <span className="chips">
                {chips.map((chip) => <span key={chip} className="chip">{chip}</span>)}
              </span>
            ) : null}
            {hint && hint !== face ? <p>{hint}</p> : null}
            {facts ? <p>{facts}</p> : null}
            {short && short !== face ? <p>{short}</p> : null}
            {info ? <p>{info}</p> : null}
            {lesson && (
              <div className="stack" data-testid={`explanation-${id}`}>
                <p>{lesson.meaning}</p>
                <p><b>Когда полезно.</b> {lesson.useful}</p>
                <p><b>Пример.</b> {lesson.example}</p>
                <p><b>Ограничение.</b> {lesson.caution}</p>
              </div>
            )}
            {children}
          </div>
        </details>
      )}
    </div>
  );
}
