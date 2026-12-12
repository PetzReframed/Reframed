import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bindOddballzHelp,oddballzHelpStyles,ODDBALLZ_HELP,ODDBALLZ_HELP_PAGES,ODDBALLZ_HELP_TOPICS} from '../../web/oddballz/help.js';
import {validateBrowserHelpPages,browserHelpPortTopic} from '../../web/shared/browser-help-pages.js';
import {hasOddballzHelp,loadOddballzHelp} from '../../web/oddballz/bundle.js';
import {helpViewerDom,helpViewerNodes,helpViewerText} from '../shared/help-viewer-dom.mjs';
// Oddballz's Help is the Help viewer both games share (web/oddballz/help.js) on its own original help, converted
// (server/oddballz/help.py) and read from the bundle (bundle.js loadOddballzHelp), with its own book of pages.
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const p=(runs,extra={})=>({align:'left',spaceAbove:0,spaceBelow:0,leftIndent:0,rightIndent:0,firstIndent:0,tabs:[],...extra,runs});
const text=(value,font=0)=>({t:'text',text:value,font});
const titled=(title,body)=>({title,prev:null,next:null,nonScroll:[],body});
// A converted help laid out as ODDZHELP.HLP is: no title band, each topic's title its first paragraph (Helv 14 bold,
// font 3), the paragraphs whose looks the port's pages take, and the keywords of the three windows with a topic.
function oddballzHelp(){
 const fonts=[0,1,2,3,4,5].map(n=>({face:'Helv',size:n===3?14:n===5?8:10,bold:n===1||n===3||n===5,italic:false,underline:false,strike:false,color:'#010100'}));
 const heading=p([text('Feeding',3)],{spaceAbove:6,spaceBelow:12});
 return{title:'Oddballz Help',defaultTopic:0,fonts,bitmaps:[],contents:[{level:1,text:'I. Introduction to Oddballz',topic:null,anchor:null,context:null}],
  topics:[titled('Oddballz Online Help',[p([text('Oddballz Online Help',3)],{align:'center'}),p([text('NOTE:  If you are running Win 3.1 in 256 colors, change your monitor.',5)])]),
   titled('Toy Options',[p([text('Toy Options',3)])]),titled('General Options',[p([text('General Options',3)])]),titled('Get Oddballz Info',[p([text('Get Oddballz Info',3)])]),
   titled('Feeding',[heading,p([text('Feeding your Oddballz is an important part of taking care of them.')],{tabs:[0]})]),
   titled('Installing Oddballz',[p([text('Installing Oddballz',3)]),p([text('SYSTEM REQUIREMENTS',1)]),p([text('486DX, 66 MHz or higher')],{leftIndent:36,tabs:[36]})])],
  keywords:[{text:'General Options',topics:[2]},{text:'Get Oddballz Info',topics:[3]},{text:'Toy Options',topics:[1]}]};
}
const RETAIL=['toy-help','odd-general-help','egg-name-help','egg-info-help','demo-egg-help','new-egg-help'];
function page({retail=true,pages={'contents.json':'{"version":1,"pages":["welcome"]}','welcome.md':'# Welcome to Oddballz Reframed\n\nHello.\n\n## Saving\n\n- One\n\nNote: Keep a copy.'}}={}){
 const f=helpViewerDom(),byId=new Map(),focused=[],joined=[],asked=[],data=oddballzHelp();
 for(const id of ['oddballz-help-topics','oddballz-startup-help',...RETAIL]){const control=f.doc.createElement('button');control.hidden=true;control.id=id;byId.set(id,control);f.container.appendChild(control);}
 f.doc.getElementById=id=>byId.get(id)??null;
 const fetch=async path=>{asked.push(path);const name=path.slice(ODDBALLZ_HELP_PAGES.length+1),body=pages[name];return body===undefined?{ok:false,status:404}:{ok:true,text:async()=>body};};
 const viewer=bindOddballzHelp(f.doc,{t:key=>key,container:f.container,load:async()=>data,fetch,retail,focus:control=>{focused.push(control);control.focus();},join:layer=>joined.push(layer)});
 const nodes=()=>helpViewerNodes(f.container);
 return{...f,byId,focused,joined,asked,data,viewer,nodes,control:id=>byId.get(id),
  button:label=>nodes().find(n=>n.tag==='button'&&n.textContent===label)??null,region:name=>nodes().find(n=>n.dataset.helpRegion===name)};
}

