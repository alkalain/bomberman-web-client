const TILE_SIZE = 790 / 15;
const MAP_WIDTH = 15;
const MAP_HEIGHT = 13;

const SPAWN_TILES = [
  { x: 1, y: 1 }, // top-left
  { x: MAP_WIDTH - 2, y: 1 }, // top-right
  { x: 1, y: MAP_HEIGHT - 2 }, // bottom-left
  { x: MAP_WIDTH - 2, y: MAP_HEIGHT - 2 }, // bottom-right
];

export const SPAWN_COULEUR = {
  bleu: 0,
  rose: 1,
  rouge: 2,
  jaune: 3,
};

// ajout d'une image pour les blocs d'eau
// poids : plus il est grand, plus le sol est fréquent
export const SOLS = [
  { src: "img/map/sol1.png", poids: 95 }, // commun, 60%
  { src: "img/map/sol2.png", poids: 2 }, // peu rare, 25 %
  { src: "img/map/sol3.png", poids: 1 }, // rare, 10%
  { src: "img/map/sol4.png", poids: 1 }, // très rare, 10%
];

// Place destructible walls on some remaining floor tiles.
export const DESTRUCTIBLE_WALL_CHANCE = 0.5; // 50% chance per eligible tile

export class GameMap {
  constructor(snapshot, tileSize) {
    if (!snapshot || !Array.isArray(snapshot.tiles)) {
      throw new TypeError("Invalid server map snapshot");
    }

    this.width = snapshot.width;
    this.height = snapshot.height;
    this.tileSize = tileSize;
    this.tiles = snapshot.tiles;
    this.grid = this.tiles;
    this.floorVariants = snapshot.floorVariants;
    this.spawnTiles = snapshot.spawnTiles;
    this.destroyedBlocks = snapshot.destroyedBlocks;
  }

  static fromSnapshot(snapshot, tileSize) {
    return new GameMap(snapshot, tileSize);
  }

  getTileAt(col, row) {
    return this.tiles[row]?.[col];
  }

  isBlockedAtPixel(x, y) {
    return this.getTileAt(
      Math.floor(x / this.tileSize),
      Math.floor(y / this.tileSize),
    ) !== 0;
  }

  getSpawnPosition(color) {
    const spawn = this.spawnTiles.find((tile) => tile.color === color);
    if (!spawn) throw new Error(`No spawn for color "${color}"`);

    return { x: spawn.x * this.tileSize, y: spawn.y * this.tileSize };
  }
}