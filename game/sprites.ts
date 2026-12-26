import { c, RampName } from "./palette";

// Seeded RNG so variants are stable.
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Pixel buffer: generators draw palette colors pixel by pixel.
export class Pix {
  w: number; h: number; data: (string | null)[];
  constructor(w: number, h: number) { this.w = w; this.h = h; this.data = new Array(w * h).fill(null); }
  set(x: number, y: number, col: string) {
    x = Math.round(x); y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = col;
  }
  get(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.data[y * this.w + x] : null; }
  rect(x: number, y: number, w: number, h: number, col: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, col);
  }
  // Isometric diamond top face, 2:1 lines. cx,cy = center, hw = half width.
  diamond(cx: number, cy: number, hw: number, col: string, colL?: string, colR?: string) {
    for (let dy = -hw / 2; dy <= hw / 2; dy++) {
      const span = hw - Math.abs(dy) * 2;
      for (let dx = -span; dx <= span; dx++) {
        const colr = dx < 0 && colL ? colL : dx > 0 && colR ? colR : col;
        this.set(cx + dx, cy + dy, colr);
      }
    }
  }
  // Iso box: top diamond + left/right earth/wall sides. Sun top-left:
  // top lightest, left mid, right darkest of the ramp.
  isoBox(cx: number, topY: number, hw: number, depth: number, ramp: RampName, topRamp?: RampName) {
    const tr = topRamp ?? ramp;
    // filled side walls: left face mid value, right face darkest (sun top-left)
    for (let dx = -hw; dx <= hw; dx++) {
      const edgeY = topY + (hw - Math.abs(dx)) / 2;
      for (let d = 1; d <= depth; d++)
        this.set(cx + dx, edgeY + d, dx <= 0 ? c(ramp, 2) : c(ramp, 1));
      this.set(cx + dx, edgeY + depth, c(ramp, 0)); // contact line
    }
    this.diamond(cx, topY, hw, c(tr, 3), c(tr, 3), c(tr, 2));
  }
  // Cluster blob (leaf clump): irregular, shaded by normal to top-left light.
  clump(cx: number, cy: number, r: number, ramp: RampName, rand: () => number, sway = 0) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.sqrt(x * x + y * y * 1.6) + (rand() - 0.5) * r * 0.55;
      if (d > r) continue;
      const light = (-x - y) / (r * 2) + 0.5; // top-left bright
      const idx = Math.max(0, Math.min(4, Math.floor(light * 5 + (rand() - 0.5) * 0.8)));
      this.set(cx + x + sway, cy + y, c(ramp, idx));
    }
    // stray leaf pixels at edges
    for (let i = 0; i < r; i++) {
      const a = rand() * Math.PI * 2;
      this.set(cx + Math.cos(a) * (r + 1) + sway, cy + Math.sin(a) * r * 0.7, c(ramp, 3));
    }
  }
  shadow(cx: number, cy: number, hw: number) {
    // pre-baked dithered drop shadow toward bottom-right
    for (let dy = -hw / 4; dy <= hw / 4; dy++) {
      const span = hw - Math.abs(dy) * 4;
      for (let dx = -span; dx <= span; dx++) {
        if (((dx + dy) & 1) === 0 && !this.get(cx + dx + 3, cy + dy + 2))
          this.set(cx + dx + 3, cy + dy + 2, "rgba(30,60,70,0.35)");
      }
    }
  }
  cleanup() {
    // remove orphan single pixels (no same-color neighbour)
    const kill: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const v = this.get(x, y); if (!v) continue;
      const n = [this.get(x + 1, y), this.get(x - 1, y), this.get(x, y + 1), this.get(x, y - 1)];
      if (!n.includes(v) && n.every((m) => m === null)) kill.push(y * this.w + x);
    }
    kill.forEach((i) => (this.data[i] = null));
  }
  mirror() {
    const out = new Pix(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const v = this.get(x, y); if (v) out.set(this.w - 1 - x, y, v);
    }
    return out;
  }
  toCanvas(): HTMLCanvasElement {
    const cv = document.createElement("canvas"); cv.width = this.w; cv.height = this.h;
    const ctx = cv.getContext("2d")!;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const v = this.data[y * this.w + x]; if (!v) continue;
      ctx.fillStyle = v; ctx.fillRect(x, y, 1, 1);
    }
    return cv;
  }
}

