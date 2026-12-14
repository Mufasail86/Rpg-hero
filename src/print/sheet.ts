import { isDevotionSpell } from "../data/champion-devotion";
import { rulesOf } from "../data/editions";
import { ANCESTRIES, SKILLS as PF_SKILLS } from "../data/pf2e";
import { SKILLS as DND_SKILLS } from "../data/dnd5e";
import { VERSATILE } from "../data/versatile";
import { sheetDnd } from "../dnd/build";
import { choiceCaption, derive, effectsFrom } from "../pf2e/build";
import { conditionList } from "../create";
import { formatCoins } from "../play/wallet";
import { armorClass, initiativeOf, proficiencyBonus, saveMod, skillRows, speedOf } from "../rules";
import {
  ABILITIES,
  ABILITY_NAME,
  type Character,
  type SpellInst,
  fmt,
  mod,
} from "../types";
import { portraitSrc } from "../ui/art";

export interface PrintPair {
  label: string;
  value: string;
}

export interface PrintAbility {
  name: string;
  bonus: string;
  score: string;
}

export interface PrintCheck {
  name: string;
  bonus: string;
  note: string;
}

export interface PrintAttack {
  name: string;
  bonus: string;
  damage: string;
  note: string;
}

export interface PrintGroup {
  label: string;
  names: string;
}

export interface PrintMagic {
  summary: string;
  groups: PrintGroup[];
}

export interface PrintSheetModel {
  name: string;
  player: string;
  game: string;
  level: string;
  identity: PrintPair[];
  abilities: PrintAbility[];
  vitals: PrintPair[];
  saves: PrintCheck[];
  skills: PrintCheck[];
  attacks: PrintAttack[];
  magic: PrintMagic;
  feats: string;
  gear: string[];
  notes: string;
  portrait: string | null;
}

/** Просит браузер открыть окно печати. Там же можно сохранить лист как PDF. */
export function printHeroSheet() {
  window.print?.();
}

export function gameTitle(character: Character): string {
  const edition = rulesOf(character).edition;
  if (edition === "dnd-2014") return "Подземелья и драконы, правила 2014 года";
  if (edition === "dnd-2024") return "Подземелья и драконы, правила 2024 года";
  if (edition === "pf-legacy") return "Следопыт, до ремастера";
  return "Следопыт, ремастер";
}

export function buildPrintSheet(character: Character): PrintSheetModel {
  const derived = character.system === "pf2e" && character.progress
    ? derive({
      progress: character.progress,
      items: character.items,
      conditions: character.conditionValues,
      level: character.level,
      toggles: character.progress.toggles,
      shieldRaised: character.shieldRaised,
      customEffects: effectsFrom(character),
    })
    : null;
  const dnd = sheetDnd(character);

  return {
    name: character.name.trim() || "Без имени",
    player: character.player?.trim() || "не записан",
    game: gameTitle(character),
    level: String(character.level || 1),
    identity: identityOf(character),
    abilities: abilitiesOf(character, derived, dnd),
    vitals: vitalsOf(character, derived, dnd),
    saves: savesOf(character, derived, dnd),
    skills: skillsOf(character, derived, dnd),
    attacks: attacksOf(character, derived, dnd),
    magic: magicOf(character, derived, dnd),
    feats: featsOf(character, derived),
    gear: gearOf(character),
    notes: character.notes.trim(),
    portrait: character.photo || portraitSrc(character.ancestryId, character.classId),
  };
}

/** Весь текст, который виден на бумаге. Адрес картинки сюда не входит. */
export function printText(sheet: PrintSheetModel): string {
  return [
    sheet.name,
    sheet.player,
    sheet.game,
    sheet.level,
    ...sheet.identity.flatMap((row) => [row.label, row.value]),
    ...sheet.abilities.flatMap((row) => [row.name, row.bonus, row.score]),
    ...sheet.vitals.flatMap((row) => [row.label, row.value]),
    ...sheet.saves.flatMap((row) => [row.name, row.bonus, row.note]),
    ...sheet.skills.flatMap((row) => [row.name, row.bonus, row.note]),
    ...sheet.attacks.flatMap((row) => [row.name, row.bonus, row.damage, row.note]),
    sheet.magic.summary,
    ...sheet.magic.groups.flatMap((row) => [row.label, row.names]),
    sheet.feats,
    ...sheet.gear,
    sheet.notes,
  ].filter(Boolean).join("\n");
}

