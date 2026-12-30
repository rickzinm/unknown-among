// ===== MOTOR DE BLOCOS =====
// Monta a ilha em 3D (Three.js) da página do servidor. Nada aqui vem do jogo:
// as texturas são pintadas pixel a pixel neste arquivo.

import * as THREE from 'three';

const PX = 16; // lado de cada textura, em pixels

// Sorteio com semente: a mesma cena sai igual em toda visita
export function rng(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// ===== TEXTURAS =====
const GRASS = ['#5f9e41', '#6cad4b', '#549038', '#79ba57'];
const DIRT = ['#7a5539', '#86603f', '#6c4a31', '#946b48'];
const STONE = ['#7f8288', '#8b8e94', '#73767c', '#969a9f'];
const DEEP = ['#4a4c55', '#53555f', '#40424a', '#5c5f69'];
const LOG = ['#5e452b', '#6b5033', '#513a23'];
const PLANK = ['#b0854f', '#a87d48', '#b98e58'];

const pick = (r, list) => list[Math.floor(r() * list.length)];

function noise(p, colors) {
  for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) p.px(x, y, pick(p.r, colors));
}

// Pedra com pontos de minério
function ore(p, base, colors) {
  noise(p, base);
  for (const [cx, cy] of [[4, 4], [11, 3], [7, 9], [3, 12], [12, 12]]) {
    p.px(cx, cy, colors[0]); p.px(cx + 1, cy, colors[1]);
    p.px(cx, cy + 1, colors[1]); p.px(cx + 1, cy + 1, colors[2]);
    p.px(cx - 1, cy + 1, colors[2]);
  }
}

function boards(p, colors, seam) {
  for (let y = 0; y < PX; y++) {
    const row = Math.floor(y / 4);
    for (let x = 0; x < PX; x++) {
      const joint = x === (row % 2 ? 3 : 11);
      p.px(x, y, y % 4 === 3 || joint ? seam : colors[(row + (p.r() < 0.2 ? 1 : 0)) % colors.length]);
    }
  }
}

function leaves(p, colors, gap) {
  for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) p.px(x, y, p.r() < 0.16 ? gap : pick(p.r, colors));
}

function wool(p, base, dark, light) {
  for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
    const k = (x + y * 2) % 5;
    p.px(x, y, k === 0 && p.r() < 0.7 ? dark : k === 2 && p.r() < 0.5 ? light : base);
  }
}

