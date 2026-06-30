#!/usr/bin/env node
// Generates public/icon-192.png and public/icon-512.png
// Run once: node scripts/gen-icons.js

const { deflateSync } = require('zlib')
const { writeFileSync, mkdirSync } = require('fs')
const { join } = require('path')

// CRC-32 lookup table for PNG chunk integrity
const CRC_TABLE = new Uint32Array(256)
for (let i = 0; i < 256; i++) {
  let c = i
  for (let j = 0; j < 8; j++) c = (c & 1) ? 0xEDB88320 ^ (c >>> 1) : c >>> 1
  CRC_TABLE[i] = c >>> 0
}
function crc32(buf) {
  let c = 0xFFFFFFFF
  for (const b of buf) c = (c >>> 8) ^ CRC_TABLE[(c ^ b) & 0xFF]
  return ((c ^ 0xFFFFFFFF) >>> 0)
}

function pngChunk(type, data) {
  const t = Buffer.from(type, 'ascii')
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])))
  return Buffer.concat([len, t, data, crcBuf])
}

// Draws a purple→blue diagonal gradient circle on a dark background.
function makePNG(size) {
  const sig = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8  // 8-bit depth
  ihdr[9] = 2  // RGB colour type

  const cx = size / 2
  const cy = size / 2
  const rOuter = size * 0.45         // circle radius
  const rAA    = rOuter * 0.93       // start of anti-alias fringe

  // Colour stops: purple #7c3aed → blue #2563eb, on dark bg #0f0f12
  const P  = [0x7c, 0x3a, 0xed]
  const B  = [0x25, 0x63, 0xeb]
  const BG = [0x0f, 0x0f, 0x12]

  const rows = []
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3)
    row[0] = 0  // PNG filter: None
    for (let x = 0; x < size; x++) {
      const dist = Math.hypot(x - cx, y - cy)
      let r, g, b

      if (dist <= rAA) {
        // Diagonal gradient across the circle
        const t = (x + y) / (2 * size)
        r = Math.round(P[0] + (B[0] - P[0]) * t)
        g = Math.round(P[1] + (B[1] - P[1]) * t)
        b = Math.round(P[2] + (B[2] - P[2]) * t)
      } else if (dist <= rOuter) {
        // Anti-alias fringe: blend gradient → background
        const t    = (x + y) / (2 * size)
        const edge = (dist - rAA) / (rOuter - rAA)
        const cr   = Math.round(P[0] + (B[0] - P[0]) * t)
        const cg   = Math.round(P[1] + (B[1] - P[1]) * t)
        const cb   = Math.round(P[2] + (B[2] - P[2]) * t)
        r = Math.round(cr + (BG[0] - cr) * edge)
        g = Math.round(cg + (BG[1] - cg) * edge)
        b = Math.round(cb + (BG[2] - cb) * edge)
      } else {
        r = BG[0]; g = BG[1]; b = BG[2]
      }

      row[1 + x * 3]     = r
      row[1 + x * 3 + 1] = g
      row[1 + x * 3 + 2] = b
    }
    rows.push(row)
  }

  const raw        = Buffer.concat(rows)
  const compressed = deflateSync(raw, { level: 6 })

  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

const publicDir = join(__dirname, '../public')
mkdirSync(publicDir, { recursive: true })
writeFileSync(join(publicDir, 'icon-192.png'), makePNG(192))
writeFileSync(join(publicDir, 'icon-512.png'), makePNG(512))
console.log('Generated public/icon-192.png and public/icon-512.png')
