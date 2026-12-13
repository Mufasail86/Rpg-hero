import { describe, expect, it } from "vitest";
import {
  attackName,
  checkName,
  damageName,
  describeRoll,
  naturalVerdict,
  parseDamageFormula,
  rememberRoll,
  rollCheck,
  rollDamage,
  saveName,
} from "./sheet-roll";
import type { RollEntry } from "../types";

function faces(wanted: number[], sides: number): () => number {
  let index = 0;
  return () => {
    const face = wanted[Math.min(index, wanted.length - 1)] ?? 1;
    index += 1;
    return (face - 1) / sides;
  };
}

function entry(partial: Partial<RollEntry> = {}): RollEntry {
  return {
    id: "one",
    at: 1,
    system: "dnd5e",
    edition: "dnd-2024",
    action: "Проверка Силы",
    dice: [12],
    kept: 12,
    modifier: 3,
    total: 15,
    dc: null,
    verdict: "",
    ...partial,
  };
}

describe("бросок с листа", () => {
  it("проверка называет кость, бонус и итог по-русски", () => {
    const roll = rollCheck({
      action: checkName("Сила"),
      modifier: 3,
      system: "dnd5e",
      edition: "dnd-2024",
      rng: faces([14], 20),
    });
    expect(roll.dice).toEqual([14]);
    expect(roll.total).toBe(17);
    expect(roll.verdict).toBe("");
    const view = describeRoll(roll);
    expect(view.text).toBe("Проверка Силы. На кости 14. Бонус +3. Итог 17.");
    expect(view.text).not.toMatch(/[A-Za-z]/);
  });

  it("натуральная 20 и 1 помечаются по системе", () => {
    const modern = rollCheck({ action: "Проверка Ловкости", modifier: 1, system: "dnd5e", edition: "dnd-2024", rng: faces([20], 20) });
    const old = rollCheck({ action: "Проверка Ловкости", modifier: 1, system: "dnd5e", edition: "dnd-2014", rng: faces([20], 20) });
    const miss = rollCheck({ action: attackName("Длинный меч"), modifier: 5, system: "dnd5e", edition: "dnd-2014", kind: "attack", rng: faces([1], 20) });
    const hit = rollCheck({ action: attackName("Длинный меч"), modifier: 5, system: "dnd5e", edition: "dnd-2024", kind: "attack", rng: faces([20], 20) });
    const pf = rollCheck({ action: saveName("Стойкость"), modifier: 6, system: "pf2e", edition: "pf-remaster", rng: faces([1], 20) });
    expect(modern.verdict).toBe("Натуральная 20: критический успех.");
    expect(modern.total).toBe(21);
    expect(old.verdict).toBe("Натуральная 20. Сама по себе успех не решает.");
    expect(naturalVerdict("dnd5e", "dnd-2014", "check", 1)).toBe("Натуральная 1. Сама по себе провал не решает.");
    expect(hit.verdict).toBe("Натуральная 20: критическое попадание.");
    expect(hit.total).toBe(25);
    expect(miss.verdict).toBe("Натуральная 1: автоматический промах.");
    expect(miss.total).toBe(6);
    expect(pf.verdict).toBe("Натуральная 1: ступень успеха на одну ниже.");
    expect(naturalVerdict("pf2e", "pf-remaster", "attack", 20)).toBe("Натуральная 20: ступень успеха на одну выше.");
    expect(describeRoll(hit).text).not.toMatch(/[A-Za-z]/);
    expect(describeRoll(pf).tone).toBe("low");
    expect(describeRoll(hit).tone).toBe("high");
  });

  it("нулевой и отрицательный бонус читаются словами", () => {
    const none = rollCheck({ action: "Инициатива", modifier: 0, system: "dnd5e", edition: "dnd-2024", rng: faces([8], 20) });
    const penalty = rollCheck({ action: "Восприятие", modifier: -2, system: "pf2e", rng: faces([11], 20) });
    expect(describeRoll(none).text).toBe("Инициатива. На кости 8. Без бонуса. Итог 8.");
    expect(describeRoll(penalty).text).toBe("Восприятие. На кости 11. Бонус −2. Итог 9.");
  });

  it("урон берёт кости и только первый бонус, без повторной ярости", () => {
    expect(parseDamageFormula("1d8 рубящего+5")).toEqual({ groups: [{ count: 1, sides: 8 }], modifier: 5 });
    expect(parseDamageFormula("1к8+3")).toEqual({ groups: [{ count: 1, sides: 8 }], modifier: 3 });
    expect(parseDamageFormula("1d8 +8 ярость +3 спец. +2")).toEqual({ groups: [{ count: 1, sides: 8 }], modifier: 8 });
    expect(parseDamageFormula("2d6+1d4+3")).toEqual({ groups: [{ count: 2, sides: 6 }, { count: 1, sides: 4 }], modifier: 3 });
    expect(parseDamageFormula("1d4 колющего-1")).toEqual({ groups: [{ count: 1, sides: 4 }], modifier: -1 });
    expect(parseDamageFormula("1d8−2")).toEqual({ groups: [{ count: 1, sides: 8 }], modifier: -2 });
    expect(parseDamageFormula("нет формулы")).toBeNull();
    expect(parseDamageFormula("41d6")).toBeNull();

    const sword = rollDamage({ action: damageName("Длинный меч"), formula: "1d8 рубящего+5", rng: faces([6], 8) });
    expect(sword).toMatchObject({ dice: [6], modifier: 5, total: 11, verdict: "" });
    expect(describeRoll(sword!).text).toBe("Урон: Длинный меч. На кости 6. Бонус +5. Итог 11.");

    const rage = rollDamage({ action: damageName("Секира"), formula: "1d12 +8 ярость +3 спец. +2", rng: faces([12], 12) });
    expect(rage?.total).toBe(20);
    expect(rage?.verdict).toBe("");
    expect(describeRoll(rage!).text).not.toContain("критическ");

    const queue = [
      { face: 3, sides: 6 },
      { face: 5, sides: 6 },
      { face: 2, sides: 4 },
    ];
    const mixed = rollDamage({
      action: damageName("Топор"),
      formula: "2d6+1d4+3",
      rng: () => {
        const next = queue.shift() ?? { face: 1, sides: 6 };
        return (next.face - 1) / next.sides;
      },
    });
    expect(mixed?.dice).toEqual([3, 5, 2]);
    expect(mixed?.total).toBe(13);
    expect(describeRoll(mixed!).faces).toBe("На костях 3, 5 и 2");
  });

  it("две кости проверки говорят, какую взяли", () => {
    const view = describeRoll({ action: "Проверка Скрытности", dice: [4, 17], modifier: 5, total: 22, verdict: "" });
    expect(view.faces).toBe("На костях 4 и 17, взяли 17");
    expect(view.text).toBe("Проверка Скрытности. На костях 4 и 17, взяли 17. Бонус +5. Итог 22.");
  });

  it("названия спасбросков и атак без сырых кодов", () => {
    expect(checkName("Телосложение")).toBe("Проверка Телосложения");
    expect(saveName("Рефлексы")).toBe("Спасбросок Рефлексов");
    expect(saveName("Мудрость")).toBe("Спасбросок Мудрости");
    expect(attackName("Короткий лук")).toBe("Атака: Короткий лук");
    expect([checkName("Харизма"), saveName("Воля"), attackName("Кувалда")].join(" ")).not.toMatch(/[A-Za-z]/);
  });

  it("журнал помнит последние броски и не переписывает прежнюю строку", () => {
    const first = entry();
    const log = rememberRoll(undefined, first);
    first.total = 99;
    expect(log[0].total).toBe(15);
    const filled = Array.from({ length: 8 }, (_, index) => entry({ id: `n${index}`, total: index }));
    const next = rememberRoll(filled, entry({ id: "fresh", total: 40 }));
    expect(next).toHaveLength(8);
    expect(next[0].id).toBe("n1");
    expect(next[7].id).toBe("fresh");
    expect(next[7].dice).not.toBe(filled[0].dice);
  });
});
