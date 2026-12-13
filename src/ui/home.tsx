import { lazy, Suspense, useRef, useState } from "react";
import type { Character } from "../types";
import { loadDraft } from "../storage";
import { EDITION_NAME, type RulesEdition } from "../data/editions";
import { applySave, previewSave, serialize } from "../transfer";
import { APP_BUILD } from "../build-id";
import { systemTitle } from "../labels";
import { ART, ART_CAPTION, artSrc, portraitSrc } from "./art";
import { go } from "./common";
import { downloadTextFile, HeroCarry } from "./share";
const LegalText = lazy(() => import("./legal").then((mod) => ({ default: mod.LegalText })));
import { tourSeen } from "../tour-key";
import { Tour } from "./tour";

export function Home({
  characters,
  onCommit,
  onDelete,
  onAddSample,
}: {
  characters: Character[];
  onCommit: (characters: Character[]) => void;
  onDelete: (id: string) => void;
  onAddSample: (hero: Character) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [about, setAbout] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ text: string; rows: { id: string; name: string; system: string; level: number; edition: RulesEdition }[] } | null>(null);
  const [tour, setTour] = useState(() => !tourSeen());
  const [loadingSample, setLoadingSample] = useState(false);
  const draft = loadDraft();
  const hasDraft = Boolean(draft && (draft.system || draft.name));

  async function addSample(load: () => Promise<Character>) {
    setLoadingSample(true);
    try { onAddSample(await load()); }
    catch { setMessage("Не удалось загрузить контрольного героя. Попробуйте ещё раз."); }
    finally { setLoadingSample(false); }
  }

  function exportAll() {
    downloadTextFile("rpg-hero.json", serialize(characters));
    setMessage("Файл со всеми героями сохранён. На телефоне он обычно попадает в загрузки.");
  }

  async function onFile(file: File) {
    if (file.size > 8 * 1024 * 1024) {
      setPreview(null);
      setMessage("Файл слишком большой. Текущие герои не изменены.");
      return;
    }
    const text = await file.text();
    const result = previewSave(text);
    if ("error" in result) {
      setPreview(null);
      setMessage(result.error);
      return;
    }
    setPreview({ text, rows: result.rows });
    setMessage("Проверьте имя, систему и уровень. Ничего не записано, пока не выберете кнопку.");
  }

  function finishImport(mode: "copy" | "update") {
    if (!preview) return;
    const result = applySave(characters, preview.text, mode);
    if ("error" in result) {
      setMessage(result.error);
      return;
    }
    onCommit(result.characters);
    setPreview(null);
    setMessage(mode === "copy" ? "Добавлены копии. Прежние герои на месте." : "Совпадающие герои обновлены, перед заменой сделана запасная копия.");
  }

  return (
    <div className="app">
      <header className="topbar">
        <h1>Герой</h1>
      </header>
      <main className="screen">
        <div className="home-grid">
        <div className="stack">
        <figure className="banner" data-testid="home-hero">
          <div className="banner-art">
            <picture>
              <source type="image/webp" srcSet={`${artSrc("small/hero-tavern-party-640.webp")} 640w, ${artSrc("small/hero-tavern-party-1280.webp")} 1280w`} sizes="(min-width: 900px) 1140px, 100vw" />
              <img src={artSrc(ART.hero)} alt="Четыре героя у ночной таверны: щит, лук, молот и бирюзовый свет" width={1280} height={720} fetchPriority="high" />
            </picture>
            <span className="spark" style={{ left: "18%", top: "22%" }} />
            <span className="spark amber" style={{ left: "62%", top: "30%" }} />
            <span className="spark violet" style={{ left: "78%", top: "18%" }} />
          </div>
          <div className="copy">
            <p className="kicker">Ночная таверна</p>
            <h1 className="display">Лист в кармане</h1>
          </div>
        </figure>
        <p className="lead">Игры D&amp;D и Pathfinder. Лист работает без аккаунта и сервера. Облако не подключается само и никого не публикует.</p>
        <p className="tiny">Первый раз здесь? <button type="button" className="text-btn" onClick={() => go("#/glossary")}>Словарь новичка</button> объясняет КБ, СЛ и другие слова.</p>
        <div className="cast">
          {[
            [ART.elf, "Эльф"],
            [ART.dwarf, "Дварф"],
            [ART.orc, "Орк"],
            [ART.wizard, "Маг"],
            [ART.goblin, "Гоблин"],
          ].map(([file, label]) => (
            <figure key={file}>
              <div className="cast-portrait">
                <picture>
                  <source type="image/webp" srcSet={artSrc(`small/${file.replace(/\.jpg$/, "-300.webp")}`)} />
                  <img src={artSrc(file)} alt={label} loading="lazy" decoding="async" />
                </picture>
              </div>
              <figcaption>{label}</figcaption>
            </figure>
          ))}
        </div>
        <button type="button" className="btn primary" data-testid="quick-start" onClick={() => go("#/quick")}>
          Быстрый старт
        </button>
        <button type="button" className="btn" data-testid="new-character" onClick={() => go("#/new")}>
          Новый персонаж, шаг за шагом
        </button>
        <button type="button" className="btn" data-testid="open-training" onClick={() => go("#/training")}>Учебные бои · арена и таверна</button>
        <p className="tiny">Кнопки ниже — контрольные воины для проверки правил. Для первой игры они не нужны.</p>
        {!characters.some((hero) => hero.id === "artefol-pobochka") && (
          <button type="button" className="btn" data-testid="add-artefol" disabled={loadingSample} onClick={() => void addSample(async () => (await import("../pf2e/artefol")).artefolCharacter())}>
            Контрольный воин: Артефол Побочка
          </button>
        )}
        {!characters.some((hero) => hero.id === "strazh-ograda") && (
          <button type="button" className="btn" data-testid="add-guard" disabled={loadingSample} onClick={() => void addSample(async () => (await import("../dnd/guard")).guardCharacter())}>
            Контрольный воин: Страж Ограда
          </button>
        )}
        <div className="grid-2">
          <button type="button" className="btn" data-testid="open-library" onClick={() => go("#/library")}>
            Справочник
          </button>
          <button type="button" className="btn" data-testid="open-lore" onClick={() => go("#/lore")}>
            Предания
          </button>
          <button type="button" className="btn" data-testid="open-bestiary" onClick={() => go("#/bestiary")}>
            Бестиарий
          </button>
          <button type="button" className="btn" data-testid="open-table" onClick={() => go("#/table")}>
            Стол ведущего
          </button>
          <button type="button" className="btn" data-testid="open-settings" onClick={() => go("#/settings")}>
            Настройки
          </button>
        </div>
        {hasDraft && (
          <button type="button" className="btn" onClick={() => go("#/new")}>
            Черновик, не проверенный лист{draft?.name ? `: ${draft.name}` : ""}
          </button>
        )}
        </div>
        <div className="stack">
        {characters.length === 0 && <p className="muted">Пока никого нет. Нажмите «Быстрый старт», если нужен готовый герой, или «Новый персонаж», если хотите выбрать всё сами.</p>}
        {characters.map((hero) => {
          const drawn = hero.photo ?? portraitSrc(hero.ancestryId, hero.classId);
          return (
          <div key={hero.id} className="card portrait-home">
            {drawn ? <img className="avatar" src={drawn} alt="" /> : <div className="avatar" aria-hidden>⚔</div>}
            <div className="grow">
              {hero.readiness === "draft" && <span className="chip">Черновик, не проверен</span>}
              <button type="button" className="text-btn" onClick={() => go(`#/c/${hero.id}`)}>
                <b>{hero.name}</b>
              </button>
              <div className="tiny">
                {systemTitle(hero.system)} · {hero.ancestryName} · {hero.className} · {hero.level} ур.
              </div>
              <HeroCarry character={hero} />
              {pendingDelete === hero.id ? (
                <div className="row">
                  <button type="button" className="btn danger" onClick={() => { onDelete(hero.id); setPendingDelete(null); }}>
                    Удалить
                  </button>
                  <button type="button" className="btn" onClick={() => setPendingDelete(null)}>
                    Оставить
                  </button>
                </div>
              ) : (
                <button type="button" className="text-btn" onClick={() => setPendingDelete(hero.id)}>
                  Удалить
                </button>
              )}
            </div>
          </div>
          );
        })}
        <div className="grid-2">
          <button type="button" className="btn" onClick={exportAll} disabled={characters.length === 0}>
            Выгрузить файл
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            Загрузить файл
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void onFile(file);
            event.target.value = "";
          }}
        />
        {preview && (
          <div className="card stack" data-testid="import-preview">
            <b>Что в файле</b>
            {preview.rows.map((row, index) => (
              <p key={`${row.id}-${index}`}>{row.name} · {systemTitle(row.system)} · {EDITION_NAME[row.edition]} · {row.level} ур.</p>
            ))}
            {preview.rows.some((row) => characters.some((hero) => hero.id === row.id)) && (
              <p className="tiny">Совпадающий герой уже в списке. Копия не затрёт его. Замена случится только если нажмёте её сами.</p>
            )}
            <div className="row">
              <button type="button" className="btn primary" data-testid="import-copy" onClick={() => finishImport("copy")}>
                {preview.rows.some((row) => characters.some((hero) => hero.id === row.id)) ? "Добавить копией" : "Добавить к своим"}
              </button>
              {preview.rows.some((row) => characters.some((hero) => hero.id === row.id)) && (
                <button type="button" className="btn" data-testid="import-replace" onClick={() => finishImport("update")}>Заменить совпадающего</button>
              )}
            </div>
            <button type="button" className="text-btn" onClick={() => setPreview(null)}>Отмена</button>
          </div>
        )}
        {message && <p className="warn">{message}</p>}
        <p className="tiny">Под именем героя есть файл и ссылка. Ссылка удобна, чтобы открыть лист на другом телефоне или отправить его другу. Свой портрет надёжнее везти файлом. Память браузера сама никуда не уходит. Сборка {APP_BUILD}.</p>
        <details className="source-foot">
          <summary>Источники и права</summary>
          <p className="tiny">{ART_CAPTION}</p>
          {about ? (
            <Suspense fallback={<p className="tiny">Открываем текст лицензий…</p>}>
              <LegalText />
            </Suspense>
          ) : (
            <button type="button" className="text-btn" onClick={() => setAbout(true)}>Текст лицензий</button>
          )}
        </details>
        </div>
        </div>
      </main>
      {tour && <Tour onDone={() => setTour(false)} />}
    </div>
  );
}
