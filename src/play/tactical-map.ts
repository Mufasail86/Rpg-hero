import PF from "pathfinding";

export interface Cell { x: number; y: number }
export type Tile = "floor" | "wall" | "table" | "rubble" | "rune" | "brush";
export const BATTLE_MAPS = ["arena", "tavern", "clearing", "corridor", "cave", "ruins"] as const;
export type MapId = (typeof BATTLE_MAPS)[number];
export interface BattleMap { id: MapId; title: string; width: number; height: number; tiles: Tile[][] }
export const MAP_TITLE: Record<MapId, string> = {
  arena: "Зал испытаний",
  tavern: "Таверна «Три кости»",
  clearing: "Лесная поляна",
  corridor: "Коридор подземелья",
  cave: "Пещера",
  ruins: "Руины",
};
export const HERO_START: Cell = { x: 2, y: 6 };
export const ALLY_START: Cell = { x: 2, y: 3 };
export const FOE_SPAWNS: Cell[] = [{ x: 9, y: 6 }, { x: 8, y: 3 }, { x: 7, y: 6 }, { x: 9, y: 2 }];
export const cellKey = (cell: Cell) => `${cell.x},${cell.y}`;
export const sameCell = (a: Cell, b: Cell) => a.x === b.x && b.y === a.y;
export const difficult = (tile: Tile | undefined) => tile === "rubble" || tile === "brush";

const GLYPH: Record<string, Tile> = { W: "wall", ".": "floor", B: "brush", R: "rubble", T: "table", U: "rune" };

/** Авторские схемы. Рисунок клеток — свои цвета, не чужие тайлы. */
const PAINTED: Record<Exclude<MapId, "arena" | "tavern">, string[]> = {
  clearing: [
    "WWWWWWWWWWWW",
    "W.WT.B..B..W",
    "W.B...U....W",
    "W..T.....B.W",
    "W...B......W",
    "W....BRR...W",
    "W..........W",
    "W..B......BW",
    "WWWWWWWWWWWW",
  ],
  corridor: [
    "WWWWWWWWWWWW",
    "W.WW.T.WW..W",
    "W....BU....W",
    "W..W.....W.W",
    "W.W........W",
    "W..T..RR.T.W",
    "W..........W",
    "W.WW....WW.W",
    "WWWWWWWWWWWW",
  ],
  cave: [
    "WWWWWWWWWWWW",
    "WWW.B.T..WWW",
    "WW....U....W",
    "W..BB....B.W",
    "W.WW......WW",
    "W...BBRR...W",
    "W..........W",
    "WW.B....BWWW",
    "WWWWWWWWWWWW",
  ],
  ruins: [
    "WWWWWWWWWWWW",
    "W..W..T..W.W",
    "W..B..U....W",
    "W..W.....W.W",
    "W..........W",
    "W.T..BRR..TW",
    "W..........W",
    "W.W......W.W",
    "WWWWWWWWWWWW",
  ],
};

function painted(id: Exclude<MapId, "arena" | "tavern">): BattleMap {
  const rows = PAINTED[id];
  const tiles = rows.map(row => [...row].map(glyph => {
    const tile = GLYPH[glyph];
    if (!tile) throw new Error("Неизвестная клетка карты.");
    return tile;
  }));
  return { id, title: MAP_TITLE[id], width: 12, height: 9, tiles };
}

function classic(id: "arena" | "tavern"): BattleMap {
  const width = 12, height = 9;
  const tiles: Tile[][] = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => x === 0 || y === 0 || x === width - 1 || y === height - 1 ? "wall" : "floor"));
  for (const cell of id === "arena" ? [[5, 3], [5, 4], [8, 6]] : [[4, 3], [5, 3], [4, 4], [5, 4], [8, 5], [9, 5], [7, 1], [8, 1], [9, 1]]) tiles[cell[1]][cell[0]] = id === "arena" ? "wall" : "table";
  tiles[5][6] = "rubble"; tiles[5][7] = "rubble";
  tiles[2][6] = "rune";
  return { id, title: MAP_TITLE[id], width, height, tiles };
}

