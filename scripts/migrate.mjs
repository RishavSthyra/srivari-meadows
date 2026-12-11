// Mechanical migration of the supplied site. Source files are never modified.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { parse } from 'parse5';
import postcss from 'postcss';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.resolve(root, '../Srivarimeadows_web/public_html');
const hash = data => createHash('sha256').update(data).digest('hex');
async function write(file, data) {
  const target = path.join(root, file);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, data);
}
const attrs = node => Object.fromEntries((node.attrs || []).map(a => [a.name, a.value]));
function find(node, tag) {
  if (node.tagName === tag) return node;
  for (const child of node.childNodes || []) { const found = find(child, tag); if (found) return found; }
}
function all(node, tag) {
  return [...(node.tagName === tag ? [node] : []), ...(node.childNodes || []).flatMap(n => all(n, tag))];
}
const pages = [['index.html','home'],['privacy-policy.html','privacy'],['thankyou.html','thanks']];
const docs = await Promise.all(pages.map(async ([file, key]) => ({file, key, doc: parse(await fs.readFile(path.join(source,file),'utf8'), {scriptingEnabled:false})})));

// Snapshot the exact externally referenced dependencies and their font files.
const vendors = {};
const downloads = new Map();
async function vendor(url) {
  if (downloads.has(url)) return downloads.get(url);
  const pending = (async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(45000) });
    if (!response.ok) throw new Error(`Dependency unavailable (${response.status}): ${url}`);
    const type = response.headers.get('content-type') || '';
    const ext = type.includes('text/css') ? '.css' : (path.extname(new URL(url).pathname) || '.bin');
    const local = `/vendor/${hash(url).slice(0,16)}${ext}`;
    vendors[url] = { path:local, contentType:type };
    let data = Buffer.from(await response.arrayBuffer());
    if (type.includes('text/css')) {
      let css = data.toString('utf8');
      const matches = [...css.matchAll(/url\(\s*(['"]?)([^'"\)]+)\1\s*\)/g)];
      for (const match of matches) {
        const ref = match[2].trim();
        if (ref.startsWith('data:') || ref.startsWith('#')) continue;
        const absolute = new URL(ref, response.url).href;
        css = css.replaceAll(match[0], `url("${await vendor(absolute)}")`);
      }
      data = Buffer.from(css);
    }
    await write('public'+local, data);
    return local;
  })();
  downloads.set(url, pending);
  return pending;
}
const remote = new Set();
for (const {doc} of docs) {
  for (const node of all(doc,'link')) {
    const a=attrs(node);
    if (a.rel==='stylesheet' && a.href?.startsWith('https://')) remote.add(a.href);
  }
  for (const node of all(find(doc,'body'),'script')) {
    const a=attrs(node);
    if (a.src?.startsWith('https://')) remote.add(a.src);
  }
}
await Promise.all([...remote].map(vendor));
await write('scripts/vendor-manifest.json', JSON.stringify(vendors,null,2));

const voids=new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const bools=new Set('allowfullscreen async autofocus autoplay checked controls default defer disabled formnovalidate hidden inert loop multiple muted nomodule novalidate open playsinline readonly required reversed selected'.split(' '));
const names={class:'className',for:'htmlFor',tabindex:'tabIndex',readonly:'readOnly',maxlength:'maxLength',minlength:'minLength',autocomplete:'autoComplete',autofocus:'autoFocus',novalidate:'noValidate',allowfullscreen:'allowFullScreen',frameborder:'frameBorder',referrerpolicy:'referrerPolicy',fetchpriority:'fetchPriority',srcset:'srcSet',crossorigin:'crossOrigin',colspan:'colSpan',rowspan:'rowSpan',datetime:'dateTime',playsinline:'playsInline',checked:'defaultChecked','http-equiv':'httpEquiv',charset:'charSet'};
function style(css) {
  const result={};
  for (const d of postcss.parse(`a{${css}}`).first.nodes) {
    if (d.type!=='decl') continue;
    if (d.important) throw new Error('Review inline !important');
    result[d.prop.startsWith('--')?d.prop:d.prop.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=d.value;
  }
  return result;
}
function jsx(node) {
  if(node.nodeName==='#comment') return '';
  if(node.nodeName==='#text') return `{${JSON.stringify(node.value)}}`;
  if(!node.tagName) return (node.childNodes||[]).map(jsx).join('');
  if(node.tagName==='script') return '';
  // Tracking is managed by Tracking.jsx; do not restore legacy GTM fallbacks.
  if(node.tagName==='noscript' && all(node,'iframe').some(n=>(attrs(n).src||'').includes('googletagmanager.com/ns.html'))) return '';
  const a=attrs(node);
  // The source references a nonexistent stylesheet on the thank-you page.
  // Omit that failed request; its inline CSS already supplies the original look.
  if(node.tagName==='link' && a.href==='../css/styles.css') return '';
  const props=(node.attrs||[]).map(({name,value})=>{
    let key=names[name]||name;
    if(name==='style') return ` style={${JSON.stringify(style(value))}}`;
    if(name==='value'&&['input','textarea','select'].includes(node.tagName)) key='defaultValue';
    if(node.namespaceURI==='http://www.w3.org/2000/svg'&&!name.startsWith('aria-')&&!name.startsWith('data-')) key=key.replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
    if(name==='href'&&vendors[value]) value=vendors[value].path;
    return ` ${key}={${bools.has(name)?'true':JSON.stringify(value)}}`;
  }).join('');
  if(voids.has(node.tagName)) return `<${node.tagName}${props} />`;
  if(node.tagName==='style') return `<style${props} dangerouslySetInnerHTML={{__html:${JSON.stringify(node.childNodes.map(n=>n.value||'').join(''))}}} />`;
  return `<${node.tagName}${props}>${(node.childNodes||[]).map(jsx).join('')}</${node.tagName}>`;
}

for(const dir of ['images','css','js']) await fs.cp(path.join(source,dir),path.join(root,'public',dir),{recursive:true});
// Scripts now execute post-hydration: a load listener must also run when load
// already happened, otherwise bookmarked /gallery etc. would stop scrolling.
let core=await fs.readFile(path.join(source,'js/cores.js'),'utf8');
core=`function srivariWhenLoaded(callback) { if (document.readyState === 'complete') callback(); else window.addEventListener('load', callback, {once:true}); }\n`+core.replace("window.addEventListener('load', function () {",'srivariWhenLoaded(function () {');
await write('public/js/cores.js',core);

const scriptLists={};
for(const {file,key,doc} of docs) {
  const head=find(doc,'head'), body=find(doc,'body');
  const title=find(head,'title').childNodes.map(n=>n.value||'').join('');
  const headNodes=head.childNodes.filter(n=>!['title','script'].includes(n.tagName)&&!(n.tagName==='meta'&&(attrs(n).charset||attrs(n).name==='viewport')));
  const group=`app/(${key})`;
  await write(`${group}/layout.jsx`, `import SiteRuntime from '../../components/SiteRuntime';\nimport Tracking from '../../components/Tracking';\nexport default function Layout({children}) { return <html lang="en"><head>${headNodes.map(jsx).join('')}</head><body${attrs(body).class?` className=${JSON.stringify(attrs(body).class)}`:''}>{children}<SiteRuntime page="${key}" /><Tracking /></body></html>; }\n`);
  const folder=file==='index.html'?group:`${group}/${file}`;
  await write(`${folder}/page.jsx`,`// Migrated directly from ${file}; preserve original text, elements and order.\nexport const metadata=${JSON.stringify({title})};\nexport default function Page() { return <>${body.childNodes.map(jsx).join('')}</>; }\n`);
  scriptLists[key]=[];
  let inline=0;
  for(const node of all(body,'script')) {
    const a=attrs(node);
    if(a.src) scriptLists[key].push(vendors[a.src]?.path || '/'+a.src.replace(/^\.\//,''));
    else {
      let script=node.childNodes.map(n=>n.value||'').join('');
      // The original privacy page has no form, but its script dereferences one.
      script=script.replace("document.getElementById('enquireForm').addEventListener", "document.getElementById('enquireForm')?.addEventListener");
      const local=`/js/${key}-inline-${++inline}.js`;
      await write('public'+local,script);
      scriptLists[key].push(local);
    }
  }
}
await write('lib/page-scripts.json',JSON.stringify(scriptLists,null,2));
const hashes={};
async function tree(dir, relative='') {
  for(const entry of await fs.readdir(dir,{withFileTypes:true})) {
    const rel=path.posix.join(relative,entry.name);
    if(entry.isDirectory()) await tree(path.join(dir,entry.name),rel);
    else hashes[rel]=hash(await fs.readFile(path.join(dir,entry.name)));
  }
}
await tree(source);
await write('scripts/source-checksums.json',JSON.stringify(hashes,null,2));
console.log(`Converted 3 pages; copied original assets; cached ${Object.keys(vendors).length} external dependencies. Source untouched.`);
