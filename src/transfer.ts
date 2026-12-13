import { rulesOf, type RulesEdition } from "./data/editions";
import type { Character } from "./types";

export const FORMAT_VERSION = 2;

/** Префикс сжатой ссылки на одного героя. */
export const SHARE_MARK = "h1.";

/**
 * Длина закодированного куска. Вместе с адресом страницы ссылка остаётся
 * короче обычного сообщения в мессенджере и не обрывается при отправке.
 */
export const SHARE_LIMIT = 3800;

/** Сжатый портрет длиннее этого порога в адрес уже не кладём: он всё равно не влезет. */
const PHOTO_LINK_MAX = 1800;

const LONG_TEXT = new Set(["info", "ancestryInfo", "backgroundInfo", "classInfo"]);

export interface SaveFile {
  app: "rpg-hero";
  version: number;
  characters: Character[];
  /** Что сознательно не положили в ссылку. В файле поля нет. */
  leftOut?: string[];
}

export interface SharePack {
  character: Character;
  leftOut: string[];
}

export function migrateCharacter(character: Character): Character {
  return { ...character, formatVersion: character.formatVersion ?? FORMAT_VERSION, rules: rulesOf(character) };
}

export function readSave(text: string, source: "file" | "link" = "file"): { characters: Character[] } | { error: string } {
  const link = source === "link";
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: link ? "Ссылка повреждена или в ней не герой этого приложения. Ничего не записано." : "Файл не похож на файл обмена этого приложения. Текущие персонажи не изменены." };
  }
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && "app" in parsed && (parsed as { app?: unknown }).app !== "rpg-hero") {
    return { error: link ? "Эта ссылка от другой программы. Ничего не записано." : "Это файл другой программы. Текущие герои не изменены." };
  }
  const incoming = Array.isArray((parsed as SaveFile)?.characters)
    ? (parsed as SaveFile).characters
    : Array.isArray(parsed)
      ? (parsed as Character[])
      : parsed && typeof parsed === "object"
        ? [parsed as Character]
        : [];
  if (!incoming.length) return { error: link ? "В ссылке нет героя. Ничего не записано." : "В файле нет персонажей. Текущие персонажи не изменены." };
  const characters: Character[] = [];
  for (const item of incoming) {
    if (!item || typeof item !== "object" || Array.isArray(item) || typeof item.id !== "string" || typeof item.name !== "string" || (item.system !== "dnd5e" && item.system !== "pf2e")) {
      return { error: link ? "В ссылке герой без имени или системы. Ничего не записано." : "В файле есть запись без имени или системы. Импорт отменён, ничего не заменено." };
    }
    if (item.progress && (!Array.isArray(item.progress.choices) || typeof item.progress.classId !== "string")) {
      return { error: link ? `У «${item.name}» сломана история развития. Ничего не записано.` : `У «${item.name}» сломана история развития. Импорт отменён.` };
    }
    if (item.dnd && (!Array.isArray(item.dnd.choices) || typeof item.dnd.classId !== "string")) {
      return { error: link ? `У «${item.name}» сломана история развития. Ничего не записано.` : `У «${item.name}» сломана история развития. Импорт отменён.` };
    }
    characters.push(migrateCharacter(item));
  }
  return { characters };
}

export function previewSave(text: string): { rows: { id: string; name: string; system: Character["system"]; level: number; edition: RulesEdition }[] } | { error: string } {
  const read = readSave(text);
  if ("error" in read) return read;
  return {
    rows: read.characters.map((character) => ({
      id: character.id,
      name: character.name,
      system: character.system,
      level: character.level || 1,
      edition: rulesOf(character).edition,
    })),
  };
}

