import { featuresAt, CARDS } from "./data/cards";
import { adviceForOptions, levelAdvice } from "./data/build-advice";
import { SUBCLASS_LEVEL_2014, class2014 } from "./data/dnd2014";
import {
  CLASSES,
  EPIC_BOONS,
  GENERAL_FEATS,
  ITEMS,
  ORIGIN_FEATS,
  SKILLS,
  STYLE_FEATS,
} from "./data/dnd5e";
import { rulesOf } from "./data/editions";
import { CLASSES as PF_CLASSES, RANK_NAME, SKILLS as PF_SKILLS, SPELLS as PF_SPELLS, TRADITION_NAME } from "./data/pf2e";
import srd2014 from "./data/generated/srd-2014.json";
import srd2024 from "./data/generated/srd-2024.json";
import { describeDndChoice, KNOWN_SUBCLASSES, proficiencyBonus, sheetDnd, slotsForProgress as dndSlots, snapshotDnd } from "./dnd/build";
import { choiceCaption, derive, optionsForSlot, slotsForProgress as pfSlots, snapshot } from "./pf2e/build";
import { hpMax, refreshSlots } from "./rules";
import {
  ABILITIES,
  ABILITY_NAME,
  type Ability,
  type BuildChoice,
  type Character,
  type FeatInst,
  type FeatureInst,
  type SpellInst,
  fmt,
  mod,
  uid,
} from "./types";

export interface GainLine {
  title: string;
  detail: string;
}

export interface ChoiceOption {
  id: string;
  name: string;
  detail: string;
  rank?: number;
}

export interface LevelChoice {
  id: string;
  title: string;
  hint: string;
  count: number;
  repeat: boolean;
  options: ChoiceOption[];
  suggestions: { id: string; name: string; reason: string }[];
  /** Можно вписать название, которого нет в открытом списке. */
  manual: boolean;
  /** Круг для названия, вписанного руками. */
  manualRank?: number;
  kind: "slot" | "boosts" | "subclass" | "spell";
  source?: string;
  /** Идентификаторы слотов истории, которые закроет этот шаг. Для повышений их несколько. */
  slotIds?: string[];
}

export interface LevelPlan {
  next: number;
  blocked: string | null;
  intro: string;
  gains: GainLine[];
  choices: LevelChoice[];
  /** Кость хитов есть только у героев «Подземелий». */
  hp: { die: number; averageFace: number; con: number; averageGain: number } | null;
}

export interface LevelAnswers {
  hpMode: "average" | "roll";
  hpRoll: number;
  picks: Record<string, string[]>;
}

interface PackedSpell {
  id: string;
  name: string;
  category: string;
  rank: number | null;
  short?: string;
  text: string;
}

const CLASS_LIST: Record<string, string> = {
  bard: "бард",
  cleric: "жрец",
  druid: "друид",
  paladin: "паладин",
  ranger: "следопыт",
  sorcerer: "чародей",
  warlock: "колдун",
  wizard: "волшебник",
};

const SOURCE_RU: Record<string, string> = {
  "class-feat": "Черта класса",
  "skill-feat": "Черта навыка",
  "general-feat": "Общая черта",
  "ancestry-feat": "Черта народа",
  "skill-increase": "Повышение навыка",
  "free-boost": "Повышение характеристики",
  "free-archetype": "Свободный архетип",
  "weapon-group": "Группа оружия",
  mastery: "Мастерство оружия",
  style: "Боевой стиль",
  asi: "Характеристики",
  epic: "Эпический дар",
  feat: "Черта",
  skill: "Навык",
  expertise: "Экспертиза",
};

const HINTS: Record<string, string> = {
  "class-feat": "Одно умение класса. Берите то, чем будете пользоваться почти каждый бой.",
  "skill-feat": "Умение для навыка: в бою или между боями.",
  "general-feat": "Общее умение. Оно не обязано быть приёмом класса.",
  "ancestry-feat": "Умение народа. Смотрите, чтобы вам хватало ступени и уровня.",
  "skill-increase": "Один навык становится умелее на одну ступень.",
  "free-archetype": "Дополнительный путь. Он есть, только если стол так договорился.",
  "weapon-group": "Группа оружия, в которой вы особенно сильны.",
  mastery: "Ещё один вид оружия. Его свойством можно пользоваться в бою.",
  style: "Боевой стиль. Он меняет удары или защиту.",
  asi: "Прибавка к характеристикам или черта из открытого списка.",
  epic: "Эпический дар. К нему ещё +1 к выбранной характеристике.",
  spell: "Заклинание из открытого списка. Если нужного имени нет, напишите его сами.",
  subclass: "Подкласс из открытого справочника. Другое имя можно вписать, но его особые числа лист не выдумает.",
};

function editionOf(character: Character): "dnd-2014" | "dnd-2024" | "pf-remaster" | "pf-legacy" {
  const edition = character.dnd?.edition ?? rulesOf(character).edition;
  if (edition === "dnd-2014" || edition === "dnd-2024" || edition === "pf-legacy") return edition;
  return "pf-remaster";
}

function readable(text: string): string {
  const cleaned = text.replace(/(\d)d(\d+)/gi, "$1к$2").replace(/\s+/g, " ").trim();
  if (/[A-Za-z]{4,}/.test(cleaned)) return "";
  return cleaned;
}