const PAINT = {
  grassTop: (p) => noise(p, GRASS),
  grassSide: (p) => {
    noise(p, DIRT);
    for (let x = 0; x < PX; x++) {
      const h = 3 + Math.floor(p.r() * 3);
      for (let y = 0; y < h; y++) p.px(x, y, pick(p.r, GRASS));
    }
  },
  dirt: (p) => noise(p, DIRT),
  path: (p) => noise(p, ['#a98d5c', '#b39866', '#9c8152', '#bda373']),
  stone: (p) => noise(p, STONE),
  deep: (p) => noise(p, DEEP),
  sand: (p) => noise(p, ['#dccb95', '#e4d5a3', '#d3c088']),
  cobble: (p) => {
    noise(p, ['#56595f', '#5e6167']);
    for (const [x, y, w, h] of [[0, 0, 5, 4], [6, 0, 6, 5], [13, 1, 3, 5], [1, 5, 4, 5], [6, 6, 5, 4], [12, 7, 4, 4], [0, 11, 6, 4], [7, 11, 4, 5], [12, 12, 4, 3]]) {
      const c = pick(p.r, STONE);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.px(x + i, y + j, p.r() < 0.18 ? pick(p.r, STONE) : c);
    }
  },
  brick: (p) => {
    for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
      const row = Math.floor(y / 8);
      const seam = y % 8 === 7 || (x + row * 8) % 16 === 15;
      p.px(x, y, seam ? '#3c3e46' : pick(p.r, DEEP));
    }
  },
  coal: (p) => ore(p, STONE, ['#2b2b2f', '#1d1d20', '#3a3a40']),
  gold: (p) => ore(p, STONE, ['#ffe27a', '#f0b93a', '#c98f1e']),
  diamond: (p) => ore(p, DEEP, ['#c9fff8', '#5fe3dc', '#2fb2b4']),
  logSide: (p) => {
    for (let x = 0; x < PX; x++) {
      const c = LOG[(x * 7 + 3) % 3];
      for (let y = 0; y < PX; y++) p.px(x, y, p.r() < 0.15 ? pick(p.r, LOG) : c);
    }
  },
  logTop: (p) => {
    for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
      const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      p.px(x, y, d > 6.6 ? LOG[0] : Math.floor(d) % 2 ? PLANK[0] : '#94703f');
    }
  },
  planks: (p) => boards(p, PLANK, '#7c5a30'),
  roof: (p) => boards(p, ['#3b3f52', '#434860', '#353948'], '#23263a'),
  leaves: (p) => leaves(p, ['#3f7a30', '#4a8a39', '#356a28', '#569943'], '#234a1b'),
  blossom: (p) => leaves(p, ['#f3a9c6', '#f8bed4', '#e88fb3', '#ffd3e2'], '#c4678f'),
  farm: (p) => {
    for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) p.px(x, y, y % 4 < 2 ? pick(p.r, ['#4b3220', '#533825']) : pick(p.r, ['#6b4a30', '#745236']));
  },
  water: (p) => noise(p, ['#3f76e4', '#4a82ec', '#386cd6', '#5b90f2']),
  window: (p) => {
    p.fill('#ffcf6b');
    for (let i = 0; i < PX; i++) for (const k of [0, 7, 8, 15]) { p.px(i, k, '#6b4a24'); p.px(k, i, '#6b4a24'); }
    for (const [x, y] of [[2, 3], [3, 2], [10, 3], [11, 2], [2, 11], [10, 11]]) p.px(x, y, '#fff3c4');
  },
  lamp: (p) => {
    noise(p, ['#ffd98a', '#ffc65c', '#ffe9b8', '#f6b041']);
    for (let i = 0; i < PX; i++) for (const k of [0, 15]) { p.px(i, k, '#8a5a24'); p.px(k, i, '#8a5a24'); }
  },
  chest: (p) => {
    noise(p, ['#a5702f', '#9a6829', '#ad7836']);
    for (let i = 0; i < PX; i++) for (const k of [0, 15]) { p.px(i, k, '#3f2a12'); p.px(k, i, '#3f2a12'); }
    for (let x = 1; x < 15; x++) p.px(x, 6, '#3f2a12');
    for (const [x, y] of [[7, 5], [8, 5], [7, 6], [8, 6], [7, 7], [8, 7]]) p.px(x, y, '#d8dade');
  },
  door: (p) => {
    boards(p, ['#6d4a28', '#76522e'], '#4a3018');
    p.px(12, 8, '#ffd76b'); p.px(12, 9, '#d9a93a');
  },
  red: (p) => wool(p, '#b5302c', '#9a2522', '#c9423c'),
  blue: (p) => wool(p, '#33489f', '#293b87', '#4059b8'),
  yellow: (p) => wool(p, '#edbd32', '#d3a322', '#f8d05a'),
  white: (p) => wool(p, '#e7eaec', '#cfd4d8', '#f7f9fa'),
  black: (p) => wool(p, '#1d1e23', '#141519', '#2b2d34'),
  mossy: (p) => {
    PAINT.cobble(p);
    for (let i = 0; i < 70; i++) {
      const x = Math.floor(p.r() * PX), y = Math.floor(p.r() * p.r() * PX);
      p.px(x, y, pick(p.r, GRASS));
    }
  },
  darkPlanks: (p) => boards(p, ['#6e4d2c', '#66472a', '#775433'], '#3f2a17'),
  stoneBrick: (p) => {
    for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
      const row = Math.floor(y / 8);
      const seam = y % 8 === 7 || (x + row * 8) % 16 === 15;
      const light = y % 8 === 0;
      p.px(x, y, seam ? '#55585f' : light ? '#a4a8ae' : pick(p.r, STONE));
    }
  },
  iron: (p) => ore(p, STONE, ['#f1d3bd', '#d8ab8b', '#a87a5c']),
  amethyst: (p) => noise(p, ['#b98cff', '#9a68ea', '#d9bcff', '#7b4fd0']),
  pumpkinSide: (p) => {
    for (let x = 0; x < PX; x++) for (let y = 0; y < PX; y++) p.px(x, y, x % 4 === 3 ? '#b75f14' : pick(p.r, ['#e58a1f', '#d97d19', '#ee9729']));
  },
  pumpkinTop: (p) => {
    noise(p, ['#d97d19', '#c96f14']);
    for (let x = 6; x < 10; x++) for (let y = 6; y < 10; y++) p.px(x, y, '#6b7a2a');
  },
  hay: (p) => {
    for (let x = 0; x < PX; x++) for (let y = 0; y < PX; y++) p.px(x, y, y === 4 || y === 11 ? '#9c4a2a' : pick(p.r, ['#dcb83d', '#c9a32f', '#e9ca55']));
  },
  books: (p) => {
    boards(p, PLANK, '#7c5a30');
    for (const y0 of [1, 9]) for (let x = 1; x < 15; x++) {
      const c = pick(p.r, ['#a53b36', '#3b5ba8', '#4a8a46', '#c9a23c', '#6f4a9c']);
      for (let y = y0 + (p.r() < 0.3 ? 1 : 0); y < y0 + 6; y++) p.px(x, y, c);
    }
  },
  crafting: (p) => {
    boards(p, ['#9c6b38', '#8f6032'], '#5a3a1c');
    for (let i = 0; i < PX; i++) for (const k of [0, 5, 10, 15]) { p.px(i, k, '#4a2f16'); p.px(k, i, '#4a2f16'); }
  },
  furnace: (p) => {
    noise(p, STONE);
    for (let x = 4; x < 12; x++) for (let y = 8; y < 14; y++) p.px(x, y, y > 11 ? pick(p.r, ['#ff9a2e', '#ffcf4a', '#e8601c']) : '#1c1c20');
    for (let x = 3; x < 13; x++) p.px(x, 4, '#3a3c42');
  },
  iron_bar: (p) => noise(p, ['#b9bdc4', '#a7abb3', '#cdd1d6']),
  dark: (p) => p.fill('#0b0a0f'),
  sail: (p) => {
    noise(p, ['#e9e2d0', '#ded6c2', '#f3eddd']);
    for (let i = 0; i < PX; i++) for (const k of [0, 5, 10, 15]) p.px(i, k, '#8a6a42');
  },
  hexSign: (p) => {
    boards(p, PLANK, '#7c5a30');
    for (const [x, y] of [[7, 3], [8, 3], [6, 4], [9, 4], [5, 5], [10, 5], [4, 6], [11, 6], [3, 7], [12, 7], [5, 9], [6, 9], [7, 9], [8, 9], [9, 9], [10, 9], [6, 11], [9, 11], [7, 12], [8, 12]]) p.px(x, y, '#2a1a0a');
  },
  // Plantas: fundo transparente, desenhadas em dois planos cruzados
  wheat: (p) => {
    for (const x of [2, 5, 8, 11, 14]) {
      const top = 3 + Math.floor(p.r() * 3);
      for (let y = top; y < PX; y++) p.px(x, y, y < top + 5 ? pick(p.r, ['#e2c04d', '#d1a93a']) : '#8f9c38');
      p.px(x - 1, top + 1, '#e2c04d'); p.px(x + 1, top + 2, '#d1a93a'); p.px(x - 1, top + 3, '#d1a93a');
    }
  },
  tallGrass: (p) => {
    for (let x = 1; x < PX; x += 2) for (let y = 6 + Math.floor(p.r() * 7); y < PX; y++) p.px(x, y, pick(p.r, GRASS));
  },
  poppy: (p) => flower(p, '#d8362f', '#8f1f1b'),
  daisy: (p) => flower(p, '#f3f5f7', '#f0c53a'),
  violet: (p) => flower(p, '#8f6be0', '#f0c53a'),
  bluebell: (p) => flower(p, '#4f86f0', '#cfe0ff'),
  mushroom: (p) => {
    for (let y = 11; y < PX; y++) { p.px(7, y, '#e8ddc8'); p.px(8, y, '#cfc3ac'); }
    for (const [y, a, b] of [[8, 6, 9], [9, 5, 10], [10, 4, 11]]) for (let x = a; x <= b; x++) p.px(x, y, '#c8372f');
    p.px(6, 9, '#fff'); p.px(9, 10, '#fff');
  },
  reed: (p) => {
    for (const x of [3, 7, 12]) for (let y = Math.floor(p.r() * 4); y < PX; y++) p.px(x, y, y % 5 === 0 ? '#5d8f3a' : '#8cc265');
  },
};

