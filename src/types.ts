export type SystemId = "dnd5e" | "pf2e";

export type Ability = "str" | "dex" | "con" | "int" | "wis" | "cha";

export const ABILITIES: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];

export const ABILITY_NAME: Record<Ability, string> = {
  str: "Сила",
  dex: "Ловкость",
  con: "Телосложение",
  int: "Интеллект",
  wis: "Мудрость",
  cha: "Харизма",
};

export const ABILITY_SHORT: Record<Ability, string> = {
  str: "Сил",
  dex: "Лов",
  con: "Тел",
  int: "Инт",
  wis: "Мдр",
  cha: "Хар",
};

export const ABILITY_INFO: Record<Ability, string> = {
  str: "Сила — физическая мощь. В правилах 2024 года от неё зависят атаки ближнего боя без фехтовального свойства, урон таким оружием и грузоподъёмность (счёт × 15 фунтов). Проверка Силы — выломать дверь, удержать обрыв, толкнуть. Спасбросок Силы встречается реже, чем проверка. Модификатор = (значение − 10) ÷ 2, округление вниз. Значение 10 даёт +0, 12 даёт +1, 8 даёт −1.",
  dex: "Ловкость — ловкость рук, равновесие и реакция. От неё зависят инициатива, класс брони (пока доспех не ограничивает бонус), атаки дальнобойным и фехтовальным оружием, навыки вроде Скрытности и Акробатики. Спасбросок Ловкости — увернуться от дыхания дракона или огненного шара.",
  con: "Телосложение — здоровье и выносливость. Модификатор прибавляется к хитам на каждом уровне. Спасбросок Телосложения — устоять перед ядом, болезнью, холодом и удержанием концентрации на заклинании в правилах 2024 года. В ремастере тот же модификатор входит в хиты и в стойкость.",
  int: "Интеллект — память, логика и учёность. В правилах 2024 года на него опираются Магия, История и Расследование, а волшебник колдует через Интеллект. В ремастере положительный модификатор даёт дополнительные обученные навыки и языки, а волшебник и ведьма используют его как ключевую характеристику.",
  wis: "Мудрость — чутьё и внимательность. От неё зависят Внимательность, Проницательность, выживание в дикой местности, пассивное восприятие. Жрец, друид и следопыт в правилах 2024 года колдуют через Мудрость. В ремастере Мудрость входит в Восприятие и волю.",
  cha: "Харизма — сила личности, обаяние и воля. Обман, Запугивание и Убеждение завязаны на неё. Бард, чародей, колдун и паладин в правилах 2024 года колдуют через Харизму. В ремастере бард опирается на Харизму, а божественный шрифт жреца зависит от её модификатора.",
};

export interface Coins {
  cp: number;
  sp: number;
  ep: number;
  gp: number;
  pp: number;
}

export interface ArmorStat {
  ac?: number;
  bonus?: number;
  dexCap: number | null;
  category: "unarmored" | "light" | "medium" | "heavy";
  stealth?: boolean;
  /** Минимальное значение Силы, чтобы не получить штраф проверки и скорости. */
  strReq?: number;
  /** Штраф проверки доспеха, положительное число. */
  checkPenalty?: number;
  /** Штраф скорости в футах, если Сила ниже порога. */
  speedPenalty?: number;
}

export interface WeaponStat {
  damage: string;
  attr: "str" | "dex" | "finesse";
  category: "simple" | "martial" | "unarmed" | "advanced";
  light?: boolean;
  finesse?: boolean;
  ranged?: boolean;
  thrown?: boolean;
  twoHanded?: boolean;
  mastery?: string;
  /** Группа оружия ремастера: sword, bow, brawling… */
  group?: string;
  hands?: 1 | 2;
  twoHandDie?: number;
  /** Подпись свойств. Текст не разбирается в механику. */
  traits?: string;
  range?: number;
  reach?: number;
}

export type Placement = "worn" | "held" | "stowed";

