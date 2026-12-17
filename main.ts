// A tiny kitchen robot, dusted in flour, proudly presenting a very
// lopsided loaf. Drawn shape by shape onto a supersampled canvas and
// encoded as a 1024x1024 PNG with only the Node standard library.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const SS = 2;                 // supersampling factor for smooth edges
const W = 1024 * SS;
const buf = new Uint8Array(W * W * 4);

type RGB = [number, number, number];
const INK: RGB = [74, 44, 32];

function setPx(x: number, y: number, c: RGB) {
  if (x < 0 || y < 0 || x >= W || y >= W) return;
  const i = (y * W + x) * 4;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255;
}

// Fill every pixel whose centre (in 1024-space) satisfies the predicate.
function fill(x0: number, y0: number, x1: number, y1: number,
              inside: (x: number, y: number) => boolean, c: RGB) {
  const ax = Math.max(0, Math.floor(x0 * SS)), bx = Math.min(W - 1, Math.ceil(x1 * SS));
  const ay = Math.max(0, Math.floor(y0 * SS)), by = Math.min(W - 1, Math.ceil(y1 * SS));
  for (let y = ay; y <= by; y++)
    for (let x = ax; x <= bx; x++)
      if (inside((x + 0.5) / SS, (y + 0.5) / SS)) setPx(x, y, c);
}

function disc(cx: number, cy: number, r: number, c: RGB) {
  fill(cx - r, cy - r, cx + r, cy + r,
       (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r, c);
}

function ellipse(cx: number, cy: number, rx: number, ry: number,
                 angleDeg: number, c: RGB) {
  const a = angleDeg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const R = Math.max(rx, ry);
  fill(cx - R, cy - R, cx + R, cy + R, (x, y) => {
    const dx = x - cx, dy = y - cy;
    const u = (dx * ca + dy * sa) / rx, v = (-dx * sa + dy * ca) / ry;
    return u * u + v * v <= 1;
  }, c);
}

function rrect(x: number, y: number, w: number, h: number, r: number, c: RGB) {
  fill(x, y, x + w, y + h, (px, py) => {
    const qx = Math.max(x + r, Math.min(px, x + w - r));
    const qy = Math.max(y + r, Math.min(py, y + h - r));
    return (px - qx) ** 2 + (py - qy) ** 2 <= r * r;
  }, c);
}

function capsule(x1: number, y1: number, x2: number, y2: number,
                 thick: number, c: RGB) {
  const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy;
  fill(Math.min(x1, x2) - thick, Math.min(y1, y2) - thick,
       Math.max(x1, x2) + thick, Math.max(y1, y2) + thick, (px, py) => {
    let t = ((px - x1) * dx + (py - y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return (px - (x1 + t * dx)) ** 2 + (py - (y1 + t * dy)) ** 2 <= thick * thick;
  }, c);
}

function poly(pts: [number, number][], c: RGB) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  fill(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys),
       (px, py) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > py) !== (yj > py) &&
          px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }, c);
}

// Deterministic pseudo-random for flour dust and sparkles.
let seed = 1234567;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }

function sparkle(cx: number, cy: number, r: number, c: RGB) {
  poly([[cx, cy - r], [cx + r * 0.22, cy - r * 0.22], [cx + r, cy],
        [cx + r * 0.22, cy + r * 0.22], [cx, cy + r],
        [cx - r * 0.22, cy + r * 0.22], [cx - r, cy],
        [cx - r * 0.22, cy - r * 0.22]], c);
}

function heart(cx: number, cy: number, s: number, c: RGB) {
  disc(cx - s * 0.42, cy - s * 0.25, s * 0.48, c);
  disc(cx + s * 0.42, cy - s * 0.25, s * 0.48, c);
  poly([[cx - s * 0.85, cy - s * 0.05], [cx + s * 0.85, cy - s * 0.05],
        [cx, cy + s * 1.05]], c);
}

// ---- scene -------------------------------------------------------------
const WALL: RGB = [254, 233, 201], TILE: RGB = [246, 214, 172]; // revision: warmer wall
fill(0, 0, 1024, 1024, () => true, WALL);
// soft wall tiles
for (let ty = 0; ty < 8; ty++)
  for (let tx = 0; tx < 8; tx++)
    if ((tx + ty) % 2 === 0) rrect(tx * 128 + 6, ty * 104 + 6, 116, 92, 14, TILE);
