// Lightweight standards-compliant QR Code generator (Version 4-L, Byte mode, up to 78 UTF-8 bytes)
// Zero external dependencies; keeps Pass URLs strictly local to the browser.

const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) {
  GF_EXP[i] = x
  GF_LOG[x] = i
  x = x & 0x80 ? (x << 1) ^ 0x11d : x << 1
}
for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]

const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]])

const rsGenerator = (degree) => {
  let poly = [1]
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0)
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i])
    }
    poly = next
  }
  return poly
}

const rsEncode = (data, ecLen) => {
  const gen = rsGenerator(ecLen)
  const buf = new Uint8Array(data.length + ecLen)
  buf.set(data)
  for (let i = 0; i < data.length; i++) {
    const coef = buf[i]
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        buf[i + j] ^= gfMul(gen[j], coef)
      }
    }
  }
  return buf.slice(data.length)
}

export function generateQrMatrix(text) {
  const bytes = new TextEncoder().encode(String(text || '').slice(0, 78))
  // Version 4-L: 33x33, 80 data codewords, 20 EC codewords
  const size = 33
  const totalDataCodewords = 80
  const ecCount = 20

  const bits = []
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1)
  }

  pushBits(0b0100, 4) // Byte mode
  pushBits(bytes.length, 8)
  for (const b of bytes) pushBits(b, 8)
  pushBits(0, Math.min(4, totalDataCodewords * 8 - bits.length))
  while (bits.length % 8 !== 0) bits.push(0)

  const data = new Uint8Array(totalDataCodewords)
  for (let i = 0; i < bits.length / 8; i++) {
    let byteVal = 0
    for (let b = 0; b < 8; b++) byteVal = (byteVal << 1) | bits[i * 8 + b]
    data[i] = byteVal
  }
  const padBytes = [0xec, 0x11]
  for (let i = bits.length / 8, p = 0; i < totalDataCodewords; i++, p++) {
    data[i] = padBytes[p % 2]
  }

  const ec = rsEncode(data, ecCount)
  const allBits = []
  for (const d of data) {
    for (let b = 7; b >= 0; b--) allBits.push((d >> b) & 1)
  }
  for (const e of ec) {
    for (let b = 7; b >= 0; b--) allBits.push((e >> b) & 1)
  }
  while (allBits.length < (totalDataCodewords + ecCount) * 8 + 7) allBits.push(0)

  const grid = Array.from({ length: size }, () => new Array(size).fill(null))
  const reserved = Array.from({ length: size }, () => new Array(size).fill(false))

  const setFixed = (r, c, v) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      grid[r][c] = v ? 1 : 0
      reserved[r][c] = true
    }
  }

  const placeFinder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6
        const border = r === 0 || r === 6 || c === 0 || c === 6
        const center = r >= 2 && r <= 4 && c >= 2 && c <= 4
        setFixed(r0 + r, c0 + c, inside && (border || center))
      }
    }
  }

  placeFinder(0, 0)
  placeFinder(0, size - 7)
  placeFinder(size - 7, 0)

  // Alignment pattern for V4 at (26, 26)
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)
      setFixed(26 + r, 26 + c, dark)
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFixed(6, i, i % 2 === 0)
    setFixed(i, 6, i % 2 === 0)
  }

  // Dark module & format info placeholders
  setFixed(4 * 4 + 9, 8, true)
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) setFixed(8, i, false)
    if (!reserved[i][8]) setFixed(i, 8, false)
  }
  for (let i = 0; i < 8; i++) {
    setFixed(8, size - 1 - i, false)
    if (i < 7) setFixed(size - 1 - i, 8, false)
  }

  // Place data bits (mask 0: (r + c) % 2 === 0)
  let bitIdx = 0
  let up = true
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--
    for (let i = 0; i < size; i++) {
      const r = up ? size - 1 - i : i
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc
        if (!reserved[r][c]) {
          const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0
          grid[r][c] = (r + c) % 2 === 0 ? bit ^ 1 : bit
        }
      }
    }
    up = !up
  }

  // Format info for ECC L (01) + Mask 0 (000) -> 0x77c4 (15 bits MSB first)
  const formatBits = 0x77c4
  for (let i = 0; i < 6; i++) setFixed(8, i, (formatBits >> (14 - i)) & 1)
  setFixed(8, 7, (formatBits >> 8) & 1)
  setFixed(8, 8, (formatBits >> 7) & 1)
  setFixed(7, 8, (formatBits >> 6) & 1)
  for (let i = 0; i < 6; i++) setFixed(5 - i, 8, (formatBits >> (5 - i)) & 1)

  for (let i = 0; i < 7; i++) setFixed(size - 1 - i, 8, (formatBits >> (14 - i)) & 1)
  for (let i = 0; i < 8; i++) setFixed(8, size - 8 + i, (formatBits >> (7 - i)) & 1)

  return grid
}
