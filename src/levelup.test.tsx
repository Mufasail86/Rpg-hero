import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { fillStep } from "./beginner";
import { createCharacter, validateStep } from "./create";
import { CLASSES as PF } from "./data/pf2e";
import { sheetDnd } from "./dnd/build";
import { applyGuidedLevel, autoAnswers, answersReady, levelSummary, planLevelUp, undoLevelUp } from "./levelup";
import { hpMax } from "./rules";
import { readSave, serialize } from "./transfer";
import { blankDraft, mod, type Character, type Draft } from "./types";
import { LevelUpWizard } from "./ui/level-up";

function ready(draft: Draft): Draft {
  const result = structuredClone(draft);
  for (const step of ["abilities", "skills", "feats", "gear", "spells"] as const) Object.assign(result, fillStep(result, step));
  return result;
}

function make(draft: Draft): Character {
  const filled = ready(draft);
  const error = validateStep(filled, "review");
  if (error) throw new Error(error);
  const made = createCharacter(filled);
  if (!made.ok) throw new Error(made.error);
  return made.character;
}

function modern(classId: string): Character {
  const draft = blankDraft();
  Object.assign(draft, { system: "dnd5e", edition: "dnd-2024", name: "Вера", ancestryId: "human", backgroundId: "soldier", classId });
  draft.choices = { humanSkill: "perception", size: "Средний", order: classId === "cleric" ? "protector" : "" };
  return make(draft);
}

function legacy(classId: string): Character {
  const draft = blankDraft();
  Object.assign(draft, { system: "dnd5e", edition: "dnd-2014", name: "Искра", ancestryId: "human", backgroundId: "acolyte", classId });
  return make(draft);
}

function pathfinder(classId: string): Character {
  const draft = blankDraft();
  const job = PF.find((row) => row.id === classId);
  Object.assign(draft, { system: "pf2e", edition: "pf-remaster", name: "Камень", ancestryId: "dwarf", heritageId: "rock", backgroundId: "acolyte", classId });
  draft.choices = { ancestryMode: "listed", fighterSkill: "athletics", key: job?.key[0] ?? "str" };
  for (const choice of job?.choices ?? []) draft.choices[choice.id] = choice.options[0]?.id ?? "";
  return make(draft);
}

function climb(start: Character): Character {
  let hero = start;
  for (let level = start.level; level < 5; level += 1) {
    const plan = planLevelUp(hero);
    expect(plan.blocked, `${hero.className} ${level}`).toBeNull();
    expect(plan.next).toBe(level + 1);
    for (const choice of plan.choices) {
      expect(choice.title).not.toMatch(/[A-Za-z]{3,}/);
      for (const option of choice.options) expect(option.name, choice.title).not.toMatch(/^[a-z0-9:-]+$/);
    }
    const answers = autoAnswers(plan);
    expect(answersReady(plan, answers), `${hero.className} ${level}: ${plan.choices.map((choice) => choice.title).join(", ")}`).toBe(true);
    const next = applyGuidedLevel(hero, answers);
    expect(next.level).toBe(level + 1);
    expect(next.hpCurrent).toBeGreaterThan(0);
    expect(displayed(next)).toBeGreaterThanOrEqual(displayed(hero));
    for (const line of levelSummary(hero, next)) expect(line).not.toMatch(/\b[a-z]{2,}-[a-z0-9-]+\b/);
    hero = next;
  }
  return hero;
}

function sum(scores: Character["abilities"]): number {
  return Object.values(scores).reduce((total, score) => total + score, 0);
}

function displayed(hero: Character): number {
  return hero.system === "pf2e" ? hpMax(hero) : sheetDnd(hero)?.hp.value ?? hpMax(hero);
}

