import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { deflateSync } from "node:zlib";

const root = resolve(".");
const iconDir = resolve(root, "src/icons");
const storeDir = resolve(root, "store_ressource");

const palette = {
  bg: [12, 12, 10, 255],
  panel: [28, 32, 35, 255],
  blue: [20, 58, 91, 255],
  green: [48, 120, 58, 255],
  gold: [233, 207, 159, 255],
  muted: [125, 137, 148, 255],
  line: [65, 70, 74, 255],
  white: [246, 241, 226, 255]
};

const font = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10011", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  0: ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  2: ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  3: ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  5: ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "%": ["11001", "11010", "00100", "01000", "10011", "10111", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"]
};

function createImage(width, height, color = palette.bg) {
  return {
    width,
    height,
    pixels: Buffer.alloc(width * height * 4, Buffer.from(color))
  };
}

function setPixel(image, x, y, color) {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return;
  const offset = (y * image.width + x) * 4;
  image.pixels[offset] = color[0];
  image.pixels[offset + 1] = color[1];
  image.pixels[offset + 2] = color[2];
  image.pixels[offset + 3] = color[3];
}

function rect(image, x, y, width, height, color) {
  for (let yy = y; yy < y + height; yy += 1) {
    for (let xx = x; xx < x + width; xx += 1) setPixel(image, xx, yy, color);
  }
}

function outline(image, x, y, width, height, color) {
  rect(image, x, y, width, 1, color);
  rect(image, x, y + height - 1, width, 1, color);
  rect(image, x, y, 1, height, color);
  rect(image, x + width - 1, y, 1, height, color);
}

function text(image, value, x, y, scale, color) {
  let cursor = x;
  for (const rawChar of value.toUpperCase()) {
    const glyph = font[rawChar] ?? font[" "];
    for (let row = 0; row < glyph.length; row += 1) {
      for (let col = 0; col < glyph[row].length; col += 1) {
        if (glyph[row][col] !== "1") continue;
        rect(image, cursor + col * scale, y + row * scale, scale, scale, color);
      }
    }
    cursor += 6 * scale;
  }
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function png(image) {
  const rows = [];
  for (let y = 0; y < image.height; y += 1) {
    const start = y * image.width * 4;
    rows.push(Buffer.from([0]), image.pixels.subarray(start, start + image.width * 4));
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(image.width, 0);
  ihdr.writeUInt32BE(image.height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(Buffer.concat(rows))),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

async function writePng(path, image) {
  await writeFile(path, png(image));
}

function drawIcon(size) {
  const image = createImage(size, size, [0, 0, 0, 0]);
  const pad = Math.round(size * 0.125);
  rect(image, pad, pad, size - pad * 2, size - pad * 2, palette.panel);
  outline(image, pad, pad, size - pad * 2, size - pad * 2, palette.gold);
  text(image, "W", Math.round(size * 0.31), Math.round(size * 0.28), Math.max(1, Math.floor(size / 32)), palette.gold);
  rect(image, Math.round(size * 0.25), Math.round(size * 0.68), Math.round(size * 0.5), Math.max(2, Math.floor(size / 14)), palette.blue);
  return image;
}

function drawPromo(width, height) {
  const image = createImage(width, height, palette.bg);
  rect(image, 0, 0, width, height, [8, 8, 7, 255]);
  rect(image, 42, 48, width - 84, height - 96, palette.panel);
  outline(image, 42, 48, width - 84, height - 96, palette.gold);
  text(image, "POE2 TRADE", 76, 78, Math.max(2, Math.floor(width / 300)), palette.gold);
  text(image, "WEIGHT AUTOFILL", 76, 126, Math.max(2, Math.floor(width / 360)), palette.white);
  rect(image, 76, height - 104, 132, 36, palette.blue);
  rect(image, 220, height - 104, 96, 36, palette.green);
  text(image, "FILL", 98, height - 94, 2, palette.white);
  text(image, "POE2DB", 236, height - 94, 2, palette.white);
  return image;
}

function drawScreenshot() {
  const image = createImage(1280, 800, palette.bg);
  rect(image, 0, 0, 1280, 40, [43, 25, 8, 255]);
  text(image, "SEARCH LISTED ITEMS", 24, 12, 2, palette.gold);
  rect(image, 40, 76, 1180, 50, palette.panel);
  text(image, "SEARCH ITEMS", 64, 94, 2, palette.white);
  rect(image, 690, 164, 460, 220, [7, 7, 7, 255]);
  text(image, "WEIGHTED SUM", 712, 184, 2, palette.gold);
  for (let row = 0; row < 3; row += 1) {
    rect(image, 712, 224 + row * 48, 330, 36, [18, 18, 17, 255]);
    rect(image, 1046, 224 + row * 48, 70, 36, [24, 43, 64, 255]);
  }
  text(image, "SPELL DAMAGE", 730, 234, 2, palette.white);
  text(image, "CAST SPEED", 730, 282, 2, palette.white);
  text(image, "SPIRIT", 730, 330, 2, palette.white);
  text(image, "0.42", 1060, 234, 2, palette.white);
  text(image, "1.92", 1060, 282, 2, palette.white);
  text(image, "2.00", 1060, 330, 2, palette.white);
  rect(image, 408, 718, 380, 38, palette.blue);
  rect(image, 800, 718, 92, 38, palette.green);
  rect(image, 904, 718, 144, 38, palette.blue);
  rect(image, 1060, 718, 96, 38, palette.panel);
  text(image, "SEARCH", 552, 730, 2, palette.white);
  text(image, "POE2DB", 814, 730, 2, palette.white);
  text(image, "FILL WEIGHTS", 918, 730, 2, palette.white);
  text(image, "CLEAR", 1080, 730, 2, palette.white);
  return image;
}

await mkdir(iconDir, { recursive: true });
await mkdir(storeDir, { recursive: true });

for (const size of [16, 32, 48, 128]) {
  await writePng(resolve(iconDir, `icon-${size}.png`), drawIcon(size));
}

await writePng(resolve(storeDir, "store-icon-128.png"), drawIcon(128));
await writePng(resolve(storeDir, "small-promo-440x280.png"), drawPromo(440, 280));
await writePng(resolve(storeDir, "marquee-1400x560.png"), drawPromo(1400, 560));
await writePng(resolve(storeDir, "screenshot-1280x800.png"), drawScreenshot());

console.log("Generated Chrome Web Store image assets.");