function identityOf(character: Character): PrintPair[] {
  const pf = character.system === "pf2e";
  const species = [character.ancestryName, character.size].filter(Boolean).join(", ");
  const rows: PrintPair[] = [
    { label: pf ? "Народ" : "Вид", value: species || "не записан" },
  ];
  const heritage = heritageOf(character);
  if (heritage) rows.push({ label: "Наследие", value: heritage });
  rows.push({ label: "Происхождение", value: character.backgroundName || "не записано" });
  rows.push({ label: "Класс", value: character.className || "не записан" });
  if (!pf || character.subclassName.trim()) {
    rows.push({ label: "Подкласс", value: character.subclassName.trim() || "ещё не выбран" });
  }
  rows.push({ label: "Языки", value: character.languages.trim() || "не записаны" });
  if (character.senses.trim()) rows.push({ label: "Чувства", value: character.senses.trim() });
  if (character.resistances?.trim()) rows.push({ label: "Сопротивления", value: character.resistances.trim() });
  const conditions = conditionText(character);
  if (conditions) rows.push({ label: "Состояния", value: conditions });
  return rows;
}

function heritageOf(character: Character): string {
  if (character.system !== "pf2e") return "";
  const ancestry = ANCESTRIES.find((item) => item.id === character.ancestryId);
  const heritage = ancestry?.heritages.find((item) => item.id === character.progress?.heritageId)?.name ?? "";
  const versatileId = character.versatileHeritageId || character.progress?.versatileHeritageId || "";
  const versatile = VERSATILE.find((item) => item.id === versatileId)?.name ?? "";
  return [heritage, versatile].filter(Boolean).join(", ");
}

function abilitiesOf(
  character: Character,
  derived: ReturnType<typeof derive> | null,
  dnd: ReturnType<typeof sheetDnd>,
): PrintAbility[] {
  return ABILITIES.map((ability) => {
    const row = derived?.abilities[ability] ?? dnd?.abilities[ability];
    const score = row?.score ?? character.abilities[ability];
    const bonus = "mod" in (row ?? {}) ? (row as { mod: number }).mod : mod(score);
    return { name: ABILITY_NAME[ability], bonus: fmt(bonus), score: String(score) };
  });
}

function vitalsOf(
  character: Character,
  derived: ReturnType<typeof derive> | null,
  dnd: ReturnType<typeof sheetDnd>,
): PrintPair[] {
  const maxHp = derived?.hp.value ?? dnd?.hp.value ?? character.hpCurrent;
  const hp = character.hpTemp > 0
    ? `${character.hpCurrent} из ${maxHp}, временные ${character.hpTemp}`
    : `${character.hpCurrent} из ${maxHp}`;
  const ac = derived?.ac.value ?? dnd?.ac.value ?? armorClass(character).value;
  const speed = derived?.speed.value ?? dnd?.speed.value ?? speedOf(character).value;
  const rows: PrintPair[] = [
    { label: "Класс брони", value: character.shieldRaised ? `${ac}, щит поднят` : String(ac) },
    { label: "Хиты", value: hp },
    { label: "Скорость", value: `${speed} футов` },
  ];
  if (derived) {
    rows.push({ label: "Инициатива", value: fmt(derived.initiative.value) });
    rows.push({
      label: "Восприятие",
      value: withNote(fmt(derived.perception.value), rankNote(derived.perception.rank)),
    });
    if (derived.classDc) rows.push({ label: "Сложность класса", value: String(derived.classDc.value) });
  } else {
    const initiative = dnd?.initiative.value ?? initiativeOf(character).value;
    rows.push({ label: "Инициатива", value: fmt(initiative) });
    rows.push({ label: "Бонус мастерства", value: fmt(dnd?.pb ?? proficiencyBonus(character.level)) });
    const perception = dnd?.skills.perception?.value ?? skillRows(character).find((skill) => skill.id === "perception")?.mod;
    if (perception != null) rows.push({ label: "Пассивная внимательность", value: String(10 + perception) });
  }
  for (const resource of character.resources) {
    const name = showName(resource.name);
    if (!name) continue;
    rows.push({ label: name, value: `${resource.current} из ${resource.max}` });
  }
  return rows;
}

function savesOf(
  character: Character,
  derived: ReturnType<typeof derive> | null,
  dnd: ReturnType<typeof sheetDnd>,
): PrintCheck[] {
  if (derived) {
    const names = { fort: "Стойкость", ref: "Рефлексы", will: "Воля" } as const;
    return (Object.keys(names) as (keyof typeof names)[]).map((key) => ({
      name: names[key],
      bonus: fmt(derived.saves[key].value),
      note: rankNote(derived.saves[key].rank),
    }));
  }
  return ABILITIES.map((ability) => {
    const save = dnd?.saves[ability];
    const value = save?.value ?? saveMod(character, ability, ability);
    const rank = character.saves[ability] ?? "";
    const note = rank === "expertise" ? "экспертиза" : save?.proficient || rank === "proficient" ? "владеет" : "";
    return { name: ABILITY_NAME[ability], bonus: fmt(value), note };
  });
}