function flower(p, petal, core) {
  for (let y = 9; y < PX; y++) p.px(7, y, '#3f7a30');
  p.px(8, 12, '#4a8a39');
  for (const [x, y] of [[6, 6], [7, 5], [8, 6], [7, 7], [6, 7], [8, 7], [6, 5], [8, 5], [7, 8]]) p.px(x, y, petal);
  p.px(7, 6, core);
}

const PLANTS = new Set(['wheat', 'tallGrass', 'poppy', 'daisy', 'violet', 'bluebell', 'mushroom', 'reed']);
const GLOW = new Set(['window', 'lamp', 'amethyst']);

// Blocos com faces diferentes; os demais usam a mesma textura em tudo
const BLOCKS = {
  grass: { top: 'grassTop', side: 'grassSide', bottom: 'dirt' },
  log: { top: 'logTop', side: 'logSide', bottom: 'logTop' },
  path: { top: 'path', side: 'dirt', bottom: 'dirt' },
  farm: { top: 'farm', side: 'dirt', bottom: 'dirt' },
  pumpkin: { top: 'pumpkinTop', side: 'pumpkinSide', bottom: 'pumpkinTop' },
  hay: { top: 'hay', side: 'hay', bottom: 'hay' },
};

const materials = new Map();

function material(tile) {
  if (materials.has(tile)) return materials.get(tile);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PX;
  const g = canvas.getContext('2d');
  const r = rng([...tile].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 2147483646 + 1);
  PAINT[tile]({
    r,
    px(x, y, c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); },
    fill(c) { g.fillStyle = c; g.fillRect(0, 0, PX, PX); },
  });

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter; // pixels nítidos de perto
  map.anisotropy = 4;

  let mat;
  if (GLOW.has(tile)) mat = new THREE.MeshBasicMaterial({ map });
  else if (PLANTS.has(tile)) mat = new THREE.MeshLambertMaterial({ map, alphaTest: 0.5 });
  else if (tile === 'water') mat = new THREE.MeshLambertMaterial({ map, transparent: true, opacity: 0.82, emissive: 0x12306e, emissiveIntensity: 0.5 });
  else mat = new THREE.MeshLambertMaterial({ map, vertexColors: true });

  materials.set(tile, mat);
  return mat;
}

// ===== MUNDO =====
const FACES = [
  { dir: [-1, 0, 0], face: 'side', u: 1, v: 2, corners: [[0, 1, 0, 0, 1], [0, 0, 0, 0, 0], [0, 1, 1, 1, 1], [0, 0, 1, 1, 0]] },
  { dir: [1, 0, 0], face: 'side', u: 1, v: 2, corners: [[1, 1, 1, 0, 1], [1, 0, 1, 0, 0], [1, 1, 0, 1, 1], [1, 0, 0, 1, 0]] },
  { dir: [0, -1, 0], face: 'bottom', u: 0, v: 2, corners: [[1, 0, 1, 1, 0], [0, 0, 1, 0, 0], [1, 0, 0, 1, 1], [0, 0, 0, 0, 1]] },
  { dir: [0, 1, 0], face: 'top', u: 0, v: 2, corners: [[0, 1, 1, 1, 1], [1, 1, 1, 0, 1], [0, 1, 0, 1, 0], [1, 1, 0, 0, 0]] },
  { dir: [0, 0, -1], face: 'side', u: 0, v: 1, corners: [[1, 0, 0, 0, 0], [0, 0, 0, 1, 0], [1, 1, 0, 0, 1], [0, 1, 0, 1, 1]] },
  { dir: [0, 0, 1], face: 'side', u: 0, v: 1, corners: [[0, 0, 1, 0, 0], [1, 0, 1, 1, 0], [0, 1, 1, 0, 1], [1, 1, 1, 1, 1]] },
];