test('Panel Help can be the first Help window and returns focus to its button',async()=>{
 const h=page(),button=h.control('odd-general-help');button.focus();
 await h.viewer.panelHelp('welcome',h.container);
 assert.equal(h.joined.length,1);assert.equal(h.joined[0],h.viewer.element);
 h.viewer.quit();assert.equal(h.focused.at(-1),button);
});

test('Help... opens the original help\'s contents topic, takes the keyboard and joins the page\'s windows; closing gives the focus back',async()=>{
 const h=page();assert.ok(h.viewer);
 h.control('oddballz-help-topics').click();await settle();
 assert.deepEqual(h.viewer.diagnostics(),{open:true,topic:0,history:0},'HELP_CONTENTS: the contents topic, Oddballz Online Help');
 // The viewer's words are the page's own (t; here each key stands for its text): its Help Topics button has the focus.
 assert.equal(h.doc.activeElement,h.button('helpViewer.topics'));
 assert.deepEqual(h.joined,[h.viewer.element],'the layer joins the order of the page\'s windows, once');
 assert.equal(h.viewer.element.dataset.helpOpen,'true');
 // The page's Escape (app.js manageOddballzDialogs) asks the top window to cancel: the help closes.
 const cancel=h.viewer.element.fire('cancel',{cancelable:true});assert.equal(cancel.defaultPrevented,true);
 assert.equal(h.viewer.diagnostics().open,false);assert.deepEqual(h.focused,[h.control('oddballz-help-topics')]);
 h.control('oddballz-help-topics').click();await settle();assert.equal(h.joined.length,1);
 // Its band is white, WinHelp's default (the help's topics have none), and its title the help's own.
 assert.equal(h.region('nonScroll').style.background,'#ffffff');assert.equal(h.region('nonScroll').style.display,'none');
 assert.equal(h.viewer.element.attributes['aria-label'],'Oddballz Help: Oddballz Online Help');
});

test('the Help buttons of the original dialogs: three open their window\'s own topic, the others and Startup Screens the contents',async()=>{
 const h=page();
 assert.deepEqual(RETAIL.map(id=>h.control(id).hidden),RETAIL.map(()=>false),'the retail game shows them');
 assert.deepEqual(ODDBALLZ_HELP_TOPICS,{'toy-help':'Toy Options','odd-general-help':'General Options','egg-info-help':'Get Oddballz Info'});
 for(const [id,title] of [['toy-help','Toy Options'],['odd-general-help','General Options'],['egg-info-help','Get Oddballz Info'],['egg-name-help','Oddballz Online Help'],
  ['demo-egg-help','Oddballz Online Help'],['new-egg-help','Oddballz Online Help'],['oddballz-startup-help','Oddballz Online Help']]){
  h.control(id).click();await settle();
  assert.equal(h.data.topics[h.viewer.diagnostics().topic].title,title,id);
  h.viewer.element.fire('cancel',{cancelable:true});assert.equal(h.focused.at(-1),h.control(id),id+' has the focus back');
 }
 const starter=page({retail:false});
 assert.deepEqual(RETAIL.map(id=>starter.control(id).hidden),RETAIL.map(()=>true),'the Starter Kit has no Help buttons in its dialogs');
});

test('Oddballz\'s book: its pages from its own folder, each title in the text, in the looks of named paragraphs of its own topics',async()=>{
 const h=page();h.control('oddballz-help-topics').click();await settle();
 assert.deepEqual(h.asked,[ODDBALLZ_HELP_PAGES+'/contents.json',ODDBALLZ_HELP_PAGES+'/welcome.md']);
 assert.deepEqual(h.data.contents.slice(0,4).map(r=>[r.level,r.text,r.topic]),
  [[1,'oddballz.help.reframedBook',null],[2,'Welcome to Oddballz Reframed',6],[1,'oddballz.help.originalBook',null],[2,'I. Introduction to Oddballz',null]]);
 const topic=h.data.topics[6],styles=oddballzHelpStyles(h.data),feeding=h.data.topics[4].body,installing=h.data.topics[5].body;
 assert.deepEqual([styles.title,styles.text,styles.heading,styles.bullet,styles.step,styles.note,styles.band],
  [feeding[0],feeding[1],installing[1],installing[2],installing[2],h.data.topics[0].body[1],false]);
 assert.deepEqual(topic.nonScroll,[],'no title band');
 assert.deepEqual(topic.body[0],{...feeding[0],runs:[text('Welcome to Oddballz Reframed',3)]},'the title, as the topics\' own');
 assert.deepEqual(topic.body[2].runs,[text('Hello.')]);
 const heading=topic.body.find(p=>p.runs[0]?.text==='Saving');assert.equal(heading.runs[0].font,1);
 const row=topic.body.find(p=>p.runs.some(r=>r.text==='One'));assert.deepEqual([row.leftIndent,row.runs],[36,[text('One')]],'a list row is an indented line without a mark');
 const note=topic.body.find(p=>p.runs[0]?.text?.startsWith('Note:'));assert.equal(note.runs[0].font,5);
 h.button('helpViewer.topics').click();
 assert.ok(h.nodes().some(n=>n.dataset.helpRow==='oddballz.help.reframedBook'));
});

