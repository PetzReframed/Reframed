import {createBrowserI18n} from './browser-i18n.js';
// The Welcome page both games open with (Petz 5: the Intro dialog 2006 on its dialog platform, web/petz/
// browser-intro-pages.js; Oddballz: its own page 2001 as a page-owned dialog, web/oddballz/welcome-page.js): the
// game's changelog, read and shown; the page's port layout (larger than its template, its Help button's place given to
// the port's buttons, a smaller logo); and the panel in the dialog's client with the changelog box and the Discord,
// Files and Games buttons. What differs by game is given: the changelog's address, the dialog's control numbers
// (INTRO_WELCOME_CONTROLS are Petz 5's), the client's width where no paint surface gives it, and whether there is a
// Files button or a Games address.
// The control numbers of Petz 5's Welcome page (dialog 2006): help, the Help button whose place and size the port's
// buttons take; picture, the logo's picture control; next, previous and done, the row's own buttons; order, How to Order.
export const INTRO_WELCOME_CONTROLS=Object.freeze({help:9,picture:6000,next:10001,previous:10000,done:10002,order:2000});
const WS_VISIBLE=0x10000000,WS_DISABLED=0x08000000;
// /content/changelog.json combines web/content/changelog/YYYY-MM-DD.json on request (each game's own files at its own
// address: server/shared/changelog.py).
// The Welcome page shows all dates, newest first, with typed player-facing changes.
// Missing or invalid dates are omitted with a warning; no version numbers are displayed.
export const INTRO_CHANGELOG_FILE='changelog.json';
// Petz 5's combined changelog; another game gives its own address (Oddballz: /oddballz/content/changelog.json), which
// is then also the name its warnings say.
export const INTRO_CHANGELOG_ADDRESS='/content/'+INTRO_CHANGELOG_FILE;
// A change's type and the mark shown before it, as on the Discord announcement (tools/shared/publish_changelog_discord.py):
// something new, a fix, a change to something that was there, something taken away.
export const INTRO_CHANGE_TYPES=Object.freeze(['add','fix','tweak','remove']);
export const INTRO_CHANGE_MARKS=Object.freeze({add:'\u{1F195}',fix:'\u{1F41B}',tweak:'⚒️',remove:'❌'});
const changeLine=x=>typeof x==='string'?{type:'tweak',message:x.trim()}:typeof x?.message==='string'&&INTRO_CHANGE_TYPES.includes(x.type)?{type:x.type,message:x.message.trim()}:null;
const changelogDate=value=>typeof value==='string'&&/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
export function parseIntroChangelog(text,warn=()=>{},name=INTRO_CHANGELOG_FILE){
 const entries=JSON.parse(text)?.entries,kept=[],seen=new Set();
 if(!Array.isArray(entries))throw Error(`${name} needs "entries", newest first.`);
 entries.forEach((entry,i)=>{
  const changes=Array.isArray(entry?.changes)?entry.changes.map(changeLine):[null];
  if(!changelogDate(entry?.date)||changes.includes(null)||seen.has(entry.date)){warn(`${name}: entry ${i+1} is left out: it needs a unique date (YYYY-MM-DD), a summary and a list of changes.`);return;}
  seen.add(entry.date);kept.push({date:entry.date,changes:changes.filter(change=>change.message)});
 });
 return kept.sort((a,b)=>b.date.localeCompare(a.date));
}
// A missing response, or one that is not JSON or has no "entries" list: no changelog, and a console warning; the page
// works as without it.
export async function loadIntroChangelog(fetchImpl=globalThis.fetch,warn=(...a)=>console.warn(...a),address=INTRO_CHANGELOG_ADDRESS){
 const name=address===INTRO_CHANGELOG_ADDRESS?INTRO_CHANGELOG_FILE:address;
 try{const response=await fetchImpl(address,{cache:'no-store'});if(!response.ok)throw Error(`HTTP ${response.status}`);return parseIntroChangelog(await response.text(),warn,name);}
 catch(error){warn(`${name}: cannot read it, so the Welcome page shows no changelog.`,error);return null;}
}
// An entry's heading: its date (a day has no summary).
export const introDateLine=entry=>entry.date;
// Port change: no Intro page has a Help button. Control 9 of every Intro page is created hidden and
// disabled; the Welcome page shows its Discord button in that place (createIntroWelcomeExtension).
export function introHelpLayout(template,id=INTRO_WELCOME_CONTROLS.help){
 const help=c=>c.id===id&&c.className?.ordinal===128;
 if(!template.controls.some(help))return null;
 return{...template,controls:template.controls.map(c=>help(c)?{...c,style:((c.style&~WS_VISIBLE)|WS_DISABLED)>>>0}:c)};
}
// Port change: the Welcome page's own logo (an image line of intro-page-1.md) is drawn at
// INTRO_WELCOME_LOGO_SCALE of its former size. Its picture control (6000) is that much smaller, its top kept and its
// centre too, so the picture is drawn at that size and the text area below it starts higher (createIntroWelcomeExtension).
// The phone layout keeps the same proportion (browser-mobile-layout.js reads it from the page's data-intro-logo-scale).
export const INTRO_WELCOME_LOGO_SCALE=2/3;
export function introLogoLayout(template,scale=INTRO_WELCOME_LOGO_SCALE){
 const logo=c=>c.id===6000&&c.className?.ordinal===130;
 if(scale===1||!template.controls.some(logo))return null;
 return{...template,controls:template.controls.map(c=>logo(c)?{...c,x:Math.round(c.x+c.width*(1-scale)/2),width:Math.round(c.width*scale),height:Math.round(c.height*scale)}:c)};
}
// Port change: the Welcome page is wider and taller than its template, by INTRO_WELCOME_EXTRA_WIDTH and
// INTRO_WELCOME_EXTRA_HEIGHT dialog units (about 200 and 180 pixels). Everything on it moves right by half the extra
// width, so it stays centred, and its buttons move down with its bottom edge; the box above them takes the room
// (createIntroWelcomeExtension spans it over the client and centres the row).
export const INTRO_WELCOME_EXTRA_WIDTH=134,INTRO_WELCOME_EXTRA_HEIGHT=111;
export function introWelcomeSizeLayout(template,width=INTRO_WELCOME_EXTRA_WIDTH,height=INTRO_WELCOME_EXTRA_HEIGHT){
 if(!width&&!height)return null;const shift=Math.round(width/2);
 return{...template,width:template.width+width,height:template.height+height,controls:template.controls.map(c=>({...c,x:c.x+shift,y:c.className?.ordinal===128?c.y+height:c.y}))};
}
// Port addition: the Welcome page (Intro dialog 2006). Its bottom row gains, after Play, of the size of
// the page's other buttons and in the dialog's own button style, a Files button (intro.files), which
// opens File > Local Files... through the page as the menu row does (files: introFilesAccess), hidden or greyed by the
// same keys, the window coming over the page; and a Discord push button, an ordinary link (an <a> drawn as the push
// button) the browser opens in a new tab itself, in either runtime. The row's shown buttons are centred, evenly apart.
// Above the buttons, from below the logo, the page's paragraphs (intro-page-1.md) and then every
// changelog entry, newest first (introDateLine, then its change lines, each after its type's mark in a column of its
// own, INTRO_CHANGE_MARKS), in the page's own text style, in a box as
// wide as the client less 16 pixels on each side, with the dialog's classic scroll bar at its right edge: the wheel, the
// bar's arrows and thumb, the keyboard (the box takes the focus) and touch scroll it, and it never grows the dialog.
// When the window is made taller by its size grip (browser-window-resize.js), the box takes the added height
// (data-window-grow) and the port's buttons stay in the bottom row with the dialog's own (data-window-bottom).
// games: only in a deployment with the game chooser on (introGamesAddress), a Games push button after Discord, an
// ordinary link to the chooser's page that opens in this tab; without it the page has no such button.
export const INTRO_DISCORD_URL='https://discord.gg/6YS8SAqZsV';
const MARK_WIDTH='1.5em';
// The chooser's address (server/shared/game_chooser.py GAMES_PAGE) when /api/runtime-config says the chooser is on, else null.
export const INTRO_GAMES_URL='/games/';
export const introGamesAddress=config=>config?.gameChooser===true?INTRO_GAMES_URL:null;
// controls: the dialog's control numbers. mount(api): api.control(id) gives a control's element, placed by the dialog;
// api.width, the client's width in pixels where the client has no paint surface (a page-owned dialog) to take it from.
export function createIntroWelcomeExtension(doc,{page=null,files=null,games=null,i18n=createBrowserI18n(),controls=INTRO_WELCOME_CONTROLS}={}){
 const panel=doc.createElement('div'),link=doc.createElement('a'),notes=doc.createElement('div'),button=files&&!files.hidden?doc.createElement('button'):null,chooser=games?doc.createElement('a'):null;let mounted=false,rows=0;
 panel.dataset.nativeDialogClient='true';panel.dataset.introWelcome='true';panel.dataset.introLogoScale=String(page?.pictures?.length?INTRO_WELCOME_LOGO_SCALE:1);
 Object.assign(panel.style,{position:'absolute',inset:'0',pointerEvents:'none'});
 const push={position:'absolute',pointerEvents:'auto',display:'flex',alignItems:'center',justifyContent:'center',textDecoration:'none',whiteSpace:'nowrap'};
 for(const node of [link,button,chooser].filter(Boolean))node.dataset.windowBottom='true';
 link.href=INTRO_DISCORD_URL;link.target='_blank';link.rel='noopener noreferrer';link.className='nd-push';link.dataset.introDiscord='true';link.textContent=i18n.t('action.discord');Object.assign(link.style,push);
 if(chooser){chooser.href=games;chooser.className='nd-push';chooser.dataset.introGames='true';chooser.textContent=i18n.t('intro.games');Object.assign(chooser.style,push);}
 if(button){button.type='button';button.className='nd-push';button.dataset.introFiles='true';button.textContent=i18n.t('intro.files');Object.assign(button.style,push);button.addEventListener('click',()=>{if(files.allowed())files.open();});}
 notes.dataset.introChangelog='true';notes.dataset.windowGrow='true';notes.className='nd-scroll';notes.tabIndex=0;
 Object.assign(notes.style,{position:'absolute',boxSizing:'border-box',pointerEvents:'auto',overflowX:'hidden',overflowY:'scroll',touchAction:'pan-y',overscrollBehavior:'contain',paddingRight:'4px',outline:'none'});
 const line=(text,parent,style={})=>{const row=doc.createElement('div');row.textContent=text;Object.assign(row.style,{whiteSpace:'pre-wrap',overflowWrap:'anywhere',...style});parent.appendChild(row);rows++;return row;};
 for(const text of page?.paragraphs??[])line(text,notes,{marginBottom:'4px'});
 (page?.changelog??[]).forEach((entry,i)=>{
  const group=doc.createElement('div');group.dataset.introEntry=entry.date;if(i)group.style.marginTop='8px';notes.appendChild(group);
  line(introDateLine(entry),group).dataset.introDate='true';
  for(const change of entry.changes){const row=line('',group,{paddingLeft:MARK_WIDTH,textIndent:`-${MARK_WIDTH}`}),mark=doc.createElement('span'),words=doc.createElement('span');
   mark.textContent=`${INTRO_CHANGE_MARKS[change.type]} `;Object.assign(mark.style,{display:'inline-block',width:MARK_WIDTH,textIndent:'0'});words.textContent=change.message;row.appendChild(mark);row.appendChild(words);Object.assign(row.dataset,{introChange:'true',introChangeType:change.type});}
 });
 panel.focusable=()=>mounted?[...(rows?[notes]:[]),...(button&&!button.disabled?[button]:[]),link,...(chooser?[chooser]:[])]:[];
 panel.mount=api=>{
  const help=api.control(controls.help),picture=api.control(controls.picture),px=value=>parseFloat(value)||0,shown=node=>Boolean(node)&&node.style.display!=='none';if(!help)return;
  for(const node of [button,link,chooser].filter(Boolean)){Object.assign(node.style,{left:help.style.left,top:help.style.top,width:help.style.width,height:help.style.height});panel.appendChild(node);}
  mounted=true;if(button)button.disabled=!files.allowed();
  // The shown buttons in one row centred in the client, as far apart as the template's Help and How to Order (less where
  // the client is too narrow). The client's width is its canvas's (the dialog is not in the page yet while it mounts, so
  // nothing can be measured).
  const order=api.control(controls.order),width=px(help.style.width),span=api.width??px(panel.parentElement?.querySelector('canvas')?.style.width);
  const row=[api.control(controls.next),api.control(controls.previous),api.control(controls.done),button,link,chooser,order].filter(node=>node&&(node===link||node===button||node===chooser||shown(node)));
  const gap=Math.max(2,Math.min(px(order?.style.left)-px(help.style.left)-width,(span-16-row.length*width)/(row.length-1))),start=(span-row.length*width-(row.length-1)*gap)/2;
  row.forEach((node,i)=>{node.style.left=`${Math.round(start+i*(width+gap))}px`;});
  // The box: the client's width less 16 pixels on each side, from just below the logo to 8 pixels above the row.
  if(rows){const top=picture?px(picture.style.top)+px(picture.style.height)+8:8;
   Object.assign(notes.style,{left:'16px',width:`${Math.max(0,span-32)}px`,top:`${top}px`,height:`${Math.max(0,px(help.style.top)-8-top)}px`});panel.appendChild(notes);}
 };
 return panel;
}