export interface ShieldStat {
  acBonus: number;
  hardness: number;
  hp: number;
  bt: number;
}

export interface StructuredEffect {
  label: string;
  target: "ac" | "speed" | "hp";
  type: "item" | "status" | "circumstance" | "untyped";
  value: number;
  /** Выключено — описание остаётся справкой, число не меняется. */
  implemented: boolean;
}

export interface ItemInst {
  uid: string;
  catalogId?: string;
  name: string;
  qty: number;
  weight: number;
  equipped: boolean;
  kind: "armor" | "shield" | "weapon" | "gear" | "tool";
  notes?: string;
  armor?: ArmorStat;
  weapon?: WeaponStat;
  /** Руны предмета. Бонус предмета не складывается с другой руной того же типа. */
  runes?: { potency?: number; striking?: number; resilient?: number; property?: { id: string; name: string }[] };
  /** Плоский бонус магического предмета, +1 оружие или +1 доспех. */
  magicBonus?: number;
  /** Своя запись игрока, не из справочника. */
  custom?: boolean;
  priceCp?: number;
  placement?: Placement;
  source?: string;
  shield?: ShieldStat;
}

export interface SpellInst {
  id: string;
  name: string;
  level: number;
  info: string;
  school: string;
  time: string;
  range: string;
  duration: string;
}

export interface SlotInst {
  rank: number;
  max: number;
  used: number;
  note?: string;
}

export interface ResourceInst {
  id: string;
  name: string;
  current: number;
  max: number;
  info: string;
}

export interface FeatInst {
  id: string;
  name: string;
  info: string;
  custom?: boolean;
  source?: string;
  effects?: StructuredEffect[];
}

export interface FeatureInst {
  name: string;
  info: string;
  custom?: boolean;
  source?: string;
  effects?: StructuredEffect[];
}

export interface ExtraSkill {
  id: string;
  name: string;
  ability: Ability;
  info: string;
}

export interface WeaponRules {
  simple: boolean;
  martial: boolean;
  martialFinesseOrLight: boolean;
  martialLight: boolean;
  unarmed: boolean;
}

export interface Spellcasting {
  kind: "prepared" | "known" | "book" | "pact";
  ability: Ability;
  listName: string;
  cantripLimit: number;
  prepareLimit: number;
  knownLimit: number;
}

import type { RulesEdition, RulesProfile } from "./data/editions";

export interface DevelopmentPlan { complexity: "simple" | "complex"; path: string }

