import { describe, expect, it } from "vitest";
import { bestiaryCatalog } from "../data/bestiary";
import { arenaBand, arenaRoster, challengeLabel, type ArenaEdition } from "./arena-foes";
import { battleRoller, executeTactical, heroActor, rules2014, startTactical, weaponNick } from "./tactical";
import { ALLY_START, BATTLE_MAPS, FOE_SPAWNS, HERO_START, battleMap, findPath, lineOfSight, pathCost, walkable } from "./tactical-map";
import { damageFormula, equipTraining, trainingStats } from "./training";
import { veteran2014 } from "./veteran";
import { starterDraft } from "../beginner";
import { createCharacter } from "../create";

describe("существа открытых справочников", () => {
  const editions: ArenaEdition[] = ["dnd-2014", "dnd-2024", "pf-remaster"];

  it.each(editions)("%s: есть существа каждой силы и без латинских имён", edition => {
    const rows = arenaRoster(edition);
    expect(rows.length).toBeGreaterThanOrEqual(12);
    expect(rows.some(row => row.name === "Волк")).toBe(true);
    expect(rows.some(row => /гоблин/i.test(row.name))).toBe(true);
    expect(rows.some(row => row.name === "Тролль" || row.name === "Лесной тролль" || row.name === "Огр" || row.name === "Огр-воин")).toBe(true);
    for (const band of ["слабая", "средняя", "сильная"] as const) expect(rows.filter(row => row.band === band).length).toBeGreaterThanOrEqual(3);
    expect(new Set(rows.map(row => row.kind)).size).toBeGreaterThanOrEqual(3);
    for (const row of rows) {
      expect(row.name).not.toMatch(/[A-Za-z]/);
      expect(row.kind).not.toMatch(/[A-Za-z]/);
      expect(challengeLabel(row, edition)).not.toMatch(/[A-Za-z]/);
      expect(damageFormula(row.damage)).toBeTruthy();
      expect(row.ac).toBeGreaterThanOrEqual(8);
      expect(row.hp).toBeGreaterThan(0);
      expect(row.speed).toBeGreaterThanOrEqual(15);
      expect(arenaBand(row.rank)).toBe(row.band);
      const card = bestiaryCatalog().find(card => card.id === row.id && card.edition === edition);
      expect(card?.ac).toBe(row.ac);
      expect(card?.hp).toBe(row.hp);
    }
  });

  it("гоблин 2014 года бьёт скимитаром из справочника", () => {
    const goblin = arenaRoster("dnd-2014").find(row => row.id === "goblin");
    expect(goblin).toMatchObject({ name: "Гоблин", ac: 15, hp: 7, speed: 30, attack: 4, damage: "1d6+2", reach: 5, initiative: 2, rangedAttack: 4, range: 80 });
    expect(goblin?.saves.dex).toBe(2);
    expect(goblin?.saves.str).toBe(-1);
  });

  it("гоблин-воин ремастера берёт удар и испытания из ядра чудовищ", () => {
    const goblin = arenaRoster("pf-remaster").find(row => row.id === "goblin-warrior");
    expect(goblin).toMatchObject({ name: "Гоблин-воин", ac: 16, hp: 6, speed: 25, attack: 7, damage: "1d6", reach: 5, agile: true, initiative: 2 });
    expect(goblin?.saves).toMatchObject({ fort: 5, ref: 7, will: 3, str: 0, dex: 3 });
    expect(goblin?.rangedAttack).toBe(7);
    expect(goblin?.band).toBe("слабая");
  });
});