const SHADE = [0.45, 0.64, 0.82, 1]; // sombra de canto, da mais fechada à aberta

export class World {
  constructor() {
    this.blocks = new Map();
    this.buckets = new Map(); // um conjunto de faces por textura
  }

  set(x, y, z, type) {
    if (type) this.blocks.set(`${x},${y},${z}`, type);
    else this.blocks.delete(`${x},${y},${z}`);
  }

  get(x, y, z) { return this.blocks.get(`${x},${y},${z}`); }

  fill(x0, y0, z0, x1, y1, z1, type) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.set(x, y, z, type);
  }

  solid(x, y, z) {
    const b = this.get(x, y, z);
    return !!b && b !== 'water' && !PLANTS.has(b);
  }

  // Altura do primeiro espaço livre numa coluna
  top(x, z) {
    let y = 30;
    while (y > -30 && !this.solid(x, y - 1, z)) y--;
    return y;
  }

  bucket(tile) {
    if (!this.buckets.has(tile)) this.buckets.set(tile, { pos: [], nor: [], uv: [], col: [], idx: [] });
    return this.buckets.get(tile);
  }

  quad(tile, verts, normal, shades) {
    const b = this.bucket(tile);
    const n = b.pos.length / 3;
    verts.forEach(([x, y, z, u, v], i) => {
      b.pos.push(x, y, z);
      b.nor.push(...normal);
      b.uv.push(u, v);
      const s = shades ? shades[i] : 1;
      b.col.push(s, s, s);
    });
    // Escolhe a diagonal que não deixa a sombra de canto "quebrada"
    if (shades && shades[0] + shades[3] > shades[1] + shades[2]) b.idx.push(n, n + 1, n + 3, n, n + 3, n + 2);
    else b.idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }

  // Peça menor que um bloco: tocha, cerca, telhado em degrau, cama...
  box(x, y, z, w, h, d, tile) {
    const size = [w, h, d];
    for (const f of FACES) {
      const verts = f.corners.map(([cx, cy, cz, u, v]) => {
        const [fu, fv] = f.dir[1] ? [w, d] : f.dir[0] ? [d, h] : [w, h];
        return [x + cx * size[0], y + cy * size[1], z + cz * size[2], u * Math.min(fu, 1), v * Math.min(fv, 1)];
      });
      this.quad(tile, verts, f.dir);
    }
  }

  // Dois planos em X, cada um com frente e verso. A normal aponta para cima
  // para a planta receber a mesma luz do chão.
  plant(x, y, z, tile) {
    const a = 0.15, b = 0.85;
    for (const [x0, z0, x1, z1] of [[a, a, b, b], [b, b, a, a], [b, a, a, b], [a, b, b, a]]) {
      this.quad(tile, [[x + x0, y, z + z0, 0, 0], [x + x1, y, z + z1, 1, 0], [x + x0, y + 1, z + z0, 0, 1], [x + x1, y + 1, z + z1, 1, 1]], [0, 1, 0]);
    }
  }

  // Junta tudo em poucas malhas: só entram as faces que ficam à vista
  build() {
    for (const [key, type] of this.blocks) {
      const p = key.split(',').map(Number);
      if (PLANTS.has(type)) { this.plant(...p, type); continue; }

      const def = BLOCKS[type];
      for (const f of FACES) {
        const q = p.map((v, i) => v + f.dir[i]);
        if (this.solid(...q)) continue;
        if (type === 'water' && this.get(...q) === 'water') continue;

        const shades = f.corners.map((c) => {
          const at = (du, dv) => {
            const s = [...q];
            if (du) s[f.u] += c[f.u] ? 1 : -1;
            if (dv) s[f.v] += c[f.v] ? 1 : -1;
            return this.solid(...s) ? 1 : 0;
          };
          const a = at(1, 0), b = at(0, 1);
          return SHADE[a && b ? 0 : 3 - (a + b + at(1, 1))];
        });
        const drop = type === 'water' && !this.get(p[0], p[1] + 1, p[2]) ? 0.12 : 0; // água um pouco abaixo da borda
        const verts = f.corners.map(([x, y, z, u, v]) => [p[0] + x, p[1] + y - (y ? drop : 0), p[2] + z, u, v]);
        this.quad(def ? def[f.face] : type, verts, f.dir, shades);
      }
    }

    const group = new THREE.Group();
    for (const [tile, b] of this.buckets) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      geo.setIndex(b.idx);
      const mesh = new THREE.Mesh(geo, material(tile));
      mesh.castShadow = !GLOW.has(tile) && !PLANTS.has(tile) && tile !== 'water';
      mesh.receiveShadow = !GLOW.has(tile) && !PLANTS.has(tile);
      group.add(mesh);
    }
    return group;
  }
}

// ===== PEÇAS DE CENÁRIO =====
export function tree(w, x, y, z, h, tile = 'leaves', wide = 2) {
  for (let dy = -2; dy <= 1; dy++) {
    const rad = dy < 0 ? wide : wide - 1;
    for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
      if (Math.abs(dx) === rad && Math.abs(dz) === rad && (dy === 1 || (dy < 0 && (x + z + dx + dy) % 2))) continue;
      w.set(x + dx, y + h + dy, z + dz, tile);
    }
  }
  for (let i = 0; i < h; i++) w.set(x, y + i, z, 'log');
}

