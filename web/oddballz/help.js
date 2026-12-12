import {createBrowserHelpViewer} from '../shared/browser-help-viewer.js';
import {browserHelpPortTopic,loadBrowserHelpPages} from '../shared/browser-help-pages.js';
import {helpParagraphs} from '../shared/browser-help-find.js';
// Oddballz's Help: Petz Reframed's Help viewer (shared/browser-help-viewer.js) on Oddballz's own original help,
// ODDZHELP.HLP as the asset tool converted it (bundle.js loadOddballzHelp), with Oddballz's book of the port's pages
// (web/oddballz/content/help, listed by its contents.json).
// - The original program calls WinHelp with HELP_CONTENTS for Help... (command 108), the Shelf's Help (11b0:2c30), the
//   Startup Screens' Help and every dialog's Help (command 10, 11b0:00d4): the topic window on the help's contents
//   topic, "Oddballz Online Help". Help Topics (Contents, Index, Find) is its button.
// - Port choice: the Help of a dialog whose window has its own topic in the original help opens that topic, by its
//   keyword (HELP_KEY): Toy Options, General Options and Get Oddballz Info (ODDBALLZ_HELP_TOPICS). The others keep the
//   original's HELP_CONTENTS.
// - The help has no title band (none of its topics has a non-scrolling region; its window record gives no colours):
//   the band, when a topic has one, is white, WinHelp's default. Its port pages take the looks of named paragraphs of
//   its own topics (oddballzHelpStyles) and put their title in the text, as its topics do.
// - Closing the help gives the focus back to what opened it (focus: the page's own way, the menu's heading for the
//   menu's row); the viewer lies in the game area, over the game's dialogs, and nothing it does stops the playpen.
export const ODDBALLZ_HELP=Object.freeze({file:'oddzhelp.hlp',band:'#ffffff',keys:Object.freeze({title:'oddballz.help.book',loadError:'oddballz.help.loadError',reframedBook:'oddballz.help.reframedBook',originalBook:'oddballz.help.originalBook'})});
export const ODDBALLZ_HELP_PAGES='/oddballz/content/help';
const FILE='ODDZHELP.HLP',HELP_CONTENTS=3,HELP_KEY=0x101;
// The retail dialogs whose window has a topic of its own in the original help: the keyword of that topic.
export const ODDBALLZ_HELP_TOPICS=Object.freeze({'toy-help':'Toy Options','odd-general-help':'General Options','egg-info-help':'Get Oddballz Info'});
const RETAIL_HELP=['toy-help','odd-general-help','egg-name-help','egg-info-help','demo-egg-help','new-egg-help'];
// The paragraphs whose looks the port's pages take, each by its topic's title and the start of its text: a topic's
// title (Helv 14 bold, in the text) and its body text (Feeding), a part's heading (a bold line) and a list's rows
// (indented lines without a mark: the requirements in Installing Oddballz), a numbered step drawn as such a row, and a
// note (the first topic's small bold NOTE line).
const STYLES=Object.freeze({title:['Feeding','Feeding'],text:['Feeding','Feeding your Oddballz'],heading:['Installing Oddballz','SYSTEM REQUIREMENTS'],
 step:['Installing Oddballz','486DX'],bullet:['Installing Oddballz','486DX'],note:['Oddballz Online Help','NOTE:']});
export function oddballzHelpStyles(help){
 const pick=([title,start])=>{const topic=help.topics.find(item=>item.title===title);return helpParagraphs(topic?[...topic.nonScroll,...topic.body]:[]).find(p=>p.runs.map(run=>run.text??'').join('').startsWith(start))??null;};
 const styles=Object.fromEntries(Object.entries(STYLES).map(([kind,where])=>[kind,pick(where)]));
 return{...styles,band:false};
}
// The page's Help: #oddballz-help-topics is the menu's Help... (the Shelf's Help presses it too), #oddballz-startup-help
// the Startup Screens' Help, and the retail dialogs' Help buttons (shown only for the retail game, retail) ask the
// help of their window. load: the converted help; fetch: the port's pages; onError: a help picture that does not
// rebuild (the page's calm window); join: puts the help's layer into the order of the page's windows once it exists
// (app.js watchOddballzDialog: the window opened or pressed last is on top, the menus over all), where Escape from the
// stage asks it to cancel (it closes). Returns the viewer, or null where the page has no Help row.
export function bindOddballzHelp(doc,{t,container,load,fetch:fetchImpl,retail=true,focus=control=>control.focus(),onError=null,join=null}){
 const menu=doc.getElementById('oddballz-help-topics');
 if(!menu||!container)return null;
 let trigger=menu,joined=false;
 const viewer=createBrowserHelpViewer({container,load,game:ODDBALLZ_HELP,i18n:{t},onError,focus:true,onClose:()=>{if(trigger?.isConnected)focus(trigger);},
  portPages:async help=>{const styles=oddballzHelpStyles(help);return(await loadBrowserHelpPages(fetchImpl,ODDBALLZ_HELP_PAGES)).map(({name,source})=>browserHelpPortTopic(source,help,name,styles));}});
 const joinWindow=()=>{
  const layer=viewer.element;if(joined||!layer)return;joined=true;
  layer.addEventListener('cancel',event=>{event.preventDefault();viewer.quit();});join?.(layer);
 };
 const ask=(control,command,data=null)=>{trigger=control;void viewer.request({file:FILE,command,data}).then(joinWindow);};
 viewer.panelHelp=async(name,over)=>{
  trigger=doc.activeElement;
  await viewer.page(name,{over});joinWindow();
 };
 menu.addEventListener('click',()=>ask(menu,HELP_CONTENTS));
 const startup=doc.getElementById('oddballz-startup-help');
 startup?.addEventListener('click',()=>ask(startup,HELP_CONTENTS));
 if(retail)for(const id of RETAIL_HELP){
  const control=doc.getElementById(id),keyword=ODDBALLZ_HELP_TOPICS[id];
  if(control){control.hidden=false;control.addEventListener('click',()=>keyword?ask(control,HELP_KEY,keyword):ask(control,HELP_CONTENTS));}
 }
 return viewer;
}