describe("новые карты и правила 2014 года", () => {
  it("на каждой карте есть путь, руна, трудная местность и место для четырёх существ", () => {
    for (const id of BATTLE_MAPS) {
      const map = battleMap(id);
      expect(map.tiles).toHaveLength(9);
      expect(map.tiles.every(row => row.length === 12)).toBe(true);
      expect(map.tiles[2][6]).toBe("rune");
      for (const cell of [HERO_START, ALLY_START, ...FOE_SPAWNS]) {
        expect(walkable(map, cell), `${id} ${cell.x},${cell.y}`).toBe(true);
        expect(map.tiles[cell.y][cell.x]).not.toBe("rune");
      }
      for (const spawn of FOE_SPAWNS) expect(findPath(map, spawn, HERO_START).length).toBeGreaterThan(1);
      expect(map.tiles.some(row => row.includes("rubble") || row.includes("brush"))).toBe(true);
      expect(map.tiles.some(row => row.includes("wall"))).toBe(true);
    }
  });

  it("заросли стоят вдвое и дают укрытие, стена закрывает обзор", () => {
    const clearing = battleMap("clearing");
    expect(pathCost(clearing, [{ x: 4, y: 5 }, { x: 5, y: 5 }], "dnd5e").feet).toBe(10);
    expect(lineOfSight(clearing, { x: 3, y: 4 }, { x: 8, y: 4 })).toEqual({ visible: true, cover: 2 });
    const corridor = battleMap("corridor");
    expect(lineOfSight(corridor, { x: 1, y: 4 }, { x: 4, y: 4 }).visible).toBe(false);
    expect(walkable(corridor, { x: 2, y: 4 })).toBe(false);
  });

  it("несколько существ выходят со своими числами и бьют по своим правилам", () => {
    const made = createCharacter(starterDraft("dnd5e", "боец", "Ученик").draft);
    if (!made.ok) throw new Error(made.error);
    const wolf = arenaRoster("dnd-2024").find(row => row.reach > 0 && row.rangedAttack == null);
    const second = arenaRoster("dnd-2024").find(row => row.id !== wolf?.id && row.reach > 0);
    expect(wolf && second).toBeTruthy();
    const state = startTactical(made.character, { map: "clearing", scenario: "duel", difficulty: "hard", ally: "none", foes: [wolf!.id, wolf!.id, second!.id] }, battleRoller(true, [20, 1, 1, 1]));
    const foes = state.actors.filter(row => row.team === "enemy");
    expect(foes).toHaveLength(3);
    expect(foes.map(row => row.name)).toContain(`${wolf!.name}, второй`);
    expect(foes[0]).toMatchObject({ ac: wolf!.ac, maxHp: wolf!.hp, attack: wolf!.attack, damage: wolf!.damage, roster: true });
    expect(foes[0].ac).not.toBe(heroActor(state).ac);
    const after = executeTactical(made.character, state, { type: "end" }, () => 8);
    const moved = after.actors.find(row => row.id === "foe-1")!;
    expect(moved.pos).not.toEqual(foes[0].pos);
    expect(after.log.some(row => row.title.startsWith("Атака ·") || row.kind === "move")).toBe(true);
  });

  it("воин 2014 года дерётся по листу и без рассечения", () => {
    const hero = veteran2014();
    expect(rules2014(hero)).toBe(true);
    expect(hero.features.some(row => row.name === "Мастерство оружия")).toBe(false);
    const armed = equipTraining(hero, "shortsword", "", false, "dagger");
    expect(trainingStats(armed).weapons.some(weapon => weaponNick(armed, weapon))).toBe(false);
    const state = startTactical(armed, { map: "ruins", scenario: "duel", difficulty: "easy", ally: "none" }, battleRoller(true, [18, 2]));
    expect(heroActor(state).ac).toBe(trainingStats(armed).ac);
    const guard = state.actors.find(row => row.id === "guard")!;
    guard.pos = { x: 3, y: 6 };
    const attack = trainingStats(armed).weapons[0].attack;
    const struck = executeTactical(armed, state, { type: "attack", target: "guard", weapon: 0 }, battleRoller(true, [14, 4]));
    expect(struck.log.some(row => row.detail.includes(`к20 14`) && row.detail.includes(`= ${14 + attack}`) && row.detail.includes("против КБ"))).toBe(true);
    expect(struck.actors.find(row => row.id === "guard")!.hp).toBeLessThan(guard.hp);
    const rogue = createCharacter(starterDraft("dnd5e", "разведчик", "Тень").draft);
    if (!rogue.ok) throw new Error(rogue.error);
    const paired = equipTraining(rogue.character, "shortsword", "leather", false, "dagger");
    expect(trainingStats(paired).weapons.some(weapon => weapon.nick)).toBe(true);
    paired.rules = { ...paired.rules!, edition: "dnd-2014" };
    expect(weaponNick(paired, trainingStats(paired).weapons.find(weapon => weapon.nick))).toBe(false);
    const opened = startTactical(paired, { map: "tavern", scenario: "dummy", difficulty: "easy" }, battleRoller(true, [20, 1, 1, 1]));
    const foe = opened.actors.find(row => row.id === "guard")!;
    foe.pos = { x: 3, y: 6 };
    const first = executeTactical(paired, opened, { type: "attack", target: "guard", weapon: 0 }, battleRoller(true, [1]));
    heroActor(first).dnd.bonus = false;
    expect(() => executeTactical(paired, first, { type: "attack", target: "guard", weapon: 1, extra: true }, battleRoller(true, [12, 3]))).toThrow(/бонусное/);
    const open = equipTraining(hero, "longsword", "", false);
    const contestState = startTactical(open, { map: "cave", scenario: "duel", difficulty: "easy", ally: "none" }, battleRoller(true, [12, 3]));
    const near = contestState.actors.find(row => row.id === "guard")!;
    near.pos = { x: 3, y: 6 };
    const contest = executeTactical(open, contestState, { type: "action", action: "grapple", target: "guard" }, battleRoller(true, [18, 2]));
    expect(contest.log.some(row => row.title === "Состязание" && row.detail.includes("сравнение бросков"))).toBe(true);
    expect(contest.actors.find(row => row.id === "guard")?.effects.some(row => row.id === "grabbed")).toBe(true);
  });
});
