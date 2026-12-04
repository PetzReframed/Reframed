import {BROWSER_SAVE_NOW,browserSaveNowKeys,BROWSER_BACK_UP_NOW,browserBackUpNowKeys,BROWSER_FULL_SCREEN,browserFullScreenAvailable,toggleBrowserFullScreen} from './browser-application-menu-platform.js';
// The menu bar's two file icons (port additions) are the last items of the main window's menu bar (the
// menu platform makes them: attachMenu's main), a pair at its right end at every width: the download icon, then 6 pixels
// to its right the save icon, at the bar's end. In phone mode, where the bar keeps its 22 pixels and has no room for
// 44-pixel targets, the touch bar's two 44-pixel buttons take their place, in the same order 12 pixels apart so a finger
// meant for one does not press the other (browser-mobile-controls.js).
// - Back up now (an arrow down into a tray) runs the page's backUpPlayer, the backup of File > Back Up... itself (the
//   same stores, ZIP, file name and messages), and starts the download while the press's user activation lasts; once it
//   has run out the browser may refuse a download, so File > Backup...'s window offers the made file with its Download
//   button instead (browser-player-transfer-panel.js, whose own Download starts its file the same way).
// - Save Petz (a floppy disk) runs File > Save Petz itself (command 61402, whose File menu row it replaces: the menu
//   platform), that is the page's savePets with the same save and messages.
// The page keeps every icon's state (browserSaveNowState, browserBackUpNowState, applyBrowserFileIcon) and installs their look.
// Oddballz's bar has the download icon alone, making its own File > Back Up...'s backup (oddballz/backup-page.js).
export {BROWSER_SAVE_NOW,browserSaveNowKeys,BROWSER_BACK_UP_NOW,browserBackUpNowKeys,BROWSER_FULL_SCREEN,browserFullScreenAvailable,toggleBrowserFullScreen};
// An icon's state. Shown only while the game runs, unless a deployment hides the icon or its File action, and only in its
// own bar: the touch bar's in phone mode (phone), the menu bar's otherwise. allowed: a press may act now, wherever the icon is.
// Back up now is disabled whenever File > Back Up... is (saving, importing, or a deployment's restriction), when a
// deployment disables the icon, and while its backup is made (busy).
export function browserBackUpNowState({policy,phase,saving=false,importing=false,busy=false,phone=false,place='menubar'}){
 const keys=browserBackUpNowKeys(),running=['playing','stopped'].includes(phase)&&!keys.some(policy.hidden),allowed=running&&keys.every(policy.allowed)&&!saving&&!importing&&!busy;
 return{hidden:!running||phone!==(place==='touchbar'),disabled:!allowed,busy:running&&busy,allowed};
}
// The save icon is disabled whenever File > Save Petz is (a game that is not playing, a save or a transfer under way, or a
// deployment's restriction) and when a deployment disables the icon; it is busy while a save runs.
export function browserSaveNowState({policy,phase,saving=false,importing=false,phone=false,place='menubar'}){
 const keys=browserSaveNowKeys(),running=['playing','stopped'].includes(phase)&&!keys.some(policy.hidden),allowed=running&&phase==='playing'&&keys.every(policy.allowed)&&!saving&&!importing;
 return{hidden:!running||phone!==(place==='touchbar'),disabled:!allowed,busy:running&&saving,allowed};
}
// Puts a state on one icon of a kind (its data-port-command); answers whether that showed or hid it. Only changed values
// are written. Its name is its tooltip and accessible name. labels: the catalogue keys of its name and of its busy name
// (a game's own: Oddballz's download icon names its Oddballz).
const LABELS={[BROWSER_SAVE_NOW.kind]:['action.save','save.now.busy'],[BROWSER_BACK_UP_NOW.kind]:['backup.now','backup.now.busy']};
export function applyBrowserFileIcon(node,kind,{hidden,disabled,busy},t,labels=LABELS[kind]){
 const label=t(labels[busy?1:0]),moved=node.hidden!==hidden;
 if(moved)node.hidden=hidden;if(node.disabled!==disabled)node.disabled=disabled;
 if(node.getAttribute('aria-busy')!==String(busy))node.setAttribute('aria-busy',String(busy));
 if(node.title!==label){node.title=label;node.setAttribute('aria-label',label);}
 return moved;
}
// The size said after a download: whole kilobytes up to one megabyte, then megabytes with one decimal.
export const browserBackupSize=(bytes,t)=>bytes<1048576?t('backup.size.kb',{size:Math.max(1,Math.round(bytes/1024))}):t('backup.size.mb',{size:(bytes/1048576).toFixed(1)});
// Starts the file's download while the press's user activation lasts (a browser without navigator.userActivation is
// taken to allow it), as Petz Profile Copy does; answers whether it started. pressed: called in the press itself (the
// Backup window's Download with a made file): the press is the activation, so nothing is asked.
export function startBrowserBackupDownload(view,file,pressed=false){
 if(!pressed&&view.navigator?.userActivation?.isActive===false)return false;
 const url=view.URL.createObjectURL(file),link=view.document.createElement('a');link.href=url;link.download=file.name;link.click();view.setTimeout(()=>view.URL.revokeObjectURL(url),60000);return true;
}
// The glyphs, 16 by 16 pixels in the 16-colour palette ('.' is clear): a floppy disk (label, body, shutter), a green arrow
// down into a silver tray, and the hourglass of a save or backup under way. A disabled icon shows its picture embossed, as
// Windows draws a disabled toolbar button's picture: its dark pixels in the button shadow colour over the same in white
// one pixel down and right.
const COLOURS={K:'#000000',N:'#000080',D:'#008000',G:'#808080',S:'#c0c0c0',W:'#ffffff',Y:'#ffff00'};
const FLOPPY=['................','.KKKKKKKKKKKKK..','.KNNWWWWWWWWNNK.','.KNNWWWWWWWWNNK.','.KNNWGGGGGGWNNK.','.KNNWWWWWWWWNNK.','.KNNWGGGGGGWNNK.','.KNNWWWWWWWWNNK.','.KNNNNNNNNNNNNK.','.KNNNNNNNNNNNNK.','.KNNNSSSSSSNNNK.','.KNNNSKKSSSNNNK.','.KNNNSKKSSSNNNK.','.KNNNSSSSSSNNNK.','.KKKKKKKKKKKKKK.','................'];
const DOWNLOAD=['................','......KKKK......','......KDDK......','......KDDK......','......KDDK......','......KDDK......','..KKKKKDDKKKKK..','...KDDDDDDDDK...','....KDDDDDDK....','.KK..KDDDDK..KK.','.KSK..KDDK..KSK.','.KSK...KK...KSK.','.KSKKKKKKKKKKSK.','.KSSSSSSSSSSSSK.','.KKKKKKKKKKKKKK.','................'];
const FULL=['................','.KKKKK....KKKKK.','.KKKKK....KKKKK.','.KK..........KK.','.KK..........KK.','.KK..........KK.','................','................','................','................','.KK..........KK.','.KK..........KK.','.KK..........KK.','.KKKKK....KKKKK.','.KKKKK....KKKKK.','................'];
const WINDOWED=['................','....KK....KK....','....KK....KK....','....KK....KK....','.KKKKK....KKKKK.','.KKKKK....KKKKK.','................','................','................','................','.KKKKK....KKKKK.','.KKKKK....KKKKK.','....KK....KK....','....KK....KK....','....KK....KK....','................'];
const HOURGLASS=['................','..KKKKKKKKKKKK..','...KWWWWWWWWK...','...KWWWWWWWWK...','....KYYYYYYK....','.....KYYYYK.....','......KYYK......','.......KK.......','......KWWK......','.....KWWWWK.....','....KWWYYWWK....','...KWYYYYYYWK...','...KYYYYYYYYK...','..KKKKKKKKKKKK..','................','................'];
// Each layer is rows of letters, the colour of each letter, and an offset; same-coloured runs share one path.
export function browserBackUpNowGlyph(layers){
 let body='';
 for(const {rows,colours,dx=0,dy=0}of layers){
  const paths=new Map();
  rows.forEach((row,y)=>{for(let x=0;x<row.length;){const colour=colours[row[x]];let n=1;while(row[x+n]===row[x])n++;if(colour)paths.set(colour,(paths.get(colour)??'')+`M${x+dx} ${y+dy}h${n}v1h-${n}z`);x+=n;}});
  for(const [colour,d]of paths)body+=`<path fill="${colour}" d="${d}"/>`;
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" shape-rendering="crispEdges">${body}</svg>`;
}
const embossed=(rows,dark)=>browserBackUpNowGlyph([{rows,colours:Object.fromEntries([...dark].map(c=>[c,COLOURS.W])),dx:1,dy:1},{rows,colours:Object.fromEntries([...dark].map(c=>[c,COLOURS.G]))}]);
export const BROWSER_BACK_UP_NOW_GLYPHS=Object.freeze({
 disk:browserBackUpNowGlyph([{rows:FLOPPY,colours:COLOURS}]),
 diskDisabled:embossed(FLOPPY,'KNG'),
 download:browserBackUpNowGlyph([{rows:DOWNLOAD,colours:COLOURS}]),
 downloadDisabled:embossed(DOWNLOAD,'KDG'),
 full:browserBackUpNowGlyph([{rows:FULL,colours:COLOURS}]),
 windowed:browserBackUpNowGlyph([{rows:WINDOWED,colours:COLOURS}]),
 busy:browserBackUpNowGlyph([{rows:HOURGLASS,colours:COLOURS}])});
// Every icon's look, a constructed sheet (the page's CSP has no inline style elements) whose pictures are blob URLs (its
// img-src allows them). In the menu bar: flat on the bar, a thin raised edge under the pointer and a sunken one while
// pressed, the picture one pixel down and right, as a classic flat toolbar button; sunken with the hourglass while busy.
// The first shown icon takes the bar's free room on its left, the next one follows 6 pixels from it. In the touch bar the
// buttons keep the bar's look; their line ([data-mobile-files]) is laid out by the touch bar. The menu bar's focus
// outline is its items' own.
const installed=new WeakSet();
export function installBrowserBackUpNowStyle(doc){
 const view=doc.defaultView;if(installed.has(doc)||typeof view?.CSSStyleSheet!=='function')return;installed.add(doc);
 const url=svg=>`url("${view.URL.createObjectURL(new view.Blob([svg],{type:'image/svg+xml'}))}")`,glyph=BROWSER_BACK_UP_NOW_GLYPHS,kind=k=>`[data-port-command="${k}"]`;
 const save=kind(BROWSER_SAVE_NOW.kind),download=kind(BROWSER_BACK_UP_NOW.kind),full=kind(BROWSER_FULL_SCREEN.kind),icon=`:is(${save},${download},${full})`,bar='[role=menubar]>button'+icon,touch='[data-mobile-files]>button'+icon;
 const raised='inset -1px -1px #808080,inset 1px 1px #fff',sunken='inset 1px 1px #808080,inset -1px -1px #fff',sheet=new view.CSSStyleSheet();
 sheet.replaceSync(`${icon}>span{display:block;width:16px;height:16px;margin:0 auto;background:no-repeat;pointer-events:none}
${save}>span{background-image:${url(glyph.disk)}}
${save}:disabled>span{background-image:${url(glyph.diskDisabled)}}
${download}>span{background-image:${url(glyph.download)}}
${download}:disabled>span{background-image:${url(glyph.downloadDisabled)}}
${full}>span{background-image:${url(glyph.full)}}
${full}[aria-pressed=true]>span{background-image:${url(glyph.windowed)}}
${icon}[aria-busy=true]>span{background-image:${url(glyph.busy)}}
${bar}{flex:none;width:24px;min-width:24px;margin:0 0 0 auto;padding:0;border:0;border-radius:0;background:transparent;color:inherit;font:inherit;box-shadow:none;transition:none;opacity:1}
${bar}:not([hidden])~button${icon},[role=menubar]>[data-rate-overlay]~button${icon}{margin-left:6px}
${bar}:hover:not(:disabled){background:transparent;box-shadow:${raised}}
${bar}:active:not(:disabled){box-shadow:${sunken}}
${bar}:active:not(:disabled)>span{transform:translate(1px,1px)}
${bar}:disabled{cursor:default}
${bar}[aria-busy=true]{cursor:progress;box-shadow:${sunken}}
${bar}[aria-busy=true]>span{transform:translate(1px,1px)}
${touch}{padding:0}
${touch}[aria-busy=true]{opacity:1;cursor:progress}`);
 doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];
}