function skillsOf(
  character: Character,
  derived: ReturnType<typeof derive> | null,
  dnd: ReturnType<typeof sheetDnd>,
): PrintCheck[] {
  if (derived) {
    const known = new Set(PF_SKILLS.map((skill) => skill.id));
    const extra = Object.keys(derived.skills).filter((id) => !known.has(id));
    return [...PF_SKILLS.map((skill) => skill.id), ...extra].map((id) => {
      const row = derived.skills[id];
      const named = PF_SKILLS.find((skill) => skill.id === id)?.name;
      return {
        name: skillTitle(id, row?.formula ?? "", named),
        bonus: fmt(row?.value ?? 0),
        note: rankNote(row?.rank ?? "untrained"),
      };
    });
  }
  if (dnd) {
    return DND_SKILLS.map((skill) => {
      const row = dnd.skills[skill.id];
      return {
        name: skill.name,
        bonus: fmt(row?.value ?? 0),
        note: rankNote(row?.rank ?? "untrained"),
      };
    });
  }
  return skillRows(character).map((skill) => ({
    name: skill.name,
    bonus: fmt(skill.mod),
    note: rankNote(skill.rank),
  }));
}

function attacksOf(
  character: Character,
  derived: ReturnType<typeof derive> | null,
  dnd: ReturnType<typeof sheetDnd>,
): PrintAttack[] {
  const rows = derived?.attacks ?? dnd?.attacks ?? character.items.filter((item) => item.kind === "weapon").map((item) => ({
    name: item.name,
    attack: { value: 0 },
    damage: item.weapon?.damage ?? "",
    traits: item.weapon?.traits ?? "",
    equipped: item.equipped,
  }));
  return rows.map((row) => ({
    name: showName(row.name) ?? "Оружие",
    bonus: fmt(row.attack.value),
    damage: paperDice(row.damage) || "урон не записан",
    note: [cleanTrait(row.traits), row.equipped ? "" : "не в руках"].filter(Boolean).join(", "),
  }));
}

function magicOf(
  character: Character,
  derived: ReturnType<typeof derive> | null,
  dnd: ReturnType<typeof sheetDnd>,
): PrintMagic {
  const attack = spellAttack(character, derived, dnd);
  const groups = spellGroups(character);
  const parts: string[] = [];
  if (attack) parts.push(`Атака ${fmt(attack.attack)}, сложность ${attack.dc}`);
  const slots = slotText(character, dnd);
  if (slots) parts.push(`Ячейки: ${slots}`);
  if (character.focus && character.focus.max > 0) {
    parts.push(`Очки фокуса: ${character.focus.current} из ${character.focus.max}`);
  }
  if (!parts.length && !groups.length) return { summary: "Заклинаний нет", groups: [] };
  return { summary: parts.join(". "), groups };
}

function spellAttack(
  character: Character,
  derived: ReturnType<typeof derive> | null,
  dnd: ReturnType<typeof sheetDnd>,
): { attack: number; dc: number } | null {
  if (derived?.spell) return { attack: derived.spell.value - 10, dc: derived.spell.value };
  if (dnd && character.spellcasting) {
    const ability = dnd.abilities[character.spellcasting.ability].mod;
    return { attack: dnd.pb + ability, dc: 8 + dnd.pb + ability };
  }
  return null;
}

function slotText(character: Character, dnd: ReturnType<typeof sheetDnd>): string {
  const live = character.slots.filter((slot) => slot.max > 0);
  if (live.length) {
    return live.map((slot) => slot.rank <= 0 ? `заговоры ${slot.max}` : `${slot.rank} круг: ${Math.max(0, slot.max - slot.used)} из ${slot.max}`).join(", ");
  }
  const table = (dnd?.slots ?? []).filter((slot) => slot.max > 0);
  if (!table.length) return "";
  return table.map((slot) => slot.rank <= 0 ? `заговоры ${slot.max}` : `${slot.rank} круг: ${slot.max}`).join(", ");
}

