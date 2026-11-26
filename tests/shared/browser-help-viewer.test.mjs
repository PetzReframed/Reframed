import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserHelpViewer} from '../../web/shared/browser-help-viewer.js';
import {buildHelpWordList,findHelpTopics} from '../../web/shared/browser-help-find.js';
import {helpViewerDom,helpViewerNodes,helpViewerText} from './help-viewer-dom.mjs';
// What the Help viewer both games share draws for a help that has more than Petz5.hlp has (ODDZHELP.HLP: table rows,
// pictures with hotspots, popup definitions), and what it gained while it became both games': WinHelp's HELP_KEY,
// Escape, the size grip of Help Topics, a picture that does not rebuild reported to the page, and the keyboard for a
// game whose help takes it. Petz 5's own behaviour stays covered by tests/petz/browser-picker-help-i18n.test.mjs.
const GAME=Object.freeze({file:'test.hlp',band:'#ffffff',keys:{title:'helpViewer.title',loadError:'helpViewer.loadError',reframedBook:'helpViewer.reframedBook',originalBook:'helpViewer.originalBook'}});
const p=(runs,extra={})=>({align:'left',spaceAbove:0,spaceBelow:0,leftIndent:0,rightIndent:0,firstIndent:0,tabs:[],...extra,runs});
const text=(value,font=0)=>({t:'text',text:value,font});
const link=(kind,topic,label)=>({t:'link',kind,topic,anchor:null,macro:null,runs:[text(label)]});
function helpData(){
 return{title:'Test Help',defaultTopic:0,fonts:[{face:'Helv',size:10,bold:false,italic:false,underline:false,strike:false,color:'#010100'}],
  topics:[
   {title:'Contents',prev:null,next:1,nonScroll:[],body:[p([text('See '),link('popup',2,'Grubz'),text(' and '),link('jump',1,'Feeding')]),
    {row:{columns:[{width:60,gap:30},{width:300,gap:12}],cells:[[p([{t:'image',bitmap:0,align:'inline'}])],[p([text('Cellword lives in a table cell.')])]]}}]},
   {title:'Feeding',prev:0,next:null,nonScroll:[],body:[p([text('Feed them.')])]},
   {title:'Grubz',prev:null,next:null,nonScroll:[],body:[p([text('Grubz are treats.')]),p([link('jump',1,'Feeding')])]}],
  contents:[{level:1,text:'Contents',topic:0,anchor:null,context:null}],
  keywords:[{text:'Feeding',topics:[1]},{text:'Treats',topics:[1,2]}],
  bitmaps:[{name:'bm0',width:40,height:20,mime:'image/bmp',data:Buffer.from('BM').toString('base64'),
   hotspots:[{x:0,y:0,width:20,height:10,kind:'jump',topic:1,anchor:null},{x:20,y:10,width:20,height:10,kind:'popup',topic:2,anchor:null}]}]};
}
function open(options={}){
 const f=helpViewerDom(),data=options.data??helpData(),closed=[];
 const viewer=createBrowserHelpViewer({container:f.container,game:GAME,load:options.load??(async()=>data),onClose:()=>closed.push(true),...options.more});
 const all=test=>helpViewerNodes(f.container).filter(test),one=test=>all(test)[0]??null;
 const region=name=>one(n=>n.dataset.helpRegion===name),button=label=>one(n=>n.tag==='button'&&n.textContent===label);
 return{...f,data,viewer,closed,all,one,region,button,root:()=>viewer.element,popup:()=>one(n=>n.dataset.helpPopup==='true')};
}

test('a table row is drawn as its cells side by side at the file\'s column widths, and Find reads its words',async()=>{
 const h=open();await h.viewer.request({file:'test.hlp',command:3});
 const row=h.one(n=>n.dataset.helpTable==='row');assert.ok(row,'the row is drawn');
 assert.equal(row.parentElement,h.region('body'));
 assert.deepEqual(row.children.map(c=>[c.style.width,c.style.marginRight]),[['40px','20px'],['200px','8px']]);
 assert.ok(row.children[0].querySelector('span'),'the picture cell holds its picture');
 assert.equal(helpViewerText(row.children[1]),'Cellword lives in a table cell.');
 const words=buildHelpWordList(h.data);
 assert.deepEqual(findHelpTopics(words,h.data,'cellword').topics,[0],'a word only a cell has finds its topic');
});

