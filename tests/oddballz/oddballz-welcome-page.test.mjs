// Oddballz's Welcome page (web/oddballz/welcome-page.js): Petz 5's Welcome page code (web/shared/browser-intro-welcome.js)
// with Oddballz's content. The window is the original's page 2001 changed as Petz 5's dialog 2006 is; its changelog is
// Oddballz's own (web/oddballz/content/changelog/, combined at /oddballz/content/changelog.json), never Petz 5's; it
// opens when the loading line ends, with show(), unless the deployment skips the pages before the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {ODDBALLZ_CHANGELOG_ADDRESS,ODDBALLZ_WELCOME_CONTROLS,ODDBALLZ_WELCOME_PICTURE,ODDBALLZ_WELCOME_PLAN,oddballzWelcomeTemplate,oddballzWelcomeRoom,bindOddballzWelcome} from '../../web/oddballz/welcome-page.js';
import {oddballzDialogTemplate} from '../../web/oddballz/dialog-templates.js';
import {INTRO_WELCOME_CONTROLS,INTRO_CHANGELOG_ADDRESS,INTRO_WELCOME_EXTRA_WIDTH,INTRO_WELCOME_EXTRA_HEIGHT,INTRO_DISCORD_URL,INTRO_CHANGE_TYPES,parseIntroChangelog,loadIntroChangelog,introHelpLayout} from '../../web/shared/browser-intro-welcome.js';
import * as petzIntro from '../../web/petz/browser-intro-pages.js';

const root=new URL('../../',import.meta.url),read=name=>readFileSync(new URL(name,root),'utf8');
const english=JSON.parse(read('web/content/ui-en.json')),t=key=>english[key]??key;
// A document double with the DOM members the shared dialog layout and the shared Welcome panel use (as
// oddballz-classic-dialogs.test.mjs's). A dialog answers querySelector with one remembered element for each selector.
function page({width=1280,height=900,sheets=true}={}){
 const doc={adoptedStyleSheets:sheets?[]:undefined,activeElement:null,ids:new Map(),createElement:tag=>element(tag),getElementById:id=>doc.ids.get(id)??null};
 function element(tag){
  const names=new Set(),listeners=new Map(),found=new Map(),node={tagName:tag.toUpperCase(),ownerDocument:doc,parent:null,children:[],style:{},dataset:{},attributes:{},hidden:false,disabled:false,textContent:'',open:false,shown:0,
   classList:{add:(...list)=>list.forEach(name=>names.add(name)),remove:(...list)=>list.forEach(name=>names.delete(name)),contains:name=>names.has(name)},
   get className(){return [...names].join(' ');},set className(value){names.clear();for(const name of value.split(' ').filter(Boolean))names.add(name);},
   get childNodes(){return [...node.children];},get firstChild(){return node.children[0]??null;},get parentElement(){return node.parent;},
   append(...nodes){for(const child of nodes)node.appendChild(child);},
   appendChild(child){child.remove?.();child.parent=node;node.children.push(child);return child;},
   insertBefore(child,before){child.remove?.();child.parent=node;const at=node.children.indexOf(before);node.children.splice(at<0?node.children.length:at,0,child);return child;},
   remove(){const list=node.parent?.children;if(list)list.splice(list.indexOf(node),1);node.parent=null;},
   contains(other){for(let n=other;n;n=n.parent)if(n===node)return true;return false;},
   closest(){for(let n=node;n;n=n.parent)if(n.hidden)return n;return null;},
   setAttribute(name,value){node.attributes[name]=String(value);},getAttribute(name){return node.attributes[name]??null;},
   addEventListener(type,listener){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(listener);},
   dispatchEvent(event){event.target??=node;for(const listener of listeners.get(event.type)??[])listener(event);return !event.defaultPrevented;},
   querySelector(selector){if(!found.has(selector))found.set(selector,element(selector.includes('logo')?'img':selector.includes('play')?'button':'div'));return found.get(selector);},
   querySelectorAll(){return [];},
   focus(){doc.activeElement=node;},show(){node.open=true;node.shown++;},showModal(){assert.fail('No Oddballz dialog is modal.');},close(){node.open=false;}};
  return node;
 }
 class Event{constructor(type,{cancelable=false}={}){this.type=type;this.cancelable=cancelable;this.defaultPrevented=false;}preventDefault(){if(this.cancelable)this.defaultPrevented=true;}}
 doc.defaultView={CSSStyleSheet:sheets?class{replaceSync(text){this.text=text;}}:undefined,Event,innerWidth:width,innerHeight:height,addEventListener(){}};
 doc.documentElement=element('html');
 const dialog=element('dialog'),game=element('div'),back=element('a');back.setAttribute('href','/games/');
 doc.ids.set(ODDBALLZ_WELCOME_PLAN.dialog,dialog);doc.ids.set('oddballz-window',game);doc.ids.set('oddballz-back',back);
 // The page's own elements, which the plan names by selector.
 const play=dialog.querySelector('#oddballz-welcome-play'),logo=dialog.querySelector('#oddballz-welcome-logo'),title=dialog.querySelector('#oddballz-welcome-title');
 doc.ids.set('oddballz-welcome-play',play);dialog.append(title,logo,play);
 return{doc,dialog,game,play,logo,title};
}
const DAYS=[{date:'2026-11-22',changes:[{type:'add',message:'An Oddballz line.'},{type:'fix',message:'Another one.'}]},{date:'2026-11-20',changes:[{type:'tweak',message:'An older one.'}]}];
// The server double: the deployment's settings and Oddballz's combined changelog; every request is noted.
function server({config={hidden:[],disabled:[]},entries=DAYS,changelogStatus=200}={}){
 const seen=[];
 const fetch=async(url,options)=>{
  seen.push([url,options?.cache]);
  if(url==='/api/runtime-config')return config?{ok:true,status:200,json:async()=>config}:{ok:false,status:500};
  if(url===ODDBALLZ_CHANGELOG_ADDRESS)return{ok:changelogStatus===200,status:changelogStatus,text:async()=>JSON.stringify({entries})};
  throw Error('Unexpected request: '+url);
 };
 return{fetch,seen};
}
const px=value=>parseFloat(value);
const key=(name,more={})=>({type:'keydown',key:name,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...more});