test('the shipped pages of Oddballz\'s book are written for players',()=>{
 const read=name=>readFileSync(new URL('../../web/oddballz/content/help/'+name,import.meta.url),'utf8').replace(/\r\n/g,'\n');
 const names=validateBrowserHelpPages(JSON.parse(read('contents.json')));
 assert.deepEqual(names,['welcome','saving-your-oddballz','several-oddballz','photos-and-postcards','pop-box','local-files','sound-and-general-options','problems']);
 const styles=oddballzHelpStyles(oddballzHelp());
 for(const name of names){
  const source=read(name+'.md'),topic=browserHelpPortTopic(source,oddballzHelp(),name,styles);
  assert.ok(source.startsWith('# ')&&topic.title!==name,name);
  // No file names, addresses or words of the code: those belong in the documentation.
  assert.doesNotMatch(source,/\.(?:md|js|json)\b|0x[0-9a-f]|\b[0-9a-f]{6}\b|\bport\b|`/i,name);
 }
 assert.equal(ODDBALLZ_HELP.file,'oddzhelp.hlp');
});

test('the bundle\'s Help is the converted ODDZHELP.HLP of the disk: read when it is asked for, refused when it names another file',async()=>{
 const key='help/oddballz-help.json',files={},reads=[];
 const packet={format:'petz-help-v1',title:'Oddballz Help',source:{hlp:{name:'ODDZHELP.HLP',size:225146,sha256:'39a2aa23b7b84832613c93751664c23560dc79bfc9a13a3efb1d3470565694e8'}},topics:[]};
 let bytes=new TextEncoder().encode(JSON.stringify(packet));
 const bundle={manifest:{stageContents:1,files},file:async name=>{reads.push(name);return bytes;}};
 assert.equal(hasOddballzHelp(bundle),false);assert.equal(await loadOddballzHelp(bundle),null);
 files[key]={source:{disk:'ODDZHELP.HLP'}};assert.ok(hasOddballzHelp(bundle));assert.deepEqual(reads,[]);
 assert.deepEqual(await loadOddballzHelp(bundle),packet);assert.deepEqual(reads,[key]);
 bytes=new TextEncoder().encode(JSON.stringify({...packet,source:{hlp:{...packet.source.hlp,sha256:'0'.repeat(64)}}}));
 await assert.rejects(loadOddballzHelp(bundle),/original Oddballz disk/);
 bytes=new TextEncoder().encode(JSON.stringify(packet));files[key]={source:{disk:'OTHER.HLP'}};
 await assert.rejects(loadOddballzHelp(bundle),/original Oddballz disk/);
 assert.equal(hasOddballzHelp({manifest:{stageContents:0,files}}),false);
});

test('a page without the Help row or a game area binds nothing',()=>{
 const f=helpViewerDom();f.doc.getElementById=()=>null;
 assert.equal(bindOddballzHelp(f.doc,{t:k=>k,container:f.container,load:async()=>null,fetch:async()=>({ok:false})}),null);
 const g=helpViewerDom(),menu=g.doc.createElement('button');g.doc.getElementById=id=>id==='oddballz-help-topics'?menu:null;
 assert.equal(bindOddballzHelp(g.doc,{t:k=>k,container:null,load:async()=>null,fetch:async()=>({ok:false})}),null);
 assert.equal(helpViewerText(menu),'');
});
