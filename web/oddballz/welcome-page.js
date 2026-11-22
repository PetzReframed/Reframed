// Oddballz's Welcome page: the page Petz 5 Reframed opens with (shared/browser-intro-welcome.js: the same changelog
// reader, the same port layout of the original's first startup page, the same panel with the changelog box and the
// Discord and Games buttons), with Oddballz's content.
// The window is the original's own "Welcome to Oddballz" page (the startup program's dialog 2001, dialog-templates.js),
// changed as Petz 5's Welcome page (its dialog 2006) is: larger (introWelcomeSizeLayout), its Help button hidden and
// its place given to the port's buttons (introHelpLayout), its texts left out for the changelog box, its Exit button
// reading Play (intro.play) and being the default button. Next is left out: the original's walkthrough stays where it
// was, under Help > Startup Screens..., and is never opened from here or at the start, so the two never follow each
// other. How to Order is kept hidden: the row's spacing is measured from it. The picture is the game's icon (the
// start button's), at the top, centred. There is no Files button: Oddballz has no Local Files window.
// The changelog is Oddballz's own (ODDBALLZ_CHANGELOG_ADDRESS: web/oddballz/content/changelog/, combined by the
// server); Petz 5's page shows Petz 5's. Games is the page's own link back to the chooser (what File > Exit follows).
// When it is shown: as in Petz 5, when the loading line is done, on every start, unless the deployment skips the
// pages before the game (PETZ_SKIP_PREGAME, /api/runtime-config skipPregame). It is a window of the page like every
// Oddballz dialog (app.js manageOddballzDialogs): opened with show(), so the playpen behind it keeps its updates; Play,
// Escape and Enter close it. The game window says what became of it in data-welcome (open, closed or skipped), which
// a check of the page waits for.
// A phone: the window is as large as Petz 5's where the browser window has the room, and never larger than the
// original page's own size where it has not (oddballzWelcomeRoom); a browser window smaller than that shows it
// whole, smaller, as it shows every Oddballz dialog (shared/browser-classic-dialog-layout.js).
import {INTRO_GAMES_URL,INTRO_WELCOME_EXTRA_WIDTH,INTRO_WELCOME_EXTRA_HEIGHT,introHelpLayout,introWelcomeSizeLayout,loadIntroChangelog,createIntroWelcomeExtension} from '../shared/browser-intro-welcome.js';
import {classicDialogUnits} from '../shared/browser-classic-dialog-layout.js';
import {loadUiConfiguration} from '../shared/ui-availability.js';
import {oddballzDialogTemplate} from './dialog-templates.js';
import {layoutOddballzDialog} from './classic-dialogs.js';

export const ODDBALLZ_CHANGELOG_ADDRESS='/oddballz/content/changelog.json';
// Page 2001's control numbers, in the names the shared panel takes (shared INTRO_WELCOME_CONTROLS are Petz 5's).
export const ODDBALLZ_WELCOME_CONTROLS=Object.freeze({help:10,picture:6000,next:10020,previous:10011,done:10021,order:2005});
// The icon's box in dialog units: 96 by 96 pixels, half the icon's own size.
export const ODDBALLZ_WELCOME_PICTURE=Object.freeze({width:64,height:59});
export const ODDBALLZ_WELCOME_PLAN=Object.freeze({id:'welcome',dialog:'oddballz-welcome-dialog',heading:'#oddballz-welcome-title',
 controls:Object.freeze({6000:'#oddballz-welcome-logo',10021:'#oddballz-welcome-play'})});
const WS_VISIBLE=0x10000000,DS_CENTER=0x800,PAGE=2001;