test('the Welcome window is the original page 2001 changed as Petz 5 changes its Welcome page',()=>{
 const original=oddballzDialogTemplate(2001),made=oddballzWelcomeTemplate(),ids=ODDBALLZ_WELCOME_CONTROLS,shift=INTRO_WELCOME_EXTRA_WIDTH/2;
 assert.deepEqual(ids,{help:10,picture:6000,next:10020,previous:10011,done:10021,order:2005});
 assert.deepEqual(Object.keys(ids).sort(),Object.keys(INTRO_WELCOME_CONTROLS).sort(),'the names the shared panel takes');
 for(const id of [ids.help,ids.picture,ids.next,ids.done,ids.order])assert.ok(original.controls.some(c=>c.id===id),'page 2001 has control '+id);
 assert.deepEqual([made.title,made.font,made.width,made.height],['Welcome to Oddballz',original.font,338+INTRO_WELCOME_EXTRA_WIDTH,253+INTRO_WELCOME_EXTRA_HEIGHT]);
 assert.equal(made.style,(original.style|0x800)>>>0,'centred in the browser window');assert.equal(made.style&0x80000,0,'no close box, as the original page');
 // Only the picture box and three buttons are left: no text (the changelog box has its place) and no Next.
 assert.deepEqual(made.controls.map(c=>c.id),[6000,10021,10,2005]);
 const [picture,play,help,order]=made.controls,was=id=>original.controls.find(c=>c.id===id);
 assert.deepEqual([picture.x,picture.y,picture.width,picture.height],[(338-ODDBALLZ_WELCOME_PICTURE.width)/2+shift,8,ODDBALLZ_WELCOME_PICTURE.width,ODDBALLZ_WELCOME_PICTURE.height]);
 assert.equal(picture.x+picture.width/2,made.width/2,'the picture is centred');
 // Exit is the default push button; the buttons moved right by half the extra width and down by the extra height.
 assert.equal(play.style,0x50010001);
 for(const [now,id] of [[play,10021],[help,10],[order,2005]])assert.deepEqual([now.x,now.y,now.width,now.height],[was(id).x+shift,was(id).y+INTRO_WELCOME_EXTRA_HEIGHT,50,14]);
 // Help is hidden and disabled by the shared layout (its place is the port's buttons'); How to Order is hidden.
 assert.equal(help.style,0x48010000);assert.equal(order.style&0x10000000,0);
 assert.deepEqual(introHelpLayout(original,10).controls.find(c=>c.id===10).style,0x48010000);assert.equal(introHelpLayout(original),null,'page 2001 has no control 9: the number is given');
 // Where the browser window has no room the window keeps the original page's own size.
 const plain=oddballzWelcomeTemplate(0,0);assert.deepEqual([plain.width,plain.height,plain.controls[1].y,plain.controls[0].x],[338,253,230,137]);
});