function tree(ramp: RampName, seed: number, frame: number, trunkH = 14): Pix {
  const p = new Pix(48, 56), rand = rng(seed);
  p.shadow(24, 50, 13);
  // trunk with selective outline (dark bark, never black)
  for (let y = 0; y < trunkH; y++) {
    const wdt = y > trunkH - 4 ? 4 : 3;
    p.rect(24 - Math.floor(wdt / 2), 50 - y, wdt, 1, c("bark", y % 3 === 0 ? 1 : 2));
    p.set(24 - Math.floor(wdt / 2), 50 - y, c("bark", 0));
  }
  const sway = [0, 1, 0, -1][frame % 4];
  const clumps = 5 + Math.floor(rand() * 3);
  for (let i = 0; i < clumps; i++) {
    const a = (i / clumps) * Math.PI * 2 + rand();
    const cx = 24 + Math.cos(a) * (6 + rand() * 7);
    const cy = 50 - trunkH - 8 + Math.sin(a) * 6 - rand() * 6;
    p.clump(cx, cy, 7 + rand() * 5, ramp, rand, i % 2 ? sway : 0);
  }
  p.clump(24, 50 - trunkH - 14, 9, ramp, rand, sway);
  // falling petals/leaves for sakura/maple
  if (ramp === "sakura" || ramp === "maple")
    for (let i = 0; i < 6; i++) p.set(10 + rand() * 28, 30 + rand() * 18 + ((frame * 3 + i * 5) % 6), c(ramp, 4));
  p.cleanup();
  return p;
}

function building(seed: number, opts: { front: number; depth: number; height: number; shrine?: boolean }): Pix {
  const { front, depth, height, shrine } = opts;
  const p = new Pix(80, 72), rand = rng(seed);
  const cx = 40, baseY = 62;
  p.shadow(cx, baseY, front);
  // stone base
  p.isoBox(cx, baseY - 4, front, 4, "stone");
  // plaster walls: left face lighter (sun), right face darker
  const wallTop = baseY - 4 - height;
  for (let y = wallTop; y < baseY - 4; y++) {
    for (let x = -front; x <= 0; x++) if (y >= wallTop + Math.abs(x) / 2 - front / 2) p.set(cx + x, y, c("plaster", 3));
    for (let x = 0; x <= front; x++) if (y >= wallTop + Math.abs(x) / 2 - front / 2) p.set(cx + x, y, c("plaster", 2));
  }
  // wood beams + lattice windows
  for (let x = -front; x <= front; x += 8) p.rect(cx + x, wallTop + Math.abs(x) / 2 - front / 2 + 2, 2, height - 4, c("wood", 1));
  const win = (x: number, y: number) => { p.rect(x, y, 6, 8, c("paper", 3)); p.rect(x, y, 6, 1, c("wood", 0)); p.rect(x + 2, y, 1, 8, c("wood", 1)); p.rect(x, y + 4, 6, 1, c("wood", 1)); };
  win(cx - front + 5, wallTop + 6); win(cx + front - 12, wallTop + 6);
  p.rect(cx - 3, baseY - 4 - 12, 7, 12, c("wood", 1)); // door
  if (shrine) { p.rect(cx - 5, wallTop + 2, 11, 3, c("lacquer", 2)); }
  // layered roof tiles with eave shadow + ridge cap
  const roofY = wallTop - depth / 2;
  for (let layer = 0; layer < 3; layer++) {
    const hw = front + 6 - layer * 5, y = roofY + layer * 3;
    p.diamond(cx, y, hw, c("roof", 2 + layer > 4 ? 4 : 2 + layer), c("roof", 3), c("roof", 1));
    for (let x = -hw; x <= hw; x += 4) p.set(cx + x, y + Math.abs(x) / 2 > hw / 2 ? y : y + (hw - Math.abs(x)) / 2, c("roof", 0));
  }
  p.rect(cx - front / 2, roofY - 3, front, 3, c("roof", 4)); // ridge
  if (rand() > 0.5) p.rect(cx + front - 8, roofY + 4, 3, 6, c("stone", 2)); // chimney variant
  p.cleanup();
  return p;
}

function torii(): Pix {
  const p = new Pix(56, 52);
  p.shadow(28, 47, 16);
  p.rect(12, 14, 4, 32, c("lacquer", 2)); p.rect(40, 14, 4, 32, c("lacquer", 1));
  p.rect(12, 14, 1, 32, c("lacquer", 3)); p.rect(40, 14, 1, 32, c("lacquer", 0));
  p.rect(4, 6, 48, 5, c("lacquer", 2)); p.rect(4, 6, 48, 1, c("lacquer", 4)); p.rect(4, 10, 48, 1, c("lacquer", 0));
  p.rect(2, 4, 6, 3, c("lacquer", 2)); p.rect(48, 4, 6, 3, c("lacquer", 1)); // upturned ends
  p.rect(10, 18, 36, 3, c("lacquer", 2));
  p.rect(26, 11, 4, 7, c("lacquer", 1));
  p.cleanup(); return p;
}

function lantern(seed: number): Pix {
  const p = new Pix(24, 36), rand = rng(seed);
  p.shadow(12, 32, 7);
  p.isoBox(12, 30, 7, 3, "stone");
  p.rect(10, 18, 4, 10, c("stone", 2)); p.set(10, 18, c("stone", 3));
  p.rect(7, 10, 10, 8, c("stone", 3));
  p.rect(9, 12, 6, 4, rand() > 0.5 ? "#ffd98a" : c("paper", 4)); // lit window
  p.diamond(12, 8, 9, c("stone", 2), c("stone", 3), c("stone", 1));
  p.rect(11, 3, 2, 3, c("stone", 1));
  p.cleanup(); return p;
}

