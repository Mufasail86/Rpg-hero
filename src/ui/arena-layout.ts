/** Ширина, с которой карта считается телефонной. Около 390 пикселей — типичный экран. */
export const ARENA_PHONE_WIDTH = 480;
const PHONE_CELL = 48;
const PHONE_TOKEN = 0.92;
const DESKTOP_TOKEN = 0.82;
const MAP_COLUMNS = 12;

export function arenaPhone(width: number): boolean {
  return width <= ARENA_PHONE_WIDTH;
}

/**
 * Сторона клетки. На телефоне это удобная зона нажатия.
 * На компьютере 12 клеток занимают колонку карты: поле больше не остаётся мелким окном посреди пустого места.
 */
export function arenaCellSize(width: number): number {
  if (arenaPhone(width)) return PHONE_CELL;
  const sideNav = width >= 1100 ? 220 : 0;
  const actionColumn = width > 1040 ? 292 : 0;
  const chrome = sideNav ? 72 : 40;
  const fitted = Math.floor((width - sideNav - actionColumn - chrome) / MAP_COLUMNS);
  return Math.min(96, Math.max(64, fitted));
}

/** Верх ползунка. На компьютере карту можно увеличить ещё сильнее стартового размера. */
export function arenaCellMax(width: number): number {
  return arenaPhone(width) ? 72 : 112;
}

/** Нижний предел ползунка. На телефоне клетку нельзя уменьшить ниже зоны нажатия. */
export function arenaCellMin(width: number): number {
  return arenaPhone(width) ? PHONE_CELL : 28;
}

/** Доля клетки, которую занимает жетон. Отступ для центрирования — половина остатка. */
export function arenaTokenScale(width: number): number {
  return arenaPhone(width) ? PHONE_TOKEN : DESKTOP_TOKEN;
}

export function arenaTokenInset(width: number): number {
  return (1 - arenaTokenScale(width)) / 2;
}

/** Прокрутка, чтобы жетоны оказались в видимой области. Если они помещаются, кадр ставится по центру. */
export function arenaScrollToFit(
  view: { width: number; height: number },
  box: { left: number; top: number; right: number; bottom: number },
  pad = 12,
): { left: number; top: number } {
  const boxW = Math.max(0, box.right - box.left);
  const boxH = Math.max(0, box.bottom - box.top);
  const left = boxW + pad * 2 <= view.width ? box.left - (view.width - boxW) / 2 : box.left - pad;
  const top = boxH + pad * 2 <= view.height ? box.top - (view.height - boxH) / 2 : box.top - pad;
  return { left: Math.max(0, left), top: Math.max(0, top) };
}
