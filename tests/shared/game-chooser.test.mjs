// The game chooser (web/games/index.html, chooser.css, chooser.js): the page a deployment with PETZ_GAME_CHOOSER=true
// serves at /games/. Each tile is a plain link to its game's page and works without the script.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mountGameChooser} from '../../web/games/chooser.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';

const read=name=>fs.readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');
const english=JSON.parse(read('content/ui-en.json')),html=read('games/index.html');
// Start tags with their attributes and the text that follows them.
const tags=source=>[...source.matchAll(/<(\w+)([^>]*)>([^<]*)/g)].map(([,tag,attributes,text])=>({tag,text,attributes:Object.fromEntries([...attributes.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([,key,value])=>[key,value]))}));
function page(){
 const elements=tags(html).map(e=>({...e,dataset:e.attributes['data-i18n']?{i18n:e.attributes['data-i18n']}:{},textContent:e.text,getAttribute:key=>e.attributes[key]??null,setAttribute(key,value){e.attributes[key]=value;}}));
 return{elements,querySelectorAll:selector=>{assert.equal(selector,'[data-i18n]');return elements.filter(e=>e.dataset.i18n);},
  querySelector:selector=>{assert.equal(selector,'a[data-game="petz5"]');return elements.find(e=>e.tag==='a'&&e.attributes['data-game']==='petz5')??null;}};
}

test('the chooser has one tile per game: a link with the game\'s icon and its name',()=>{
 const elements=tags(html),links=elements.filter(e=>e.tag==='a');
 assert.deepEqual(links.map(e=>[e.attributes['data-game'],e.attributes.href]),[['petz5','/petz/'],['oddballz','/oddballz/']]);
 // Each link holds its tile (the icon, which the name beside it describes) and its name; nothing else is a control.
 const body=html.slice(html.indexOf('<body>'));
 assert.deepEqual([...body.matchAll(/<a href="([^"]+)" data-game="\w+"><span class="tile"><img src="([^"]+)" alt="" width="96" height="96"><\/span><span class="name" data-i18n="([\w.]+)">([^<]+)<\/span><\/a>/g)].map(match=>match.slice(1)),
  [['/petz/','/icons/icon-192.png','chooser.game.petz5','Petz 5'],['/oddballz/','/oddballz/icons/icon-192.png','chooser.game.oddballz','Oddballz']]);
 assert.equal(elements.filter(e=>['button','input','select','form','iframe'].includes(e.tag)).length,0);
 // The tiles are a named list of links: reachable by keyboard and announced as navigation.
 assert.match(body,/<h1 id="chooser-title" data-i18n="chooser.title">Choose a game<\/h1>\s*<nav aria-labelledby="chooser-title">\s*<ul>\s*<li><a /);
 assert.doesNotMatch(body,/tabindex/);
});

test('the page needs nothing from outside the site and nothing inline',()=>{
 const elements=tags(html);
 assert.match(html,/^<!doctype html>\r?\n<html lang="en">/);assert.match(html,/<meta name="viewport" content="width=device-width, initial-scale=1">/);
 assert.deepEqual(elements.flatMap(e=>[e.attributes.href,e.attributes.src]).filter(Boolean),
  ['/favicon.ico','/icons/favicon-32.png','/icons/favicon-16.png','/icons/icon-192.png','/games/chooser.css','/games/chooser.js','/petz/','/icons/icon-192.png','/oddballz/','/oddballz/icons/icon-192.png']);
 assert.doesNotMatch(html,/<style|style=|\son\w+=|https?:|\/\//);
 assert.deepEqual(elements.filter(e=>e.tag==='script').map(e=>e.attributes),[{type:'module',src:'/games/chooser.js'}]);
 const css=read('games/chooser.css');
 assert.doesNotMatch(css,/url\(|@import|https?:/);
 // A visible focus ring for the keyboard, tiles that wrap and shrink on a narrow screen, pixel art kept sharp.
 assert.match(css,/a:focus-visible\{outline:3px solid/);assert.match(css,/ul\{[^}]*flex-wrap:wrap/);assert.match(css,/\.tile\{width:clamp\(112px,36vw,160px\)/);assert.match(css,/image-rendering:pixelated/);
});

test('a link preview of the chooser is the site\'s: its own title and description, the picture, card and colour of Petz 5\'s',()=>{
 const preview=source=>source.split(/\r?\n/).filter(line=>/<meta (?:name="(?:description|twitter:card|theme-color)"|property="og:)/.test(line)).map(line=>line.trim());
 const own=preview(html),petz=preview(read('petz/index.html')),description='Classic virtual pet games, rebuilt to play in your browser: Petz 5 and Oddballz.';
 assert.equal(own.length,12);
 assert.deepEqual(own.filter(line=>!petz.includes(line)),[`<meta name="description" content="${description}">`,'<meta property="og:title" content="Reframed">',`<meta property="og:description" content="${description}">`]);
 assert.ok(own.includes('<meta property="og:site_name" content="Reframed">'));
});

test('the texts come from the catalogue, and the page already carries the same English',()=>{
 const doc=page(),before=doc.querySelectorAll('[data-i18n]').map(e=>[e.dataset.i18n,e.textContent]);
 assert.deepEqual(before,[['chooser.title','Choose a game'],['chooser.game.petz5','Petz 5'],['chooser.game.oddballz','Oddballz']]);
 for(const [key,text] of before)assert.equal(english[key],text,key);
 mountGameChooser(doc,{t:key=>'<'+key+'>'});
 assert.deepEqual(doc.querySelectorAll('[data-i18n]').map(e=>e.textContent),['<chooser.title>','<chooser.game.petz5>','<chooser.game.oddballz>']);
 const real=page();mountGameChooser(real,{t:createBrowserI18n().t});
 assert.deepEqual(real.querySelectorAll('[data-i18n]').map(e=>e.textContent),before.map(([,text])=>text));
});

test('a query given to the chooser goes on to Petz 5 and to nothing else',()=>{
 const hrefs=doc=>doc.elements.filter(e=>e.tag==='a').map(e=>e.attributes.href);
 const plain=page();mountGameChooser(plain,{t:key=>key});assert.deepEqual(hrefs(plain),['/petz/','/oddballz/']);
 const empty=page();mountGameChooser(empty,{t:key=>key,search:''});assert.deepEqual(hrefs(empty),['/petz/','/oddballz/']);
 const main=page();mountGameChooser(main,{t:key=>key,search:'?runtime=main&assets=all'});assert.deepEqual(hrefs(main),['/petz/?runtime=main&assets=all','/oddballz/']);
});
