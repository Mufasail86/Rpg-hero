import { describe, expect, it } from "vitest";
import { createCharacter } from "./create";
import { SKILLS } from "./data/dnd5e";
import { class2014 } from "./data/dnd2014";
import { guardCharacter } from "./dnd/guard";
import { artefolCharacter } from "./pf2e/artefol";
import { blankDraft, type Character } from "./types";
import {
  applySave,
  decodeHeroLink,
  encodeHeroLink,
  encodeShareJson,
  heroFileName,
  placeHero,
  previewSave,
  readSave,
  serialize,
  SHARE_LIMIT,
  shareCandidates,
} from "./transfer";

function noise(length: number): string {
  const alphabet = "абвгдежзийклмнопрстуфхцчшщэюя";
  let out = "";
  let x = 0x9e3779b9;
  for (let i = 0; i < length; i += 1) {
    x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
    x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
    out += alphabet[(x >>> 0) % alphabet.length];
  }
  return out;
}

function fighter2014(): Character {
  const draft = blankDraft();
  draft.system = "dnd5e";
  draft.edition = "dnd-2014";
  draft.name = "Искра";
  draft.ancestryId = "human";
  draft.backgroundId = "acolyte";
  draft.classId = "fighter";
  draft.choices.abilityMethod = "standard";
  draft.scores = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };
  draft.gearMode = "a";
  const cls = class2014("fighter");
  if (!cls) throw new Error("нет воина");
  const fixed = new Set(["insight", "religion", "perception", "intimidation"]);
  const allowed = cls.skillChoices === "any" ? SKILLS.map((skill) => skill.id) : cls.skillChoices;
  draft.multi.skills = allowed.filter((id) => !fixed.has(id)).slice(0, cls.skillCount);
  if (cls.fightingStyle) draft.choices.style = "defense";
  const made = createCharacter(draft);
  if (!made.ok) throw new Error(made.error);
  made.character.notes = "заметка редакции";
  made.character.rules = { ...made.character.rules!, houseRules: "Свои правила стола" };
  return made.character;
}

function withRules(hero: Character, edition: NonNullable<Character["rules"]>["edition"], houseRules: string): Character {
  return { ...hero, rules: { edition, sources: hero.rules?.sources ?? [], houseRules } };
}

function errorText(result: object): string {
  if ("error" in result && typeof result.error === "string") return result.error;
  throw new Error("ожидалась ошибка");
}