test('a picture\'s hotspots are links over its rectangles: a jump shows its topic, a popup its definition',async()=>{
 const h=open();await h.viewer.request({file:'test.hlp',command:3});
 const holder=()=>h.one(n=>n.dataset.helpPicture==='true');
 const [img,jump,definition]=holder().children;
 assert.equal(img.tag,'img');assert.deepEqual([img.width,img.height],[40,20]);
 assert.deepEqual([jump.tag,jump.dataset.helpLink,jump.attributes['aria-label'],jump.style.left,jump.style.top,jump.style.width,jump.style.height],
  ['a','jump','Feeding','0%','0%','50%','50%']);
 assert.deepEqual([definition.dataset.helpLink,definition.attributes['aria-label'],definition.attributes['aria-haspopup'],definition.style.left,definition.style.top],
  ['popup','Grubz','dialog','50%','50%']);
 jump.click();assert.equal(h.viewer.diagnostics().topic,1);
 h.button('Back').click();assert.equal(h.viewer.diagnostics().topic,0);
 const spot=holder().children[2];spot.click();
 const box=h.popup();assert.ok(box,'the definition opens in a popup window');
 assert.equal(box.attributes['aria-label'],'Grubz');assert.equal(box.attributes.role,'dialog');
 assert.match(helpViewerText(box),/^Grubz are treats\./);assert.equal(h.doc.activeElement,box);
 assert.equal(h.viewer.diagnostics().topic,0,'a popup leaves the topic as it is');
 const escape=h.root().fire('keydown',{key:'Escape',target:box});
 assert.ok(escape.defaultPrevented&&escape.stopped,'Escape is the help\'s own');
 assert.equal(h.popup(),null);assert.equal(h.doc.activeElement,spot,'the focus goes back to the hotspot');
 assert.equal(h.viewer.diagnostics().open,true,'Escape closed the popup only');
});

test('a popup link toggles its popup; a press outside it or a jump in it closes it',async()=>{
 const h=open();await h.viewer.request({file:'test.hlp',command:3});
 const word=()=>h.one(n=>n.tag==='a'&&n.dataset.helpLink==='popup'&&helpViewerText(n)==='Grubz');
 assert.equal(word().attributes['aria-haspopup'],'dialog');
 word().click();assert.ok(h.popup());
 word().click();assert.equal(h.popup(),null);assert.equal(h.doc.activeElement,word());
 word().click();h.doc.press(h.region('body'));assert.equal(h.popup(),null,'a press outside closes it');
 word().click();h.doc.press(h.popup());assert.ok(h.popup(),'a press inside does not');
 const inside=helpViewerNodes(h.popup()).find(n=>n.tag==='a'&&n.dataset.helpLink==='jump');inside.click();
 assert.equal(h.popup(),null);assert.equal(h.viewer.diagnostics().topic,1);
});

test('HELP_KEY shows the topic of a keyword that has one, and the Index for any other word',async()=>{
 const h=open();
 await h.viewer.request({file:'test.hlp',command:0x101,data:'feeding'});
 assert.deepEqual(h.viewer.diagnostics(),{open:true,topic:1,history:0});
 await h.viewer.request({file:'test.hlp',command:0x101,data:'Feeding'});assert.equal(h.viewer.diagnostics().history,1,'asked again while open: Back has the topic before');
 h.viewer.quit();await h.viewer.request({file:'test.hlp',command:0x101,data:'Treats'});
 const topics=h.one(n=>n.dataset.helpTopics==='true');
 assert.equal(topics.style.display,'flex');assert.equal(h.one(n=>n.attributes.role==='tab'&&n.attributes['aria-selected']==='true').textContent,'Index');
 assert.equal(h.viewer.diagnostics().topic,null);
 await h.viewer.request({file:'other.hlp',command:0x101,data:'Feeding'});
 assert.match(helpViewerText(h.region('body')),/Cannot find the other\.hlp file\./);
});

