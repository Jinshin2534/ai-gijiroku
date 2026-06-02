// 依存ライブラリなしで拡張用アイコン PNG を生成する。
// ベクター定義を各サイズに 4x スーパーサンプリングで描画し、自前 PNG エンコーダで書き出す。
// 使い方: node icons/generate-icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const OUT_DIR = path.dirname(fileURLToPath(import.meta.url));
const SIZES = [16, 32, 48, 128];
const SS = 4; // スーパーサンプリング係数

// ---- デザイン定義(すべて 0..1 の正規化座標)----------------------------
const C = {
  bgTop: [26, 115, 232],   // #1a73e8
  bgBot: [21, 89, 184],    // #1559b8
  card: [255, 255, 255],
  bar: [206, 210, 216],
  dots: [
    [26, 115, 232],  // 話者1: 青
    [52, 168, 83],   // 話者2: 緑
    [251, 188, 4],   // 話者3: アンバー
  ],
};
const BG = { x0: 0.055, y0: 0.055, x1: 0.945, y1: 0.945, r: 0.20 };
const CARD = { x0: 0.235, y0: 0.205, x1: 0.765, y1: 0.795, r: 0.06 };
const ROWS = [
  { yc: 0.345, barX1: 0.705 },
  { yc: 0.500, barX1: 0.665 },
  { yc: 0.655, barX1: 0.685 },
];
const DOT = { cx: 0.335, r: 0.034 };
const BAR = { x0: 0.40, hh: 0.026, r: 0.022 };

// ---- ベクター評価ヘルパ ---------------------------------------------------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// 角丸矩形の符号付き距離(<=0 で内側)
function sdRoundRect(px, py, x0, y0, x1, y1, r) {
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const hw = (x1 - x0) / 2;
  const hh = (y1 - y0) / 2;
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

// 1 サブサンプル点の色を painter's algorithm で求める。戻り値 [r,g,b,a(0|1)]
function sampleColor(nx, ny) {
  let col = null;

  if (sdRoundRect(nx, ny, BG.x0, BG.y0, BG.x1, BG.y1, BG.r) <= 0) {
    const t = clamp((ny - BG.y0) / (BG.y1 - BG.y0), 0, 1);
    col = [
      Math.round(lerp(C.bgTop[0], C.bgBot[0], t)),
      Math.round(lerp(C.bgTop[1], C.bgBot[1], t)),
      Math.round(lerp(C.bgTop[2], C.bgBot[2], t)),
    ];
  }

  if (sdRoundRect(nx, ny, CARD.x0, CARD.y0, CARD.x1, CARD.y1, CARD.r) <= 0) {
    col = C.card;
  }

  for (let i = 0; i < ROWS.length; i++) {
    const row = ROWS[i];
    // ドット
    if (Math.hypot(nx - DOT.cx, ny - row.yc) <= DOT.r) col = C.dots[i];
    // バー
    if (sdRoundRect(nx, ny, BAR.x0, row.yc - BAR.hh, row.barX1, row.yc + BAR.hh, BAR.r) <= 0) {
      col = C.bar;
    }
  }

  return col ? [col[0], col[1], col[2], 1] : [0, 0, 0, 0];
}

// ---- ラスタライズ(スーパーサンプリング)---------------------------------
function render(size) {
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const nx = (x + (sx + 0.5) / SS) / size;
          const ny = (y + (sy + 0.5) / SS) / size;
          const [cr, cg, cb, ca] = sampleColor(nx, ny);
          r += cr * ca; g += cg * ca; b += cb * ca; a += ca; // プリマルチプライ加算
        }
      }
      const n = SS * SS;
      const idx = (y * size + x) * 4;
      const alpha = a / n;
      if (a > 0) {
        buf[idx] = Math.round(r / a);     // アンプリマルチプライ(straight)
        buf[idx + 1] = Math.round(g / a);
        buf[idx + 2] = Math.round(b / a);
      }
      buf[idx + 3] = Math.round(alpha * 255);
    }
  }
  return buf;
}

// ---- 最小 PNG エンコーダ --------------------------------------------------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
function encodePng(size, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type RGBA
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ---- 実行 ----------------------------------------------------------------
for (const size of SIZES) {
  const png = encodePng(size, render(size));
  const file = path.join(OUT_DIR, `icon${size}.png`);
  fs.writeFileSync(file, png);
  console.log(`✓ ${path.relative(process.cwd(), file)} (${png.length} bytes)`);
}
console.log('done.');
