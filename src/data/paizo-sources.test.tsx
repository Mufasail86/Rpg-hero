import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FEY_ANCESTRIES } from "./feybound";
import { OGL_LICENSE, OGL_SECTION_15 } from "./ogl-license";
import { PAIZO_SOURCES, SOURCE_VERSION_BOOK, SRD_2014_NOTICE, SRD_2024_NOTICE, STORED_BOOK } from "./paizo-sources";
import { LegalText } from "../ui/legal";
import { OglLicenseText } from "../ui/legal-ogl";
import { PaizoSourceList } from "../ui/legal-sources";

const here = dirname(fileURLToPath(import.meta.url));

function readJson(name: string) {
  return JSON.parse(readFileSync(join(here, name), "utf8")) as unknown;
}

function need(map: Record<string, string>, key: string): string {
  const title = map[key];
  if (!title) throw new Error(`В данных нет публикации для ${key}`);
  return title;
}

function stored(book: string): string {
  const title = STORED_BOOK[book];
  if (!title) throw new Error(`Неизвестная подпись книги: ${book}`);
  return title;
}

function fromVersion(version: string, titles: Set<string>) {
  if (version === "ORC" || version === "") return;
  const title = SOURCE_VERSION_BOOK[version];
  if (!title) throw new Error(`Неизвестное издание: ${version}`);
  titles.add(title);
}

/** Публикации, которые действительно лежат в данных Pathfinder. */
export function usedPaizoTitles(): Set<string> {
  const recovered = readJson("generated/pf-recovered-sources.json") as Record<string, string>;
  const cards = readJson("generated/pf-cards.json") as { id: string; book: string }[];
  const wide = readJson("generated/pf-wide.json") as { id: string }[];
  const backgrounds = readJson("generated/pf-backgrounds.json") as { book: string }[];
  const legacy = readJson("generated/pf-legacy.json") as { sourceVersion: string }[];
  const lists = readJson("generated/pf-lists.json") as { sourceVersion: string }[];
  const core = readJson("generated/pf-core.json") as { sourceVersion: string }[];
  const roster = readJson("generated/pf-roster.json") as {
    ancestries: { id: string; heritages?: { id: string }[] }[];
    classes: { id: string }[];
  };
  const monsters = readJson("generated/monsters-pf.json") as unknown[];
  const srd2014 = readJson("generated/srd-2014.json") as { sourceVersion: string }[];
  const srd2024 = readJson("generated/srd-2024.json") as { sourceVersion: string }[];
  const titles = new Set<string>();
  const cardIds = new Set(cards.map((row) => row.id));

  for (const row of cards) {
    titles.add(row.book === "книга ремастера" ? need(recovered, `card:${row.id}`) : stored(row.book));
  }
  for (const row of wide) {
    if (cardIds.has(row.id)) continue;
    titles.add(need(recovered, `wide:${row.id}`));
  }
  for (const row of backgrounds) titles.add(stored(row.book));
  for (const row of [...legacy, ...lists, ...core]) fromVersion(row.sourceVersion, titles);
  for (const ancestry of roster.ancestries) {
    titles.add(need(recovered, `ancestry:${ancestry.id}`));
    for (const heritage of ancestry.heritages ?? []) titles.add(need(recovered, `heritage:${ancestry.id}:${heritage.id}`));
  }
  for (const job of roster.classes) titles.add(need(recovered, `class:${job.id}`));
  if (monsters.length > 0) titles.add("Pathfinder Monster Core");
  if (FEY_ANCESTRIES.length > 0) titles.add("Pathfinder Feybound");

  const dnd2014 = new Set(srd2014.map((row) => row.sourceVersion));
  const dnd2024 = new Set(srd2024.map((row) => row.sourceVersion));
  if (dnd2014.size !== 1 || !dnd2014.has("5.1")) throw new Error("Справочник 2014 года должен быть только 5.1");
  if (dnd2024.size !== 1 || !dnd2024.has("5.2.1")) throw new Error("Справочник 2024 года должен быть только 5.2.1");
  return titles;
}

describe("источники лицензий", () => {
  it("не теряет публикации Paizo из данных", () => {
    const used = usedPaizoTitles();
    const listed = new Set(PAIZO_SOURCES.map((source) => source.title));
    expect(listed).toEqual(used);
    expect(PAIZO_SOURCES.filter((source) => source.license === "ogl").map((source) => source.title).sort()).toEqual([
      "Pathfinder Advanced Player's Guide",
      "Pathfinder Core Rulebook (Second Edition)",
      "Pathfinder Gamemastery Guide",
    ]);
    expect(PAIZO_SOURCES.every((source) => source.notice.length > 20)).toBe(true);
    expect(used.has("Pathfinder Player Core")).toBe(true);
    expect(used.has("Pathfinder Monster Core")).toBe(true);
    expect(used.has("Pathfinder Feybound")).toBe(true);
    expect(used.has("Pathfinder #201: Pactbreaker")).toBe(true);
    expect(used.size).toBeGreaterThan(25);
  });

  it("показывает короткий русский текст и прячет длинные лицензии в блоки", () => {
    const html = renderToStaticMarkup(<LegalText />);
    expect(html).toContain("Откуда правила");
    expect(html).toContain("Список книг Paizo и строки прав");
    expect(html).toContain("Полный текст лицензии OGL 1.0a");
    expect(html).toContain(SRD_2024_NOTICE);
    expect(html).toContain(SRD_2014_NOTICE);
    expect(html).toContain("не использует Open Game License");
    expect(html).not.toContain("pf-player-core");
    expect(html).not.toContain("книга ремастера");
    expect(html).not.toContain("srd-5");
  });

  it("включает полный текст OGL 1.0a и раздел 15 трёх книг", () => {
    const html = renderToStaticMarkup(<OglLicenseText />);
    expect(OGL_LICENSE).toContain("OPEN GAME LICENSE Version 1.0a");
    expect(OGL_LICENSE).toContain("You MUST include a copy of this License");
    expect(OGL_LICENSE).not.toContain("Age of Ashes");
    expect(html).toContain("Pathfinder Gamemastery Guide");
    expect(html).toContain("Pathfinder Advanced Player");
    expect(html).toContain(OGL_SECTION_15[0]);
    expect(html).not.toContain("Archives of Nethys");
  });

  it("называет в списке книг и ремастер, и книги до ремастера", () => {
    const html = renderToStaticMarkup(<PaizoSourceList />);
    expect(html).toContain("TX 9-307-067");
    expect(html).toContain("Pathfinder Player Core");
    expect(html).toContain("Pathfinder Monster Core");
    expect(html).toContain("Pathfinder Core Rulebook (Second Edition)");
    expect(html).toContain("63 публикации");
    expect(html).toContain("https://paizo.com/orclicense");
    expect(html).not.toContain("pf-orc-more");
  });
});