function visibleName(name: string): boolean {
  const clean = name.trim();
  return clean.length > 0 && !/[A-Za-z]{3,}/.test(clean);
}

function mentionsLevel(sentence: string, level: number): boolean {
  return new RegExp(`на\\s+${level}(?:-м|-й|-го)?|${level}(?:-м|-й)\\s+уров`, "i").test(sentence);
}

function sentencesAt(text: string, level: number): string[] {
  return text
    .split(/(?<=\.)\s+/)
    .map((sentence) => readable(sentence))
    .filter((sentence) => sentence.length > 0 && mentionsLevel(sentence, level));
}

function listsOf(text: string): string[] {
  const match = text.match(/Списки: ([^.]+)/);
  return match ? match[1].split(",").map((part) => part.trim().toLowerCase()) : [];
}

function slotPhrase(slots: { rank: number; max: number; note?: string }[]): string {
  const rows = slots.filter((slot) => slot.rank > 0 && slot.max > 0);
  if (!rows.length) return "ячеек ещё нет";
  return rows.map((slot) => `${slot.rank} круг × ${slot.max}${slot.note ? `, ${slot.note}` : ""}`).join("; ");
}

function choiceLine(source: string, name: string): string {
  const title = SOURCE_RU[source] ?? "Выбор";
  if (!name || name === "выбор" || /[A-Za-z]{3,}/.test(name)) return `${title}: записано своими словами.`;
  return `${title}: ${name}.`;
}

function displayedHp(character: Character): number {
  if (character.system === "pf2e") return hpMax(character);
  return sheetDnd(character)?.hp.value ?? hpMax(character);
}

