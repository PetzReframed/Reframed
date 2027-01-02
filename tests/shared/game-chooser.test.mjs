// The game chooser (web/games/index.html, chooser.css, chooser.js): the page a deployment with PETZ_GAME_CHOOSER=true
// serves at /games/. Each tile of a playable game is a plain link to its game's page and works without the script; when
// Babyz is disabled or unbuilt, the static fallback has a greyed card that is no link.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chooserBrowserNotice,mountGameChooser} from '../../web/games/chooser.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';

const read=name=>fs.readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');
const english=JSON.parse(read('content/ui-en.json')),html=read('games/index.html');
// Start tags with their attributes and the text that follows them.
const tags=source=>[...source.matchAll(/<(\w+)([^>]*)>([^<]*)/g)].map(([,tag,raw,text])=>({tag,text,hidden:/\bhidden\b/.test(raw),attributes:Object.fromEntries([...raw.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([,key,value])=>[key,value]))}));
function page(source=html){
 const elements=tags(source).map(e=>({...e,dataset:e.attributes['data-i18n']?{i18n:e.attributes['data-i18n']}:{},textContent:e.text,getAttribute:key=>e.attributes[key]??null,setAttribute(key,value){e.attributes[key]=value;},removeAttribute(key){delete e.attributes[key];}}));
 return{elements,querySelectorAll:selector=>{assert.equal(selector,'[data-i18n]');return elements.filter(e=>e.dataset.i18n);},
  querySelector:selector=>{assert.equal(selector,'a[data-game="petz5"]');return elements.find(e=>e.tag==='a'&&e.attributes['data-game']==='petz5')??null;},
  getElementById:id=>elements.find(e=>e.attributes.id===id)??null};
}

const releases='https://github.com/PetzReframed/Reframed/releases/latest/download/';
const platforms=[['Windows','windows-x64.exe'],['macOS','macos-universal.dmg'],['Linux','linux-x64.deb']];
const games=[['petz5','/petz/','Petz Reframed','Petz-Reframed','/icons/icon-192.png'],
 ['oddballz','/oddballz/','Oddballz Reframed','Oddballz-Reframed','/oddballz/icons/icon-192.png']];
const babyzGame=['babyz','/babyz/','Babyz Reframed','Babyz-Reframed','/babyz/icons/icon-192.png'];
const allGames=[...games,babyzGame];
const imageMakerDesktop='Image-Maker-Reframed';
// The greyed card: [id, name, icon].
const soon=['babyz','Babyz Reframed','/babyz/icons/icon-192.png'];
const downloadUrls=game=>platforms.map(([,file])=>releases+game+'-'+file);
function activeHtml(){
 const source=fs.readFileSync(new URL('../../server/shared/babyz_house.py',import.meta.url),'utf8');
 const match=source.match(/CHOOSER_CARD\s*=\s*\(([\s\S]*?)\)\r?\n\r?\n/);
 assert.ok(match,'CHOOSER_CARD definition');
 const card=[...match[1].matchAll(/b'([^']*)'/g)].map(([,part])=>part).join('');
 const replaced=html.replace(/<!-- babyz-card -->[\s\S]*?<!-- \/babyz-card -->/,card);
 assert.notEqual(replaced,html);
 return replaced;
}

