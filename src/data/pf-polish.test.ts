import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createCharacter, validateStep } from "../create";
import { choiceCaption } from "../pf2e/build";
import { spellNumbers } from "../rules";
import { blankDraft } from "../types";
import { CARD_BY_ID, prereqLine } from "./cards";
import { CLASSES as DND_CLASSES } from "./dnd5e";
import { CLASSES } from "./pf2e";
import { polishPrereqNote, prereqSalad } from "./prereq-note";

function read<T>(name: string): T {
  return JSON.parse(readFileSync(new URL(`./generated/${name}`, import.meta.url), "utf8")) as T;
}

describe("магус, преданность поборника и требования черт", () => {
  it("магус называется «Магус», а колдун D&D остаётся колдуном", () => {
    expect(CLASSES.find((item) => item.id === "magus")?.name).toBe("Магус");
    expect(CLASSES.find((item) => item.id === "magus")?.info).toContain("Магус");
    expect(CLASSES.find((item) => item.id === "magus")?.info).not.toContain("Колдун");
    expect(DND_CLASSES.find((item) => item.id === "warlock")?.name).toBe("Колдун");
    const features = read<{ classId: string; originalName: string; name: string }[]>("pf-class-features.json");
    expect(features.find((row) => row.originalName === "Magus Spellcasting")?.name).toBe("Заклинания магуса");
    expect(features.some((row) => row.name.includes("медиума"))).toBe(false);
    expect(features.find((row) => row.originalName === "Medium Armor Mastery")?.name).toBe("Мастер среднего доспеха");
    expect(features.find((row) => row.originalName === "Reflex Expertise")?.name).toBe("Мастерство рефлексов");
    expect(features.find((row) => row.originalName === "Cause")?.name).toBe("Дело");
  });

  it("поборник получает дело, фокус и выбранное заклинание преданности", () => {
    const champion = CLASSES.find((item) => item.id === "champion");
    expect(champion?.choices.map((choice) => choice.id)).toEqual(["cause", "devotion"]);
    expect(champion?.choices.find((choice) => choice.id === "devotion")?.options.map((option) => option.name)).toEqual([
      "Возложение рук",
      "Касание пустоты",
      "Щиты духа",
    ]);
    const draft = blankDraft();
    draft.system = "pf2e";
    draft.name = "Лира Щит";
    draft.ancestryId = "human";
    draft.heritageId = "skilled";
    draft.choices.ancestryMode = "free";
    draft.multi.ancestryBoosts = ["str", "cha"];
    draft.choices.ancestryFeat = "natural-ambition";
    draft.choices.humanSkill = "athletics";
    draft.backgroundId = "warrior";
    draft.choices.bgFixed = "str";
    draft.choices.bgFree = "con";
    draft.classId = "champion";
    draft.choices.key = "str";
    draft.choices.cause = "justice";
    draft.choices.devotion = "lay-on-hands";
    draft.choices.classFeat = "unimpeded-step";
    draft.choices.abilityMethod = "boost";
    draft.multi.freeBoosts = ["str", "con", "wis", "cha"];
    draft.multi.skills = ["diplomacy", "medicine"];
    draft.gearMode = "kit";
    expect(validateStep(draft, "class")).toBeNull();
    expect(validateStep(draft, "review")).toBeNull();
    const made = createCharacter(draft);
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    const hero = made.character;
    expect(hero.className).toBe("Поборник");
    expect(hero.spells.map((spell) => spell.name)).toEqual(["Возложение рук"]);
    expect(hero.spells[0]?.school).toContain("фокус");
    expect(hero.focus).toEqual({ max: 1, current: 1 });
    expect(hero.slots).toEqual([]);
    expect(hero.spellcasting?.ability).toBe("cha");
    expect(hero.spellRank).toBe("trained");
    expect(spellNumbers(hero)?.text).toContain("Харизма");
    expect(spellNumbers(hero)?.dc).toBeGreaterThan(10);
    expect(hero.features.some((feature) => feature.name.includes("Дело справедливости"))).toBe(true);
    expect(choiceCaption({ pick: "shields-of-the-spirit", source: "devotion" })).toBe("Щиты духа");
    expect(choiceCaption({ pick: "liberation", source: "cause" })).toBe("Дело освобождения");
    expect(CARD_BY_ID.get("lay-on-hands")?.summary).toContain("6 хитов");
    expect(CARD_BY_ID.get("touch-of-the-void")?.summary).toContain("пустотой");
    expect(CARD_BY_ID.get("shields-of-the-spirit")?.summary).toContain("щит");
    expect(CARD_BY_ID.get("shields-of-the-spirit")?.summary).not.toMatch(/[A-Za-z]{2,}/);
  });

  it("требования черт читаются по-русски, без кальки", () => {
    expect(polishPrereqNote("обучены в навыке воинский оружие")).toBe("обучены воинским оружием");
    expect(polishPrereqNote("обучены в дипломатия как колодец как любой аркана, природа оккультизм или религия")).toBe(
      "обучены в навыке «Дипломатия», а также хотя бы в одном из навыков «Аркана», «Природа», «Оккультизм» или «Религия»",
    );
    expect(polishPrereqNote("справедливость повод")).toBe("дело справедливости");
    expect(polishPrereqNote(polishPrereqNote("эксперт с наименьший один тип огнестрельное оружие; обучены в навыке аркана или ремесло"))).toBe(
      "эксперт хотя бы в одном виде огнестрельного оружия; обучены в навыке «Аркана» или «Ремесло»",
    );
    const cards = read<{ id: string; prereqNote?: string }[]>("pf-cards.json");
    const bad = cards.flatMap((card) => {
      const note = card.prereqNote ?? "";
      const salad = prereqSalad(note);
      return salad.length ? [`${card.id}: ${salad.join(", ")}`] : [];
    });
    expect(bad).toEqual([]);
    expect(prereqLine(CARD_BY_ID.get("orc-sight")!)).toBe("сумеречное зрение");
    const wide = read<{ id: string; name: string }[]>("pf-wide.json");
    expect(wide.find((row) => row.id === "banner-of-common-cause")?.name).toBe("Знамя общего дела");
  });
});
