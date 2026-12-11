import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=path.resolve(process.env.SRIVARI_SOURCE_DIR || path.join(root,'../Srivarimeadows_web/public_html'));
const hashes=JSON.parse(await fs.readFile(path.join(root,'scripts/source-checksums.json'),'utf8'));
const digest=async p=>createHash('sha256').update(await fs.readFile(p)).digest('hex');
let assets=0, lineEndingOnly=0;
for(const [file,expected] of Object.entries(hashes)) {
  assert.equal(await digest(path.join(source,file)),expected,`Source changed: ${file}`);
  // Browser JS now uses confirmed server-side lead delivery; visuals stay exact.
  if(/^(images|css)\//.test(file)) {
    const actual=await digest(path.join(root,'public',file));
    if(actual!==expected && /\.(css|svg)$/.test(file)) {
      // Windows Git checkouts may convert text to CRLF; do not rewrite assets.
      const normalize=async p=>(await fs.readFile(p,'utf8')).replace(/\r\n/g,'\n');
      assert.equal(await normalize(path.join(root,'public',file)),await normalize(path.join(source,file)),`Asset content changed: ${file}`);
      lineEndingOnly++;
    } else assert.equal(actual,expected,`Asset changed: ${file}`);
    assets++;
  }
}
console.log(`All ${Object.keys(hashes).length} source files untouched; ${assets-lineEndingOnly} assets match byte-for-byte; ${lineEndingOnly} text assets differ only in Git checkout line endings.`);