describe("импорт", () => {
  const hero = artefolCharacter();
  hero.notes = "заметка остаётся";
  hero.photo = "data:image/gif;base64,abc";

  it("показывает превью и переносит копию без потерь", () => {
    const text = serialize([hero]);
    const preview = previewSave(text);
    expect("rows" in preview && preview.rows[0]).toMatchObject({ name: "Артефол Побочка", system: "pf2e", level: 20 });
    const copied = applySave([], text, "copy");
    if ("error" in copied) throw new Error(copied.error);
    expect(copied.characters[0].progress?.choices.length).toBe(hero.progress?.choices.length);
    expect(copied.characters[0].notes).toBe("заметка остаётся");
    expect(copied.characters[0].photo).toBe(hero.photo);
    expect(copied.characters[0].items.some((item) => item.custom || item.catalogId === "scale-mail")).toBe(true);
  });

  it("обновляет того же героя и не трогает файл при ошибке", () => {
    const bad = applySave([hero], "{", "update");
    expect("error" in bad).toBe(true);
    const text = serialize([{ ...hero, name: "Артефол", xp: 40 }]);
    const updated = applySave([hero], text, "update");
    if ("error" in updated) throw new Error(updated.error);
    expect(updated.characters).toHaveLength(1);
    expect(updated.characters[0].xp).toBe(40);
    expect(updated.characters[0].id).toBe(hero.id);
  });

  it("копия не затирает уже живущего героя с тем же id", () => {
    const text = serialize([hero]);
    const copied = applySave([hero], text, "copy");
    if ("error" in copied) throw new Error(copied.error);
    expect(copied.characters).toHaveLength(2);
    expect(copied.characters[1].id).not.toBe(hero.id);
    expect(copied.characters[0].name).toBe(hero.name);
  });

  it("даёт файлу имя героя и не затирает уже живущих при добавлении", () => {
    expect(heroFileName("Артефол Побочка")).toBe("Артефол Побочка.json");
    expect(heroFileName('а/б:в*г?')).toBe("а б в г.json");
    expect(heroFileName("   ")).toBe("Герой.json");
    const guest = { ...hero, id: "guest-hero", name: "Гость" };
    const list = [hero];
    const placed = placeHero(list, guest, "copy");
    if ("error" in placed) throw new Error(placed.error);
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe(hero.name);
    expect(placed.characters.map((item) => item.name)).toEqual([hero.name, "Гость"]);
    expect(placed.hero.id).toBe("guest-hero");
    const copy = placeHero(placed.characters, guest, "copy");
    if ("error" in copy) throw new Error(copy.error);
    expect(copy.characters).toHaveLength(3);
    expect(copy.hero.id).not.toBe("guest-hero");
    expect(copy.hero.name).toBe("Гость (копия)");
    expect(copy.characters[1].name).toBe("Гость");
  });

  it("отклоняет битый файл и чужую программу, не меняя список", () => {
    const list = [hero];
    expect(readSave("{")).toMatchObject({ error: expect.stringMatching(/Файл не похож/) });
    expect(readSave("[]")).toMatchObject({ error: expect.stringMatching(/нет персонажей/) });
    expect(readSave("null")).toMatchObject({ error: expect.stringMatching(/нет персонажей/) });
    expect(readSave('{"app":"other","characters":[]}')).toMatchObject({ error: expect.stringMatching(/другой программы/) });
    expect(readSave('{"id":1,"name":"А","system":"dnd5e"}')).toMatchObject({ error: expect.stringMatching(/без имени или системы/) });
    const broken = JSON.parse(serialize([hero])) as { characters: Character[] };
    broken.characters[0] = { ...broken.characters[0], progress: { ...broken.characters[0].progress!, choices: "нет" as unknown as [] } };
    expect(errorText(readSave(JSON.stringify(broken)))).toMatch(/история развития/);
    const badDnd = JSON.parse(serialize([guardCharacter()])) as { characters: Character[] };
    badDnd.characters[0] = { ...badDnd.characters[0], dnd: { ...badDnd.characters[0].dnd!, choices: "нет" as unknown as [] } };
    expect(errorText(readSave(JSON.stringify(badDnd)))).toMatch(/история развития/);
    expect(list[0].notes).toBe("заметка остаётся");
    expect(applySave(list, "{", "copy")).toMatchObject({ error: expect.any(String) });
    expect(list).toHaveLength(1);
  });
});

