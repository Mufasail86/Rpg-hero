import { describe, expect, it } from "vitest";
import { fillStep } from "./beginner";
import { createCharacter, reviewSummary, validateStep } from "./create";
import { CLASSES, SKILLS } from "./data/dnd5e";
import { CLASSES_2014, SPECIES_2014, class2014 } from "./data/dnd2014";
import { sheetDnd } from "./dnd/build";
import { armorClass, hpMax } from "./rules";
import { blankDraft, type Draft } from "./types";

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
  if (classId === "ranger") {
    draft.choices.favoredEnemy = "beasts";
    draft.choices.favoredTerrain = "forest";
  }
  if (classId === "sorcerer") draft.choices.dragonAncestor = "red";
  if (cls.caster) Object.assign(draft, fillStep(draft, "spells"));
  return draft;
}

describe("создание героя 2014 года", () => {
  it("даёт двенадцать классов справочника и не подмешивает умения 2024 года", () => {
    expect(CLASSES_2014.map((row) => row.id)).toEqual(["barbarian", "bard", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard"]);
    expect(CLASSES_2014.every((row) => !row.mastery && !row.features.some((feature) => feature.name === "Мастерство оружия"))).toBe(true);
    expect(CLASSES.find((row) => row.id === "fighter")?.features.some((feature) => feature.name === "Мастерство оружия")).toBe(true);
    expect(SPECIES_2014.map((row) => row.id)).toEqual(["dwarf", "elf", "halfling", "human", "dragonborn", "gnome", "half-elf", "half-orc", "tiefling"]);
    expect(SPECIES_2014.some((row) => row.id === "goliath" || row.id === "orc")).toBe(false);
  });

  it("не пускает народ и класс поздней редакции в расчёт 2014 года", () => {
    const draft = legacy("fighter");
    draft.ancestryId = "goliath";
    expect(validateStep(draft, "ancestry")).toMatch(/2014/);
    draft.ancestryId = "human";
    draft.classId = "fighter";
    draft.multi.mastery = ["longsword", "longbow", "greatsword"];
    expect(validateStep(draft, "feats")).toBeNull();
    expect(validateStep(draft, "class")).toBeNull();
  });

  it("создаёт воина: прибавки человека, одно дыхание, стиль, без черты происхождения", () => {
    const draft = legacy("fighter");
    expect(validateStep(draft, "review")).toBeNull();
    const made = createCharacter(draft);
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    const hero = made.character;
    expect(reviewSummary(draft).heading).toBe("D&D, 2014");
    expect(reviewSummary(draft).className).toBe("Воин");
    expect(hero.rules?.edition).toBe("dnd-2014");
    expect(hero.abilities).toMatchObject({ str: 16, dex: 15, con: 14, int: 13, wis: 11, cha: 9 });
    expect(hero.hero).toBe(0);
    expect(hero.subclassName).toBe("");
    expect(hero.features.map((row) => row.name)).toEqual(["Боевой стиль", "Второе дыхание"]);
    expect(hero.feats.map((feat) => feat.id)).toEqual(["defense"]);
    expect(hero.resources.find((row) => row.id === "wind")?.max).toBe(1);
    expect(hero.dnd?.choices.some((choice) => choice.source === "mastery" || choice.source === "feat")).toBe(false);
    expect(hpMax(hero)).toBe(12);
    expect(armorClass(hero).value).toBe(19);
    expect(hero.items.some((item) => item.catalogId === "chainmail" && item.equipped)).toBe(true);
    expect(hero.items.every((item) => !item.weapon?.mastery && !item.notes?.includes("Мастерство"))).toBe(true);
    expect(hero.spellcasting).toBeNull();
  });

  it("создаёт жреца домена жизни с лечением ран справочника 5.1 и без ячеек у паладина", () => {
    const cleric = createCharacter(legacy("cleric"));
    expect(cleric.ok).toBe(true);
    if (!cleric.ok) return;
    expect(cleric.character.subclassName).toBe("Домен жизни");
    expect(cleric.character.armorTraining).toContain("heavy");
    expect(cleric.character.features.some((feature) => feature.name === "Защитник" || feature.name === "Мастерство оружия")).toBe(false);
    const cure = cleric.character.spells.find((spell) => spell.id === "cure-wounds");
    expect(cure?.info).toContain("1d8");
    expect(cure?.info).not.toContain("2d8");
    expect(cleric.character.preparedIds).toEqual(expect.arrayContaining(["bless", "cure-wounds"]));
    expect(cleric.character.spellcasting?.kind).toBe("prepared");
    const paladin = createCharacter(legacy("paladin"));
    expect(paladin.ok).toBe(true);
    if (!paladin.ok) return;
    expect(paladin.character.spellcasting).toBeNull();
    expect(paladin.character.slots).toEqual([]);
    expect(sheetDnd(paladin.character)?.slots).toEqual([]);
  });

  it("создаёт чародея драконьей крови и волшебника с известным списком, без врождённого чародейства", () => {
    const sorcerer = createCharacter(legacy("sorcerer"));
    expect(sorcerer.ok).toBe(true);
    if (!sorcerer.ok) return;
    expect(sorcerer.character.subclassName).toBe("Драконья кровь");
    expect(sorcerer.character.features.some((feature) => feature.name === "Врождённое чародейство")).toBe(false);
    expect(sorcerer.character.spellcasting).toMatchObject({ kind: "known", cantripLimit: 4, knownLimit: 2, prepareLimit: 0 });
    expect(armorClass(sorcerer.character).value).toBe(15);
    expect(sheetDnd(sorcerer.character)?.ac.value).toBe(15);
    expect(hpMax(sorcerer.character)).toBe(9);
    const wizard = createCharacter(legacy("wizard"));
    expect(wizard.ok).toBe(true);
    if (!wizard.ok) return;
    expect(wizard.character.spellcasting?.kind).toBe("book");
    expect(wizard.character.spells.filter((spell) => spell.level === 0)).toHaveLength(3);
    expect(wizard.character.spells.filter((spell) => spell.level === 1).length).toBeGreaterThanOrEqual(6);
    expect(wizard.character.subclassName).toBe("");
  });

  it("проходит полный путь для каждого класса 2014 года", () => {
    for (const cls of CLASSES_2014) {
      const draft = legacy(cls.id);
      expect(validateStep(draft, "review"), cls.name).toBeNull();
      const made = createCharacter(draft);
      expect(made.ok, cls.name).toBe(true);
      if (!made.ok) continue;
      expect(made.character.rules?.edition).toBe("dnd-2014");
      expect(made.character.className).toBe(cls.name);
      expect(made.character.features.some((feature) => feature.name === "Мастерство оружия")).toBe(false);
      expect(made.character.dnd?.choices.some((choice) => choice.source === "mastery" || choice.id === "origin-feat")).toBe(false);
    }
  });

  it("даёт полуэльфу харизму и два навыка, а холмовому дварфу хит", () => {
    const draft = legacy("rogue");
    draft.ancestryId = "half-elf";
    draft.choices.asi1 = "dex";
    draft.choices.asi2 = "con";
    draft.multi.heritageSkills = ["stealth", "perception"];
    const made = createCharacter(draft);
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    expect(made.character.abilities.cha).toBe(10);
    expect(made.character.abilities.dex).toBe(15);
    expect(made.character.abilities.con).toBe(14);
    expect(made.character.skillRanks.stealth).toBe("proficient");
    expect(made.character.skillRanks.perception).toBe("proficient");
    const dwarf = legacy("fighter");
    dwarf.ancestryId = "dwarf";
    dwarf.choices.lineage = "hill";
    const hill = createCharacter(dwarf);
    expect(hill.ok).toBe(true);
    if (!hill.ok) return;
    expect(hill.character.abilities.con).toBe(15);
    expect(hill.character.abilities.wis).toBe(11);
    expect(hill.character.tough).toBe(true);
    expect(hpMax(hill.character)).toBe(10 + 2 + 1);
  });
});
