import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";

function solve(buf) {
  const n = buf.length;
  let cap = 1024;
  while (cap < n / 8 && cap < 1 << 21) cap <<= 1;
  let mask = cap - 1;
  let table = new Int32Array(cap).fill(-1); // slot -> entry index
  let offs = new Int32Array(cap);
  let lens = new Int32Array(cap);
  let counts = new Int32Array(cap);
  let hashes = new Int32Array(cap);
  let distinct = 0;
  const isWord = new Uint8Array(256);
  for (let c = 97; c <= 122; c++) isWord[c] = 1;
  for (let c = 65; c <= 90; c++) isWord[c] = 1;

  function grow() {
    const oldTable = table, oldOffs = offs, oldLens = lens, oldCounts = counts, oldHashes = hashes;
    cap <<= 1; mask = cap - 1;
    table = new Int32Array(cap).fill(-1);
    offs = new Int32Array(cap); lens = new Int32Array(cap); counts = new Int32Array(cap); hashes = new Int32Array(cap);
    let idx = 0;
    for (let s = 0; s < oldTable.length; s++) {
      const e = oldTable[s];
      if (e < 0) continue;
      let slot = oldHashes[e] & mask;
      while (table[slot] >= 0) slot = (slot + 1) & mask;
      table[slot] = idx; offs[idx] = oldOffs[e]; lens[idx] = oldLens[e]; counts[idx] = oldCounts[e]; hashes[idx] = oldHashes[e]; idx++;
    }
  }

  let i = 0;
  while (i < n) {
    while (i < n && !isWord[buf[i]]) i++;
    if (i >= n) break;
    const start = i;
    let h = 2166136261;
    while (i < n && isWord[buf[i]]) { h = Math.imul(h ^ buf[i], 16777619); i++; }
    const len = i - start;
    h ^= len;
    let slot = h & mask;
    for (;;) {
      const e = table[slot];
      if (e < 0) {
        if (distinct * 10 >= cap * 7) { grow(); slot = h & mask; continue; }
        table[slot] = distinct; offs[distinct] = start; lens[distinct] = len; counts[distinct] = 1; hashes[distinct] = h; distinct++;
        break;
      }
      if (hashes[e] === h && lens[e] === len) {
        const o = offs[e];
        let same = true;
        for (let j = 0; j < len; j++) if (buf[o + j] !== buf[start + j]) { same = false; break; }
        if (same) { counts[e]++; break; }
      }
      slot = (slot + 1) & mask;
    }
  }

  // top 10 by count desc, then word asc (bytewise)
  const top = [];
  function cmpWord(a, b) {
    const oa = offs[a], ob = offs[b], la = lens[a], lb = lens[b];
    const m = la < lb ? la : lb;
    for (let j = 0; j < m; j++) { const d = buf[oa + j] - buf[ob + j]; if (d) return d; }
    return la - lb;
  }
  for (let e = 0; e < distinct; e++) {
    if (top.length === 10) {
      const last = top[9];
      if (counts[e] < counts[last]) continue;
      if (counts[e] === counts[last] && cmpWord(e, last) > 0) continue;
    }
    let pos = top.length;
    while (pos > 0) {
      const p = top[pos - 1];
      if (counts[p] > counts[e]) break;
      if (counts[p] === counts[e] && cmpWord(p, e) < 0) break;
      pos--;
    }
    top.splice(pos, 0, e);
    if (top.length > 10) top.length = 10;
  }
  let out = "";
  for (const e of top) out += buf.toString("ascii", offs[e], offs[e] + lens[e]) + " " + counts[e] + "\n";
  return out;
}

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
let files = [];
try { files = readdirSync(inDir).filter((f) => f.endsWith(".in")); } catch {}
if (files.length) {
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
  for (const f of files) writeFileSync(outDir + "/" + f.slice(0, -3) + ".out", solve(readFileSync(inDir + "/" + f)));
} else {
  process.stdout.write(solve(readFileSync(0)));
}