test('the extra size follows the browser window: Petz 5\'s where there is room, none on a phone held upright',()=>{
 assert.deepEqual(oddballzWelcomeRoom(page().doc,{innerWidth:1280,innerHeight:900}),{width:INTRO_WELCOME_EXTRA_WIDTH,height:INTRO_WELCOME_EXTRA_HEIGHT});
 assert.deepEqual(oddballzWelcomeRoom(page().doc,{innerWidth:390,innerHeight:844}),{width:0,height:INTRO_WELCOME_EXTRA_HEIGHT});
 assert.deepEqual(oddballzWelcomeRoom(page().doc,{innerWidth:844,innerHeight:390}),{width:INTRO_WELCOME_EXTRA_WIDTH,height:0});
 assert.deepEqual(oddballzWelcomeRoom(page().doc,{innerWidth:600,innerHeight:500}),{width:Math.floor(578/1.5)-338,height:Math.floor(459/1.625)-253});
 assert.deepEqual(oddballzWelcomeRoom(page().doc,{innerWidth:200,innerHeight:200}),{width:0,height:0});
});

test('opened when the loading line ends: Oddballz\'s changelog, Play, Discord and Games, laid out by the shared code',async()=>{
 const p=page(),s=server(),warnings=[],welcome=bindOddballzWelcome(p.doc,{t,fetch:s.fetch,warn:(...a)=>warnings.push(a)});
 // Asked for when the page is mounted, not when it opens; nothing is shown yet.
 assert.deepEqual(s.seen.map(([url])=>url).sort(),['/api/runtime-config',ODDBALLZ_CHANGELOG_ADDRESS]);assert.ok(s.seen.every(([,cache])=>cache==='no-store'));
 assert.deepEqual([p.dialog.open,p.game.dataset.welcome],[false,undefined]);
 assert.equal(await welcome.open(),true);
 assert.deepEqual([p.dialog.open,p.dialog.shown,p.game.dataset.welcome,p.doc.activeElement===p.play],[true,1,'open',true]);
 assert.deepEqual(warnings,[]);assert.equal(s.seen.length,2);
 // The classic window, Petz 5's Welcome size: 472 by 364 dialog units and the frame with its caption.
 assert.deepEqual([p.dialog.style.width,p.dialog.style.height,p.dialog.dataset.nativeDialogId,p.dialog.style.background],['714px','617px','welcome','#d4d0c8']);
 assert.ok(p.dialog.classList.contains('nd-window'));assert.equal(p.dialog.style.scale,'');
 const client=p.play.parent,panel=client.children.find(c=>c.dataset.introWelcome==='true'),control=id=>client.children.find(c=>c.dataset.nativeControlId===String(id));
 assert.ok(panel,'the shared panel is in the client');assert.equal(panel.style.pointerEvents,'none');
 // The page's own elements are the picture and Play; Help and How to Order are made hidden; there is no Next.
 assert.equal(control(6000),p.logo);assert.equal(control(10021),p.play);assert.ok(p.play.classList.contains('nd-default'));
 assert.deepEqual([control(10).style.display,control(2005).style.display,control(10020)],['none','none',undefined]);
 assert.deepEqual([p.logo.style.left,p.logo.style.top,p.logo.style.width,p.logo.style.height],['306px','13px','96px','96px']);
 // The panel: Discord and Games (the page's own link back to the chooser), then the changelog box. No Files button.
 const [discord,games,notes]=panel.children;assert.equal(panel.children.length,3);
 assert.deepEqual([discord.tagName,discord.href,discord.target,discord.rel,discord.textContent,discord.className],['A',INTRO_DISCORD_URL,'_blank','noopener noreferrer','Discord','nd-push']);
 assert.deepEqual([games.tagName,games.href,games.target,games.textContent,games.dataset.introGames],['A','/games/',undefined,'Games','true']);
 assert.equal(panel.children.some(c=>c.dataset.introFiles),false);
 // One row, centred in the 708-pixel client, as far apart as the template's Help and How to Order.
 const row=[p.play,discord,games];
 assert.deepEqual(row.map(n=>[n.style.left,n.style.top,n.style.width,n.style.height]),[['227px','554px','75px','23px'],['317px','554px','75px','23px'],['407px','554px','75px','23px']]);
 assert.equal(px(row[0].style.left)+px(row[2].style.left)+75,708+1,'centred (to the rounded pixel)');
 // The box: from below the picture to above the row, with every date and line of Oddballz's changelog, newest first.
 assert.deepEqual([notes.dataset.introChangelog,notes.style.left,notes.style.width,notes.style.top,notes.style.height,notes.style.overflowY],['true','16px','676px','117px','429px','scroll']);
 assert.deepEqual(notes.children.map(g=>g.dataset.introEntry),['2026-11-22','2026-11-20']);
 assert.deepEqual(notes.children.map(g=>g.children.map(r=>r.dataset.introChange?[r.dataset.introChangeType,r.children[1].textContent]:r.textContent)),
  [['2026-11-22',['add','An Oddballz line.'],['fix','Another one.']],['2026-11-20',['tweak','An older one.']]]);
 // Tab walks the box, Discord, Games, Play; Shift+Tab goes back.
 const tab=key('Tab');client.dispatchEvent(tab);assert.equal(p.doc.activeElement,notes);assert.equal(tab.defaultPrevented,true);
 client.dispatchEvent(key('Tab'));assert.equal(p.doc.activeElement,discord);client.dispatchEvent(key('Tab'));assert.equal(p.doc.activeElement,games);
 client.dispatchEvent(key('Tab'));assert.equal(p.doc.activeElement,p.play);client.dispatchEvent(key('Tab',{shiftKey:true}));assert.equal(p.doc.activeElement,games);
 const other=key('a');client.dispatchEvent(other);assert.equal(other.defaultPrevented,false);
 // Play closes it (Escape and Enter reach the same close through the page's dialog manager and the default button).
 p.play.dispatchEvent({type:'click'});assert.equal(p.dialog.open,false);
 p.dialog.dispatchEvent({type:'close'});assert.equal(p.game.dataset.welcome,'closed');
});