// arched window, upper left, with a morning sun
rrect(56, 64, 252, 330, 120, INK);
rrect(72, 80, 220, 298, 104, [178, 226, 240]);
disc(150, 168, 46, [255, 205, 84]);
ellipse(228, 150, 52, 24, 0, [255, 255, 255]);
ellipse(196, 300, 86, 34, 0, [255, 255, 255]);
capsule(182, 84, 182, 376, 7, INK);
capsule(76, 238, 288, 238, 7, INK);
// hanging utensils, upper right
capsule(760, 70, 760, 150, 6, INK);
ellipse(760, 196, 34, 52, 0, INK);
ellipse(760, 196, 24, 42, 0, [196, 205, 214]);
capsule(868, 70, 868, 146, 6, INK);
disc(868, 188, 42, INK);
disc(868, 188, 33, [196, 205, 214]);
for (let i = -1; i <= 1; i++) capsule(868 + i * 16, 160, 868 + i * 16, 216, 4, [140, 152, 164]);
// shelf with jars
rrect(700, 300, 280, 18, 8, [166, 106, 66]);
rrect(724, 226, 56, 74, 10, [226, 120, 92]);
rrect(724, 214, 56, 18, 8, INK);
rrect(806, 240, 48, 60, 10, [120, 184, 168]);
rrect(806, 228, 48, 18, 8, INK);
rrect(878, 218, 62, 82, 10, [244, 190, 96]);
rrect(878, 206, 62, 18, 8, INK);
// floor / counter
fill(0, 836, 1024, 1024, () => true, [196, 132, 84]);
fill(0, 836, 1024, 856, () => true, [172, 108, 64]);
ellipse(512, 946, 380, 52, 0, [178, 114, 70]);

// ---- the robot ---------------------------------------------------------
const TEAL: RGB = [64, 168, 164], TEAL_D: RGB = [44, 128, 126];
const CREAM: RGB = [255, 248, 235], CORAL: RGB = [244, 116, 96];
// feet
ellipse(408, 916, 74, 30, 0, INK);
ellipse(408, 910, 66, 26, 0, CORAL);
ellipse(612, 916, 74, 30, 0, INK);
ellipse(612, 910, 66, 26, 0, CORAL);
// legs
rrect(384, 828, 44, 70, 18, TEAL_D);
rrect(592, 828, 44, 70, 18, TEAL_D);
// body
rrect(322, 540, 376, 330, 120, INK);
rrect(338, 556, 344, 298, 106, TEAL);
// belly panel
ellipse(510, 716, 128, 112, 0, [226, 244, 238]);
// apron
poly([[404, 600], [616, 600], [652, 856], [368, 856]], INK);
poly([[418, 614], [602, 614], [634, 842], [386, 842]], CREAM);
rrect(462, 724, 96, 76, 14, [250, 226, 196]);
capsule(462, 748, 558, 748, 5, [214, 178, 138]);
heart(510, 672, 26, CORAL);
// neck + head
rrect(398, 500, 84, 60, 16, TEAL_D);
rrect(260, 238, 360, 292, 130, INK);
rrect(276, 254, 328, 260, 116, TEAL);
// face screen
rrect(316, 300, 248, 178, 84, [38, 52, 66]);
// eyes: big, earnest, looking up at the loaf
disc(386, 378, 34, [255, 255, 255]);
disc(494, 378, 34, [255, 255, 255]);
disc(396, 368, 17, [30, 36, 48]);
disc(504, 368, 17, [30, 36, 48]);
disc(402, 361, 6, [255, 255, 255]);
disc(510, 361, 6, [255, 255, 255]);
// raised hopeful brows
capsule(354, 326, 414, 314, 8, [255, 214, 120]);
capsule(466, 314, 526, 326, 8, [255, 214, 120]);
// open proud smile
ellipse(440, 418, 34, 26, 0, [255, 214, 120]);
ellipse(440, 408, 34, 22, 0, [38, 52, 66]);
ellipse(440, 426, 20, 12, 0, CORAL);
// rosy cheeks
ellipse(338, 432, 26, 16, 0, [248, 150, 140]);
ellipse(542, 432, 26, 16, 0, [248, 150, 140]);
// ear caps
disc(260, 396, 34, INK); disc(260, 396, 25, CORAL);
disc(620, 396, 34, INK); disc(620, 396, 25, CORAL);
// antenna with a warm light
capsule(440, 244, 440, 168, 9, INK);
disc(440, 146, 30, INK);
disc(440, 146, 22, [255, 196, 64]);
disc(432, 138, 7, [255, 240, 190]);
// chef hat, slightly askew
ellipse(442, 238, 150, 44, -6, INK);
ellipse(442, 230, 142, 40, -6, CREAM);
disc(368, 196, 58, INK); disc(442, 172, 68, INK); disc(516, 196, 58, INK);
disc(368, 190, 50, CREAM); disc(442, 166, 60, CREAM); disc(516, 190, 50, CREAM);

