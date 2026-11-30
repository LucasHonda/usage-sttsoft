import {build} from 'esbuild';import {readdir,readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
await build({entryPoints:{server:'apps/api/src/main.ts',collector:'apps/collector/src/main.ts'},outdir:'dist',bundle:true,platform:'node',format:'esm',packages:'external',target:'node22'});
const assets=['/','/index.html','/offline.html','/manifest.webmanifest','/icon.svg','/icon-192.png','/icon-512.png'];for(const f of await readdir('dist/dashboard/assets'))assets.push('/assets/'+f);
const index=await readFile('dist/dashboard/index.html','utf8');const version=createHash('sha256').update(index).digest('hex').slice(0,12);
const sw=`const CACHE='stt-usage-${version}';const ASSETS=${JSON.stringify(assets)};
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('stt-usage-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/v1/')||u.pathname==='/health')return;
if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('/index.html').then(r=>r||caches.match('/offline.html'))));return;}
e.respondWith(caches.match(e.request).then(cached=>cached||fetch(e.request)));});`;
await writeFile('dist/dashboard/sw.js',sw);