test('Escape closes Help Topics as its Cancel does, then the topic window, and the help says when it is closed',async()=>{
 const h=open();
 h.viewer.quit();assert.deepEqual(h.closed,[],'nothing was open');
 await h.viewer.request({file:'test.hlp',command:9});
 const topics=h.one(n=>n.dataset.helpTopics==='true'),tab=h.one(n=>n.attributes.role==='tab');
 h.root().fire('keydown',{key:'Escape',target:tab});
 assert.equal(h.viewer.diagnostics().open,false,'Help Topics alone: its Cancel ends the help');assert.equal(h.closed.length,1);
 await h.viewer.request({file:'test.hlp',command:3});
 h.button('Help Topics').click();assert.equal(topics.style.display,'flex');
 h.root().fire('keydown',{key:'Escape',target:h.one(n=>n.attributes.role==='tab')});
 assert.equal(topics.style.display,'none');assert.equal(h.viewer.diagnostics().open,true,'a topic window is open: Cancel closes Help Topics only');
 h.root().fire('keydown',{key:'Escape',target:h.button('Back')});
 assert.equal(h.viewer.diagnostics().open,false);assert.equal(h.closed.length,2);
 const other=h.root().fire('keydown',{key:'a',target:h.button('Back')});assert.equal(other.defaultPrevented,undefined,'other keys are not the help\'s');
});

test('Help Topics has the size grip the topic window has, and a place that keeps it whole in a narrow game area',async()=>{
 const h=open();await h.viewer.request({file:'test.hlp',command:9});
 const topics=h.one(n=>n.dataset.helpTopics==='true'),grips=h.all(n=>n.dataset.windowGrip==='true');
 assert.deepEqual(grips.map(g=>g.parentElement.dataset.helpTopics==='true'),[false,true],'the topic window\'s grip, then Help Topics\'');
 assert.equal(grips[1].attributes['aria-hidden'],'true');
 // 99 pixels from the right and 100 down where the game area has the room (Petz 5's 1024 by 768); moved in otherwise.
 assert.deepEqual([topics.style.right,topics.style.top,topics.style.width,topics.style.height],
  ['clamp(12px, calc(100% - 422px), 99px)','clamp(12px, calc(100% - 470px), 100px)','410px','446px']);
});

test('a picture whose JPEG XL package does not rebuild it is reported to the page once and named in the window',async t=>{
 const {browserPictureKeeper}=await import('../../web/shared/browser-picture-keep.js'),keeper=browserPictureKeeper();
 const data=helpData();data.bitmaps=[{name:'bm0',width:40,height:20,jxl:Buffer.from('not a package').toString('base64')}];
 t.mock.method(keeper,'unpack',async()=>{throw Object.assign(Error('damaged'),{reason:'bad package'});});
 const said=t.mock.method(console,'error',()=>{}),reported=[];
 const h=open({data,more:{onError:error=>reported.push(error)}});
 await h.viewer.request({file:'test.hlp',command:3});
 assert.equal(reported.length,1);assert.match(reported[0].message,/the help picture bm0 cannot be shown \(bad package\)/);
 assert.equal(reported[0].cause.message,'damaged');assert.equal(said.mock.callCount(),1);
 assert.match(helpViewerText(h.region('body')),/the help picture bm0 cannot be shown/);
});

test('a game whose help takes the keyboard: the shown window has it, unless the player moved it while the help loaded',async()=>{
 const h=open({more:{focus:true}});
 await h.viewer.request({file:'test.hlp',command:3});assert.equal(h.doc.activeElement,h.button('Help Topics'));
 h.viewer.quit();await h.viewer.request({file:'test.hlp',command:9});
 assert.equal(h.doc.activeElement,h.one(n=>n.attributes.role==='tab'&&n.attributes['aria-selected']==='true'),'Help Topics alone: its tab');
 let ready;const slow=open({load:()=>new Promise(resolve=>{ready=resolve;}),more:{focus:true}});
 const asked=slow.viewer.request({file:'test.hlp',command:3}),elsewhere=slow.doc.createElement('canvas');slow.container.appendChild(elsewhere);elsewhere.focus();
 ready(helpData());await asked;
 assert.equal(slow.doc.activeElement,elsewhere,'the player went back to the game meanwhile');
 // Without it (Petz 5) the focus stays where it was.
 const plain=open();await plain.viewer.request({file:'test.hlp',command:3});assert.equal(plain.doc.activeElement,plain.prior);
});
