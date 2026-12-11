import { readFileSync, writeFileSync } from "node:fs";
import { polishPrereqNote } from "../src/data/prereq-note.ts";
import { DEVOTION_SPELLS } from "../src/data/champion-devotion.ts";

const root = new URL("../", import.meta.url);

function read(name: string): unknown {
  return JSON.parse(readFileSync(new URL(name, root), "utf8"));
}

function write(name: string, data: unknown) {
  const path = new URL(name, root);
  const lines = readFileSync(path, "utf8").split("\n");
  const indent = lines.length > 1 ? lines[1].length - lines[1].trimStart().length : 1;
  writeFileSync(path, JSON.stringify(data, null, indent || 1) + "\n");
}

const FEATURE_NAME: Record<string, string> = {
  "Reflex Expertise": "Мастерство рефлексов",
  "Expert Protections": "Экспертные защиты",
  "Inventive Expertise": "Мастерство изобретателя",
  "Inventive Mastery": "Совершенство изобретателя",
  "Eidolon Unarmed Expertise": "Эксперт безоружного боя эйдолона",
  "Eidolon Unarmed Mastery": "Мастер безоружного боя эйдолона",
  "Burnished Armor Expertise": "Эксперт начищенного доспеха",
  "Burnished Armor Mastery": "Мастер начищенного доспеха",
  "Thaumaturgic Expertise": "Эксперт тауматурга",
  "Thaumaturgic Mastery": "Мастер тауматурга",
  Cause: "Дело",
  "Medium Armor Expertise": "Эксперт среднего доспеха",
  "Medium Armor Mastery": "Мастер среднего доспеха",
  "Magus Spellcasting": "Заклинания магуса",
};

const features = read("src/data/generated/pf-class-features.json") as { originalName: string; name: string }[];
for (const row of features) {
  const next = FEATURE_NAME[row.originalName];
  if (next) row.name = next;
}
write("src/data/generated/pf-class-features.json", features);

const roster = read("src/data/generated/pf-roster.json") as {
  classes: { id: string; name: string; info: string; features: { info: string }[] }[];
};
for (const row of roster.classes) {
  if (row.id === "magus") {
    row.name = "Магус";
    row.info = row.info.replaceAll("Колдун", "Магус");
    for (const feature of row.features) feature.info = feature.info.replaceAll("Колдун", "Магус");
  }
  if (row.id === "champion") {
    row.info = row.info.replaceAll("Чемпион", "Поборник");
    for (const feature of row.features) feature.info = feature.info.replaceAll("Чемпион", "Поборник");
  }
}
write("src/data/generated/pf-roster.json", roster);

const wide = read("src/data/generated/pf-wide.json") as { id?: string; name?: string }[];
for (const row of wide) {
  if (row.id === "banner-of-common-cause") row.name = "Знамя общего дела";
}
write("src/data/generated/pf-wide.json", wide);

const devotion = new Map(DEVOTION_SPELLS.map((spell) => [spell.id, spell]));
const cards = read("src/data/generated/pf-cards.json") as Record<string, unknown>[];
for (const card of cards) {
  if (typeof card.prereqNote === "string") card.prereqNote = polishPrereqNote(card.prereqNote);
  const spell = typeof card.id === "string" ? devotion.get(card.id) : undefined;
  if (!spell) continue;
  card.summary = spell.info;
  card.name = spell.name;
  if (spell.id === "lay-on-hands") {
    card.targets = "1 согласное живое существо или 1 нежить";
    card.defense = "против нежити: спасбросок Стойкости, базовый";
    card.duration = "мгновенная";
    card.heightened = "На каждом круге выше лечение +6, урон нежити +1d6.";
  }
  if (spell.id === "touch-of-the-void") {
    card.targets = "1 согласная нежить или 1 живое существо";
    card.defense = "против живого: спасбросок Стойкости, базовый";
    card.duration = "мгновенная";
    card.heightened = "На каждом круге выше лечение +6, урон живому +1d6.";
  }
  if (spell.id === "shields-of-the-spirit") {
    card.requirements = "вы держите щит";
    card.area = "аура 15 футов";
    card.targets = "союзники в ауре";
    card.duration = "до начала вашего следующего хода";
    card.heightened = "Каждые два круга урон +1d4.";
  }
}
write("src/data/generated/pf-cards.json", cards);

const lists = ["src/data/generated/pf-lists.json", "src/data/generated/pf-feat-index.json", "src/data/generated/pf-feat-wide.json", "src/data/generated/pf-core.json"] as const;
for (const name of lists) {
  const rows = read(name) as { id?: string; name?: string }[];
  if (!Array.isArray(rows)) continue;
  let changed = false;
  for (const row of rows) {
    if (row.id === "banner-of-common-cause" && row.name !== "Знамя общего дела") {
      row.name = "Знамя общего дела";
      changed = true;
    }
  }
  if (changed) write(name, rows);
}

console.log("polished");