function rock(seed: number): Pix {
  const p = new Pix(36, 28), rand = rng(seed);
  p.shadow(18, 23, 12);
  p.clump(18, 16, 10, "stone", rand); p.clump(11, 19, 6, "stone", rand); p.clump(26, 19, 6, "stone", rand);
  for (let i = 0; i < 8; i++) p.set(8 + rand() * 20, 10 + rand() * 6, c("grass", 3)); // moss
  p.cleanup(); return p;
}

function flowers(seed: number): Pix {
  const p = new Pix(36, 24), rand = rng(seed);
  p.diamond(18, 14, 16, c("grass", 2), c("grass", 3), c("grass", 1));
  const cols: RampName[] = ["sakura", "maple", "paper"];
  for (let i = 0; i < 22; i++) {
    const x = 4 + rand() * 28, y = 8 + rand() * 12;
    p.set(x, y + 1, c("foliage", 2)); p.set(x, y, c(cols[i % 3], 3)); p.set(x + 1, y, c(cols[i % 3], 4));
  }
  p.cleanup(); return p;
}

function bridge(): Pix {
  const p = new Pix(64, 36);
  for (let x = 2; x < 62; x++) {
    const arch = Math.round(Math.sin((x / 64) * Math.PI) * 8);
    p.rect(x, 26 - arch, 1, 3, c("lacquer", 2));
    p.set(x, 25 - arch, c("lacquer", 3));
    if (x % 8 === 0) p.rect(x, 18 - arch, 2, 8, c("lacquer", 1));
    p.set(x, 17 - arch, c("wood", 2));
  }
  p.cleanup(); return p;
}

function watermill(seed: number, frame: number): Pix {
  const p = building(seed, { front: 20, depth: 16, height: 18 });
  // wheel with pre-baked rotation frames (no runtime rotation)
  const cx = 62, cy = 48, r = 13, off = (frame % 4) * (Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const a = off + (i / 8) * Math.PI * 2;
    for (let d = 0; d <= r; d++) p.set(cx + Math.cos(a) * d, cy + Math.sin(a) * d, c("wood", 1));
    p.rect(cx + Math.cos(a) * r - 2, cy + Math.sin(a) * r - 1, 4, 3, c("wood", 2));
  }
  for (let a = 0; a < Math.PI * 2; a += 0.08) p.set(cx + Math.cos(a) * r, cy + Math.sin(a) * r, c("wood", 0));
  p.rect(cx - 2, cy - 2, 4, 4, c("bark", 1));
  p.cleanup(); return p;
}

export interface SpriteMeta { anchorX: number; anchorY: number; footprint: [number, number]; frames: number }
export const SPRITE_META: Record<string, SpriteMeta> = {
  torii: { anchorX: 0.5, anchorY: 0.92, footprint: [2, 1], frames: 1 },
  shrine: { anchorX: 0.5, anchorY: 0.9, footprint: [2, 2], frames: 1 },
  house: { anchorX: 0.5, anchorY: 0.9, footprint: [2, 2], frames: 1 },
  watermill: { anchorX: 0.5, anchorY: 0.9, footprint: [2, 2], frames: 4 },
  sakura: { anchorX: 0.5, anchorY: 0.92, footprint: [1, 1], frames: 4 },
  pine: { anchorX: 0.5, anchorY: 0.92, footprint: [1, 1], frames: 4 },
  maple: { anchorX: 0.5, anchorY: 0.92, footprint: [1, 1], frames: 4 },
  lantern: { anchorX: 0.5, anchorY: 0.92, footprint: [1, 1], frames: 1 },
  bridge: { anchorX: 0.5, anchorY: 0.85, footprint: [3, 1], frames: 1 },
  rock: { anchorX: 0.5, anchorY: 0.88, footprint: [1, 1], frames: 1 },
  flowers: { anchorX: 0.5, anchorY: 0.8, footprint: [1, 1], frames: 1 },
};

// Asset layer: registry by key. A hand-drawn PNG/Aseprite sheet can replace
// a generator by registering the same key + SPRITE_META, no game code change.
export function generateSprite(key: string, variant = 0, facing = 0, frame = 0): Pix {
  const seed = 1000 + variant * 7919 + key.length * 131;
  let p: Pix;
  switch (key) {
    case "torii": p = torii(); break;
    case "shrine": p = building(seed, { front: 22, depth: 18, height: 20, shrine: true }); break;
    case "house": p = building(seed, { front: 20 + variant * 2, depth: 16, height: 16 + variant * 2 }); break;
    case "watermill": p = watermill(seed, frame); break;
    case "sakura": p = tree("sakura", seed, frame); break;
    case "pine": p = tree("foliage", seed, frame, 18); break;
    case "maple": p = tree("maple", seed, frame); break;
    case "lantern": p = lantern(seed); break;
    case "bridge": p = bridge(); break;
    case "rock": p = rock(seed); break;
    case "flowers": p = flowers(seed); break;
    default: p = rock(seed);
  }
  return facing % 2 === 1 ? p.mirror() : p; // R rotates by mirroring (2 facings)
}