export function applySave(current: Character[], text: string, mode: "copy" | "update"): { characters: Character[] } | { error: string } {
  const read = readSave(text);
  if ("error" in read) return read;
  if (mode === "update") {
    const map = new Map(current.map((character) => [character.id, character]));
    for (const character of read.characters) map.set(character.id, character);
    return { characters: [...map.values()] };
  }
  const used = new Set(current.map((character) => character.id));
  const copies = read.characters.map((character) => {
    if (!used.has(character.id)) {
      used.add(character.id);
      return character;
    }
    const id = `${character.id}-copy`;
    let unique = id;
    let n = 2;
    while (used.has(unique)) {
      unique = `${id}-${n}`;
      n += 1;
    }
    used.add(unique);
    return { ...character, id: unique, name: `${character.name} (копия)` };
  });
  return { characters: [...current, ...copies] };
}

/** Кладёт одного героя в список. Копия получает новый номер только если такой уже есть, и не трогает прежнего. */
export function placeHero(current: Character[], incoming: Character, mode: "copy" | "update"): { characters: Character[]; hero: Character } | { error: string } {
  const before = current.slice();
  const result = applySave(before, serialize([incoming]), mode);
  if ("error" in result) return result;
  const hero = mode === "update"
    ? result.characters.find((item) => item.id === incoming.id)
    : result.characters[result.characters.length - 1];
  if (!hero) return { error: "Не удалось записать героя. Список не изменён." };
  return { characters: result.characters, hero };
}

export function serialize(characters: Character[]): string {
  const file: SaveFile = { app: "rpg-hero", version: FORMAT_VERSION, characters: characters.map(migrateCharacter) };
  return JSON.stringify(file, null, 2);
}

/** Имя файла по имени героя, без знаков, которые ломают сохранение. */
export function heroFileName(name: string): string {
  const clean = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/g, "")
    .slice(0, 60)
    .trim();
  return `${clean || "Герой"}.json`;
}

export function shareNotice(leftOut: string[]): string {
  const parts: string[] = [];
  if (leftOut.includes("портрет")) parts.push("Портрет в ссылку не вошёл: картинка слишком тяжёлая для адреса. В файле он сохранится.");
  if (leftOut.includes("длинные описания")) parts.push("Длинные описания в ссылку не вошли. Имя, числа и выборы на месте, полный текст — в файле.");
  if (leftOut.includes("журнал бросков")) parts.push("Журнал бросков в ссылку не вошёл.");
  if (leftOut.includes("текущий бой")) parts.push("Текущий бой в ссылку не вошёл.");
  return parts.join(" ");
}

function dropFields(character: Character, keys: (keyof Character)[], label: string, leftOut: string[]): SharePack & { hit: boolean } {
  const next = { ...character };
  let hit = false;
  for (const key of keys) {
    const value = next[key];
    const present = value != null && value !== "" && !(Array.isArray(value) && value.length === 0);
    if (!present) continue;
    delete next[key];
    hit = true;
  }
  return { character: next, leftOut: hit ? [...leftOut, label] : leftOut, hit };
}

function stripLongCopy(character: Character, limit: number): { character: Character; changed: boolean } {
  const copy = structuredClone(character);
  let changed = false;
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const record = node as Record<string, unknown>;
    const keep = record.custom === true;
    if (!keep && typeof record.kind === "string" && typeof record.notes === "string" && record.notes.length > limit) {
      record.notes = "";
      changed = true;
    }
    for (const key of Object.keys(record)) {
      const value = record[key];
      if (!keep && typeof value === "string" && LONG_TEXT.has(key) && value.length > limit) {
        record[key] = "";
        changed = true;
      } else if (value && typeof value === "object") walk(value);
    }
  };
  walk(copy);
  return { character: copy, changed };
}

const TEXT_LIMITS = [600, 240, 80];

function quietPack(character: Character, leftOut: string[]): SharePack {
  const rolls = dropFields(character, ["rolls"], "журнал бросков", leftOut);
  return dropFields(rolls.character, ["combat", "dndCombat", "undo"], "текущий бой", rolls.leftOut);
}

