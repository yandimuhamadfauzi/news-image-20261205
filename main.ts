// News-image entry for make.fun bounty news-image-20261205 (Node 22, stdlib only).
//
// The entry is one picture summing up Saturday 5 December 2026: a broadsheet
// front page with 30 dated stories — Gambia votes, Ukraine enforces all-day
// power cuts, Fort Hood set for the first military execution since 1961 —
// plus a numbers strip, a UTC timeline, a map of the day, and a date-check
// footer. The picture lives in this repo as entry.png. It holds JPEG bytes
// under the entry.png name, which the rules allow: the file is told apart by
// its first bytes, not its name.
//
// This program copies it, byte for byte, to the output directory the grader
// reads (/output/entry.png in the container, MAKEFUN_OUTPUT_DIR outside it).
// It takes no input, makes no network calls, and writes the same bytes on
// every run, so the two grading runs agree.
//
// Usage (local): mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync } from 'node:fs';
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';

const MAX_BYTES = 1_048_576;
const MAX_SIDE = 1024;

const picture = new URL('./entry.png', import.meta.url);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
copyFileSync(picture, join(outDir, 'entry.png'));

// The gate refuses a picture past its limits; this program copies it either
// way and names on stderr each limit the picture is past, so a local run
// shows it before submitting. Dimensions come from the PNG's IHDR chunk or
// the JPEG's first frame header; the gate re-checks the whole file itself,
// so passing here is a preview, not a promise.

for (const line of limitWarnings(picture)) console.error(line);

function limitWarnings(file: URL): string[] {
  const fd = openSync(file, 'r');
  let bytes: number;
  let head: Buffer;
  try {
    bytes = fstatSync(fd).size;
    head = Buffer.alloc(Math.min(bytes, 4 * 1024 * 1024));
    head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  } finally {
    closeSync(fd);
  }
  const name = 'entry.png';
  const dims = readDimensions(head);
  const problems: string[] = [];
  if (bytes > MAX_BYTES) {
    problems.push(`picture cap: ${name} is ${bytes.toLocaleString('en-US')} bytes (max ${MAX_BYTES.toLocaleString('en-US')})`);
  }
  if (dims === null) {
    problems.push(`picture: ${name} is neither a PNG nor a JPEG whose size can be read (by its first bytes, whatever its name says)`);
  } else if (dims.width > MAX_SIDE || dims.height > MAX_SIDE) {
    problems.push(`picture cap: ${name} is ${dims.width}x${dims.height} pixels (max ${MAX_SIDE}x${MAX_SIDE})`);
  }
  if (problems.length === 0) return [];
  const facts = dims === null
    ? `${bytes.toLocaleString('en-US')} bytes`
    : `${bytes.toLocaleString('en-US')} bytes, ${dims.width}x${dims.height} pixels`;
  return [
    `main.ts: copied ${name} (${facts}), but the gate refuses it (${problems.length} ${problems.length === 1 ? 'reason' : 'reasons'}):`,
    ...problems.map((p) => `  ${p}`),
  ];
}

// A PNG's or a JPEG's width and height in pixels from its first bytes,
// or null when it is neither format.
function readDimensions(b: Uint8Array): { width: number; height: number } | null {
  const u16 = (at: number): number => (b[at]! << 8) | b[at + 1]!;
  const u32 = (at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 24 && pngMagic.every((v, i) => b[i] === v) && String.fromCharCode(...b.subarray(12, 16)) === 'IHDR') {
    return { width: u32(16), height: u32(20) };
  }
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  // A JPEG: walk its segments to the first frame header (SOF0-SOF15,
  // skipping DHT, JPG and DAC markers).
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const marker = b[at + 1]!;
    if (marker === 0xff) at += 1;
    else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) at += 2;
    else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: u16(at + 7), height: u16(at + 5) };
    } else if (marker === 0xd9 || marker === 0xda) return null;
    else at += 2 + u16(at + 2);
  }
  return null;
}