export function lampPost(w, x, y, z) {
  w.box(x + 0.4, y, z + 0.4, 0.2, 1.3, 0.2, 'logSide');
  w.box(x + 0.27, y + 1.3, z + 0.27, 0.46, 0.46, 0.46, 'lamp');
  w.box(x + 0.22, y + 1.76, z + 0.22, 0.56, 0.1, 0.56, 'roof');
}

export function fence(w, x, y, z, alongX) {
  w.box(x + 0.38, y, z + 0.38, 0.24, 1, 0.24, 'planks');
  for (const h of [0.35, 0.72]) {
    if (alongX) w.box(x, y + h, z + 0.44, 1, 0.14, 0.12, 'planks');
    else w.box(x + 0.44, y + h, z, 0.12, 0.14, 1, 'planks');
  }
}

export function chest(w, x, y, z) { w.box(x + 0.06, y, z + 0.06, 0.88, 0.84, 0.88, 'chest'); }

// Cabana com o canto em (x, y, z), porta virada para +z. Largura 7, profundidade 5.
export function cabin(w, x, y, z) {
  w.fill(x, y - 1, z, x + 6, y - 1, z + 4, 'cobble');
  w.fill(x, y, z, x + 6, y, z + 4, 'cobble');
  w.fill(x, y + 1, z, x + 6, y + 2, z + 4, 'planks');
  w.fill(x + 1, y, z + 1, x + 5, y + 2, z + 3, null);
  for (const cx of [x, x + 6]) for (const cz of [z, z + 4]) w.fill(cx, y, cz, cx, y + 2, cz, 'log');
  for (const wx of [x + 1, x + 5]) w.set(wx, y + 1, z + 4, 'window');
  w.set(x, y + 1, z + 2, 'window');
  w.set(x + 6, y + 1, z + 2, 'window');
  w.fill(x + 2, y + 1, z, x + 4, y + 1, z, 'window');
  w.fill(x + 3, y, z + 4, x + 3, y + 1, z + 4, 'door');

  // Telhado em degraus, com a cumeeira ao longo de x
  for (let i = 0; i < 4; i++) {
    const ry = y + 2.5 + i * 0.75;
    w.box(x - 0.6, ry, z + 5.6 - 1 - i, 8.2, 0.75, 1, 'roof');
    w.box(x - 0.6, ry, z - 0.6 + i, 8.2, 0.75, 1, 'roof');
    if (i < 3) for (const gx of [x, x + 6]) w.box(gx + 0.02, ry, z + 0.4 + i, 0.96, 0.75, 4.2 - 2 * i, 'planks');
  }
  w.fill(x + 5, y + 3, z + 1, x + 5, y + 6, z + 1, 'cobble');
}

export function clouds(seed, count, area, y) {
  const r = rng(seed);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, emissive: 0x6f7fa8, emissiveIntensity: 0.35 });
  const group = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(2 + r() * 3, 0.5, 1.4 + r() * 1.8), mat);
      m.position.set((k - 1) * 1.6, k === 1 ? 0.25 : 0, (r() - 0.5) * 1.2);
      c.add(m);
    }
    // Em anel, para não ficarem paradas em cima do cenário
    const angle = ((i + r() * 0.6) / count) * Math.PI * 2;
    const dist = area * (0.42 + r() * 0.14);
    c.position.set(Math.cos(angle) * dist, y + r() * 2.4, Math.sin(angle) * dist);
    group.add(c);
  }
  return group;
}

// ===== ILHA DO TOPO DA PÁGINA =====
// Moinho: torre de pedra, telhado em degraus e pás que giram (devolvidas à parte)
function windmill(w, x, y, z) {
  w.fill(x, y, z, x + 3, y + 1, z + 3, 'mossy');
  w.fill(x, y + 2, z, x + 3, y + 6, z + 3, 'stoneBrick');
  for (const cx of [x, x + 3]) for (const cz of [z, z + 3]) w.fill(cx, y + 2, cz, cx, y + 6, cz, 'log');
  w.set(x + 1, y + 4, z + 3, 'window');
  w.set(x + 3, y + 3, z + 1, 'window');
  w.fill(x + 2, y, z + 3, x + 2, y + 1, z + 3, 'door');
  for (let i = 0; i < 4; i++) w.box(x - 0.5 + i * 0.6, y + 7 + i * 0.55, z - 0.5 + i * 0.6, 5 - i * 1.2, 0.55, 5 - i * 1.2, 'roof');

  const blades = new World();
  blades.box(-0.3, -0.3, -0.1, 0.6, 0.6, 0.6, 'logSide');
  blades.box(-0.12, 0.3, 0.1, 0.24, 3.6, 0.16, 'planks');
  blades.box(0.12, 1.2, 0.12, 1, 2.7, 0.08, 'sail');
  const one = blades.build();
  const sails = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const blade = one.clone();
    blade.rotation.z = (i * Math.PI) / 2;
    sails.add(blade);
  }
  // À frente da beirada do telhado (que vai até z + 4.5), para as pás não a atravessarem
  w.box(x + 1.8, y + 5.4, z + 4, 0.4, 0.4, 0.8, 'logSide'); // eixo
  sails.position.set(x + 2, y + 5.6, z + 4.85);
  return sails;
}

