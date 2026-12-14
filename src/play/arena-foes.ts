import { bestiaryCatalog } from "../data/bestiary";
import type { Character } from "../types";
import { damageFormula } from "./training";

export type ArenaEdition = "dnd-2014" | "dnd-2024" | "pf-remaster";
export type ArenaBand = "слабая" | "средняя" | "сильная";
export const FOE_LIMIT = 4;

export interface ArenaFoe {
  id: string;
  name: string;
  kind: string;
  cr: string;
  rank: number;
  band: ArenaBand;
  ac: number;
  hp: number;
  speed: number;
  attack: number;
  damage: string;
  reach: number;
  rangedAttack?: number;
  rangedDamage?: string;
  range?: number;
  strikes: number;
  agile: boolean;
  opportunity: boolean;
  initiative: number;
  saves: Record<string, number>;
  athletics?: number;
  acrobatics?: number;
  portrait: string;
}

const ABILITY: Record<string, string> = { Сил: "str", Лов: "dex", Тел: "con", Инт: "int", Мдр: "wis", Хар: "cha" };
const MULTI: Record<string, number> = { одну: 1, одна: 1, две: 2, два: 2, три: 3, четыре: 4 };

export function arenaEdition(hero: Character): ArenaEdition {
  if (hero.system === "pf2e") return "pf-remaster";
  return hero.rules?.edition === "dnd-2014" ? "dnd-2014" : "dnd-2024";
}

export function arenaBand(rank: number): ArenaBand {
  if (rank < 1) return "слабая";
  if (rank < 3) return "средняя";
  return "сильная";
}

export function challengeLabel(foe: ArenaFoe, edition: ArenaEdition): string {
  if (edition === "pf-remaster") return foe.rank < 0 ? "уровень −1" : `уровень ${foe.rank}`;
  return `опасность ${foe.cr}`;
}

interface Strike { bonus: number; damage: string; reach: number; ranged: boolean; agile: boolean; range?: number }

function abilitiesOf(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const match of text.matchAll(/(Сил|Лов|Тел|Инт|Мдр|Хар)\s+\d+\s+\(([+-]?\d+)\)/g)) out[ABILITY[match[1]]] = Number(match[2]);
  if (Object.keys(out).length >= 6) return out;
  const line = text.match(/Характеристики[^\n]*/)?.[0] ?? "";
  for (const match of line.matchAll(/(Сил|Лов|Тел|Инт|Мдр|Хар)\s+([+-]\d+)/g)) out[ABILITY[match[1]]] = Number(match[2]);
  return out;
}

function skillMod(text: string, label: string): number | undefined {
  const found = text.match(new RegExp(`${label}\\s+([+-]\\d+)`));
  return found ? Number(found[1]) : undefined;
}

function dndStrikes(text: string): Strike[] {
  const out: Strike[] = [];
  const re = /(ближний|дальний)\s+бой(?:,\s*бросок)?\s+\+(\d+)([\s\S]{0,90}?)попадание\s+\d+\s+\(([^)]+)\)/g;
  for (const match of text.matchAll(re)) {
    const damage = match[4].replace(/\s/g, "").match(/\d+d\d+(?:[+-](?:\d+d\d+|\d+))*/)?.[0] ?? "";
    if (!damageFormula(damage)) continue;
    const ranged = match[1] === "дальний";
    const reach = Number(match[3].match(/(?:досягаемость|дистанция)\s+(\d+)/)?.[1] ?? (ranged ? 60 : 5));
    out.push({ bonus: Number(match[2]), damage, reach: ranged ? 0 : reach, ranged, agile: false, range: ranged ? Math.min(reach, 120) : undefined });
  }
  return out;
}

function pfStrikes(text: string): Strike[] {
  const block = text.split("Удары:")[1]?.split("Способности:")[0] ?? "";
  const out: Strike[] = [];
  const re = /(?:^|\n)([^\n+]{0,40}?)\+(\d+),\s*урон\s+(\d+d\d+(?:[+-]\d+)?)([^\n]*)/g;
  for (const match of block.matchAll(re)) {
    const damage = match[3].match(/\d+d\d+(?:[+-](?:\d+d\d+|\d+))*/)?.[0] ?? "";
    if (!damageFormula(damage)) continue;
    const tail = `${match[1]} ${match[4]}`;
    const reachListed = match[4].match(/досягаемость\s+(\d+)/);
    const ranged = !reachListed && /метательн|дальний|дистанц|перезарядк|лук\b|дротик|арбалет|пращ/i.test(tail);
    out.push({
      bonus: Number(match[2]),
      damage,
      reach: ranged ? 0 : Number(reachListed?.[1] ?? 5),
      ranged,
      agile: /быстрое/.test(match[4]),
      range: ranged ? 60 : undefined,
    });
  }
  return out;
}

function portrait(kind: string, rangedOnly: boolean): string {
  if (rangedOnly) return "art/elf-portrait.jpg";
  if (/звер|растен|дракон|нежить|исчад|аберр|слиз|чудовищ/.test(kind)) return "art/goblin-portrait.jpg";
  if (/небож|фей/.test(kind)) return "art/elf-portrait.jpg";
  if (/конструкт|элементал/.test(kind)) return "art/dwarf-portrait.jpg";
  return "art/orc-portrait.jpg";
}