export function planLevelUp(character: Character): LevelPlan {
  if (character.level >= 20) {
    return { next: 20, blocked: "Дальше 20-го уровня лист не ведёт.", intro: "", gains: [], choices: [], hp: null };
  }
  const next = character.level + 1;
  const gains: GainLine[] = [];
  const choices: LevelChoice[] = [];
  const edition = editionOf(character);

  if (character.system === "pf2e") {
    const con = mod(character.abilities.con);
    const per = Math.max(1, (character.classHp || 8) + con);
    gains.push({
      title: "Хиты",
      detail: `За уровень прибавляется ${per}: хиты класса и Телосложение ${fmt(con)}. Если на этом уровне вырастет Телосложение, подрастут и прежние уровни.`,
    });
  } else {
    const face = Math.floor(character.hitDie / 2) + 1;
    const con = mod(character.abilities.con);
    gains.push({
      title: "Хиты",
      detail: `Кость к${character.hitDie}. Среднее — ${face}. К кости прибавляется Телосложение ${fmt(con)}, и меньше 1 хита уровень не даёт.`,
    });
  }

  if (character.system === "dnd5e") {
    const now = sheetDnd(character);
    const later = sheetDnd({ ...character, level: next }, next);
    if (now && later) {
      if (later.pb > now.pb) gains.push({ title: "Бонус мастерства", detail: `Было +${now.pb}, станет +${later.pb}. Он прибавляется к владению оружием, спасброскам и навыкам.` });
      if (later.attacksPerAction > now.attacksPerAction) {
        gains.push({ title: "Дополнительная атака", detail: `За одно действие можно атаковать ${later.attacksPerAction} раза, а не ${now.attacksPerAction}.` });
      }
      for (const resource of later.resources) {
        const old = now.resources.find((row) => row.id === resource.id);
        const info = readable(resource.info);
        if (!old) gains.push({ title: resource.name, detail: info || "Новое классовое умение. Число использований лист уже знает." });
        else if (resource.max !== old.max) gains.push({ title: resource.name, detail: `Использований было ${old.max}, станет ${resource.max}. ${info}`.trim() });
      }
    }
    const card = edition === "dnd-2014" ? class2014(character.classId) : CLASSES.find((item) => item.id === character.classId);
    for (const feature of card?.features ?? []) {
      const lines = sentencesAt(feature.info, next);
      if (lines.length) gains.push({ title: feature.name, detail: lines.join(" ") });
    }
    const subclassText = card?.subclass.info ?? "";
    if (character.subclassName && sentencesAt(subclassText, next).length) {
      gains.push({ title: character.subclassName, detail: sentencesAt(subclassText, next).join(" ") });
    }
    pushDndChoices(character, next, edition, choices);
  } else {
    pushPfGains(character, next, gains);
    pushPfChoices(character, next, choices);
  }
  const slots = spellGain(character, next);
  if (slots) gains.push(slots);
  pushSpellChoices(character, next, choices);

  const seen = new Set<string>();
  const unique = gains.filter((gain) => {
    const key = `${gain.title}:${gain.detail}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const hp = character.system === "dnd5e"
    ? {
      die: character.hitDie,
      averageFace: Math.floor(character.hitDie / 2) + 1,
      con: mod(character.abilities.con),
      averageGain: Math.max(1, Math.floor(character.hitDie / 2) + 1 + mod(character.abilities.con)),
    }
    : null;

  const xp = character.system === "pf2e"
    ? character.xp >= 1000
      ? "Опыта хватает: при записи спишется 1000."
      : "Опыта меньше 1000. Уровень всё равно можно записать: многие столы повышают без счёта опыта."
    : "Опыт остаётся как есть. В открытой таблице это общий порог, его не списывают.";

  return {
    next,
    blocked: null,
    intro: `С ${character.level} на ${next} уровень. ${xp}`,
    gains: unique,
    choices,
    hp,
  };
}

function pushDndChoices(character: Character, next: number, edition: "dnd-2014" | "dnd-2024" | "pf-remaster" | "pf-legacy", choices: LevelChoice[]) {
  const progress = character.dnd;
  const subclassAt = edition === "dnd-2014" ? SUBCLASS_LEVEL_2014[character.classId] ?? 3 : 3;
  const hasSubclass = Boolean(character.subclassName || progress?.subclassId);
  if (next === subclassAt && !hasSubclass) {
    const card = edition === "dnd-2014" ? class2014(character.classId) : CLASSES.find((item) => item.id === character.classId);
    const known = KNOWN_SUBCLASSES.find((row) => row.classId === character.classId);
    const name = card?.subclass.name ?? known?.name ?? "";
    const detail = readable(card?.subclass.info ?? "");
    const options = name && visibleName(name) && known
      ? [{ id: known.id, name, detail: detail || "Этот подкласс есть в открытом справочнике." }]
      : [];
    choices.push({
      id: "subclass",
      title: "Подкласс",
      hint: options.length
        ? "В открытом справочнике для этого класса назван один подкласс. Другое имя можно вписать, но его особые числа лист не посчитает."
        : "В открытом справочнике нет готового подкласса. Напишите название своими словами.",
      count: 1,
      repeat: false,
      options,
      suggestions: [],
      manual: true,
      kind: "subclass",
    });
  }
  if (!progress) return;
  const fresh = dndSlots(progress, next).filter((slot) => slot.level === next);
  for (const slot of fresh) {
    const legacyAsi = edition === "dnd-2014" && slot.source === "asi";
    const options = dndOptions(slot.source, character, edition).filter((option) => visibleName(option.name));
    choices.push({
      id: slot.id,
      title: slot.label,
      hint: legacyAsi ? "Одна характеристика +2 или две характеристики +1. Выше 20 поднять нельзя. Готового списка черт в этом открытом справочнике нет." : HINTS[slot.source] ?? "Выберите один вариант.",
      count: 1,
      repeat: false,
      options,
      suggestions: suggest(character, next, options),
      manual: !legacyAsi && (options.length === 0 || slot.source === "asi" || slot.source === "epic"),
      kind: "slot",
      source: slot.source,
      slotIds: [slot.id],
    });
  }
}

function dndOptions(source: string, character: Character, edition: string): ChoiceOption[] {
  if (source === "skill" || source === "expertise") {
    const known = source === "expertise"
      ? SKILLS.filter((skill) => character.skillRanks[skill.id] === "proficient" || character.skillRanks[skill.id] === "expertise")
      : SKILLS;
    return (known.length ? known : SKILLS).map((skill) => ({ id: skill.id, name: skill.name, detail: readable(skill.info) }));
  }
  if (source === "style") {
    return [
      ...STYLE_FEATS.map((feat) => ({ id: feat.id, name: feat.name, detail: readable(feat.info) })),
      { id: "dueling", name: "Дуэль", detail: "Когда в одной руке одно оружие ближнего боя, к урону +2." },
      { id: "protection", name: "Защита", detail: "Чужую атаку по союзнику рядом можно помешать щитом." },
    ];
  }
  if (source === "mastery") {
    return ITEMS.filter((item) => item.kind === "weapon").map((item) => ({
      id: item.id,
      name: item.name,
      detail: readable(item.weapon?.mastery ? `${item.info} Свойство уже записано у этого оружия.` : item.info),
    }));
  }
  if (source === "epic") {
    return EPIC_BOONS.flatMap((boon) => {
      if (boon.id === "spell-recall" && !character.spellcasting) return [];
      const abilities: Ability[] = boon.id === "irresistible-offense" ? ["str", "dex"] : boon.id === "spell-recall" ? ["int", "wis", "cha"] : ABILITIES;
      return abilities.map((ability) => ({
        id: `boon:${boon.id}|${ability}`,
        name: `${boon.name}: +1 к ${ABILITY_NAME[ability]}`,
        detail: readable(boon.info),
      }));
    });
  }
  if (source === "asi" || source === "feat") {
    const list: ChoiceOption[] = [];
    if (source === "asi") {
      for (const ability of ABILITIES) list.push({ id: `${ability}+2`, name: `${ABILITY_NAME[ability]} +2`, detail: "Одна характеристика вырастает на 2, не выше 20." });
      for (let i = 0; i < ABILITIES.length; i += 1) {
        for (let j = i + 1; j < ABILITIES.length; j += 1) {
          list.push({
            id: `${ABILITIES[i]}+1,${ABILITIES[j]}+1`,
            name: `${ABILITY_NAME[ABILITIES[i]]} +1 и ${ABILITY_NAME[ABILITIES[j]]} +1`,
            detail: "Две разные характеристики вырастают на 1, не выше 20.",
          });
        }
      }
    }
    if (edition === "dnd-2014" && source === "asi") return list;
    const feats = source === "feat" ? [...ORIGIN_FEATS, ...GENERAL_FEATS] : [...GENERAL_FEATS, ...ORIGIN_FEATS];
    for (const feat of feats) {
      if (feat.id === "asi") continue;
      if (feat.id === "grappler") {
        list.push({ id: "feat:grappler|str", name: "Борец, Сила", detail: readable(feat.info) });
        list.push({ id: "feat:grappler|dex", name: "Борец, Ловкость", detail: readable(feat.info) });
        continue;
      }
      list.push({ id: `feat:${feat.id}`, name: feat.name, detail: readable(feat.info) || "Черта есть в открытом списке." });
    }
    return list;
  }
  return [];
}

function pushPfGains(character: Character, next: number, gains: GainLine[]) {
  for (const feature of featuresAt(character.classId, next)) {
    if (!visibleName(feature.name)) continue;
    gains.push({ title: feature.name, detail: "Умение класса этого уровня. Если оно поднимает ступень владения, лист посчитает её сам." });
  }
  if (!character.progress) return;
  const now = pfView(character, character.level);
  const later = pfView(character, next);
  if (!now || !later) return;
  const ranks: [string, string, string][] = [
    ["Стойкость", now.saves.fort.rank, later.saves.fort.rank],
    ["Рефлексы", now.saves.ref.rank, later.saves.ref.rank],
    ["Воля", now.saves.will.rank, later.saves.will.rank],
    ["Восприятие", now.perception.rank, later.perception.rank],
  ];
  if (now.classDc && later.classDc) ranks.push(["Классовая сложность", now.classDc.rank, later.classDc.rank]);
  if (now.spell && later.spell) ranks.push(["Заклинания", now.spell.rank, later.spell.rank]);
  for (const [title, before, after] of ranks) {
    if (before !== after) gains.push({ title, detail: `Ступень была «${RANK_NAME[before] ?? before}», станет «${RANK_NAME[after] ?? after}».` });
  }
  for (const key of ["simple", "martial", "unarmed", "advanced"] as const) {
    if (now.weaponRanks[key] !== later.weaponRanks[key]) {
      const name = key === "simple" ? "простое оружие" : key === "martial" ? "воинское оружие" : key === "unarmed" ? "бой без оружия" : "продвинутое оружие";
      gains.push({ title: `Владение: ${name}`, detail: `Ступень была «${RANK_NAME[now.weaponRanks[key]]}», станет «${RANK_NAME[later.weaponRanks[key]]}».` });
    }
  }
}

function pfView(character: Character, level: number) {
  if (!character.progress) return null;
  return derive({
    progress: character.progress,
    items: character.items,
    conditions: character.conditionValues,
    level,
    toggles: character.progress.toggles,
    shieldRaised: character.shieldRaised,
  });
}

function pushPfChoices(character: Character, next: number, choices: LevelChoice[]) {
  const progress = character.progress;
  if (!progress) {
    choices.push({
      id: "note-level",
      title: "Что записать на этот уровень",
      hint: "У этого листа нет истории развития. Напишите своими словами, что герой получает. Числа черт лист сам не разберёт.",
      count: 1,
      repeat: false,
      options: [],
      suggestions: [],
      manual: true,
      kind: "slot",
      source: "note",
    });
    if ([5, 10, 15, 20].includes(next)) {
      choices.push(boostChoice(next, [`boost-${next}`]));
    }
    return;
  }
  const fresh = pfSlots(progress, next).filter((slot) => slot.level === next);
  const boosts = fresh.filter((slot) => slot.source === "free-boost");
  if (boosts.length) choices.push(boostChoice(next, boosts.map((slot) => slot.id)));
  const taken = progress.choices.map((choice) => choice.pick);
  const scores: Record<string, number> = { ...character.abilities };
  for (const slot of fresh) {
    if (slot.source === "free-boost") continue;
    const raw = optionsForSlot(slot.source, {
      classId: progress.classId,
      ancestryId: progress.ancestryId,
      level: next,
      taken,
      ranks: character.skillRanks,
      scores,
    });
    const options = raw
      .filter((option) => visibleName(option.name) && !taken.includes(option.pick))
      .map((option) => ({ id: option.pick, name: option.name, detail: optionDetail(option.pick, character) }));
    if (slot.source === "skill-increase") {
      for (const option of options) {
        const rank = character.skillRanks[option.id] ?? "untrained";
        option.detail = `Сейчас: ${RANK_NAME[rank] ?? "не обучен"}. Станет на ступень выше, если уровень это позволяет.`;
      }
    }
    choices.push({
      id: slot.id,
      title: slot.label,
      hint: options.length ? HINTS[slot.source] ?? "Выберите один вариант." : "В открытых данных нет готового варианта. Напишите название своими словами: лист запомнит его и не выдумает закрытое правило.",
      count: 1,
      repeat: false,
      options,
      suggestions: suggest(character, next, options),
      manual: options.length === 0,
      kind: "slot",
      source: slot.source,
      slotIds: [slot.id],
    });
  }
}

function boostChoice(next: number, slotIds: string[]): LevelChoice {
  return {
    id: `boosts-${next}`,
    title: "Повышения характеристик",
    hint: "Четыре разные характеристики. В одном наборе одну и ту же брать нельзя. Если число уже высокое, лист может засчитать повышение неполным.",
    count: slotIds.length || 4,
    repeat: false,
    options: ABILITIES.map((ability) => ({ id: ability, name: ABILITY_NAME[ability], detail: "Повышение этой характеристики." })),
    suggestions: [],
    manual: false,
    kind: "boosts",
    source: "free-boost",
    slotIds,
  };
}

function optionDetail(id: string, character: Character): string {
  const skill = PF_SKILLS.find((row) => row.id === id);
  if (skill) return readable(skill.info);
  const card = CARDS.find((row) => row.id === id);
  if (card) return readable(card.summary || card.prereqNote || "Карточка есть в открытом списке.");
  const feat = PF_CLASSES.find((row) => row.id === character.classId)?.feats.find((row) => row.id === id);
  return readable(feat?.info ?? "");
}

function suggest(character: Character, level: number, options: ChoiceOption[]): LevelChoice["suggestions"] {
  const book = editionOf(character);
  if (book !== "dnd-2014" && book !== "dnd-2024" && book !== "pf-remaster") return [];
  const advice = levelAdvice(book, character.classId, level);
  if (!advice) return [];
  return adviceForOptions(options.map((option) => ({ pick: option.id, name: option.name })), [...advice.skills, ...advice.feats, ...advice.archetypes])
    .slice(0, 2)
    .map((option) => ({ id: option.pick, name: option.name, reason: readable(option.reason) || "Короткий совет для новичка." }));
}

function pushSpellChoices(character: Character, next: number, choices: LevelChoice[]) {
  const before = refreshSlots(character);
  const after = refreshSlots({ ...character, level: next });
  const casting = after.spellcasting;
  const had = before.spellcasting;
  if (!casting || !had) return;
  const cantripDelta = Math.max(0, casting.cantripLimit - had.cantripLimit);
  const knownDelta = casting.knownLimit < 90 && had.knownLimit < 90 ? Math.max(0, casting.knownLimit - had.knownLimit) : 0;
  const highest = highestRank(after.slots);
  const newRanks = newRanksOf(before.slots, after.slots);
  if (cantripDelta > 0) {
    choices.push(spellChoice(character, "cantrips", "Новые заговоры", cantripDelta, 0, `Нужно ${cantripDelta}. Заговор не тратит ячейку.`));
  }
  if (knownDelta > 0) {
    choices.push(spellChoice(
      character,
      "spells",
      casting.kind === "book" ? "Новые заклинания в книгу" : "Новые известные заклинания",
      knownDelta,
      undefined,
      `Нужно ${knownDelta}. Берите круг, который уже можете творить: до ${highest || 1}.`,
      highest,
    ));
    return;
  }
  if (newRanks.length && (casting.kind === "prepared" || casting.kind === "book")) {
    const rank = newRanks[newRanks.length - 1];
    const count = after.slots.find((slot) => slot.rank === rank && slot.note !== "шрифт")?.max ?? 1;
    choices.push(spellChoice(character, `spells-${rank}`, `Заклинания ${rank} круга`, Math.max(1, Math.min(count, 2)), rank, "Открылся новый круг. Выберите заклинания, которые герой сможет готовить."));
    return;
  }
  const prepareDelta = casting.kind === "prepared" && casting.prepareLimit > 0 && casting.prepareLimit < 90
    ? Math.max(0, casting.prepareLimit - had.prepareLimit)
    : 0;
  const have = character.spells.filter((spell) => spell.level > 0 && spell.level <= (highest || 1)).length;
  if (prepareDelta > 0 && have < casting.prepareLimit) {
    choices.push(spellChoice(
      character,
      "prepared",
      "Ещё заклинания в список",
      Math.min(prepareDelta, casting.prepareLimit - have),
      undefined,
      "Список, из которого герой готовит заклинания, стал длиннее.",
      highest || 1,
    ));
  }
}

export function spellGain(character: Character, next: number): GainLine | null {
  if (!character.spellcasting) return null;
  const before = slotPhrase(refreshSlots(character).slots);
  const afterCast = refreshSlots({ ...character, level: next });
  const after = slotPhrase(afterCast.slots);
  if (before === after) {
    const prepare = afterCast.spellcasting;
    if (prepare && character.spellcasting.prepareLimit !== prepare.prepareLimit && prepare.prepareLimit > 0 && prepare.prepareLimit < 90) {
      return { title: "Подготовка заклинаний", detail: `Готовить можно ${prepare.prepareLimit}, раньше было ${character.spellcasting.prepareLimit}.` };
    }
    return null;
  }
  const prepare = afterCast.spellcasting;
  const extra = prepare && prepare.prepareLimit > 0 && prepare.prepareLimit < 90 && prepare.prepareLimit !== character.spellcasting.prepareLimit
    ? ` Готовить можно ${prepare.prepareLimit}.`
    : "";
  return { title: "Ячейки заклинаний", detail: `Было: ${before}. Станет: ${after}.${extra}` };
}

function highestRank(slots: Character["slots"]): number {
  return slots.reduce((best, slot) => slot.max > 0 && slot.note !== "шрифт" ? Math.max(best, slot.rank) : best, 0);
}

function newRanksOf(before: Character["slots"], after: Character["slots"]): number[] {
  const had = new Set(before.filter((slot) => slot.max > 0 && slot.note !== "шрифт").map((slot) => slot.rank));
  return after.filter((slot) => slot.max > 0 && slot.note !== "шрифт" && slot.rank > 0 && !had.has(slot.rank)).map((slot) => slot.rank);
}

function spellChoice(character: Character, id: string, title: string, count: number, rank: number | undefined, hint: string, maxRank?: number): LevelChoice {
  const options = spellOptions(character, rank, maxRank).filter((option) => visibleName(option.name) && !character.spells.some((spell) => spell.id === option.id.split(":").slice(1).join(":")));
  return {
    id,
    title,
    hint: options.length ? hint : "В открытом списке нет подходящего заклинания. Напишите название своими словами. Лист запомнит имя и не выдумает правило.",
    count,
    repeat: false,
    options,
    suggestions: [],
    manual: true,
    manualRank: rank ?? maxRank ?? 1,
    kind: "spell",
  };
}

function spellOptions(character: Character, rank: number | undefined, maxRank?: number): ChoiceOption[] {
  const ranks = rank != null ? [rank] : Array.from({ length: (maxRank ?? 1) + 1 }, (_, index) => index);
  if (character.system === "pf2e") {
    const tradition = PF_CLASSES.find((item) => item.id === character.classId)?.spell?.tradition ?? "";
    const ru = TRADITION_NAME[tradition] ?? "";
    const map = new Map<string, ChoiceOption>();
    for (const spell of PF_SPELLS) {
      if (!ranks.includes(spell.level) || (tradition && !spell.traditions.includes(tradition))) continue;
      map.set(`${spell.level}:${spell.id}`, { id: `${spell.level}:${spell.id}`, name: spellLabel(spell.name, spell.level), detail: readable(spell.info), rank: spell.level });
    }
    for (const card of CARDS) {
      if (card.kind !== "spell" || !ranks.includes(card.level)) continue;
      if (ru && card.traditions && !card.traditions.includes(ru)) continue;
      const key = `${card.level}:${card.id}`;
      if (map.has(key) || !visibleName(card.name)) continue;
      map.set(key, { id: key, name: spellLabel(card.name, card.level), detail: readable(card.summary) || "Заклинание есть в открытом списке.", rank: card.level });
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "ru"));
  }
  const edition = editionOf(character);
  const pack = (edition === "dnd-2014" ? srd2014 : srd2024) as PackedSpell[];
  const label = CLASS_LIST[character.classId];
  if (!label) return [];
  return pack
    .filter((row) => row.category === "spell" && ranks.includes(row.rank ?? -1) && listsOf(row.text).includes(label) && visibleName(row.name))
    .map((row) => ({
      id: `${row.rank ?? 0}:${row.id}`,
      name: spellLabel(row.name, row.rank ?? 0),
      detail: readable(row.short || ""),
      rank: row.rank ?? 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));
}

function spellLabel(name: string, rank: number): string {
  return rank === 0 ? `${name}, заговор` : `${name}, ${rank} круг`;
}

export function answersReady(plan: LevelPlan, answers: LevelAnswers): boolean {
  if (plan.blocked) return false;
  if (plan.hp && answers.hpMode === "roll") {
    const face = answers.hpRoll;
    if (!Number.isInteger(face) || face < 1 || face > plan.hp.die) return false;
  }
  return plan.choices.every((choice) => filled(choice, answers.picks[choice.id] ?? []));
}

function filled(choice: LevelChoice, picks: string[]): boolean {
  if (picks.length !== choice.count) return false;
  const used = new Set<string>();
  return picks.every((pick) => {
    const manual = manualText(pick);
    if (manual != null) return manual.length > 0;
    if (!choice.options.some((option) => option.id === pick)) return false;
    if (!choice.repeat && used.has(pick)) return false;
    used.add(pick);
    return true;
  });
}

function manualText(pick: string): string | null {
  return pick.startsWith("своё:") ? pick.slice("своё:".length).trim() : null;
}

export function applyGuidedLevel(character: Character, answers: LevelAnswers): Character {
  const plan = planLevelUp(character);
  if (!answersReady(plan, answers)) return character;
  const undo = structuredClone(character);
  delete undo.levelUndo;
  delete undo.photo;
  delete undo.photoOriginal;
  delete undo.rolls;
  let next: Character = {
    ...structuredClone(character),
    level: character.level + 1,
    levelUndo: undo,
    updatedAt: Date.now(),
  };
  if (next.system === "pf2e" && character.xp >= 1000) next.xp = character.xp - 1000;
  if (plan.hp) {
    const face = answers.hpMode === "roll" ? answers.hpRoll : plan.hp.averageFace;
    next.hpRolls = [...character.hpRolls, face];
    next.hitDice = { ...character.hitDice, max: next.level, sides: character.hitDie || next.hitDice.sides };
  }
  for (const choice of plan.choices) applyChoice(next, plan.next, choice, answers.picks[choice.id] ?? []);
  const knownSpells = new Set(character.spells.map((spell) => spell.id));
  next = refreshSlots(next);
  const added = next.spells.filter((spell) => !knownSpells.has(spell.id) && spell.level > 0).map((spell) => spell.id);
  const limit = next.spellcasting?.prepareLimit ?? 0;
  if (next.spellcasting && (next.spellcasting.kind === "prepared" || next.spellcasting.kind === "book") && limit > 0 && limit < 90) {
    for (const id of added) {
      if (next.preparedIds.length >= limit) break;
      if (!next.preparedIds.includes(id)) next.preparedIds = [...next.preparedIds, id];
    }
  }
  if (next.dnd) next = snapshotDnd(next);
  if (next.progress) next = snapshot(next);
  const before = displayedHp(character);
  const after = displayedHp(next);
  next.hpCurrent = Math.min(after, Math.max(0, character.hpCurrent + Math.max(0, after - before)));
  if (next.system === "dnd5e") syncDndResources(next);
  const lay = next.resources.find((resource) => resource.id === "lay");
  if (lay) {
    lay.max = 5 * next.level;
    lay.current = lay.max;
  }
  next.levelUndo = undo;
  return next;
}

function applyChoice(next: Character, level: number, choice: LevelChoice, picks: string[]) {
  if (choice.kind === "subclass") {
    const pick = picks[0] ?? "";
    const typed = manualText(pick);
    const known = KNOWN_SUBCLASSES.find((row) => row.id === pick && row.classId === next.classId);
    const card = editionOf(next) === "dnd-2014" ? class2014(next.classId) : CLASSES.find((item) => item.id === next.classId);
    const name = typed || (known && card?.subclass.name) || known?.name || "Подкласс";
    next.subclassName = name;
    if (next.dnd) next.dnd = { ...next.dnd, subclassId: known?.id ?? "other" };
    addFeature(next, { name, info: typed ? "Подкласс записан своими словами. Особых чисел для него в открытом справочнике нет, лист их не прибавляет." : readable(card?.subclass.info ?? "") || "Подкласс открытого справочника." });
    return;
  }
  if (choice.kind === "spell") {
    for (const pick of picks) addSpell(next, choice, pick);
    return;
  }
  if (choice.kind === "boosts" && next.progress) {
    const ids = choice.slotIds ?? [];
    picks.forEach((pick, index) => {
      const id = ids[index];
      if (!id || manualText(pick)) return;
      pushChoice(next, { id, level, source: "free-boost", pick });
    });
    return;
  }
  if (choice.kind === "boosts" && !next.progress) {
    for (const pick of picks) {
      const ability = pick as Ability;
      if (!ABILITIES.includes(ability)) continue;
      const score = next.abilities[ability];
      next.abilities[ability] = score >= 18 ? score + 1 : score + 2;
    }
    return;
  }
  const id = choice.slotIds?.[0] ?? choice.id;
  const pick = picks[0] ?? "";
  const typed = manualText(pick);
  if (typed) {
    addFeature(next, { name: typed, info: "Записано при повышении уровня. В открытых данных этого правила нет, поэтому к числам оно не прибавлено.", custom: true });
    if (next.dnd && choice.source && choice.source !== "note") {
      pushChoice(next, { id, level, source: choice.source, pick: "feat:custom", detail: { name: typed } });
    }
    if (next.progress && choice.source && choice.source !== "note") {
      pushChoice(next, { id, level, source: choice.source, pick: typed });
    }
    return;
  }
  if (next.dnd && choice.source) {
    const [value, ability] = pick.split("|");
    pushChoice(next, { id, level, source: choice.source, pick: value, detail: ability ? { ability } : undefined });
    rememberDndFeat(next, value, level);
  }
  if (next.progress && choice.source) pushChoice(next, { id, level, source: choice.source, pick });
  if (!next.dnd && !next.progress) addFeature(next, { name: choiceName(choice, pick), info: "Выбор повышения уровня.", custom: true });
}

function pushChoice(next: Character, choice: BuildChoice) {
  if (next.dnd) {
    next.dnd = { ...next.dnd, choices: [...next.dnd.choices.filter((row) => row.id !== choice.id), choice] };
  }
  if (next.progress) {
    next.progress = { ...next.progress, choices: [...next.progress.choices.filter((row) => row.id !== choice.id), choice] };
  }
}

function rememberDndFeat(next: Character, pick: string, level: number) {
  if (!pick.startsWith("feat:") && !pick.startsWith("boon:")) return;
  const id = pick.startsWith("feat:") ? pick.slice(5) : pick.slice("boon:".length);
  const feat = [...GENERAL_FEATS, ...ORIGIN_FEATS, ...STYLE_FEATS, ...EPIC_BOONS].find((row) => row.id === id);
  if (!feat) return;
  if (next.feats.some((row) => row.id === id || row.id.startsWith(`${id}-`))) return;
  const row: FeatInst = { id: `${id}-${level}`, name: feat.name, info: readable(feat.info) || feat.name };
  next.feats = [...next.feats, row];
  if (id === "tough") next.tough = true;
}

function addFeature(next: Character, feature: FeatureInst) {
  if (next.features.some((row) => row.name === feature.name)) return;
  next.features = [...next.features, feature];
}

function addSpell(next: Character, choice: LevelChoice, pick: string) {
  const typed = manualText(pick);
  if (typed) {
    const spell: SpellInst = {
      id: `own-${uid()}`,
      name: typed,
      level: choice.manualRank ?? 1,
      info: "Название записано при повышении. Открытый список этого заклинания не содержит, поэтому лист его не разбирает.",
      school: "своё",
      time: "действие",
      range: "—",
      duration: "—",
    };
    next.spells = [...next.spells, spell];
    return;
  }
  const option = choice.options.find((row) => row.id === pick);
  const id = pick.includes(":") ? pick.split(":").slice(1).join(":") : pick;
  if (next.spells.some((spell) => spell.id === id)) return;
  const rank = option?.rank ?? choice.manualRank ?? 1;
  const pack = (editionOf(next) === "dnd-2014" ? srd2014 : srd2024) as PackedSpell[];
  const packed = pack.find((row) => row.id === id);
  const pf = PF_SPELLS.find((row) => row.id === id);
  const card = CARDS.find((row) => row.id === id);
  const spell: SpellInst = {
    id,
    name: (option?.name ?? packed?.name ?? pf?.name ?? card?.name ?? "Заклинание").replace(/, (заговор|\d+ круг)$/, ""),
    level: rank,
    info: readable(packed?.short || pf?.info || card?.summary || "") || "Заклинание из открытого списка.",
    school: "заклинание",
    time: pf?.time || "действие",
    range: "по тексту",
    duration: "по тексту",
  };
  next.spells = [...next.spells, spell];
}

function choiceName(choice: LevelChoice, pick: string): string {
  return choice.options.find((option) => option.id === pick)?.name ?? choice.title;
}

function syncDndResources(next: Character) {
  const derived = sheetDnd(next);
  if (!derived) return;
  const map = new Map(next.resources.map((resource) => [resource.id, resource]));
  for (const resource of derived.resources) {
    map.set(resource.id, { id: resource.id, name: resource.name, max: resource.max, current: resource.max, info: resource.info });
  }
  next.resources = [...map.values()];
  for (const resource of derived.resources) addFeature(next, { name: resource.name, info: readable(resource.info) || resource.name });
}

export function undoLevelUp(character: Character): Character {
  if (!character.levelUndo) return character;
  const restored = structuredClone(character.levelUndo);
  restored.id = character.id;
  restored.photo = character.photo;
  restored.photoOriginal = character.photoOriginal;
  restored.rolls = character.rolls;
  restored.combat = character.combat;
  restored.dndCombat = character.dndCombat;
  delete restored.levelUndo;
  restored.updatedAt = Date.now();
  return restored;
}

export function levelSummary(before: Character, after: Character): string[] {
  const lines = [`Уровень ${after.level}. Хиты ${before.hpCurrent} из ${displayedHp(before)} станут ${after.hpCurrent} из ${displayedHp(after)}.`];
  if (after.subclassName && after.subclassName !== before.subclassName) lines.push(`Подкласс: ${after.subclassName}.`);
  const freshFeatures = after.features.filter((feature) => !before.features.some((row) => row.name === feature.name));
  for (const feature of freshFeatures.slice(0, 6)) lines.push(`Умение: ${feature.name}.`);
  const seenPf = new Set((before.progress?.choices ?? []).map((choice) => choice.id));
  for (const choice of after.progress?.choices ?? []) {
    if (seenPf.has(choice.id)) continue;
    lines.push(choiceLine(choice.source, choiceCaption(choice)));
  }
  const seenDnd = new Set((before.dnd?.choices ?? []).map((choice) => choice.id));
  for (const choice of after.dnd?.choices ?? []) {
    if (seenDnd.has(choice.id)) continue;
    lines.push(choiceLine(choice.source, describeDndChoice(choice)));
  }
  const freshFeats = after.feats.filter((feat) => !before.feats.some((row) => row.id === feat.id));
  for (const feat of freshFeats) lines.push(`Черта: ${feat.name}.`);
  const freshSpells = after.spells.filter((spell) => !before.spells.some((row) => row.id === spell.id));
  for (const spell of freshSpells.slice(0, 6)) lines.push(`Заклинание: ${spell.name}.`);
  for (const ability of ABILITIES) {
    if (after.abilities[ability] !== before.abilities[ability]) {
      lines.push(`${ABILITY_NAME[ability]}: ${before.abilities[ability]} → ${after.abilities[ability]}.`);
    }
  }
  if (before.spellcasting && after.slots.some((slot, index) => slot.max !== before.slots[index]?.max || slot.rank !== before.slots[index]?.rank)) {
    lines.push(`Ячейки: ${slotPhrase(after.slots)}.`);
  }
  const pbBefore = before.system === "dnd5e" ? proficiencyBonus(before.level) : null;
  const pbAfter = after.system === "dnd5e" ? proficiencyBonus(after.level) : null;
  if (pbBefore != null && pbAfter != null && pbBefore !== pbAfter) lines.push(`Бонус мастерства +${pbAfter}.`);
  return lines;
}

/** Подставляет выбор в план, чтобы проверка могла пройти путь без щелчков. */
export function autoAnswers(plan: LevelPlan, hpMode: LevelAnswers["hpMode"] = "average", hpRoll = 1): LevelAnswers {
  const picks: Record<string, string[]> = {};
  for (const choice of plan.choices) {
    const rows: string[] = [];
    const used = new Set<string>();
    for (let index = 0; index < choice.count; index += 1) {
      const option = choice.options.find((row) => choice.repeat || !used.has(row.id));
      if (option) {
        rows.push(option.id);
        used.add(option.id);
      } else if (choice.manual) rows.push(`своё:Своя запись ${index + 1}`);
    }
    picks[choice.id] = rows;
  }
  return { hpMode, hpRoll, picks };
}