describe("повышение с 1 до 5 уровня", () => {
  it("воин, волшебник и жрец редакции 2024 проходят все шаги", () => {
    const fighter = climb(modern("fighter"));
    expect(fighter.level).toBe(5);
    expect(fighter.resources.some((resource) => resource.name === "Всплеск действий")).toBe(true);
    expect(fighter.subclassName.length).toBeGreaterThan(0);
    expect(sheetDnd(fighter)?.attacksPerAction).toBe(2);
    expect(fighter.slots.filter((slot) => slot.max > 0)).toEqual([]);
    expect(Math.max(...Object.values(fighter.abilities))).toBeGreaterThan(Math.max(...Object.values(modern("fighter").abilities)));

    const wizard = climb(modern("wizard"));
    expect(wizard.subclassName.length).toBeGreaterThan(0);
    expect(wizard.spells.length).toBeGreaterThan(modern("wizard").spells.length);
    expect(wizard.slots.some((slot) => slot.rank >= 2 && slot.max > 0)).toBe(true);
    expect(sheetDnd(wizard)?.pb).toBe(3);

    const cleric = climb(modern("cleric"));
    expect(cleric.subclassName.length).toBeGreaterThan(0);
    expect(cleric.slots.some((slot) => slot.rank >= 2 && slot.max > 0)).toBe(true);
    expect(cleric.spellcasting?.prepareLimit).toBeGreaterThan(modern("cleric").spellcasting?.prepareLimit ?? 0);
  });

  it("воин, волшебник и жрец редакции 2014 повышаются без списка черт", () => {
    const first = planLevelUp(legacy("wizard"));
    expect(first.choices.some((choice) => choice.kind === "subclass")).toBe(true);
    expect(planLevelUp(legacy("fighter")).choices.some((choice) => choice.kind === "subclass")).toBe(false);

    const fighter = climb(legacy("fighter"));
    expect(fighter.subclassName).toBe("Чемпион");
    expect(sheetDnd(fighter)?.attacksPerAction).toBe(2);
    expect(fighter.resources.find((resource) => resource.id === "wind")?.max).toBe(1);
    const asi = planLevelUp(climbTo(legacy("fighter"), 3));
    const scores = asi.choices.find((choice) => choice.source === "asi");
    expect(scores?.options.some((option) => option.name.includes("+2"))).toBe(true);
    expect(scores?.options.some((option) => option.name.includes("Борец"))).toBe(false);

    const wizard = climb(legacy("wizard"));
    expect(wizard.subclassName).toBe("Школа воплощения");
    expect(wizard.slots.some((slot) => slot.rank === 3 && slot.max > 0)).toBe(true);

    const cleric = climb(legacy("cleric"));
    expect(cleric.subclassName).toBe("Домен жизни");
    expect(cleric.slots.some((slot) => slot.rank === 3 && slot.max > 0)).toBe(true);
  });

  it("воин и волшебник ремастера получают хиты, черты и круги", () => {
    const fighterStart = pathfinder("fighter");
    const fighter = climb(fighterStart);
    expect(fighter.level).toBe(5);
    expect(hpMax(fighter)).toBeGreaterThan(hpMax(fighterStart));
    expect(fighter.progress?.choices.some((choice) => choice.level === 2 && choice.source === "class-feat")).toBe(true);
    expect(fighter.progress?.choices.some((choice) => choice.level === 5 && choice.source === "free-boost")).toBe(true);
    expect(fighter.saves.will === "expert" || fighter.saves.will === "master").toBe(true);
    expect(sum(fighter.abilities)).toBeGreaterThan(sum(fighterStart.abilities));

    const once = applyGuidedLevel(fighterStart, autoAnswers(planLevelUp(fighterStart)));
    expect(levelSummary(fighterStart, once).some((line) => line.startsWith("Черта класса:"))).toBe(true);

    const wizardStart = pathfinder("wizard");
    const wizardPlan = planLevelUp(wizardStart);
    expect(wizardPlan.choices.some((choice) => choice.kind === "spell" || choice.source === "class-feat" || choice.source === "skill-feat")).toBe(true);
    const wizard = climb(wizardStart);
    expect(wizard.spells.length).toBeGreaterThan(wizardStart.spells.length);
    expect(wizard.slots.some((slot) => slot.rank >= 2 && slot.max > 0)).toBe(true);
    expect(wizard.saves.ref === "expert" || wizard.saves.ref === "master").toBe(true);
    expect(sum(wizard.abilities)).toBeGreaterThan(sum(wizardStart.abilities));
  });

  it("бросок кости хитов попадает на лист, отмена возвращает прежний уровень, файл сохраняет оба", () => {
    const hero = modern("fighter");
    const plan = planLevelUp(hero);
    const con = mod(hero.abilities.con);
    const next = applyGuidedLevel(hero, autoAnswers(plan, "roll", 1));
    expect(next.level).toBe(2);
    expect(sheetDnd(next)?.hp.value).toBe((sheetDnd(hero)?.hp.value ?? 0) + Math.max(1, 1 + con));
    expect(applyGuidedLevel(hero, { hpMode: "roll", hpRoll: 99, picks: {} })).toBe(hero);

    const back = undoLevelUp(next);
    expect(back.level).toBe(1);
    expect(back.hpRolls).toEqual(hero.hpRolls);
    expect(back.levelUndo).toBeUndefined();
    expect(back.subclassName).toBe(hero.subclassName);

    const file = serialize([next]);
    const read = readSave(file);
    if ("error" in read) throw new Error(read.error);
    expect(read.characters[0].level).toBe(2);
    expect(read.characters[0].hpRolls).toEqual(next.hpRolls);
    expect(read.characters[0].levelUndo?.level).toBe(1);
    expect(undoLevelUp(read.characters[0]).level).toBe(1);
  });
});

function climbTo(hero: Character, level: number): Character {
  let current = hero;
  while (current.level < level) {
    const plan = planLevelUp(current);
    current = applyGuidedLevel(current, autoAnswers(plan));
  }
  return current;
}

describe("мастер повышения на экране", () => {
  it("показывает приобретения, шаг выбора и сводку по-русски", () => {
    const hero = pathfinder("fighter");
    const plan = planLevelUp(hero);
    const answers = autoAnswers(plan);
    const html = renderToStaticMarkup(
      <LevelUpWizard
        plan={plan}
        onCancel={() => {}}
        onConfirm={() => {}}
        summaryFor={() => levelSummary(hero, applyGuidedLevel(hero, answers))}
      />,
    );
    expect(html).toContain("Подробнее");
    expect(html).toContain("Отмена, ничего не менять");
    expect(html).toContain("Дальше");
    expect(html).not.toContain("sudden-charge");
    expect(html).not.toMatch(/>[a-z]+-[a-z0-9-]+</);
  });
});
