import { useEffect, useState } from "react";
import { EDITION_NAME, rulesOf } from "../data/editions";
import { systemTitle } from "../labels";
import {
  decodeHeroLink,
  heroFileName,
  placeHero,
  serialize,
  shareHash,
  shareNotice,
  encodeHeroLink,
  type SharePack,
} from "../transfer";
import type { Character } from "../types";
import { portraitSrc } from "./art";
import { go } from "./common";

export function heroCaption(character: Character): string {
  const rules = rulesOf(character);
  return `${systemTitle(character.system)} · ${EDITION_NAME[rules.edition]} · ${character.ancestryName} · ${character.className} · ${character.level || 1} ур.`;
}

export function downloadTextFile(fileName: string, text: string) {
  const blob = new Blob([text], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function downloadHero(character: Character) {
  downloadTextFile(heroFileName(character.name), serialize([character]));
}

function shareHref(token: string): string {
  return `${window.location.href.split("#")[0]}${shareHash(token)}`;
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function HeroCarry({ character }: { character: Character }) {
  const [note, setNote] = useState("");
  const [linkBox, setLinkBox] = useState("");
  const [busy, setBusy] = useState(false);

  function onFile() {
    downloadHero(character);
    setLinkBox("");
    setNote(`Файл «${heroFileName(character.name)}» сохранён. На телефоне он обычно попадает в загрузки.`);
  }

  async function onShare() {
    if (busy) return;
    setBusy(true);
    try {
      const built = await encodeHeroLink(character);
      const extra = shareNotice(built.leftOut);
      if (built.tooLong || !built.token) {
        setLinkBox("");
        setNote("Ссылка получилась слишком длинной и в переписке может оборваться. Скачайте файл — в нём герой целиком.");
        return;
      }
      const url = shareHref(built.token);
      const copied = await writeClipboard(url);
      if (copied) {
        setLinkBox("");
        setNote(`Ссылка скопирована. Откройте её на другом телефоне или отправьте тому, кому нужен этот герой. ${extra}`.trim());
      } else {
        setLinkBox(url);
        setNote(`Не вышло скопировать само. Выделите адрес ниже и скопируйте его. ${extra}`.trim());
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="carry">
      <button type="button" className="text-btn" data-testid="export-hero" onClick={onFile}>Скачать файл</button>
      <button type="button" className="text-btn" data-testid="share-hero" disabled={busy} onClick={() => void onShare()}>Скопировать ссылку на героя</button>
      {note && <p className="tiny carry-note">{note}</p>}
      {linkBox && (
        <textarea className="share-link-box" readOnly value={linkBox} aria-label="Адрес ссылки" data-testid="share-link-fallback" onFocus={(event) => event.currentTarget.select()} />
      )}
    </div>
  );
}

export function SharePreview({
  character,
  leftOut,
  clash,
  saved,
  onSave,
  onOpen,
  onClose,
}: {
  character: Character;
  leftOut: string[];
  clash: boolean;
  saved: boolean;
  onSave: () => void;
  onOpen: () => void;
  onClose: () => void;
}) {
  const notice = shareNotice(leftOut);
  const drawn = character.photo || portraitSrc(character.ancestryId, character.classId);
  return (
    <div className="card stack" data-testid="share-preview">
      <div className="portrait-home">
        {drawn ? <img className="avatar" src={drawn} alt="" /> : <div className="avatar" aria-hidden>⚔</div>}
        <div>
          <b>{character.name}</b>
          <p className="tiny">{heroCaption(character)}</p>
        </div>
      </div>
      {notice && <p className="tiny">{notice}</p>}
      {saved ? (
        <>
          <p>Герой сохранён у вас в списке. Прежние персонажи на месте.</p>
          <button type="button" className="btn primary" data-testid="share-open" onClick={onOpen}>Открыть лист</button>
        </>
      ) : (
        <>
          <p>Пока вы не нажмёте кнопку, ваш список не изменится.</p>
          {clash && <p>Похоже, этот герой у вас уже есть. Новая копия встанет рядом и не сотрёт прежнего.</p>}
          <button type="button" className="btn primary" data-testid="share-save" onClick={onSave}>{clash ? "Сохранить копией" : "Сохранить к себе"}</button>
        </>
      )}
      <button type="button" className="text-btn" onClick={onClose}>{saved ? "На главную" : "Не сохранять"}</button>
    </div>
  );
}

export function SharePage({
  token,
  characters,
  onCommit,
}: {
  token: string;
  characters: Character[];
  onCommit: (characters: Character[]) => void;
}) {
  const [pack, setPack] = useState<SharePack | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<Character | null>(null);

  useEffect(() => {
    let cancel = false;
    setPack(null);
    setSaved(null);
    setError("");
    void decodeHeroLink(token).then((result) => {
      if (cancel) return;
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setPack({ character: result.character, leftOut: result.leftOut });
    });
    return () => {
      cancel = true;
    };
  }, [token]);

  const hero = saved ?? pack?.character ?? null;
  const clash = Boolean(pack && characters.some((item) => item.id === pack.character.id));

  function save() {
    if (!pack || saved) return;
    const placed = placeHero(characters, pack.character, "copy");
    if ("error" in placed) {
      setError(placed.error);
      setPack(null);
      return;
    }
    onCommit(placed.characters);
    setSaved(placed.hero);
  }

  return (
    <div className="app share-page">
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="На главную" onClick={() => go("#/")}>←</button>
        <h1 className="grow">Герой по ссылке</h1>
      </header>
      <main className="screen stack">
        {error && (
          <div className="card stack">
            <p className="warn">{error}</p>
            <button type="button" className="btn primary" onClick={() => go("#/")}>На главную</button>
          </div>
        )}
        {!error && !pack && <p>Открываем героя…</p>}
        {hero && pack && (
          <SharePreview
            character={hero}
            leftOut={pack.leftOut}
            clash={clash && !saved}
            saved={Boolean(saved)}
            onSave={save}
            onOpen={() => hero && go(`#/c/${hero.id}`)}
            onClose={() => go("#/")}
          />
        )}
      </main>
    </div>
  );
}