describe("ссылка на героя", () => {
  it("переносит правила 2024, 2014 и ремастер, а короткий портрет остаётся в адресе", async () => {
    const modern = withRules(guardCharacter(), "dnd-2024", "Без внезапной смерти");
    modern.notes = "заметка стража";
    modern.photo = "data:image/gif;base64,abc";
    const legacy = fighter2014();
    const pathfinder = withRules(artefolCharacter(), "pf-remaster", "Свободный архетип у стола");
    pathfinder.notes = "заметка следопыта";
    const legacyBook = withRules(artefolCharacter(), "pf-legacy", "Книга до ремастера");

    for (const hero of [modern, legacy, pathfinder, legacyBook]) {
      const file = serialize([hero]);
      expect(file).toContain(hero.name);
      const read = readSave(file);
      if ("error" in read) throw new Error(read.error);
      expect(read.characters[0].rules?.edition).toBe(hero.rules?.edition);
      expect(read.characters[0].rules?.houseRules).toBe(hero.rules?.houseRules);
      expect(read.characters[0].notes).toBe(hero.notes);
      const preview = previewSave(file);
      if ("error" in preview) throw new Error(preview.error);
      expect(preview.rows[0].edition).toBe(hero.rules?.edition);

      const link = await encodeHeroLink(hero);
      expect(link.tooLong, `${hero.name}: ${link.token.length}`).toBe(false);
      expect(link.token.length).toBeLessThanOrEqual(SHARE_LIMIT);
      const back = await decodeHeroLink(link.token);
      if ("error" in back) throw new Error(back.error);
      expect(back.character.name).toBe(hero.name);
      expect(back.character.level).toBe(hero.level);
      expect(back.character.system).toBe(hero.system);
      expect(back.character.notes).toBe(hero.notes);
      expect(back.character.rules?.edition).toBe(hero.rules?.edition);
      expect(back.character.rules?.houseRules).toBe(hero.rules?.houseRules);
      expect(back.character.className).toBe(hero.className);
      if (hero.dnd) expect(back.character.dnd?.choices.length).toBe(hero.dnd.choices.length);
      if (hero.progress) expect(back.character.progress?.choices.length).toBe(hero.progress.choices.length);
      if (hero.photo && hero.photo.length < 1800) expect(back.character.photo).toBe(hero.photo);
    }
    expect(legacy.dnd?.edition).toBe("dnd-2014");
    expect(legacy.rules?.edition).toBe("dnd-2014");
  });

  it("не кладёт тяжёлый портрет в ссылку, но оставляет его в файле", async () => {
    const hero = guardCharacter();
    hero.notes = "портрет отдельно";
    hero.photo = `data:image/jpeg;base64,${"a".repeat(4000)}`;
    hero.photoOriginal = `data:image/jpeg;base64,${"b".repeat(8000)}`;
    const packs = shareCandidates(hero);
    expect(packs.every((pack) => !pack.character.photoOriginal)).toBe(true);
    expect(packs.some((pack) => pack.leftOut.includes("портрет"))).toBe(true);
    expect(hero.photoOriginal?.startsWith("data:image/jpeg")).toBe(true);
    const link = await encodeHeroLink(hero);
    expect(link.tooLong).toBe(false);
    expect(link.leftOut).toContain("портрет");
    const back = await decodeHeroLink(link.token);
    if ("error" in back) throw new Error(back.error);
    expect(back.character.photo).toBeUndefined();
    expect(back.character.photoOriginal).toBeUndefined();
    expect(back.character.notes).toBe("портрет отдельно");
    expect(back.leftOut).toContain("портрет");
    const file = readSave(serialize([hero]));
    if ("error" in file) throw new Error(file.error);
    expect(file.characters[0].photo).toBe(hero.photo);
    expect(file.characters[0].photoOriginal).toBe(hero.photoOriginal);
  });

  it("оставляет свою запись, если из ссылки ушли длинные описания, и не собирает гигантский адрес", async () => {
    const hero = guardCharacter();
    hero.features = [...hero.features, { name: "Длинное", info: noise(12000) }];
    hero.feats = [...hero.feats, { id: "own", name: "Своя черта", info: `своя запись ${"я".repeat(220)}`, custom: true }];
    const link = await encodeHeroLink(hero);
    expect(link.tooLong, String(link.token.length)).toBe(false);
    expect(link.leftOut).toContain("длинные описания");
    const back = await decodeHeroLink(link.token);
    if ("error" in back) throw new Error(back.error);
    expect(back.character.features.find((row) => row.name === "Длинное")?.info ?? "").toBe("");
    expect(back.character.feats.find((row) => row.name === "Своя черта")?.info).toContain("своя запись");
    expect(hero.features.find((row) => row.name === "Длинное")?.info).toHaveLength(12000);

    hero.notes = noise(20000);
    const huge = await encodeHeroLink(hero);
    expect(huge.tooLong).toBe(true);
    expect(huge.token).toBe("");
  });

  it("не принимает оборванную, пустую и чужую ссылку", async () => {
    expect(errorText(await decodeHeroLink(""))).toMatch(/повреждена|оборвал/);
    expect(errorText(await decodeHeroLink("h1.!!!!"))).toMatch(/повреждена/);
    expect(errorText(await decodeHeroLink(`h1.${"a".repeat(SHARE_LIMIT)}`))).toMatch(/повреждена|оборвал/);
    expect(errorText(await decodeHeroLink(await encodeShareJson("не json{")))).toMatch(/повреждена/);
    expect(errorText(await decodeHeroLink(await encodeShareJson(JSON.stringify({ app: "rpg-hero", version: 2, characters: [] }))))).toMatch(/нет героя/);
    const pair = JSON.stringify({
      app: "rpg-hero",
      version: 2,
      characters: [
        { id: "one", name: "Первый", system: "dnd5e", level: 1 },
        { id: "two", name: "Второй", system: "pf2e", level: 2 },
      ],
    });
    const pairToken = await encodeShareJson(pair);
    expect(pairToken.length).toBeLessThanOrEqual(SHARE_LIMIT);
    expect(errorText(await decodeHeroLink(pairToken))).toMatch(/один герой/);
    const broken = await encodeShareJson(JSON.stringify({ app: "rpg-hero", version: 2, characters: [{ id: "x" }] }));
    expect(errorText(await decodeHeroLink(broken))).toMatch(/без имени или системы/);
  });
});
