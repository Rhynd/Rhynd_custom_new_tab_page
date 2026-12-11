// Generates the extension icons and the store logo as PNGs, with no dependencies.
// The icon matches the new tab page: the dark Citron surface, a gold border, a light magnifier and a gold
// sparkle (like the AI assistant button).
//
// Usage (from the repository root): node tools/make-icons.mjs

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const COLORS = {
    surface: [0x2c, 0x25, 0x0c],
    gold: [0xde, 0xc6, 0x63],
    light: [0xe9, 0xe2, 0xd4]
};

// Each output: size in pixels, transparent margin around the tile (fraction of the size), and whether to
// draw the sparkle (too small to read at 16px).
const OUTPUTS = [
    { file: 'icons/icon16.png', size: 16, margin: 0, sparkle: false },
    { file: 'icons/icon32.png', size: 32, margin: 0, sparkle: true },
    { file: 'icons/icon48.png', size: 48, margin: 0.04, sparkle: true },
    // Store guidelines recommend some transparent padding around 128px icons.
    { file: 'icons/icon128.png', size: 128, margin: 0.09, sparkle: true },
    { file: 'store/logo300.png', size: 300, margin: 0.06, sparkle: true }
];

const SAMPLES = 8; // Supersampling per axis, for anti-aliasing.

// --- Shapes, in tile coordinates (0..1) ---

function roundedRectDistance(x, y, radius) {
    const qx = Math.abs(x - 0.5) - (0.5 - radius);
    const qy = Math.abs(y - 0.5) - (0.5 - radius);
    const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
    return outside + Math.min(Math.max(qx, qy), 0) - radius;
}

function segmentDistance(x, y, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}

/** Colour of a point in the tile, or null if transparent. */
function shade(x, y, { sparkle }) {
    const tile = roundedRectDistance(x, y, 0.22);
    if (tile > 0) return null;

    let color = tile > -0.065 ? COLORS.gold : COLORS.surface;

    // Magnifier: ring plus handle.
    const ring = Math.abs(Math.hypot(x - 0.43, y - 0.45) - 0.19);
    const handle = segmentDistance(x, y, 0.57, 0.59, 0.72, 0.74);
    if (ring < 0.045 || handle < 0.055) color = COLORS.light;

    // Four-pointed sparkle (an astroid) in the top-right corner.
    if (sparkle) {
        const sx = Math.abs(x - 0.72) / 0.13;
        const sy = Math.abs(y - 0.27) / 0.13;
        if (Math.sqrt(sx) + Math.sqrt(sy) <= 1) color = COLORS.gold;
    }
    return color;
}

function render({ size, margin, sparkle }) {
    const pixels = Buffer.alloc(size * size * 4);
    const inner = size * (1 - 2 * margin);
    const offset = size * margin;

    for (let py = 0; py < size; py++) {
        for (let px = 0; px < size; px++) {
            let r = 0, g = 0, b = 0, covered = 0;
            for (let sy = 0; sy < SAMPLES; sy++) {
                for (let sx = 0; sx < SAMPLES; sx++) {
                    const x = (px + (sx + 0.5) / SAMPLES - offset) / inner;
                    const y = (py + (sy + 0.5) / SAMPLES - offset) / inner;
                    const color = shade(x, y, { sparkle });
                    if (!color) continue;
                    r += color[0]; g += color[1]; b += color[2];
                    covered++;
                }
            }
            const i = (py * size + px) * 4;
            if (covered > 0) {
                pixels[i] = Math.round(r / covered);
                pixels[i + 1] = Math.round(g / covered);
                pixels[i + 2] = Math.round(b / covered);
                pixels[i + 3] = Math.round((255 * covered) / (SAMPLES * SAMPLES));
            }
        }
    }
    return pixels;
}

// --- PNG encoding ---

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});

function crc32(buffer) {
    let c = 0xffffffff;
    for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(typeAndData));
    return Buffer.concat([length, typeAndData, crc]);
}

function encodePng(size, pixels) {
    const header = Buffer.alloc(13);
    header.writeUInt32BE(size, 0);
    header.writeUInt32BE(size, 4);
    header[8] = 8; // Bit depth.
    header[9] = 6; // Colour type: RGBA.

    // Each row starts with filter type 0 (none).
    const raw = Buffer.alloc(size * (size * 4 + 1));
    for (let y = 0; y < size; y++) {
        raw[y * (size * 4 + 1)] = 0;
        pixels.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
    }

    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', header),
        chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
        chunk('IEND', Buffer.alloc(0))
    ]);
}

for (const output of OUTPUTS) {
    fs.mkdirSync(path.dirname(output.file), { recursive: true });
    fs.writeFileSync(output.file, encodePng(output.size, render(output)));
    console.log(`wrote ${output.file}`);
}