// Entrada de mina: morro de pedra, escoras, trilho e carrinho cheio de minério
function mine(w, x, y, z) {
  const r = rng(5);
  for (let dx = 0; dx <= 5; dx++) for (let dz = 0; dz <= 3; dz++) {
    const h = 5 - Math.abs(dx - 2.5) - (3 - dz) * 0.5 + r();
    for (let dy = 0; dy < h; dy++) w.set(x + dx, y + dy, z + dz, dy >= h - 1 && r() < 0.6 ? 'grass' : r() < 0.12 ? 'iron' : r() < 0.12 ? 'coal' : 'stone');
  }
  w.fill(x + 2, y, z + 1, x + 3, y + 2, z + 3, null);
  w.fill(x + 2, y, z, x + 3, y + 2, z, 'dark');
  for (const px of [x + 1.75, x + 3.95]) w.box(px, y, z + 3.9, 0.3, 3, 0.3, 'logSide');
  w.box(x + 1.6, y + 3, z + 3.85, 2.8, 0.35, 0.4, 'darkPlanks');
  w.box(x + 2.7, y + 2.45, z + 3.9, 0.45, 0.45, 0.35, 'lamp');
  for (let i = 0; i < 7; i++) w.box(x + 2.45, y + 0.01, z + 1.4 + i * 0.8, 1.1, 0.07, 0.24, 'darkPlanks');
  for (const rx of [2.65, 3.25]) w.box(x + rx, y + 0.08, z + 1.2, 0.1, 0.07, 5.8, 'iron_bar');
  w.box(x + 2.5, y + 0.3, z + 5.2, 1, 0.6, 1.2, 'iron_bar');
  w.box(x + 2.62, y + 0.9, z + 5.32, 0.4, 0.3, 0.5, 'diamond');
  w.box(x + 3.05, y + 0.9, z + 5.6, 0.35, 0.25, 0.4, 'gold');
}

// Ilhota solta, com a sua própria vegetação ou um cacho de cristais
function islet(seed, radius, crystal) {
  const w = new World();
  const r = rng(seed);
  for (let x = -radius; x <= radius; x++) for (let z = -radius; z <= radius; z++) {
    const d = Math.hypot(x, z);
    if (d > radius + 0.3) continue;
    w.set(x, 0, z, 'grass');
    const depth = Math.round((1 - d / (radius + 1)) * radius * 1.8 + r());
    for (let y = 1; y <= depth; y++) w.set(x, -y, z, y < 2 ? 'dirt' : r() < 0.15 ? 'iron' : 'stone');
  }
  if (crystal) {
    for (const [x, y, z, h] of [[0, 1, 0, 2.2], [0.5, 1, 0.4, 1.3], [-0.5, 1, 0.2, 0.9]]) w.box(x + 0.25, y, z + 0.25, 0.5, h, 0.5, 'amethyst');
    w.set(1, 1, -1, 'violet');
    w.set(-1, 1, 1, 'bluebell');
  } else {
    tree(w, 0, 1, 0, 3, 'blossom', 2);
    w.set(1, 1, 2, 'daisy');
    w.set(-2, 1, 0, 'tallGrass');
  }
  return w.build();
}

