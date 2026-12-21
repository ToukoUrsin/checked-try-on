// Shared helpers for the eval3 scripts: decode an image with PIL (decode.py), cache the raw RGBA, load measure.js.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(HERE, '..');
export const M = await import(path.join(REPO, 'public/js/measure.js'));
export const NAMES = M.prepareNames(JSON.parse(fs.readFileSync(path.join(REPO, 'public/js/iscc-nbs.json'), 'utf8')));
const CACHE = process.env.RAW_CACHE || '/tmp/eval3-raw'; fs.mkdirSync(CACHE, { recursive: true });
export function load(file) {
  const st = fs.statSync(file); const key = crypto.createHash('sha1').update(path.resolve(file) + ':' + st.size + ':' + st.mtimeMs).digest('hex');
  const out = path.join(CACHE, key + '.rgba');
  if (!fs.existsSync(out)) execFileSync('python3', ['-I', path.join(HERE, 'decode.py'), file, out]);
  const b = fs.readFileSync(out); const width = b.readUInt32LE(0), height = b.readUInt32LE(4);
  return { width, height, data: new Uint8ClampedArray(b.buffer, b.byteOffset + 8, width * height * 4) };
}
export const sh = x => Math.round(x * 1000) / 10 + '%';
