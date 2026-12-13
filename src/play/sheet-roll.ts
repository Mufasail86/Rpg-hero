import { appendRoll } from "./log";
import type { RollEntry } from "../types";

/** Сколько последних бросков лист хранит у персонажа. Старые строки не пересчитываются. */
export const SHEET_ROLL_LIMIT = 8;

export type SheetRollKind = "check" | "attack" | "damage";

export interface SheetRollResult {
  action: string;
  kind: SheetRollKind;
  dice: number[];
  kept: number;
  modifier: number;
  total: number;
  verdict: string;
}

export interface RollView {
  action: string;
  faces: string;
  bonus: string;
  total: number;
  verdict: string;
  text: string;
  tone: "" | "high" | "low";
}

export type Rng = () => number;

const GENITIVE: Record<string, string> = {
  Сила: "Силы",
  Ловкость: "Ловкости",
  Телосложение: "Телосложения",
  Интеллект: "Интеллекта",
  Мудрость: "Мудрости",
  Харизма: "Харизмы",
  Стойкость: "Стойкости",
  Рефлексы: "Рефлексов",
  Воля: "Воли",
};

const MAX_DICE = 40;
const MAX_SIDES = 100;

function dicePattern(): RegExp {
  return /(\d+)\s*[dкК]\s*(\d+)/gi;
}

export function checkName(ability: string): string {
  return `Проверка ${GENITIVE[ability] ?? ability}`;
}

export function saveName(name: string): string {
  return `Спасбросок ${GENITIVE[name] ?? name}`;
}

export function attackName(weapon: string): string {
  return `Атака: ${weapon}`;
}

export function damageName(weapon: string): string {
  return `Урон: ${weapon}`;
}

/** Пометка к броску к20. Урон её не получает: единица на кости урона — не провал проверки. */
export function naturalVerdict(system: "dnd5e" | "pf2e", edition: string | undefined, kind: "check" | "attack", face: number): string {
  if (face !== 20 && face !== 1) return "";
  if (system === "pf2e") {
    return face === 20
      ? "Натуральная 20: ступень успеха на одну выше."
      : "Натуральная 1: ступень успеха на одну ниже.";
  }
  if (kind === "attack") {
    return face === 20
      ? "Натуральная 20: критическое попадание."
      : "Натуральная 1: автоматический промах.";
  }
  if (edition === "dnd-2014") {
    return face === 20
      ? "Натуральная 20. Сама по себе успех не решает."
      : "Натуральная 1. Сама по себе провал не решает.";
  }
  return face === 20
    ? "Натуральная 20: критический успех."
    : "Натуральная 1: критический провал.";
}

export interface DamageFormula {
  groups: { count: number; sides: number }[];
  modifier: number;
}

/** Первое число после костей — боевой бонус. Подписи вроде «ярость» и «спец.» уже входят в него и второй раз не прибавляются. */
export function parseDamageFormula(formula: string): DamageFormula | null {
  const groups: { count: number; sides: number }[] = [];
  for (const match of formula.matchAll(dicePattern())) {
    const count = Number(match[1]);
    const sides = Number(match[2]);
    if (!Number.isInteger(count) || !Number.isInteger(sides) || count < 1 || sides < 2 || sides > MAX_SIDES) return null;
    groups.push({ count, sides });
  }
  if (groups.length === 0) return null;
  const totalDice = groups.reduce((sum, group) => sum + group.count, 0);
  if (totalDice > MAX_DICE) return null;
  const rest = formula.replace(dicePattern(), " ");
  const bonus = rest.match(/[+\-−]\s*\d+/);
  const modifier = bonus ? Number(bonus[0].replace(/\s/g, "").replace("−", "-")) : 0;
  if (!Number.isFinite(modifier)) return null;
  return { groups, modifier };
}

function faceOf(sides: number, rng: Rng): number {
  const span = Math.max(1, Math.floor(sides));
  const raw = rng();
  const unit = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
  return 1 + Math.min(span - 1, Math.floor(unit * span));
}

export function rollCheck(input: {
  action: string;
  modifier: number;
  system: "dnd5e" | "pf2e";
  edition?: string;
  kind?: "check" | "attack";
  rng?: Rng;
}): SheetRollResult {
  const kind = input.kind ?? "check";
  const rng = input.rng ?? Math.random;
  const face = faceOf(20, rng);
  const modifier = Math.trunc(input.modifier) || 0;
  return {
    action: input.action,
    kind,
    dice: [face],
    kept: face,
    modifier,
    total: face + modifier,
    verdict: naturalVerdict(input.system, input.edition, kind, face),
  };
}

export function rollDamage(input: { action: string; formula: string; rng?: Rng }): SheetRollResult | null {
  const parsed = parseDamageFormula(input.formula);
  if (!parsed) return null;
  const rng = input.rng ?? Math.random;
  const dice: number[] = [];
  for (const group of parsed.groups) {
    for (let index = 0; index < group.count; index += 1) dice.push(faceOf(group.sides, rng));
  }
  const kept = dice.reduce((sum, face) => sum + face, 0);
  return {
    action: input.action,
    kind: "damage",
    dice,
    kept,
    modifier: parsed.modifier,
    total: kept + parsed.modifier,
    verdict: "",
  };
}

function joinFaces(values: number[]): string {
  if (values.length === 2) return `${values[0]} и ${values[1]}`;
  return `${values.slice(0, -1).join(", ")} и ${values[values.length - 1]}`;
}

export function describeRoll(entry: {
  action: string;
  dice: number[];
  modifier: number;
  total: number;
  verdict?: string;
}): RollView {
  const dice = entry.dice ?? [];
  const modifier = entry.modifier || 0;
  const kept = entry.total - modifier;
  const sum = dice.reduce((total, face) => total + face, 0);
  const faces = dice.length === 0
    ? "Кость не выпала"
    : dice.length === 1
      ? `На кости ${dice[0]}`
      : sum !== kept && dice.includes(kept)
        ? `На костях ${joinFaces(dice)}, взяли ${kept}`
        : `На костях ${joinFaces(dice)}`;
  const bonus = modifier === 0 ? "Без бонуса" : `Бонус ${modifier > 0 ? "+" : "−"}${Math.abs(modifier)}`;
  const verdict = (entry.verdict ?? "").trim();
  const text = `${entry.action}. ${faces}. ${bonus}. Итог ${entry.total}.${verdict ? ` ${verdict}` : ""}`;
  const tone = verdict.includes("Натуральная 20") ? "high" : verdict.includes("Натуральная 1") ? "low" : "";
  return { action: entry.action, faces, bonus, total: entry.total, verdict, text, tone };
}

export function rememberRoll(log: RollEntry[] | undefined, entry: RollEntry): RollEntry[] {
  return appendRoll(log, entry).slice(-SHEET_ROLL_LIMIT);
}