test('a deployment that skips the pages before the game shows no Welcome page; unreadable settings show it',async()=>{
 const p=page(),welcome=bindOddballzWelcome(p.doc,{t,fetch:server({config:{hidden:[],disabled:[],skipPregame:true}}).fetch,warn:()=>{}});
 assert.equal(await welcome.open(),false);
 assert.deepEqual([p.dialog.open,p.dialog.shown,p.game.dataset.welcome,p.dialog.dataset.nativeDialogId],[false,0,'skipped',undefined]);
 for(const config of [{hidden:[],disabled:[],skipPregame:false},null,{hidden:[],disabled:[],skipPregame:'yes'}]){
  const q=page(),shown=bindOddballzWelcome(q.doc,{t,fetch:server({config}).fetch,warn:()=>{}});
  assert.equal(await shown.open(),true,JSON.stringify(config));assert.equal(q.game.dataset.welcome,'open');
 }
});

test('without a changelog the page opens with its buttons alone, and says why in the console',async()=>{
 for(const [options,said] of [[{changelogStatus:404},/^\/oddballz\/content\/changelog\.json: cannot read it, so the Welcome page shows no changelog\.$/],[{entries:[]},null]]){
  const p=page(),warnings=[],welcome=bindOddballzWelcome(p.doc,{t,fetch:server(options).fetch,warn:(...a)=>warnings.push(a[0])});
  assert.equal(await welcome.open(),true);
  const panel=p.play.parent.children.find(c=>c.dataset.introWelcome==='true');
  assert.deepEqual(panel.children.map(c=>c.textContent),['Discord','Games']);
  if(said){assert.equal(warnings.length,1);assert.match(warnings[0],said);}else assert.deepEqual(warnings,[]);
 }
});

