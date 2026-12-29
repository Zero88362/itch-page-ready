"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// Minimal valid PNG with correct CRCs, solid color via stored zlib blocks.
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function makePng(width, height) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  const raw = Buffer.alloc((width * 3 + 1) * height);
  // zlib stream with stored (uncompressed) blocks + Adler-32.
  const blocks = [];
  let offset = 0;
  while (offset < raw.length) {
    const slice = raw.subarray(offset, offset + 65535);
    const head = Buffer.alloc(5);
    head[0] = offset + slice.length >= raw.length ? 1 : 0;
    head.writeUInt16LE(slice.length, 1);
    head.writeUInt16LE(0xffff ^ slice.length, 3);
    blocks.push(head, slice);
    offset += slice.length;
  }
  let a = 1, b = 0;
  for (const byte of raw) { a = (a + byte) % 65521; b = (b + a) % 65521; }
  const adler = Buffer.alloc(4);
  adler.writeUInt32BE(((b << 16) | a) >>> 0);
  const idat = Buffer.concat([Buffer.from([0x78, 0x01]), ...blocks, adler]);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "itch-page-ready-"));
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

const LONG_DESC = Array.from({ length: 100 }, (_, i) => `word${i}`).join(" ");

function completePage(dir) {
  write(path.join(dir, "cover.png"), makePng(630, 500));
  write(path.join(dir, "banner.png"), makePng(1200, 300));
  for (let i = 1; i <= 4; i++) {
    write(path.join(dir, "screenshots", `screenshot-${i}.png`), makePng(1280, 720));
  }
  write(path.join(dir, "trailer.txt"), "https://www.youtube.com/watch?v=example\n");
  write(path.join(dir, "tagline.txt"), "A tiny roguelite about a haunted lighthouse.\n");
  write(path.join(dir, "description.md"), LONG_DESC);
  write(path.join(dir, "tags.txt"), "roguelite\npixel-art\nhorror\nsingleplayer\natmospheric\n");
  write(path.join(dir, "price.txt"), "Pay what you want, suggested $5\n");
  write(path.join(dir, "game.zip"), Buffer.from("PK\x03\x04 placeholder"));
  write(path.join(dir, "ai-disclosure.md"), "No generative AI was used.\n");
  return dir;
}

module.exports = { makePng, tmpDir, write, completePage, LONG_DESC };
