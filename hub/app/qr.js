// Piets Client Hub - a small QR code maker (byte mode, error correction M, versions 1 to 15). No outside code.
// Written for the Wi-Fi join code: WIFI:T:WPA;S:<name>;P:<password>;; Follows the QR standard (ISO/IEC 18004) the usual way.
const ECC_M = { // per version: [codewords per block for error correction, blocks]
  1: [10, 1], 2: [16, 1], 3: [26, 1], 4: [18, 2], 5: [24, 2], 6: [16, 4], 7: [18, 4], 8: [22, 4], 9: [22, 5], 10: [26, 5],
  11: [30, 5], 12: [22, 8], 13: [22, 9], 14: [24, 9], 15: [24, 10]
};
const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
  11: [6, 30, 54], 12: [6, 32, 58], 13: [6, 34, 62], 14: [6, 26, 46, 66], 15: [6, 26, 48, 70] };
const size = (v) => 17 + 4 * v;
/** Raw data modules (bits) a version holds, minus the fixed patterns. */
function rawModules(v) {
  let n = (16 * v + 128) * v + 64;
  if (v >= 2) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36; }
  return n;
}
const dataCodewords = (v) => Math.floor(rawModules(v) / 8) - ECC_M[v][0] * ECC_M[v][1];
// GF(256) with the QR polynomial 0x11D
const EXP = new Array(512); const LOG = new Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
function rsGen(n) { let g = [1]; for (let i = 0; i < n; i++) { const next = new Array(g.length + 1).fill(0); for (let j = 0; j < g.length; j++) { next[j] ^= g[j]; next[j + 1] ^= mul(g[j], EXP[i]); } g = next; } return g; }
function rsRem(data, n) {
  const g = rsGen(n); const r = new Array(n).fill(0);
  for (const b of data) { const f = b ^ r[0]; r.shift(); r.push(0); for (let i = 0; i < n; i++) r[i] ^= mul(g[i + 1], f); }
  return r;
}
/** The codewords for these bytes: data, padding, error correction, interleaved. */
function codewords(bytes, v) {
  const bits = []; const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  put(4, 4); put(bytes.length, v <= 9 ? 8 : 16); for (const b of bytes) put(b, 8);
  const cap = dataCodewords(v) * 8;
  put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  for (let pad = 0xec; data.length < dataCodewords(v); pad ^= 0xec ^ 0x11) data.push(pad);
  const [ecLen, nBlocks] = ECC_M[v]; const total = Math.floor(rawModules(v) / 8);
  const shortLen = Math.floor(total / nBlocks); const nShort = nBlocks - (total % nBlocks);
  const blocks = []; let k = 0;
  for (let i = 0; i < nBlocks; i++) {
    const len = shortLen - ecLen + (i < nShort ? 0 : 1); const d = data.slice(k, k + len); k += len;
    blocks.push({ d, e: rsRem(d, ecLen) });
  }
  const out = []; const maxD = Math.max(...blocks.map((b) => b.d.length));
  for (let i = 0; i < maxD; i++) for (const b of blocks) if (i < b.d.length) out.push(b.d[i]);
  for (let i = 0; i < ecLen; i++) for (const b of blocks) out.push(b.e[i]);
  return out;
}
function bchFormat(mask) { // error correction M = 00
  const d = (0 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
  return ((d << 10) | r) ^ 0x5412;
}
function bchVersion(v) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); return (v << 12) | r; }
const MASKS = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0, (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0];
function build(v, words, mask) {
  const n = size(v); const m = Array.from({ length: n }, () => new Array(n).fill(false)); const fixed = Array.from({ length: n }, () => new Array(n).fill(false));
  const set = (x, y, dark) => { m[y][x] = dark; fixed[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); } // timing
  const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx; const y = cy + dy; if (x < 0 || y < 0 || x >= n || y >= n) continue; const d = Math.max(Math.abs(dx), Math.abs(dy)); set(x, y, d !== 2 && d !== 4); } };
  finder(3, 3); finder(n - 4, 3); finder(3, n - 4);
  const al = ALIGN[v];
  for (const ay of al) for (const ax of al) {
    if ((ax === 6 && ay === 6) || (ax === 6 && ay === al[al.length - 1]) || (ax === al[al.length - 1] && ay === 6)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // format bits (both copies) and the dark module
  const f = bchFormat(mask); const bit = (val, i) => ((val >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) set(8, i, bit(f, i));
  set(8, 7, bit(f, 6)); set(8, 8, bit(f, 7)); set(7, 8, bit(f, 8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(f, i));
  for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(f, i));
  for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(f, i));
  set(8, n - 8, true);
  if (v >= 7) { const vb = bchVersion(v); for (let i = 0; i < 18; i++) { const a = n - 11 + (i % 3); const b = Math.floor(i / 3); set(a, b, bit(vb, i)); set(b, a, bit(vb, i)); } }
  // data, in the zigzag order, then the mask on data modules only
  let i = 0; const total = words.length * 8;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j; const up = ((right + 1) & 2) === 0; const y = up ? n - 1 - vert : vert;
      if (fixed[y][x]) continue;
      if (i < total) { m[y][x] = ((words[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y][x] && MASKS[mask](x, y)) m[y][x] = !m[y][x];
  return m;
}
function penalty(m) {
  const n = m.length; let p = 0;
  for (let pass = 0; pass < 2; pass++) for (let a = 0; a < n; a++) { // runs of 5 or more in a row
    let run = 1; for (let b = 1; b < n; b++) { const cur = pass ? m[b][a] : m[a][b]; const prev = pass ? m[b - 1][a] : m[a][b - 1]; if (cur === prev) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; }
  }
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3; }
  const pat = [true, false, true, true, true, false, true];
  for (let y = 0; y < n; y++) for (let x = 0; x + 7 <= n; x++) {
    const row = pat.every((v, k) => m[y][x + k] === v); const col = pat.every((v, k) => m[x + k][y] === v);
    const lightRow = (s, e) => { for (let k = s; k < e; k++) if (k < 0 || k >= n || m[y][k]) return false; return true; };
    const lightCol = (s, e) => { for (let k = s; k < e; k++) if (k < 0 || k >= n || m[k][y]) return false; return true; };
    if (row && (lightRow(x - 4, x) || lightRow(x + 7, x + 11))) p += 40;
    if (col && (lightCol(x - 4, x) || lightCol(x + 7, x + 11))) p += 40;
  }
  let dark = 0; for (const r of m) for (const c of r) if (c) dark++;
  p += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
  return p;
}
/** The matrix (true = dark) for this text, or null if it is too long (about 400 bytes at most). */
export function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(String(text))];
  let v = 1; while (v <= 15 && dataCodewords(v) < bytes.length + (v <= 9 ? 2 : 3)) v++;
  if (v > 15) return null;
  const words = codewords(bytes, v);
  let best = null; let bestP = Infinity;
  for (let mask = 0; mask < 8; mask++) { const mat = build(v, words, mask); const p = penalty(mat); if (p < bestP) { best = mat; bestP = p; } }
  return best;
}
/** An SVG picture of the code, with the quiet border scanners need. */
export function qrSvg(text, px = 240) {
  const m = qrMatrix(text); if (!m) return '';
  const n = m.length; const q = 4; let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) d += `M${x + q} ${y + q}h1v1h-1z`;
  return `<svg class="qr" viewBox="0 0 ${n + 2 * q} ${n + 2 * q}" width="${px}" height="${px}" role="img" aria-label="QR code" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
/** The text a phone camera reads to join a Wi-Fi network. Special characters are escaped the standard way. */
export const wifiText = (ssid, pass, security = 'WPA', hidden = false) => {
  const e = (s) => String(s || '').replace(/([\\;,:"])/g, '\\$1');
  return `WIFI:T:${pass ? security || 'WPA' : 'nopass'};S:${e(ssid)};${pass ? `P:${e(pass)};` : ''}${hidden ? 'H:true;' : ''};`;
};