test('a phone held upright: the original page\'s own width, shown whole and smaller by the shared layout',async()=>{
 const p=page({width:390,height:844}),welcome=bindOddballzWelcome(p.doc,{t,fetch:server().fetch,warn:()=>{}});
 assert.equal(await welcome.open(),true);
 assert.deepEqual([p.dialog.style.width,p.dialog.style.height],['513px','617px']);
 assert.deepEqual([p.dialog.style.scale,p.dialog.style.left,p.dialog.style.transformOrigin],[String(374/513),'8px','0 0']);
 const panel=p.play.parent.children.find(c=>c.dataset.introWelcome==='true'),[discord,games,notes]=panel.children;
 assert.deepEqual([p.play,discord,games].map(n=>n.style.left),['126px','216px','306px']);
 assert.deepEqual([notes.style.width,notes.style.top,notes.style.height],['475px','117px','429px']);
});

test('a page without the window, or a test double without style sheets, has no Welcome page and asks for nothing',()=>{
 const bare=page(),s=server();bare.doc.ids.delete(ODDBALLZ_WELCOME_PLAN.dialog);
 assert.equal(bindOddballzWelcome(bare.doc,{t,fetch:s.fetch}),null);
 assert.equal(bindOddballzWelcome(page({sheets:false}).doc,{t,fetch:s.fetch}),null);
 assert.equal(bindOddballzWelcome({getElementById:()=>undefined},{t,fetch:s.fetch,win:null}),null);
 assert.deepEqual(s.seen,[]);
});

test('each game reads its own changelog: Oddballz\'s address and files are not Petz 5\'s',async()=>{
 assert.equal(ODDBALLZ_CHANGELOG_ADDRESS,'/oddballz/content/changelog.json');assert.equal(INTRO_CHANGELOG_ADDRESS,'/content/changelog.json');
 // The shared reader asks the address it is given; Petz 5's page gives none and keeps its own.
 const asked=[],answer=async url=>{asked.push(url);return{ok:true,status:200,text:async()=>JSON.stringify({entries:DAYS})};};
 assert.deepEqual(await loadIntroChangelog(answer,()=>{},ODDBALLZ_CHANGELOG_ADDRESS),DAYS);
 assert.deepEqual(await petzIntro.loadIntroChangelog(answer,()=>{}),DAYS);
 assert.deepEqual(asked,[ODDBALLZ_CHANGELOG_ADDRESS,'/content/changelog.json']);
 // Petz 5's module exports the shared code itself, not a copy.
 const shared=await import('../../web/shared/browser-intro-welcome.js');
 for(const name of ['parseIntroChangelog','loadIntroChangelog','createIntroWelcomeExtension','introHelpLayout','introWelcomeSizeLayout','introLogoLayout','INTRO_CHANGE_MARKS','INTRO_DISCORD_URL','INTRO_GAMES_URL'])
  assert.equal(petzIntro[name],shared[name],name);
 // The shipped Oddballz files: valid days in Oddballz's own folder, shown without a warning.
 const changelogName=/^(\d{4}-\d{2}-\d{2})(?:-pr-([1-9]\d*))?\.json$/;
 const folder=new URL('web/oddballz/content/changelog/',root),files=readdirSync(folder).filter(name=>name.endsWith('.json'));
 assert.ok(files.length>0);
 const byDate=new Map();
 for(const name of files){
  const match=changelogName.exec(name);assert.ok(match,name);
  const [,date,pr]=match,{changes}=JSON.parse(readFileSync(new URL(name,folder),'utf8'));
  if(!byDate.has(date))byDate.set(date,[]);
  byDate.get(date).push({pr:pr?Number(pr):0,hasPr:Boolean(pr),changes});
 }
 const entries=[...byDate.entries()].sort(([a],[b])=>b.localeCompare(a)).map(([date,parts])=>({
  date,changes:parts.sort((a,b)=>Number(a.hasPr)-Number(b.hasPr)||a.pr-b.pr).flatMap(part=>part.changes)
 }));
 const shown=parseIntroChangelog(JSON.stringify({entries}),reason=>assert.fail(reason),ODDBALLZ_CHANGELOG_ADDRESS);
 assert.deepEqual(shown.map(e=>e.date),entries.map(e=>e.date));
 for(const entry of shown)for(const change of entry.changes)assert.ok(INTRO_CHANGE_TYPES.includes(change.type)&&change.message.trim(),entry.date);
 const petz=readdirSync(new URL('web/content/changelog/',root)).filter(name=>name.endsWith('.json')).flatMap(name=>JSON.parse(readFileSync(new URL('web/content/changelog/'+name,root),'utf8')).changes.map(c=>c.message));
 assert.deepEqual(shown.flatMap(e=>e.changes.map(c=>c.message)).filter(message=>petz.includes(message)),[],'no Oddballz line is a Petz 5 line');
 // A warning of the Oddballz reader names Oddballz's address.
 const said=[];parseIntroChangelog(JSON.stringify({entries:[{date:'x',changes:[]}]}),reason=>said.push(reason),ODDBALLZ_CHANGELOG_ADDRESS);
 assert.match(said[0],/^\/oddballz\/content\/changelog\.json: entry 1 is left out/);
});

