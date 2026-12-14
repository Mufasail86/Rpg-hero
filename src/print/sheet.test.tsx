import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { fillStep } from "../beginner";
import { createCharacter } from "../create";
import { class2014 } from "../data/dnd2014";
import { SKILLS } from "../data/dnd5e";
import { sheetDnd } from "../dnd/build";
import { guardCharacter } from "../dnd/guard";
import { artefolCharacter } from "../pf2e/artefol";
import { blankDraft, type Draft } from "../types";
import { PrintSheet } from "../ui/print-sheet";
import { CharacterBoard } from "../ui/board";
import { buildPrintSheet, gameTitle, printHeroSheet, printText } from "./sheet";

function scores(partial: Partial<Draft["scores"]>): Draft["scores"] {
  return { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8, ...partial };
}

function legacy(classId: string): Draft {
  const draft = blankDraft();
  draft.system = "dnd5e";
  draft.edition = "dnd-2014";
  draft.name = "Искра";
  draft.ancestryId = "human";
  draft.backgroundId = "acolyte";
  draft.classId = classId;
  draft.choices.abilityMethod = "standard";
  draft.scores = scores({ str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 });
  draft.gearMode = "a";
  const cls = class2014(classId);
  if (!cls) return draft;
  const fixed = new Set(["insight", "religion", "perception", "intimidation"]);
  const allowed = cls.skillChoices === "any" ? SKILLS.map((skill) => skill.id) : cls.skillChoices;
  draft.multi.skills = allowed.filter((id) => !fixed.has(id)).slice(0, cls.skillCount);
  if (cls.fightingStyle) draft.choices.style = "defense";
  if (cls.expertise) draft.multi.expertise = draft.multi.skills.slice(0, cls.expertise);
  if (cls.caster) Object.assign(draft, fillStep(draft, "spells"));
  return draft;
}

