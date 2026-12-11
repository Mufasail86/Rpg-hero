/** Ширина, с которой карта считается телефонной. Около 390 пикселей — типичный экран. */
export const ARENA_PHONE_WIDTH = 480;
const PHONE_CELL = 48;
const DESKTOP_CELL = 44;
const PHONE_TOKEN = 0.92;
const DESKTOP_TOKEN = 0.82;

export function arenaPhone(width: number): boolean {
  return width <= ARENA_PHONE_WIDTH;
}

/** Сторона клетки. На телефоне не меньше удобной зоны нажатия, на компьютере остаётся прежний размер. */
export function arenaCellSize(width: number): number {
  return arenaPhone(width) ? PHONE_CELL : DESKTOP_CELL;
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