export interface Character {
  development?: DevelopmentPlan;
  id: string;
  system: SystemId;
  name: string;
  /** Имя игрока на бланке. В формулы не входит. */
  player?: string;
  /** Короткая строка сопротивлений. В формулы не входит. */
  resistances?: string;
  photo?: string;
  /** Исходный файл до кадрирования. На лист не выводится. */
  photoOriginal?: string;
  level: number;
  xp: number;
  hpCurrent: number;
  hpTemp: number;
  hpBonus: number;
  hpRolls: number[];
  hero: number;
  abilities: Record<Ability, number>;
  ancestryId: string;
  ancestryName: string;
  ancestryInfo: string;
  size: string;
  speed: number;
  senses: string;
  ancestryHp: number;
  tough: boolean;
  backgroundId: string;
  backgroundName: string;
  backgroundInfo: string;
  classId: string;
  className: string;
  classInfo: string;
  subclassName: string;
  hitDie: number;
  classHp: number;
  saves: Record<string, string>;
  skillRanks: Record<string, string>;
  extraSkills: ExtraSkill[];
  feats: FeatInst[];
  features: FeatureInst[];
  items: ItemInst[];
  coins: Coins;
  spellcasting: Spellcasting | null;
  spells: SpellInst[];
  preparedIds: string[];
  bonusSpellIds: string[];
  slots: SlotInst[];
  focus: { max: number; current: number } | null;
  hitDice: { sides: number; max: number; current: number };
  conditions: string[];
  conditionValues: Record<string, number>;
  languages: string;
  notes: string;
  shieldRaised: boolean;
  weaponRules: WeaponRules;
  armorTraining: string[];
  fightingStyle: string;
  unarmored: "none" | "barbarian" | "monk";
  keyAbility: Ability;
  armorRanks: Record<string, string>;
  weaponRanks: Record<string, string>;
  perceptionRank: string;
  classDcRank: string;
  spellRank: string;
  thiefDamage: boolean;
  resources: ResourceInst[];
  pendingAsi: boolean;
  createdAt: number;
  updatedAt: number;
  /** 2 — лист с историей развития PF2e. Старые сохранения без поля остаются работоспособными. */
  formatVersion?: number;
  /** Источник правды для персонажа Pathfinder на расчёте ремастера. */
  progress?: Pf2eProgress;
  /** Источник правды для персонажа D&D, у которого уровни 1–20 записаны выборами. */
  dnd?: DndProgress;
  /** Боевой трекер Pathfinder. Не влияет на постоянный лист. */
  combat?: CombatState;
  /** Боевой трекер D&D. Не меняет постоянные характеристики. */
  dndCombat?: DndCombat;
  /** Редакция, разрешённые пакеты и домашние правила. В формулы сами не входят. */
  rules?: RulesProfile;
  /** Универсальное наследие Pathfinder. Складывается с народом, не заменяет его. */
  versatileHeritageId?: string;
  /** Памятка игрока: наказы, биография, божество. В формулы не входит. */
  reminder?: CharacterReminder;
  /** Черновик не выдаётся за проверенный лист. */
  readiness?: "draft" | "built";
  /** Журнал бросков. Поздние правки листа старые строки не переписывают. */
  rolls?: RollEntry[];
  /** Спасброски от смерти D&D. */
  death?: DeathTrack;
  /** Один шаг отмены урона, лечения и оплаты. Журнал бросков сюда не входит. */
  undo?: PlayUndo | null;
  /** Лист до последнего повышения уровня. Портрет и журнал бросков сюда не кладутся. */
  levelUndo?: Character;
}

export interface RollEntry {
  id: string;
  at: number;
  system: string;
  edition: string;
  action: string;
  dice: number[];
  kept: number;
  modifier: number;
  total: number;
  dc: number | null;
  verdict: string;
}

export interface DeathTrack {
  success: number;
  fail: number;
  stable: boolean;
}

export interface PlayUndo {
  hpCurrent: number;
  hpTemp: number;
  conditions: string[];
  conditionValues: Record<string, number>;
  death: DeathTrack;
  coins: Coins;
}

export type VowKind = "taboo" | "vow" | "duty" | "note";

export interface VowEntry {
  id: string;
  kind: VowKind;
  text: string;
}

export interface DeityCard {
  name: string;
  domains: string;
  symbol: string;
  weapon: string;
  edicts: string;
  anathema: string;
}

export interface CharacterReminder {
  backstory: string;
  deity: DeityCard;
  vows: VowEntry[];
}

export interface DndProgress {
  speciesId: string;
  backgroundId: string;
  classId: string;
  subclassId: string;
  /** 2014 не даёт ячеек полукастеру на 1 уровне и держит одно Второе дыхание. */
  edition?: "dnd-2014" | "dnd-2024";
  /** Значения после народа и происхождения, до классовых повышений. */
  base: Record<Ability, number>;
  speed: number;
  grantedSkills?: string[];
  choices: BuildChoice[];
  toggles: string[];
}

export interface DndCombat {
  action: boolean;
  bonus: boolean;
  reaction: boolean;
  attacks: number;
  extraAction: boolean;
  resources: Record<string, number>;
  slotsUsed: Record<string, number>;
}

export interface BuildChoice {
  /** Совпадает с id слота, который этот выбор закрывает. */
  id: string;
  level: number;
  source: string;
  pick: string;
  detail?: Record<string, string>;
}