/** Варианты ссылки: сначала полный лист, потом без тяжёлого портрета и длинных описаний. Файл при этом не режется. */
export function shareCandidates(source: Character): SharePack[] {
  const base = migrateCharacter(structuredClone(source));
  const hadPortrait = Boolean(base.photo || base.photoOriginal);
  delete base.photoOriginal;
  const photoBig = Boolean(base.photo && base.photo.length > PHOTO_LINK_MAX);
  const bodies: SharePack[] = [];
  if (base.photo && !photoBig) bodies.push({ character: base, leftOut: [] });
  if (base.photo || hadPortrait) {
    const without = { ...base };
    delete without.photo;
    bodies.push({ character: without, leftOut: ["портрет"] });
  } else bodies.push({ character: base, leftOut: [] });

  const packs: SharePack[] = [];
  const push = (pack: SharePack) => {
    if (packs.some((item) => JSON.stringify(item.character) === JSON.stringify(pack.character))) return;
    packs.push(pack);
  };
  const slim = (pack: SharePack) => {
    push(pack);
    for (const limit of TEXT_LIMITS) {
      const stripped = stripLongCopy(pack.character, limit);
      if (stripped.changed) push({ character: stripped.character, leftOut: [...pack.leftOut, "длинные описания"] });
    }
  };
  for (const body of bodies) {
    slim(body);
    slim(quietPack(body.character, body.leftOut));
  }
  return packs;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + 0x8000, bytes.length)));
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

function base64UrlToBytes(token: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(token)) return null;
  const pad = token.length % 4 === 0 ? "" : "=".repeat(4 - (token.length % 4));
  try {
    const binary = atob(token.replaceAll("-", "+").replaceAll("_", "/") + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

async function deflateRaw(text: string): Promise<Uint8Array> {
  const stream = new Blob([new TextEncoder().encode(text)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function inflateRaw(bytes: Uint8Array): Promise<string> {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const text = await new Response(stream).text();
  if (text.length > 1_500_000) throw new Error("too-big");
  return text;
}

export async function encodeShareJson(json: string): Promise<string> {
  return SHARE_MARK + bytesToBase64Url(await deflateRaw(json));
}

function packJson(pack: SharePack): string {
  const payload: SaveFile = {
    app: "rpg-hero",
    version: FORMAT_VERSION,
    characters: [pack.character],
    ...(pack.leftOut.length ? { leftOut: pack.leftOut } : {}),
  };
  return JSON.stringify(payload);
}

export async function encodeHeroLink(character: Character): Promise<{ token: string; leftOut: string[]; tooLong: boolean }> {
  const packs = shareCandidates(character);
  let last = packs[0];
  for (const pack of packs) {
    last = pack;
    const token = await encodeShareJson(packJson(pack));
    if (token.length <= SHARE_LIMIT) return { token, leftOut: pack.leftOut, tooLong: false };
  }
  return { token: "", leftOut: last?.leftOut ?? [], tooLong: true };
}

export function shareHash(token: string): string {
  return `#/h/${token}`;
}

export async function decodeHeroLink(token: string): Promise<{ character: Character; leftOut: string[] } | { error: string }> {
  if (!token.startsWith(SHARE_MARK) || token.length > SHARE_LIMIT) {
    return { error: "Ссылка повреждена или оборвалась по дороге. Герой не добавлен, список не изменён." };
  }
  const bytes = base64UrlToBytes(token.slice(SHARE_MARK.length));
  if (!bytes) return { error: "Ссылка повреждена. Герой не добавлен, список не изменён." };
  let text: string;
  try {
    text = await inflateRaw(bytes);
  } catch {
    return { error: "Ссылка повреждена. Герой не добавлен, список не изменён." };
  }
  const read = readSave(text, "link");
  if ("error" in read) return read;
  if (read.characters.length !== 1) return { error: "В ссылке должен быть один герой. Ничего не записано." };
  let leftOut: string[] = [];
  try {
    const parsed = JSON.parse(text) as { leftOut?: unknown };
    if (Array.isArray(parsed.leftOut)) leftOut = parsed.leftOut.filter((item): item is string => typeof item === "string");
  } catch {
    leftOut = [];
  }
  return { character: read.characters[0], leftOut };
}