// The Welcome page's template: page 2001 with the picture box, Exit (the default button), Help and How to Order
// (both hidden), centred in the browser window, larger by the given dialog units (Petz 5's by default).
export function oddballzWelcomeTemplate(extraWidth=INTRO_WELCOME_EXTRA_WIDTH,extraHeight=INTRO_WELCOME_EXTRA_HEIGHT){
 const page=oddballzDialogTemplate(PAGE),ids=ODDBALLZ_WELCOME_CONTROLS,box=ODDBALLZ_WELCOME_PICTURE;
 const kept={...page,style:(page.style|DS_CENTER)>>>0,controls:page.controls.filter(c=>[ids.picture,ids.done,ids.help,ids.order].includes(c.id)).map(c=>
  c.id===ids.picture?{...c,x:Math.round((page.width-box.width)/2),y:8,width:box.width,height:box.height}
  :c.id===ids.done?{...c,style:((c.style&~15)|1)>>>0}
  :c.id===ids.order?{...c,style:(c.style&~WS_VISIBLE)>>>0}:c)};
 const plain=introHelpLayout(kept,ids.help)??kept;
 return introWelcomeSizeLayout(plain,extraWidth,extraHeight)??plain;
}
// How much larger than page 2001 the window may be in a browser window of this size: Petz 5's extra size at most,
// nothing where the browser window has no room beside the page's own size, its frame and an 8-pixel margin.
export function oddballzWelcomeRoom(doc,view){
 const page=oddballzDialogTemplate(PAGE),u=classicDialogUnits(doc,page.font);
 const extra=(room,unit,own,most)=>Math.max(0,Math.min(most,Math.floor(room/unit)-own));
 return{width:extra(view.innerWidth-22,u.x(4)/4,page.width,INTRO_WELCOME_EXTRA_WIDTH),height:extra(view.innerHeight-41,u.y(8)/8,page.height,INTRO_WELCOME_EXTRA_HEIGHT)};
}
// The page's Welcome window. Its changelog and the deployment's setting are asked for when the page is mounted (as
// Petz 5's page reads its Intro pages), so they are there when the loading line ends. open() shows the window and
// answers whether it did. A page without the window, or a test double without style sheets, has none (null).
export function bindOddballzWelcome(doc,{t=key=>key,win=doc?.defaultView??null,fetch=globalThis.fetch,warn=(...a)=>globalThis.console?.warn(...a)}={}){
 const node=id=>doc?.getElementById?.(id)??null,dialog=node('oddballz-welcome-dialog'),play=node('oddballz-welcome-play'),game=node('oddballz-window');
 if(!dialog||!play||typeof dialog.show!=='function'||!win?.CSSStyleSheet||!doc.adoptedStyleSheets)return null;
 const changelog=loadIntroChangelog(fetch,warn,ODDBALLZ_CHANGELOG_ADDRESS);
 // A deployment whose settings cannot be read shows the page.
 const skipped=loadUiConfiguration(fetch).then(config=>config.skipPregame===true,()=>false);
 const mark=state=>{if(game)game.dataset.welcome=state;};
 let panel=null,keys=false;
 function lay(entries){
  const room=oddballzWelcomeRoom(doc,win),template=oddballzWelcomeTemplate(room.width,room.height);
  const translated=t('dialog.closeWindow'),layout=layoutOddballzDialog(doc,ODDBALLZ_WELCOME_PLAN,{template,closeLabel:translated&&translated!=='dialog.closeWindow'?translated:'Close window'});
  panel??=createIntroWelcomeExtension(doc,{page:{paragraphs:[],pictures:[],changelog:entries},games:node('oddballz-back')?.getAttribute('href')??INTRO_GAMES_URL,i18n:{t},controls:ODDBALLZ_WELCOME_CONTROLS});
  layout.client.appendChild(panel);
  panel.mount({control:id=>layout.controls.find(c=>c.id===id)?.node??null,width:layout.units.x(template.width)});
  // Tab and Shift+Tab walk the changelog box, Discord and Games, then Play, as on Petz 5's page.
  if(!keys){keys=true;layout.client.addEventListener('keydown',event=>{
   if(event.key!=='Tab'||event.defaultPrevented)return;
   const stops=[...panel.focusable(),play],at=stops.indexOf(doc.activeElement);
   stops[(at+(event.shiftKey?-1:1)+stops.length)%stops.length].focus();event.preventDefault();
  });}
 }
 play.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{if(!dialog.open)mark('closed');});
 async function open(){
  if(dialog.open)return true;
  if(await skipped){mark('skipped');return false;}
  const entries=await changelog;
  try{lay(entries);dialog.show();play.focus();mark('open');return true;}
  catch(error){warn('Oddballz: the Welcome page could not be shown.',error);mark('skipped');return false;}
 }
 return Object.freeze({open});
}