function visible(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

describe("лист для печати", () => {
  it("называет три редакции по-русски и не пишет внутренние коды", () => {
    const modern = guardCharacter();
    const legacyHero = { ...modern, rules: { edition: "dnd-2014" as const, sources: ["srd-5.1"], houseRules: "" } };
    const pathfinder = artefolCharacter();
    const older = { ...pathfinder, rules: { edition: "pf-legacy" as const, sources: ["pf-ogl"], houseRules: "" } };
    expect(gameTitle(modern)).toBe("Подземелья и драконы, правила 2024 года");
    expect(gameTitle(legacyHero)).toBe("Подземелья и драконы, правила 2014 года");
    expect(gameTitle(pathfinder)).toBe("Следопыт, ремастер");
    expect(gameTitle(older)).toBe("Следопыт, до ремастера");
    for (const hero of [modern, legacyHero, pathfinder, older]) {
      const text = printText(buildPrintSheet(hero));
      expect(text).not.toMatch(/[A-Za-z]/);
      expect(text).not.toContain(hero.id);
    }
  });

  it("собирает воина 2024 года: числа с листа, короткие имена, без абзаца правила", () => {
    const hero = { ...guardCharacter(), player: "Маша" };
    const sheet = buildPrintSheet(hero);
    const dnd = sheetDnd(hero);
    const text = printText(sheet);
    expect(dnd).not.toBeNull();
    expect(sheet.name).toBe("Страж Ограда");
    expect(sheet.player).toBe("Маша");
    expect(sheet.level).toBe("20");
    expect(sheet.identity.find((row) => row.label === "Вид")?.value).toContain("Человек");
    expect(sheet.identity.find((row) => row.label === "Класс")?.value).toBe("Воин");
    expect(sheet.identity.find((row) => row.label === "Подкласс")?.value).toBe("Чемпион");
    expect(sheet.abilities.find((row) => row.name === "Сила")?.score).toBe(String(dnd!.abilities.str.score));
    expect(sheet.abilities.find((row) => row.name === "Сила")?.bonus).toBe(`+${dnd!.abilities.str.mod}`);
    expect(sheet.vitals.find((row) => row.label === "Класс брони")?.value).toContain(String(dnd!.ac.value));
    expect(sheet.vitals.find((row) => row.label === "Бонус мастерства")?.value).toBe(`+${dnd!.pb}`);
    expect(sheet.saves.find((row) => row.name === "Сила")?.note).toBe("владеет");
    expect(sheet.skills.find((row) => row.name === "Атлетика")?.bonus).toBe(`+${dnd!.skills.athletics.value}`);
    expect(sheet.attacks.some((row) => row.name.includes("меч") || row.name.length > 0)).toBe(true);
    expect(sheet.attacks.every((row) => !row.damage.includes("d"))).toBe(true);
    expect(sheet.feats).toContain("Живучесть");
    expect(text).not.toContain(hero.feats[0]?.info ?? "нет такого абзаца");
    expect(sheet.magic.summary).toBe("Заклинаний нет");
    expect(text).not.toMatch(/[A-Za-z]/);
  });

  it("собирает жреца 2014 года: ячейки, подготовленные имена, без текста заклинания", () => {
    const made = createCharacter(legacy("cleric"));
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    const hero = { ...made.character, player: "Оля" };
    const sheet = buildPrintSheet(hero);
    const cure = hero.spells.find((spell) => spell.name === "Лечение ран");
    const text = printText(sheet);
    expect(sheet.game).toContain("2014");
    expect(sheet.identity.find((row) => row.label === "Подкласс")?.value).toBe("Домен жизни");
    expect(sheet.magic.summary).toContain("Атака");
    expect(sheet.magic.summary).toContain("сложность");
    expect(sheet.magic.summary).toContain("Ячейки");
    expect(sheet.magic.groups.some((group) => group.label === "Подготовлено" && group.names.includes("Лечение ран"))).toBe(true);
    expect(cure && cure.info.length > 40).toBe(true);
    expect(text).not.toContain(cure!.info.slice(0, 24));
    expect(text).not.toContain(hero.id);
    expect(text).not.toContain("cure-wounds");
    expect(text).not.toMatch(/[A-Za-z]/);
    const html = visible(renderToStaticMarkup(<PrintSheet character={hero} />));
    expect(html).toContain("Лечение ран");
    expect(html).toContain("Искра");
    expect(html).not.toContain("Скачать файл");
    expect(html).not.toContain("Распечатать");
    expect(html).not.toMatch(/[A-Za-z]/);
  });

  it("собирает следопыта: восприятие, удары и короткие черты без кодов", () => {
    const hero = { ...artefolCharacter(), player: "Пётр" };
    const sheet = buildPrintSheet(hero);
    const text = printText(sheet);
    expect(sheet.identity.find((row) => row.label === "Народ")?.value).toContain("Человек");
    expect(sheet.identity.find((row) => row.label === "Наследие")?.value).toContain("Умелый");
    expect(sheet.identity.find((row) => row.label === "Происхождение")?.value).toBe("Полевой лекарь");
    expect(sheet.identity.find((row) => row.label === "Класс")?.value).toBe("Воин");
    expect(sheet.vitals.find((row) => row.label === "Восприятие")?.value).toBeTruthy();
    expect(sheet.vitals.find((row) => row.label === "Инициатива")?.value).toBeTruthy();
    expect(sheet.saves.map((row) => row.name)).toEqual(["Стойкость", "Рефлексы", "Воля"]);
    expect(sheet.skills.find((row) => row.name === "Атлетика")?.note).not.toBe("");
    expect(sheet.attacks.length).toBeGreaterThan(0);
    expect(sheet.attacks.every((row) => !/[A-Za-z]/.test(row.damage))).toBe(true);
    expect(sheet.feats).toContain("Внезапный рывок");
    expect(text).not.toContain("sudden-charge");
    expect(text).not.toContain(hero.id);
    expect(text).not.toMatch(/[A-Za-z]/);
    expect(sheet.magic.summary).toBe("Заклинаний нет");
  });

  it("ставит кнопку печати рядом с файлом и ссылкой и зовёт окно печати", () => {
    const hero = guardCharacter();
    const html = renderToStaticMarkup(<CharacterBoard character={hero} commit={() => {}} />);
    const file = html.indexOf("Скачать файл");
    const link = html.indexOf("Скопировать ссылку на героя");
    const print = html.indexOf("Распечатать / PDF");
    expect(file).toBeGreaterThan(-1);
    expect(link).toBeGreaterThan(file);
    expect(print).toBeGreaterThan(link);
    expect(html).toContain("data-testid=\"print-hero\"");
    const calls: string[] = [];
    const previous = globalThis.window;
    globalThis.window = { print: () => calls.push("print") } as unknown as Window & typeof globalThis;
    printHeroSheet();
    globalThis.window = previous;
    expect(calls).toEqual(["print"]);
  });

  it("показывает портрет, только если он есть", () => {
    const bare = buildPrintSheet({ ...guardCharacter(), photo: "" });
    const drawn = buildPrintSheet({ ...guardCharacter(), photo: "data:image/gif;base64,AAAA" });
    expect(drawn.portrait).toBe("data:image/gif;base64,AAAA");
    const html = renderToStaticMarkup(<PrintSheet character={{ ...guardCharacter(), photo: "data:image/gif;base64,AAAA" }} />);
    expect(html).toContain("alt=\"Портрет\"");
    expect(visible(html)).not.toContain("base64");
    expect(printText(bare)).not.toContain("base64");
  });
});