export function island() {
  const w = new World();
  const r = rng(77);
  const R = 12.2;

  for (let x = -14; x <= 14; x++) for (let z = -14; z <= 14; z++) {
    const d = Math.hypot(x, z) + Math.sin(x * 1.7) * 0.55 + Math.cos(z * 1.3 + x) * 0.55;
    if (d > R) continue;
    let depth = Math.round(Math.pow(1 - d / R, 0.65) * 9.5 + r() * 1.8);
    if (r() < 0.05 && d < R - 2) depth += 2 + Math.floor(r() * 3); // pontas de rocha penduradas
    w.set(x, 0, z, 'grass');
    for (let y = 1; y <= depth; y++) {
      const roll = r();
      let type = y <= 2 ? 'dirt' : y <= 6 ? 'stone' : 'deep';
      if (type === 'stone' && roll < 0.12) type = roll < 0.03 ? 'gold' : roll < 0.07 ? 'iron' : 'coal';
      if (type === 'deep' && roll < 0.14) type = 'diamond';
      w.set(x, -y, z, type);
    }
    // Cristais brilhando por baixo
    if (d < R - 3 && r() < 0.035) w.box(x + 0.25, -depth - 1.1, z + 0.25, 0.5, 1.1, 0.5, 'amethyst');
  }

  // Morro atrás da casa
  w.fill(-9, 1, -5, -7, 1, -1, 'grass');
  w.fill(-8, 2, -4, -8, 2, -3, 'grass');

  cabin(w, -3, 1, -7);
  // Varanda e placa da Hexer
  for (const px of [-2.9, 3.6]) w.box(px, 1, -1.4, 0.24, 2.4, 0.24, 'logSide');
  w.box(-3.2, 3.4, -2.6, 7.4, 0.2, 1.6, 'darkPlanks');
  w.box(1.1, 2.4, -1.95, 0.9, 0.8, 0.08, 'hexSign');
  w.set(-3, 1, -2, 'books');
  w.set(3, 1, -2, 'crafting');
  w.set(4, 1, -3, 'furnace');

  const sails = windmill(w, -9, 1, -9);
  mine(w, 5, 1, -10);

  tree(w, 10, 1, -2, 5, 'blossom', 2);
  tree(w, -10, 1, 0, 4, 'leaves', 2);
  tree(w, 2, 1, -11, 4, 'leaves', 2);
  tree(w, -2, 1, -11, 3, 'blossom', 1);
  tree(w, 10, 1, 4, 3, 'leaves', 1);

  // Caminho da porta até a borda, calçado
  for (const [x, z] of [[0, -2], [0, -1], [0, 0], [0, 1], [1, 2], [1, 3], [1, 4], [2, 5], [2, 6], [2, 7], [2, 8], [2, 9], [2, 10], [2, 11]]) {
    for (const xx of [x, x + 1]) if (w.get(xx, 0, z)) w.set(xx, 0, z, r() < 0.28 ? 'stoneBrick' : 'path');
  }

  // Lago com ponte e cachoeira caindo pela borda
  for (let x = 6; x <= 13; x++) for (let z = 1; z <= 4; z++) {
    if (!w.get(x, 0, z) || (x === 6 && (z === 1 || z === 4))) continue;
    w.set(x, 0, z, 'water');
  }
  for (let z = 1; z <= 4; z++) {
    let edge = 13;
    while (edge > 0 && !w.get(edge, 0, z)) edge--;
    for (let y = 0; y >= -6 - (z % 3); y--) w.set(edge + 1, y, z, 'water');
  }
  for (let z = 0; z <= 5; z++) {
    const lift = z === 0 || z === 5 ? 0 : 0.3;
    w.box(8, 0.95 + lift, z, 2, 0.18, 1, 'darkPlanks');
    for (const px of [8, 9.82]) w.box(px, 1.1 + lift, z + 0.4, 0.18, 0.7, 0.18, 'planks');
  }
  for (const [x, z] of [[5, 2], [5, 3], [11, 0], [7, 5]]) if (w.get(x, 0, z) === 'grass' && !w.get(x, 1, z)) w.set(x, 1, z, 'reed');

  // Horta cercada, com abóboras, feno e espantalho
  w.fill(-8, 0, 3, -3, 0, 7, 'farm');
  for (let x = -8; x <= -3; x++) for (let z = 3; z <= 7; z++) if (w.get(x, 0, z) && x !== -5) w.set(x, 1, z, x === -3 && z % 2 ? 'pumpkin' : 'wheat');
  w.fill(-5, 0, 3, -5, 0, 7, 'water');
  for (let x = -8; x <= -3; x++) if (w.get(x, 0, 2)) fence(w, x, 1, 2, true);
  for (let z = 3; z <= 7; z++) if (w.get(-2, 0, z)) fence(w, -2, 1, z, false);
  w.set(-9, 1, 1, 'hay'); w.set(-8, 1, 1, 'hay'); w.set(-9, 2, 1, 'hay');
  w.box(-6.6, 1, 5.4, 0.2, 1.5, 0.2, 'logSide');
  w.box(-7.2, 1.9, 5.4, 1.4, 0.2, 0.2, 'logSide');
  w.box(-6.85, 2.5, 5.15, 0.7, 0.65, 0.7, 'pumpkinSide');

  // Fogueira com bancos de tronco
  for (const [x, z, wx, wz] of [[-2.0, 9.0, 0.3, 1.6], [0.7, 9.0, 0.3, 1.6], [-1.3, 8.1, 1.6, 0.3]]) w.box(x, 1, z, wx, 0.4, wz, 'logSide');
  const fx = -0.45, fz = 9.75; // centro da fogueira
  w.box(fx - 0.5, 1, fz - 0.5, 1, 0.05, 1, 'dark');
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, s = 0.3 + (i % 3) * 0.05;
    w.box(fx + Math.cos(a) * 0.68 - s / 2, 1, fz + Math.sin(a) * 0.68 - s / 2, s, 0.18 + (i % 2) * 0.08, s, i % 4 ? 'cobble' : 'mossy');
  }
  for (const [ex, ez] of [[-0.3, -0.15], [0.12, -0.28], [0.18, 0.18], [-0.2, 0.22], [-0.02, -0.02]]) w.box(fx + ex, 1.05, fz + ez, 0.14, 0.07, 0.14, 'lamp');

  chest(w, -4, 1, -1);
  lampPost(w, -1, 1, 1);
  lampPost(w, 4, 1, 7);
  lampPost(w, 4, 1, 0);
  lampPost(w, -3, 1, 9);

  const flowers = ['poppy', 'daisy', 'violet', 'bluebell', 'tallGrass', 'tallGrass', 'tallGrass', 'mushroom'];
  for (let i = 0; i < 110; i++) {
    const x = Math.floor(r() * 25) - 12, z = Math.floor(r() * 25) - 12;
    const porch = x >= -4 && x <= 5 && z >= -3 && z <= -1;
    if (!porch && w.get(x, 0, z) === 'grass' && !w.get(x, 1, z)) w.set(x, 1, z, flowers[Math.floor(r() * flowers.length)]);
  }

  // Cemitério com lápides tortas e velas
  for (const [x, z, h] of [[6, 6, 1.1], [8, 6, 0.8], [6, 8, 0.9], [9, 7, 1.2]]) {
    w.box(x + 0.15, 1, z + 0.35, 0.7, h, 0.25, 'stoneBrick');
    w.box(x + 0.25, 1 + h, z + 0.35, 0.5, 0.2, 0.25, 'mossy');
    w.box(x + 0.75, 1, z + 0.7, 0.12, 0.3, 0.12, 'sail');
    w.box(x + 0.75, 1.3, z + 0.7, 0.12, 0.14, 0.12, 'lamp');
  }
  for (let x = 5; x <= 9; x++) if (w.get(x, 0, 5)) fence(w, x, 1, 5, true);

  // Poço de pedra com telhadinho
  w.box(-10, 1, -4, 2, 0.8, 0.3, 'mossy'); w.box(-10, 1, -2.3, 2, 0.8, 0.3, 'mossy');
  w.box(-10, 1, -3.7, 0.3, 0.8, 1.4, 'mossy'); w.box(-8.3, 1, -3.7, 0.3, 0.8, 1.4, 'mossy');
  w.box(-9.7, 1.45, -3.7, 1.4, 0.1, 1.4, 'water');
  for (const px of [-10, -8.2]) w.box(px, 1.8, -3.1, 0.2, 1.4, 0.2, 'logSide');
  w.box(-10.3, 3.2, -3.9, 2.6, 0.3, 1.8, 'roof'); w.box(-9.9, 3.5, -3.6, 1.8, 0.3, 1.2, 'roof');

  // Banca de feira
  for (const [px, pz] of [[6, -4], [8.8, -4], [6, -2.4], [8.8, -2.4]]) w.box(px, 1, pz, 0.2, 2, 0.2, 'logSide');
  w.box(6, 1, -2.6, 3, 0.8, 0.5, 'darkPlanks');
  for (let i = 0; i < 6; i++) w.box(5.8 + i * 0.56, 3, -4.2, 0.56, 0.2, 2.2, i % 2 ? 'white' : 'red');
  w.box(6.3, 1.8, -2.5, 0.4, 0.4, 0.4, 'pumpkinSide'); w.box(7.3, 1.8, -2.5, 0.4, 0.3, 0.4, 'amethyst'); w.box(8.2, 1.8, -2.5, 0.4, 0.35, 0.4, 'hay');

  const group = w.build();
  sails.rotation.z = Math.PI / 4; // moinho parado, em X
  group.add(sails);

  // Lenha inclinada para o centro
  const bark = new THREE.MeshLambertMaterial({ color: 0x5a3b22 });
  const charred = new THREE.MeshLambertMaterial({ color: 0x1d130d, emissive: 0xc2410c, emissiveIntensity: 0.35 });
  for (let i = 0; i < 5; i++) {
    const log = new THREE.Group();
    const low = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.55, 0.17), bark);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.32, 0.17), charred);
    low.position.y = 0.275;
    tip.position.y = 0.71;
    low.castShadow = tip.castShadow = true;
    log.add(low, tip);
    const turn = (i / 5) * Math.PI * 2;
    log.position.set(-0.45 + Math.cos(turn) * 0.46, 1.04, 9.75 + Math.sin(turn) * 0.46);
    log.rotation.set(-Math.sin(turn) * 0.62, 0, Math.cos(turn) * 0.62);
    group.add(log);
  }

  // Chamas: línguas de fogo do amarelo no miolo ao vermelho nas pontas
  const flames = [
    [0, 0, 0.3, 0.95, 0xff7a1c], [0.02, 0.02, 0.18, 0.7, 0xffd24a], [0, 0.04, 0.09, 0.42, 0xfff3c0],
    [-0.22, 0.05, 0.16, 0.6, 0xe8431c], [0.22, -0.06, 0.15, 0.68, 0xff5a1a], [0.05, -0.22, 0.14, 0.52, 0xff8c22], [-0.08, 0.21, 0.13, 0.46, 0xffb02e],
  ].map(([dx, dz, size, height, color], i) => {
    const geo = new THREE.BoxGeometry(size, height, size).translate(0, height / 2, 0);
    const f = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.88, depthWrite: i < 3 }));
    f.position.set(-0.45 + dx, 1.1, 9.75 + dz);
    f.userData.phase = i * 1.7;
    group.add(f);
    return f;
  });

  // Faíscas que sobem e somem
  const spark = new THREE.BoxGeometry(0.07, 0.07, 0.07);
  const sparks = Array.from({ length: 14 }, (_, i) => {
    const s = new THREE.Mesh(spark, new THREE.MeshBasicMaterial({ color: i % 3 ? 0xffb02e : 0xfff0a8, transparent: true }));
    s.userData.phase = i / 14;
    group.add(s);
    return s;
  });

  const puff = new THREE.BoxGeometry(0.6, 0.6, 0.6);
  const smoke = Array.from({ length: 6 }, (_, i) => {
    const s = new THREE.Mesh(puff, new THREE.MeshBasicMaterial({ color: 0xbfc4d4, transparent: true, depthWrite: false }));
    s.userData = { x: 2.5, y: 8.2, z: -5.5, phase: i / 6 };
    group.add(s);
    return s;
  });

  const islets = [[21, 2, false, -14, 2, 7], [43, 2, true, 13.5, -5, 7], [65, 1, true, 11, 6, -10]].map(([seed, radius, crystal, x, y, z]) => {
    const s = islet(seed, radius, crystal);
    s.position.set(x, y, z);
    s.userData.y = y;
    group.add(s);
    return s;
  });

  // Luz quente dos lampiões, da fogueira e da mina
  const lamps = [[-0.5, 2.8, 1.5], [4.5, 2.8, 7.5], [-2.5, 2.8, 9.5], [-0.4, 2.2, 9.7], [8, 3.4, -5.6], [0.5, 2.8, -1.2]].map(([x, y, z]) => {
    const l = new THREE.PointLight(0xffa64d, 0, 11, 1.6);
    l.position.set(x, y, z);
    group.add(l);
    return l;
  });

  return { group, lamps, flames, sparks, smoke, islets };
}

export { THREE };