test('the page has the window\'s elements and opens it when the playpen is up',()=>{
 const html=read('web/oddballz/index.html'),app=read('web/oddballz/app.js');
 const window_=/<dialog id="oddballz-welcome-dialog" aria-labelledby="oddballz-welcome-title">([\s\S]*?)<\/dialog>/.exec(html)?.[1];
 assert.ok(window_,'the Welcome window');
 assert.match(window_,/<h2 id="oddballz-welcome-title" data-i18n="oddballz\.welcome\.title">Welcome to Oddballz Reframed<\/h2>/);
 assert.match(window_,/<img id="oddballz-welcome-logo" src="\/oddballz\/icons\/icon-192\.png" alt="">/);
 assert.match(window_,/<button id="oddballz-welcome-play" type="button" data-i18n="intro\.play">Play<\/button>/);
 assert.deepEqual([english['oddballz.welcome.title'],english['intro.play'],english['intro.games'],english['action.discord']],['Welcome to Oddballz Reframed','Play','Games','Discord']);
 assert.equal(oddballzDialogTemplate(2001).title,'Welcome to Oddballz','the original page\'s caption, kept in the template');
 assert.equal(english['oddballz.welcome.title'],oddballzDialogTemplate(2001).title+' Reframed','the heading: the original caption with the project\'s name');
 for(const selector of [ODDBALLZ_WELCOME_PLAN.heading,...Object.values(ODDBALLZ_WELCOME_PLAN.controls)])assert.ok(html.includes(`id="${selector.slice(1)}"`),selector);
 // Bound when the page is mounted; opened once the loading line is hidden, not awaited, never modal.
 assert.match(app,/const welcome=bindOddballzWelcome\(doc,\{t,win,fetch:options\.fetch\}\);/);
 assert.match(app,/if\(phase==='loading'\)\{phase='playing';progress\.hidden=true;controls\(\);frame\.playing\?\.\(\);void welcome\?\.open\(\);\}/);
 assert.doesNotMatch(read('web/oddballz/welcome-page.js').replace(/^\/\/.*$/gm,''),/showModal/);
 // The original walkthrough is not opened by the Welcome page: it stays under Help > Startup Screens....
 assert.doesNotMatch(read('web/oddballz/welcome-page.js').replace(/^\/\/.*$/gm,''),/oddballz-startup/);
});