function spellGroups(character: Character): PrintGroup[] {
  const devotion = character.spells.filter((spell) => isDevotionSpell(spell.id));
  const cantrips = character.spells.filter((spell) => spell.level <= 0 && !isDevotionSpell(spell.id));
  const leveled = character.spells.filter((spell) => spell.level > 0 && !isDevotionSpell(spell.id));
  const prepared = new Set([...character.preparedIds, ...character.bonusSpellIds]);
  const kind = character.spellcasting?.kind;
  const prepares = kind === "prepared" || kind === "book";
  const groups: PrintGroup[] = [];
  pushGroup(groups, "Заговоры", cantrips.map(spellLabel));
  if (prepares) {
    pushGroup(groups, "Подготовлено", leveled.filter((spell) => prepared.has(spell.id)).map(spellLabel));
    pushGroup(groups, "В книге", leveled.filter((spell) => !prepared.has(spell.id)).map(spellLabel));
  } else {
    pushGroup(groups, "Известно", leveled.map(spellLabel));
  }
  pushGroup(groups, "Фокус", devotion.map(spellLabel));
  return groups;
}

function spellLabel(spell: SpellInst): string {
  const name = showName(spell.name) ?? "Заклинание";
  return spell.level > 0 ? `${name}, ${spell.level} круг` : name;
}

function pushGroup(groups: PrintGroup[], label: string, names: string[]) {
  const list = names.filter(Boolean);
  if (list.length) groups.push({ label, names: list.join("; ") });
}

function featsOf(character: Character, derived: ReturnType<typeof derive> | null): string {
  const names: string[] = [];
  const add = (raw: string) => {
    const text = showName(raw);
    if (!text) return;
    const index = names.findIndex((item) => text.startsWith(`${item} (`) || item.startsWith(`${text} (`));
    if (index >= 0) {
      if (text.length > names[index].length) names[index] = text;
      return;
    }
    if (names.some((item) => item.toLocaleLowerCase("ru") === text.toLocaleLowerCase("ru"))) return;
    names.push(text);
  };
  if (character.progress) {
    for (const choice of character.progress.choices) {
      if (choice.level > character.level) continue;
      if (!choice.source.endsWith("-feat") && choice.source !== "free-archetype") continue;
      add(choiceCaption(choice));
    }
  }
  for (const feature of character.features) add(feature.name);
  for (const feat of character.feats) add(feat.name);
  for (const feat of derived?.feats ?? []) add(feat.name);
  for (const action of derived?.actions ?? []) {
    if (action.id === "strike") continue;
    add(action.name);
  }
  return names.length ? names.join(", ") : "Пока не выбраны";
}

function gearOf(character: Character): string[] {
  const lines = character.items.flatMap((item) => {
    const name = showName(item.name);
    if (!name) return [];
    const qty = item.qty > 1 ? `, ${item.qty} шт.` : "";
    const where = item.equipped
      ? item.kind === "weapon" ? "в руках" : item.kind === "armor" ? "надето" : item.kind === "shield" ? "при себе" : "с собой"
      : "";
    return [where ? `${name}${qty} (${where})` : `${name}${qty}`];
  });
  const coins = formatCoins(character.coins);
  if (coins !== "0 мм") lines.push(`Монеты: ${coins}`);
  return lines.length ? lines : ["Сумка пуста"];
}

function conditionText(character: Character): string {
  const names = new Map(conditionList(character.system).map((item) => [item.id, item.name]));
  const valued = Object.entries(character.conditionValues)
    .filter(([, value]) => value > 0)
    .map(([id, value]) => names.get(id) ? `${names.get(id)} ${value}` : "")
    .filter(Boolean);
  const flags = character.conditions
    .filter((id) => (character.conditionValues[id] ?? 0) <= 0)
    .map((id) => names.get(id) ?? "")
    .filter(Boolean);
  return [...valued, ...flags].join(", ");
}

function skillTitle(id: string, formula: string, named?: string): string {
  if (named && showName(named)) return named;
  const head = (formula.split(" = ")[0] ?? "").replace(/\s[+\u2212-]?\d+$/, "").trim();
  if (showName(head) && !/[A-Za-z]/.test(head)) return head;
  if (id.startsWith("lore:")) return "знание";
  return "навык";
}

function rankNote(rank: string): string {
  if (rank === "trained") return "обучен";
  if (rank === "expert") return "эксперт";
  if (rank === "master") return "мастер";
  if (rank === "legendary") return "легенда";
  if (rank === "proficient") return "владеет";
  if (rank === "expertise") return "экспертиза";
  return "";
}

function withNote(value: string, note: string): string {
  return note ? `${value}, ${note}` : value;
}

function paperDice(text: string): string {
  return text.replace(/(\d)d(?=\d)/gi, "$1к").replace(/([^\s])([+\u2212-]\d+)/g, "$1 $2").trim();
}

function cleanTrait(traits: string): string {
  const text = paperDice(traits);
  if (!text || /[A-Za-z]/.test(text)) return "";
  return text;
}

function showName(name: string): string | null {
  const text = name.trim();
  if (!text || /^[a-z0-9:_-]+$/i.test(text)) return null;
  return text;
}
