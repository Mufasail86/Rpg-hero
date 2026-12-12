/** Одна спокойная строка под названием: зачем вариант нужен, без справочных чисел и чужих букв. */

function clean(value?: string): string {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function tagLine(text: string): boolean {
  if (text.includes("·")) return true;
  return /\d/.test(text) && /хит|фт|фут|скорост|круг|уров/i.test(text);
}

function clip(text: string): string {
  const line = clean(text);
  if (line.length <= 110) return line;
  return `${line.slice(0, 107).trim()}…`;
}

function sentence(value?: string): string {
  const text = clean(value);
  if (!text) return "";
  const line = text.split(/(?<=[.!?])\s/)[0] ?? text;
  if (tagLine(line) || /[A-Za-z]{3,}/.test(line)) return "";
  return clip(line);
}

export function choiceFace(parts: { reason?: string; hint?: string; short?: string; info?: string }): string {
  const reason = clean(parts.reason);
  if (reason && !tagLine(reason)) return clip(reason);
  const hint = clean(parts.hint);
  if (hint && !tagLine(hint)) return clip(hint);
  return sentence(parts.info) || sentence(parts.short) || "";
}