export interface Pf2eProgress {
  freeArchetype: boolean;
  ancestryId: string;
  heritageId: string;
  backgroundId: string;
  classId: string;
  keyAbility: Ability;
  choices: BuildChoice[];
  /** Условные эффекты, которые игрок включил. Дуэльное парирование сюда входит, в обычный КБ — нет. */
  toggles: string[];
  /** Боевая гибкость воина: черты на день, не часть постоянного плана. */
  dailyFeats: string[];
  /** Пусто — универсального наследия нет. Не заменяет heritageId. */
  versatileHeritageId?: string;
  /** Ступень проклятия оракула. Выше предела уровня не держится. */
  cursebound?: number;
}

export interface CombatState {
  actions: number;
  reaction: boolean;
  /** Штраф следующей обычной атаки: 0, −5 или −10. */
  map: number;
  /** Сколько атак уже было в этот ход. Вне хода не растёт. */
  strikes: number;
  flourish: boolean;
  immunity: { target: string; effect: string }[];
  defense?: string | null;
}

export interface CatalogItem {
  id: string;
  name: string;
  kind: ItemInst["kind"];
  weight: number;
  costCp: number;
  info: string;
  short?: string;
  armor?: ArmorStat;
  weapon?: WeaponStat;
  notes?: string;
}

export interface Opt {
  id: string;
  name: string;
  hint?: string;
  info: string;
  /** Короткая русская строка: вкус и суть правила. Подробности остаются в info. */
  short?: string;
}

export function describe(entry: { short?: string; info: string }): string {
  if (!entry.short) return entry.info;
  if (entry.info.startsWith(entry.short)) return entry.info;
  return `${entry.short}\n\n${entry.info}`;
}

export interface Draft {
  development?: DevelopmentPlan;
  system: SystemId | null;
  /** Пустая строка — редакция по умолчанию для выбранной игры. */
  edition: RulesEdition | "";
  name: string;
  ancestryId: string;
  heritageId: string;
  /** Пусто — без универсального наследия. */
  versatileHeritageId: string;
  backgroundId: string;
  classId: string;
  choices: Record<string, string>;
  multi: Record<string, string[]>;
  scores: Record<Ability, number>;
  pool: number[];
  gearMode: string;
  bought: { id: string; qty: number }[];
  knownSpells: string[];
  preparedSpells: string[];
  customFeats: { name: string; info: string }[];
  customItems: { name: string; weight: string; qty: string; kind: ItemInst["kind"] }[];
  customSpells: { name: string; level: string; info: string }[];
  customAncestry: { name: string; info: string; speed: string; size: string; hp: string };
  customBackground: { name: string; info: string; skill: string };
  customClass: { name: string; info: string; hit: string; key: Ability; caster: string; hp: string };
  photo?: string;
  photoOriginal?: string;
}

export const SAVE_KEY = "rpg-hero-v1";
export const DRAFT_KEY = "rpg-hero-draft-v1";

export function emptyScores(n = 8): Record<Ability, number> {
  return { str: n, dex: n, con: n, int: n, wis: n, cha: n };
}

export function blankDraft(): Draft {
  return {
    system: null,
    edition: "",
    name: "",
    ancestryId: "",
    heritageId: "",
    versatileHeritageId: "",
    backgroundId: "",
    classId: "",
    choices: {},
    multi: {},
    scores: emptyScores(8),
    pool: [],
    gearMode: "",
    bought: [],
    knownSpells: [],
    preparedSpells: [],
    customFeats: [],
    customItems: [],
    customSpells: [],
    customAncestry: { name: "", info: "", speed: "30", size: "Средний", hp: "8" },
    customBackground: { name: "", info: "", skill: "" },
    customClass: { name: "", info: "", hit: "8", key: "str", caster: "none", hp: "8" },
  };
}

export function uid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function mod(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function fmt(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}

export function emptyCoins(): Coins {
  return { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
}
