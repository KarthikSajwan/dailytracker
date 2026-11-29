// Generates the PWA / Apple touch icons as PNGs with no dependencies.
// Run: node scripts/make-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const BG_TOP = [14, 14, 14]
const BG_BOT = [14, 14, 14]
const ACCENT = [215, 255, 61]

function crc32(buf) {
  let c, crc = 0xffffffff
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crc = (crc >>> 8) ^ c
  }
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x, y)
      const o = y * (size * 4 + 1) + 1 + x * 4
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ])
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}
// Shape coverage in unit coords (0..1). `scale` shrinks the glyph for maskable safe zone.
function coverage(u, v, scale) {
  const cx = 0.5, cy = 0.5
  const x = (u - cx) / scale + cx, y = (v - cy) / scale + cy
  const r = Math.hypot(x - cx, y - cy)
  const ring = Math.abs(r - 0.33) < 0.045 ? 1 : 0
  // ring gap at top-right to suggest progress
  const ang = Math.atan2(y - cy, x - cx)
  const gap = ang > -1.25 && ang < -0.55
  const check =
    segDist(x, y, 0.36, 0.51, 0.46, 0.61) < 0.05 || segDist(x, y, 0.46, 0.61, 0.66, 0.40) < 0.05 ? 1 : 0
  return { ring: ring && !gap ? 1 : 0, check }
}
function render(size, scale) {
  const S = 4 // supersampling
  return png(size, (px, py) => {
    let ringC = 0, checkC = 0
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const c = coverage((px + (sx + 0.5) / S) / size, (py + (sy + 0.5) / S) / size, scale)
      ringC += c.ring; checkC += c.check
    }
    const a = Math.min(1, (ringC + checkC) / (S * S))
    const t = py / size
    const bg = BG_TOP.map((c, i) => c + (BG_BOT[i] - c) * t)
    const ringMix = ringC / (S * S), checkMix = checkC / (S * S)
    const fg = ACCENT.map((c, i) => c * (checkMix + ringMix * 0.75) / Math.max(a, 1e-6) + bg[i] * 0)
    const col = bg.map((c, i) => Math.round(c * (1 - a) + fg[i] * a))
    return [...col, 255]
  })
}
mkdirSync('public/icons', { recursive: true })
writeFileSync('public/icons/apple-touch-icon.png', render(180, 1))
writeFileSync('public/icons/icon-192.png', render(192, 1))
writeFileSync('public/icons/icon-512.png', render(512, 1))
writeFileSync('public/icons/icon-maskable-512.png', render(512, 0.8))
writeFileSync('public/favicon.png', render(64, 1))
console.log('icons written')