function parseFoe(edition: ArenaEdition, row: ReturnType<typeof bestiaryCatalog>[number]): ArenaFoe | null {
  if (/[A-Za-z]/.test(row.name) || /[A-Za-z]/.test(row.kind) || row.name.length < 2 || row.name.length > 36) return null;
  if (/долл|соулбоунд|браве|гентле/i.test(row.name)) return null;
  const rank = row.level;
  if (edition === "pf-remaster" ? rank < -1 || rank > 5 : rank < 0.124 || rank > 5) return null;
  const speed = Number(row.text.match(/Скорость\s+(\d+)\s+фут/)?.[1] ?? 0);
  if (speed < 15 || speed > 80) return null;
  const abilities = abilitiesOf(row.text);
  if (abilities.dex == null || abilities.str == null) return null;
  const strikes = edition === "pf-remaster" ? pfStrikes(row.text) : dndStrikes(row.text);
  const melee = strikes.find(item => !item.ranged);
  const ranged = strikes.find(item => item.ranged);
  const main = melee ?? ranged;
  if (!main || row.ac < 8 || row.hp < 1) return null;
  const saves: Record<string, number> = { ...abilities };
  const saveLine = row.text.match(/Спасброски:\s*([^\n]+)/)?.[1] ?? "";
  for (const match of saveLine.matchAll(/(Сил|Лов|Тел|Инт|Мдр|Хар)\s+([+-]\d+)/g)) saves[ABILITY[match[1]]] = Number(match[2]);
  if (edition === "pf-remaster") {
    const fort = row.text.match(/Стойкость\s+([+-]\d+)/);
    const reflex = row.text.match(/Рефлекс\s+([+-]\d+)/);
    const will = row.text.match(/Воля\s+([+-]\d+)/);
    if (!fort || !reflex || !will) return null;
    saves.fort = Number(fort[1]);
    saves.ref = Number(reflex[1]);
    saves.will = Number(will[1]);
  }
  const multi = row.text.match(/Несколько атак:\s*(одну|одна|две|два|три|четыре|\d+)/i);
  const listed = multi ? MULTI[multi[1].toLowerCase()] ?? Number(multi[1]) : 1;
  let initiative = abilities.dex ?? 0;
  if (edition === "pf-remaster") {
    const perception = row.text.match(/Восприятие\s+([+-]\d+)/);
    if (perception) initiative = Number(perception[1]);
  } else {
    const listedInit = row.text.match(/Инициатива:\s*([+-]\d+)/);
    if (listedInit) initiative = Number(listedInit[1]);
  }
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    cr: row.cr,
    rank,
    band: arenaBand(rank),
    ac: row.ac,
    hp: row.hp,
    speed,
    attack: main.bonus,
    damage: main.damage,
    reach: melee?.reach ?? 0,
    rangedAttack: ranged?.bonus,
    rangedDamage: ranged?.damage,
    range: ranged?.range,
    strikes: edition === "pf-remaster" ? 1 : Math.min(3, Math.max(1, listed || 1)),
    agile: Boolean(melee?.agile),
    opportunity: edition === "pf-remaster" ? /Ответный удар/.test(row.text) : Boolean(melee),
    initiative,
    saves,
    athletics: skillMod(row.text, "Атлетика") ?? abilities.str,
    acrobatics: skillMod(row.text, "Акробатика") ?? abilities.dex,
    portrait: portrait(row.kind, !melee),
  };
}

const HIGHLIGHT = /^(wolf|goblin|skeleton|zombie|ogre|troll|orc|bugbear|ghoul|basilisk|mummy|unicorn|harpy|worg|kobold|knight|veteran|dryad|werewolf|ankylosaurus|hill-giant|ettin|gargoyle|pegasus|hell-hound|nightmare|owlbear|giant-spider|animated-armor|flesh-golem|rust-monster|bandit|cultist|scout|goblin-warrior|kobold-warrior|giant-rat|brown-bear|dire-wolf)(-|$)/;

function curate(rows: ArenaFoe[]): ArenaFoe[] {
  const picked: ArenaFoe[] = [];
  const seen = new Set<string>();
  const ordered = [...rows].sort((a, b) => Number(HIGHLIGHT.test(b.id)) - Number(HIGHLIGHT.test(a.id)) || a.rank - b.rank || a.name.localeCompare(b.name, "ru"));
  for (const row of ordered) {
    if (seen.has(row.name)) continue;
    const sameKind = picked.filter(item => item.kind === row.kind);
    if (sameKind.filter(item => item.band === row.band).length >= 3 || sameKind.length >= 8) continue;
    seen.add(row.name);
    picked.push(row);
  }
  return picked.sort((a, b) => a.rank - b.rank || a.kind.localeCompare(b.kind, "ru") || a.name.localeCompare(b.name, "ru"));
}

const cache = new Map<ArenaEdition, ArenaFoe[]>();

export function arenaRoster(edition: ArenaEdition): ArenaFoe[] {
  const hit = cache.get(edition);
  if (hit) return hit;
  const rows = curate(bestiaryCatalog().flatMap(row => row.edition === edition ? [parseFoe(edition, row)].filter((foe): foe is ArenaFoe => foe != null) : []));
  cache.set(edition, rows);
  return rows;
}