// ---- arms holding the board out front ----------------------------------
capsule(352, 640, 242, 586, 34, INK);
capsule(352, 640, 242, 586, 25, TEAL);
capsule(668, 640, 796, 576, 34, INK);
capsule(668, 640, 796, 576, 25, TEAL);
// wooden board, tilted with pride
ellipse(520, 572, 336, 58, -3, INK);
ellipse(520, 564, 328, 52, -3, [206, 152, 96]);
ellipse(520, 560, 292, 40, -3, [222, 172, 116]);
// hands gripping the board edge
disc(236, 578, 40, INK); disc(236, 578, 31, CREAM);
disc(802, 566, 40, INK); disc(802, 566, 31, CREAM);
for (let i = 0; i < 3; i++) {
  capsule(218 + i * 18, 552, 218 + i * 18, 578, 6, [214, 190, 160]);
  capsule(784 + i * 18, 540, 784 + i * 18, 566, 6, [214, 190, 160]);
}

// ---- the hilariously lopsided loaf -------------------------------------
// one modest end, one enormous bulge, leaning like it has opinions
ellipse(404, 506, 112, 66, -10, INK);
ellipse(404, 498, 102, 58, -10, [222, 158, 84]);
ellipse(644, 472, 182, 112, 7, INK);
ellipse(644, 462, 172, 104, 7, [232, 170, 92]);
ellipse(688, 420, 116, 68, 13, [244, 192, 112]);
// golden crust shading + a slightly-too-dark tip
ellipse(448, 534, 92, 30, -8, [198, 128, 62]);
ellipse(726, 532, 100, 36, 6, [198, 128, 62]);
ellipse(806, 462, 32, 44, 24, [146, 88, 44]);
// scoring slashes on the big bulge
for (let i = 0; i < 3; i++) {
  const x = 566 + i * 76, y = 402 + i * 24;
  capsule(x - 34, y + 16, x + 34, y - 16, 13, [250, 226, 182]);
  capsule(x - 34, y + 16, x + 34, y - 16, 6, [255, 240, 205]);
}
// a brave little slash on the small end
capsule(368, 480, 432, 460, 10, [250, 226, 182]);

// flour dust: on the hat, face edge, apron, board, and in the air
for (let i = 0; i < 90; i++) {
  const zone = rnd();
  let x, y;
  if (zone < 0.35) { x = 380 + rnd() * 280; y = 120 + rnd() * 130; }
  else if (zone < 0.6) { x = 360 + rnd() * 320; y = 560 + rnd() * 290; }
  else if (zone < 0.8) { x = 240 + rnd() * 560; y = 440 + rnd() * 70; }
  else { x = 120 + rnd() * 800; y = 180 + rnd() * 420; }
  disc(x, y, 2 + rnd() * 6, [255, 255, 255]);
}
// flour puff by one hand
for (const [x, y, r] of [[196, 440, 30], [232, 416, 38], [272, 442, 28]] as const)
  disc(x, y, r, [255, 255, 255]);
// steam hearts + sparkles of pride
heart(846, 330, 30, CORAL);
heart(132, 452, 24, CORAL);
sparkle(880, 440, 30, [255, 196, 64]);
sparkle(140, 520, 26, [255, 196, 64]);
sparkle(770, 220, 22, [255, 196, 64]);
// spilled flour on the counter
ellipse(240, 902, 90, 20, 0, [255, 250, 240]);
ellipse(820, 918, 110, 22, 0, [255, 250, 240]);
disc(300, 884, 16, [255, 250, 240]);

// ---- downsample + PNG encode -------------------------------------------
const raw = Buffer.alloc(1024 * (1024 * 4 + 1));
for (let y = 0; y < 1024; y++) {
  const row = y * (1024 * 4 + 1);
  raw[row] = 0;
  for (let x = 0; x < 1024; x++) {
    for (let ch = 0; ch < 4; ch++) {
      let sum = 0;
      for (let dy = 0; dy < SS; dy++)
        for (let dx = 0; dx < SS; dx++)
          sum += buf[((y * SS + dy) * W + x * SS + dx) * 4 + ch];
      raw[row + 1 + x * 4 + ch] = Math.round(sum / (SS * SS));
    }
  }
}

const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  let crc = 0xffffffff;
  for (const b of Buffer.concat([head.subarray(4), data]))
    crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 0);
  return Buffer.concat([head, data, tail]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(1024, 0); ihdr.writeUInt32BE(1024, 4);
ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

let out = "/output/entry.png";
try { mkdirSync("/output", { recursive: true }); }
catch { out = "entry.png"; }
writeFileSync(out, png);
console.log("wrote", out, png.length, "bytes");
