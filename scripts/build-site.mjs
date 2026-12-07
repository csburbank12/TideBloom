// Builds the Reefturn website into _site/ from the game (www/) and the pages in site/.
// Run: node scripts/build-site.mjs        (GitHub Actions runs it for you on every push)
// Needs only Node.js, no packages.
//
// Settings you might change:
//   APP_STORE_ID  the number in your App Store link (apps.apple.com/app/id1234567890) once Reefturn is live
//   PLAY_LIVE     true once Reefturn is live on Google Play
// The support contact comes from the SUPPORT_EMAIL repository variable if you set one
// (Settings > Secrets and variables > Actions > Variables); otherwise it links to GitHub Issues.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const APP_STORE_ID = '';
const PLAY_LIVE = false;
const PKG = 'com.chrisburbank.tidebloom';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '_site');
const DESC = 'A calm, clever puzzle game in a paper tide pool. Draw chains of sea creatures, then choose which way the tide falls. Play free in your browser.';

let SITE = process.env.SITE_URL || '';
if (SITE && !SITE.endsWith('/')) SITE += '/';
const repo = process.env.GITHUB_REPOSITORY || 'csburbank12/TideBloom';
const email = (process.env.SUPPORT_EMAIL || '').trim();
const contactUrl = email ? `mailto:${email}` : `https://github.com/${repo}/issues/new`;
const contactLabel = email || 'Send a message on GitHub';

const appStore = APP_STORE_ID ? `https://apps.apple.com/app/id${APP_STORE_ID}` : '';
const playStore = PLAY_LIVE ? `https://play.google.com/store/apps/details?id=${PKG}` : '';
const soon = appStore && playStore ? '' : appStore ? 'Coming soon to Android.' : playStore ? 'Coming soon to iPhone.' : 'Coming soon to iPhone and Android.';
const abs = p => (SITE ? SITE + p : p);

const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const social = (title, desc, path) => [
  SITE ? `<link rel="canonical" href="${abs(path)}">` : '',
  `<meta property="og:type" content="website">`,
  `<meta property="og:site_name" content="Reefturn">`,
  `<meta property="og:title" content="${esc(title)}">`,
  `<meta property="og:description" content="${esc(desc)}">`,
  SITE ? `<meta property="og:url" content="${abs(path)}">` : '',
  `<meta property="og:image" content="${abs('img/og.jpg')}">`,
  `<meta property="og:image:width" content="1200">`,
  `<meta property="og:image:height" content="630">`,
  `<meta property="og:image:alt" content="Reefturn: glowing sea creatures on a 7 by 7 reef board">`,
  `<meta name="twitter:card" content="summary_large_image">`,
  APP_STORE_ID ? `<meta name="apple-itunes-app" content="app-id=${APP_STORE_ID}">` : '',
].filter(Boolean).join('\n');

// Keep or drop <!--NAME-->...<!--/NAME--> blocks.
const block = (s, name, keep) =>
  s.replace(new RegExp(`<!--${name}-->([\\s\\S]*?)<!--/${name}-->`, 'g'), (_, inner) => (keep ? inner : ''));

rmSync(out, { recursive: true, force: true });
cpSync(join(root, 'site'), out, { recursive: true });
cpSync(join(root, 'www'), join(out, 'play'), { recursive: true });

// Home page and privacy page
for (const [file, path, title, desc] of [
  ['index.html', '', 'Reefturn: chain it, choose the tide', DESC],
  ['privacy/index.html', 'privacy/', 'Reefturn privacy and support', 'Privacy policy and support for Reefturn on iPhone, Android and the web.'],
]) {
  let s = readFileSync(join(out, file), 'utf8');
  s = block(s, 'APPSTORE', !!appStore);
  s = block(s, 'PLAYSTORE', !!playStore);
  s = block(s, 'SOON', !!soon);
  s = block(s, 'CONTACT', true);
  s = s.replaceAll('{{APP_STORE_URL}}', appStore).replaceAll('{{PLAY_STORE_URL}}', playStore).replaceAll('{{SOON}}', soon)
    .replaceAll('{{CONTACT_URL}}', esc(contactUrl)).replaceAll('{{CONTACT_LABEL}}', esc(contactLabel));
  s = s.replace('<!--HEAD-->', social(title, desc, path));
  if (/{{[A-Z_]+}}/.test(s)) throw new Error(`${file} still has a {{placeholder}}`);
  writeFileSync(join(out, file), s);
}

// The game, as an installable web app that also works offline
const playIndex = join(out, 'play', 'index.html');
let game = readFileSync(playIndex, 'utf8');
if (!game.includes('</head>')) throw new Error('www/index.html has no </head>');
if (!game.includes("register('sw.js')")) throw new Error('www/index.html no longer registers sw.js');
game = game.replace('</head>', social('Reefturn: play free', 'Draw chains of glowing sea creatures and choose which way the tide falls.', 'play/') + '\n</head>');
writeFileSync(playIndex, game);

const walk = dir => readdirSync(dir).flatMap(f => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const playDir = join(out, 'play');
// Cache what the page loads: the game, its manifest, the woff2 fonts and the icons. Skip the .woff fallbacks and licences.
const cached = walk(playDir)
  .map(p => relative(playDir, p).split('\\').join('/'))
  .filter(f => f !== 'sw.js' && !f.endsWith('.woff') && !f.endsWith('.txt'))
  .sort();
const hash = createHash('sha256');
for (const f of cached) hash.update(f).update(readFileSync(join(playDir, f)));
// the cache name keeps the old prefix so earlier caches are still cleaned up
const version = 'tidebloom-' + hash.digest('hex').slice(0, 12);
const files = ['./', ...cached.map(f => './' + f)];
writeFileSync(join(playDir, 'sw.js'), `// Generated by scripts/build-site.mjs. Keeps the game playable offline.
// Navigations go network-first (a new deploy shows up on the next launch); everything else is cache-first.
const CACHE='${version}';
const FILES=${JSON.stringify(files)};
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('tidebloom-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  if(r.mode==='navigate'){
    e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put('./',cp))}return res}).catch(()=>caches.match('./')));
    return;
  }
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(m=>m||fetch(r)));
});
`);

writeFileSync(join(out, '.nojekyll'), '');
for (const need of ['img/og.jpg', 'icons/icon-192.png', 'play/manifest.webmanifest']) {
  if (!existsSync(join(out, need))) throw new Error(`${need} is missing`);
}
console.log(`Built _site/ (${version}, ${files.length} files cached for offline play)`);
console.log(`  Website address: ${SITE || '(not set; links use the page address)'}`);
console.log(`  Support contact: ${email ? 'email' : 'GitHub Issues'}`);
console.log(`  App Store link: ${appStore || 'not live yet'} | Google Play link: ${playStore || 'not live yet'}`);