export function battleMap(id: MapId): BattleMap {
  return id === "arena" || id === "tavern" ? classic(id) : painted(id);
}

export function tileCaption(map: MapId, tile: Tile): string {
  if (tile === "floor") return "Пол";
  if (tile === "rune") return "Учебная руна";
  if (tile === "rubble") return "Завалы · шаг стоит вдвое";
  if (tile === "brush") return "Заросли · шаг стоит вдвое, дальняя атака сквозь них с укрытием";
  if (tile === "wall") return map === "clearing" ? "Дерево · не пройти и не видеть сквозь" : "Стена · не пройти и не видеть сквозь";
  const name = map === "tavern" ? "Стол" : map === "clearing" ? "Колода" : map === "cave" ? "Сталагмит" : map === "ruins" ? "Обломок" : "Колонна";
  return `${name} · не пройти, дальняя атака сквозь с укрытием`;
}

export function walkable(map: BattleMap, cell: Cell): boolean {
  const tile = map.tiles[cell.y]?.[cell.x];
  return tile != null && tile !== "wall" && tile !== "table";
}

export function gridDistance(a: Cell, b: Cell, system: "pf2e" | "dnd5e"): number {
  const x = Math.abs(a.x - b.x), y = Math.abs(a.y - b.y);
  return 5 * (Math.max(x, y) + (system === "pf2e" ? Math.floor(Math.min(x, y) / 2) : 0));
}

export function findPath(map: BattleMap, from: Cell, to: Cell, occupied: Cell[] = []): Cell[] {
  if (!walkable(map, to) || occupied.some(cell => sameCell(cell, to))) return [];
  const matrix = map.tiles.map((row, y) => row.map((_, x) => walkable(map, { x, y }) && !occupied.some(cell => cell.x === x && cell.y === y) ? 0 : 1));
  matrix[from.y][from.x] = 0;
  return new PF.AStarFinder({ diagonalMovement: PF.DiagonalMovement.OnlyWhenNoObstacles }).findPath(from.x, from.y, to.x, to.y, new PF.Grid(matrix)).map(([x, y]) => ({ x, y }));
}

export function pathCost(map: BattleMap, path: Cell[], system: "pf2e" | "dnd5e", diagonalBefore = 0): { feet: number; diagonals: number } {
  let feet = 0, diagonals = diagonalBefore;
  for (let index = 1; index < path.length; index++) {
    const diagonal = path[index].x !== path[index - 1].x && path[index].y !== path[index - 1].y;
    if (diagonal) diagonals++;
    const step = diagonal && system === "pf2e" && diagonals % 2 === 0 ? 10 : 5;
    feet += step * (difficult(map.tiles[path[index].y][path[index].x]) ? 2 : 1);
  }
  return { feet, diagonals };
}

export function lineOfSight(map: BattleMap, a: Cell, b: Cell): { visible: boolean; cover: number } {
  // Resolve raster ties in one direction so two tokens agree on the same ray.
  const [from, to] = a.x < b.x || a.x === b.x && a.y <= b.y ? [a, b] : [b, a];
  const line = PF.Util.expandPath([[from.x, from.y], [to.x, to.y]]).slice(1, -1);
  const tiles = line.map(([x, y]) => map.tiles[y]?.[x]);
  return { visible: !tiles.some(tile => tile === "wall"), cover: tiles.some(tile => tile === "table" || tile === "brush") ? 2 : 0 };
}

export function coneCells(map: BattleMap, from: Cell, aim: Cell, range: number, system: "pf2e" | "dnd5e"): Cell[] {
  const dx = aim.x - from.x, dy = aim.y - from.y, length = Math.hypot(dx, dy);
  if (!length) return [];
  const cells: Cell[] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const vx = x - from.x, vy = y - from.y;
    const forward = (vx * dx + vy * dy) / length;
    const side = Math.abs(vx * dy - vy * dx) / length;
    if (forward > 0 && side <= forward * (system === "pf2e" ? 1 : 0.5) + 0.3 && gridDistance(from, { x, y }, system) <= range && lineOfSight(map, from, { x, y }).visible) cells.push({ x, y });
  }
  return cells;
}