test('each game has a playable tile and three static installer links',()=>{
 const cards=[...html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map(match=>match[1]);
 assert.equal(cards.length,games.length+1);
 for(const [i,[id,href,name,file,icon]] of games.entries()){
  const elements=tags(cards[i]),anchors=elements.filter(e=>e.tag==='a');
  assert.deepEqual(anchors.map(e=>e.attributes.href),[href,...downloadUrls(file)]);
  assert.equal(anchors[0].attributes['data-game'],id);
  const tile=tags(cards[i].split('</a>')[0]);
  assert.ok(tile.some(e=>e.attributes.class==='tile'));
  assert.deepEqual(tile.find(e=>e.tag==='img').attributes,{src:icon,alt:'',width:'96',height:'96'});
  assert.equal(tile.find(e=>e.attributes.id===id+'-name').text,name);
  for(const [j,a] of anchors.slice(1).entries()){
   const label=a.attributes['aria-labelledby'].split(/\s+/).map(id=>elements.find(e=>e.attributes.id===id)?.text.trim());
   assert.equal(label.join(' '),'Download '+name+' '+platforms[j][0]);
  }
 }
 assert.equal(tags(html).filter(e=>['button','input','select','form','iframe'].includes(e.tag)).length,0);
 const toolCard=html.split('<div class="tool-card">')[1]?.split('</div>\n      </div>')[0]??'';
 const toolElements=tags(toolCard),toolAnchors=toolElements.filter(e=>e.tag==='a');
 assert.deepEqual(toolAnchors.map(e=>e.attributes.href),['/tools/image-maker/',...downloadUrls(imageMakerDesktop)]);
 for(const [j,a] of toolAnchors.slice(1).entries()){
  const label=a.attributes['aria-labelledby'].split(/\s+/).map(id=>toolElements.find(e=>e.attributes.id===id)?.text.trim());
  assert.equal(label.join(' '),'Download Image Maker '+platforms[j][0]);
 }
 assert.match(html,/<a class="tool" href="\/tools\/breed-converter\/"/);
 assert.match(html,/<header>Reframed<\/header>/);
 assert.match(html,/<h1 id="chooser-title" data-i18n="chooser.title">Choose a game<\/h1>/);
 assert.match(html,/<nav aria-labelledby="chooser-title">/);
 assert.doesNotMatch(html,/tabindex/);
});

test('the game not yet open to players has a greyed card: its icon and name, a label, no link and no downloads',()=>{
 const [id,name,icon]=soon,card=[...html.matchAll(/<li\b([^>]*)>([\s\S]*?)<\/li>/g)].at(-1),elements=tags(card[2]);
 assert.match(card[1],/^ class="soon"$/);
 assert.deepEqual(elements.filter(e=>['a','button','input','select'].includes(e.tag)),[]);
 assert.doesNotMatch(card[2],/href=|tabindex|data-i18n="chooser\.(?:play|download)"/);
 assert.deepEqual(elements[0],{tag:'div',text:'',hidden:false,attributes:{'data-game':id,role:'group','aria-labelledby':id+'-name '+id+'-soon','aria-disabled':'true'}});
 assert.deepEqual(elements.find(e=>e.tag==='img').attributes,{src:icon,alt:'',width:'96',height:'96'});
 assert.equal(elements.find(e=>e.attributes.id===id+'-name').text,name);
 assert.deepEqual(elements.find(e=>e.attributes.id===id+'-soon').attributes,{class:'soon-label',id:id+'-soon','data-i18n':'chooser.soon'});
 const css=read('games/chooser.css');
 assert.match(css,/ul \{[^}]*grid-template-columns: repeat\(3, minmax\(0,1fr\)\)/);
 assert.match(css,/\.soon \.tile \{ filter: grayscale\(1\); opacity: \.6; \}/);
 assert.match(css,/\[data-game="babyz"\] \.tile \{ background-color:/);
});

test('when Babyz is enabled its card has a playable tile and three desktop installer links',()=>{
 const active=activeHtml(),cards=[...active.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map(match=>match[1]);
 assert.equal(cards.length,allGames.length);
 assert.doesNotMatch(active,/id="babyz-soon"|class="soon"/);
 for(const [i,[id,href,name,file,icon]] of allGames.entries()){
  const elements=tags(cards[i]),anchors=elements.filter(e=>e.tag==='a');
  assert.deepEqual(anchors.map(e=>e.attributes.href),[href,...downloadUrls(file)]);
  assert.equal(anchors[0].attributes['data-game'],id);
  const tile=tags(cards[i].split('</a>')[0]);
  assert.ok(tile.some(e=>e.attributes.class==='tile'));
  assert.deepEqual(tile.find(e=>e.tag==='img').attributes,{src:icon,alt:'',width:'96',height:'96'});
  assert.equal(tile.find(e=>e.attributes.id===id+'-name').text,name);
  for(const [j,a] of anchors.slice(1).entries()){
   const label=a.attributes['aria-labelledby'].split(/\s+/).map(ref=>elements.find(e=>e.attributes.id===ref)?.text.trim());
   assert.equal(label.join(' '),'Download '+name+' '+platforms[j][0]);
  }
 }
 const doc=page(active),before=doc.querySelectorAll('[data-i18n]').map(e=>[e.dataset.i18n,e.textContent]);
 assert.deepEqual(before.filter(([key])=>key==='chooser.download'),Array(4).fill(['chooser.download','Download']));
 assert.deepEqual(before.filter(([key])=>key==='chooser.play'),Array(3).fill(['chooser.play','Play in browser']));
 assert.deepEqual(before.filter(([key])=>key==='chooser.soon'),[]);
 mountGameChooser(doc,{t:key=>key==='chooser.game.babyz'?'Babyz':english[key],search:'?runtime=main&assets=all'});
 assert.deepEqual(doc.elements.filter(e=>e.tag==='a').map(e=>e.attributes.href),
  ['/petz/?runtime=main&assets=all',...downloadUrls(allGames[0][3]),'/oddballz/',...downloadUrls(allGames[1][3]),
   '/babyz/',...downloadUrls(allGames[2][3]),'/tools/petz-player/','/tools/image-maker/',...downloadUrls(imageMakerDesktop),'/tools/breed-converter/']);
});

test('the chooser loads only local resources and has no inline scripts or styles',()=>{
 const elements=tags(html);
 assert.match(html,/^<!doctype html>\r?\n<html lang="en">/);assert.match(html,/<meta name="viewport" content="width=device-width, initial-scale=1">/);
 assert.deepEqual(elements.filter(e=>e.tag!=='a').flatMap(e=>[e.attributes.href,e.attributes.src]).filter(Boolean),
  ['/favicon.ico','/icons/favicon-32.png','/icons/favicon-16.png','/icons/icon-192.png','/shared/xp-window.css','/games/chooser.css','/games/chooser.js','/icons/icon-192.png','/oddballz/icons/icon-192.png','/babyz/icons/icon-192.png','/petz/player/icon.png','/petz/image/icon.png','/petz/converter/icon.png']);
 assert.doesNotMatch(html,/<style|style=|\son\w+=/);
 assert.deepEqual(elements.filter(e=>e.tag==='script').map(e=>e.attributes),[{type:'module',src:'/games/chooser.js'}]);
 const css=read('shared/xp-window.css')+read('games/chooser.css');
 assert.doesNotMatch(css,/url\(|@import|https?:/);
 assert.match(css,/a:focus-visible\s*\{\s*outline:\s*3px solid/);assert.match(css,/image-rendering:\s*pixelated/);
});

test('a link preview of the chooser is the site\'s: its own title and description, the picture, card and colour of Petz 5\'s',()=>{
 const preview=source=>source.split(/\r?\n/).filter(line=>/<meta (?:name="(?:description|twitter:card|theme-color)"|property="og:)/.test(line)).map(line=>line.trim());
 const own=preview(html),petz=preview(read('petz/index.html')),description='Play Petz Reframed, Oddballz Reframed and Babyz Reframed in your browser or download them for your desktop.';
 assert.equal(own.length,12);
 assert.deepEqual(own.filter(line=>!petz.includes(line)),[`<meta name="description" content="${description}">`,'<meta property="og:title" content="Reframed">',`<meta property="og:description" content="${description}">`]);
 assert.ok(own.includes('<meta property="og:site_name" content="Reframed">'));
});

test('every public game, tool and diagnostics page carries a 12-tag link preview and a 512x512 PNG icon',()=>{
 const pages=[
  ['games/index.html','Reframed','/icons/icon-512.png','#f2c230'],
  ['petz/index.html','Petz Reframed','/icons/icon-512.png','#f2c230'],
  ['oddballz/index.html','Oddballz Reframed','/oddballz/icons/icon-512.png','#0c4a4d'],
  ['petz/player/index.html','Petz Player','/petz/player/icon-512.png','#0055e6'],
  ['petz/image/index.html','Image Maker','/petz/image/icon-512.png','#0055e6'],
  ['petz/converter/index.html','Breed Converter','/petz/converter/icon-512.png','#0055e6'],
  ['petz/diagnostics.html','Browser Diagnostics','/icons/icon-512.png','#f2c230']
 ];
 for(const [file,title,image,color] of pages){
  const source=read(file);
  const meta=Object.fromEntries(tags(source).filter(e=>e.tag==='meta'&&(e.attributes.property||e.attributes.name)).map(e=>[e.attributes.property??e.attributes.name,e.attributes.content]));
  assert.equal(meta['og:type'],'website',file);
  assert.equal(meta['og:site_name'],'Reframed',file);
  assert.equal(meta['og:title'],title,file);
  assert.ok(meta.description&&meta.description.length>=40,file);
  assert.equal(meta['og:description'],meta.description,file);
  assert.equal(meta['og:image'],image,file);
  assert.equal(meta['og:image:type'],'image/png',file);
  assert.equal(meta['og:image:width'],'512',file);
  assert.equal(meta['og:image:height'],'512',file);
  assert.ok(meta['og:image:alt']&&meta['og:image:alt'].length>=10,file);
  assert.equal(meta['twitter:card'],'summary',file);
  assert.equal(meta['theme-color'],color,file);
  const png=fs.readFileSync(new URL('../../web'+image,import.meta.url));
  assert.deepEqual([...png.subarray(0,8)],[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a],image);
  assert.equal(png.readUInt32BE(16),512,image);
  assert.equal(png.readUInt32BE(20),512,image);
 }
});

test('the texts come from the catalogue, and the page already carries the same English',()=>{
 const doc=page(),before=doc.querySelectorAll('[data-i18n]').map(e=>[e.dataset.i18n,e.textContent]);
 assert.deepEqual(before.filter(([key])=>key==='chooser.title'),[['chooser.title','Choose a game']]);
 assert.deepEqual(before.filter(([key])=>key==='chooser.download'),Array(3).fill(['chooser.download','Download']));
 assert.deepEqual(before.filter(([key])=>key==='chooser.soon'),[['chooser.soon','Coming soon']]);
 for(const [key,text] of before)assert.equal(english[key],text,key);
 mountGameChooser(doc,{t:key=>'<'+key+'>'});
 assert.deepEqual(doc.querySelectorAll('[data-i18n]').map(e=>e.textContent),before.map(([key])=>'<'+key+'>'));
 const real=page();mountGameChooser(real,{t:createBrowserI18n().t});
 assert.deepEqual(real.querySelectorAll('[data-i18n]').map(e=>e.textContent),before.map(([,text])=>text));
});

test('a cached catalogue cannot rename the game cards or their download labels',()=>{
 const doc=page();
 mountGameChooser(doc,{t:key=>key==='chooser.game.petz5'?'Petz 5':english[key]});
 for(const [id,,name] of games){
  const heading=doc.elements.find(e=>e.attributes.id===id+'-name');
  assert.equal(heading.textContent,name);
  for(const [platform] of platforms){
   const link=doc.elements.find(e=>e.attributes.id===id+'-'+platform.toLowerCase());
   const label=link.attributes['aria-labelledby'].split(/\s+/).map(ref=>doc.elements.find(e=>e.attributes.id===ref).textContent);
   assert.equal(label.join(' '),'Download '+name+' '+platform);
  }
 }
});

test('a query given to the chooser goes on to Petz 5 and to nothing else',()=>{
 const hrefs=doc=>doc.elements.filter(e=>e.tag==='a').map(e=>e.attributes.href);
 for(const search of [undefined,'','?runtime=main&assets=all']){
  const doc=page();mountGameChooser(doc,{t:key=>key,search});
  assert.deepEqual(hrefs(doc),['/petz/'+(search??''),...downloadUrls(games[0][3]),'/oddballz/',...downloadUrls(games[1][3]),'/tools/petz-player/','/tools/image-maker/',...downloadUrls(imageMakerDesktop),'/tools/breed-converter/']);
 }
});

test('desktop Firefox and Safari are detected for the chooser performance notice while Chromium and mobile browsers are excluded',()=>{
 const firefoxAgents=[
  {userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:135.0) Gecko/20100101 Firefox/135.0',platform:'Win32',maxTouchPoints:0},
  {userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:135.0) Gecko/20100101 Firefox/135.0',platform:'Win32',maxTouchPoints:10},
  {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:135.0) Gecko/20100101 Firefox/135.0',platform:'MacIntel',maxTouchPoints:0},
  {userAgent:'Mozilla/5.0 (X11; Linux x86_64; rv:142.0) Gecko/20100101 Firefox/142.0',platform:'Linux x86_64',maxTouchPoints:0}
 ];
 for(const nav of firefoxAgents)assert.equal(chooserBrowserNotice(nav),'firefox',nav.userAgent);
 const safariAgents=[
  {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Safari/605.1.15',platform:'MacIntel',maxTouchPoints:0},
  {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15',platform:'MacIntel',maxTouchPoints:0}
 ];
 for(const nav of safariAgents)assert.equal(chooserBrowserNotice(nav),'safari',nav.userAgent);
 const ignored=[
  null,
  {},
  {userAgent:'',platform:'Win32',maxTouchPoints:0},
  {userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',platform:'Win32',maxTouchPoints:0},
  {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',platform:'MacIntel',maxTouchPoints:0},
  {userAgent:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/133.0.0.0 Safari/537.36',platform:'Linux x86_64',maxTouchPoints:0},
  {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36 Edg/133.0.0.0',platform:'MacIntel',maxTouchPoints:0},
  {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36 OPR/117.0.0.0',platform:'MacIntel',maxTouchPoints:0},
  {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Safari/605.1.15',platform:'MacIntel',maxTouchPoints:5},
  {userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Mobile/15E148 Safari/604.1',platform:'iPhone',maxTouchPoints:5},
  {userAgent:'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1 Safari/604.1',platform:'iPad',maxTouchPoints:5},
  {userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/135.0 Mobile/15E148 Safari/605.1.15',platform:'iPhone',maxTouchPoints:5},
  {userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/133.0.6943.84 Mobile/15E148 Safari/604.1',platform:'iPhone',maxTouchPoints:5},
  {userAgent:'Mozilla/5.0 (Android 14; Mobile; rv:135.0) Gecko/135.0 Firefox/135.0',platform:'Linux armv8l',maxTouchPoints:5},
  {userAgent:'Mozilla/5.0 (Android 14; Tablet; rv:135.0) Gecko/135.0 Firefox/135.0',platform:'Linux armv8l',maxTouchPoints:5},
  {userAgent:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/60.5 Safari/605.1.15',platform:'Linux x86_64',maxTouchPoints:0},
  {userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:91.0) Gecko/20100101 Firefox/91.0 SeaMonkey/2.53.19',platform:'Win32',maxTouchPoints:0}
 ];
 for(const nav of ignored)assert.equal(chooserBrowserNotice(nav),null,nav?.userAgent??String(nav));
});

test('the chooser shows the localized performance notice only for desktop Firefox and Safari',()=>{
 const css=read('games/chooser.css');
 assert.match(css,/\.browser-notice:not\(\[hidden\]\)\s*\{\s*display:\s*flex;/);
 const staticDoc=page(),staticNotice=staticDoc.getElementById('browser-notice');
 assert.equal(staticNotice.hidden,true);
 assert.equal(staticNotice.attributes.role,'note');
 assert.equal(staticDoc.elements.find(e=>e.attributes.class==='browser-notice-icon').attributes['aria-hidden'],'true');
 for(const [browser,nav] of [
  ['firefox',{userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:135.0) Gecko/20100101 Firefox/135.0',platform:'Win32',maxTouchPoints:0}],
  ['safari',{userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Safari/605.1.15',platform:'MacIntel',maxTouchPoints:0}]
 ]){
  const doc=page(),{t}=createBrowserI18n();
  mountGameChooser(doc,{t,navigator:nav});
  const notice=doc.getElementById('browser-notice'),title=doc.getElementById('browser-notice-title'),text=doc.getElementById('browser-notice-text');
  assert.equal(notice.hidden,false);
  assert.equal(notice.getAttribute('data-browser'),browser);
  assert.equal(title.textContent,english['chooser.browserNotice.'+browser+'.title']);
  assert.equal(text.textContent,english['chooser.browserNotice.body']);
  assert.match(text.textContent,/Chromium-based browser/);
  assert.match(text.textContent,/desktop versions/);
  // An injected catalogue overrides the notice text as it does the rest of the chooser.
  const custom=page();
  mountGameChooser(custom,{t:key=>'<'+key+'>',navigator:nav});
  assert.equal(custom.getElementById('browser-notice-title').textContent,'<chooser.browserNotice.'+browser+'.title>');
  assert.equal(custom.getElementById('browser-notice-text').textContent,'<chooser.browserNotice.body>');
 }
 for(const nav of [
  {userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',platform:'Win32',maxTouchPoints:0},
  {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Safari/605.1.15',platform:'MacIntel',maxTouchPoints:5}
 ]){
  const doc=page();
  mountGameChooser(doc,{t:createBrowserI18n().t,navigator:nav});
  assert.equal(doc.getElementById('browser-notice').hidden,true);
  assert.equal(doc.getElementById('browser-notice').getAttribute('data-browser'),null);
  assert.equal(doc.getElementById('browser-notice-title').textContent,'');
  assert.equal(doc.getElementById('browser-notice-text').textContent,'');
 }
});
