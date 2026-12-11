import { describe, expect, it } from "vitest";
import { arenaCellMin, arenaCellSize, arenaScrollToFit, arenaTokenInset, arenaTokenScale } from "./arena-layout";

describe("размер клеток арены", () => {
  it("на ширине телефона клетка и жетон остаются удобными для нажатия", () => {
    expect(arenaCellSize(390)).toBe(48);
    expect(arenaCellMin(390)).toBe(48);
    expect(arenaTokenScale(390)).toBe(0.92);
    expect(arenaCellSize(390) * arenaTokenScale(390)).toBeGreaterThanOrEqual(44);
    expect(arenaTokenInset(390)).toBeCloseTo(0.04);
  });

  it("на узком экране кадр показывает и героя, и стража", () => {
    const frame = arenaScrollToFit({ width: 349, height: 432 }, { left: 98, top: 290, right: 382, bottom: 334 });
    expect(frame.left).toBeGreaterThan(0);
    expect(frame.left).toBeLessThan(98);
    expect(frame.left + 349).toBeGreaterThan(382);
  });

  it("на компьютере размер клетки не меняется", () => {
    expect(arenaCellSize(1366)).toBe(44);
    expect(arenaCellMin(1366)).toBe(28);
    expect(arenaTokenScale(1366)).toBe(0.82);
    expect(arenaTokenInset(1366)).toBeCloseTo(0.09);
  });
});
