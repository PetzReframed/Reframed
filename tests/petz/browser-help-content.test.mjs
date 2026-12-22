import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateBrowserHelpMenu,loadBrowserHelpMenu,loadBrowserHelpPage,createBrowserAboutBox,browserAboutTitle,PETZ_HELP_PAGES} from '../../web/petz/browser-help-content.js';
import {validateBrowserHelpPages,loadBrowserHelpPages,browserHelpPortTopic} from '../../web/shared/browser-help-pages.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
const item={key:'help',label:'Help...',command:20020,nativeCommand:20020,page:'help.md'};
const config=items=>({version:1,items});
// The shipped version 1 menu before the pages joined the original windows.
const FORMER={version:1,items:[
 {key:'help',label:'Help...',command:20020,page:'help.md'},
 {key:'original_help',label:'Original Petz 5 Help...',command:61300,nativeCommand:20020},
 {key:'how_to_order',label:'How To Order...',command:20021,nativeCommand:20021},
 {key:'startup_screens',label:'Startup Screens...',command:20022,nativeCommand:20022},
 {separator:true},
 {key:'about_area',label:'About Area...',command:20025,nativeCommand:20025},
 {key:'about',label:'About...',command:20024,page:'about.md'},
 {key:'original_about',label:'Original Petz 5 About...',command:61301,nativeCommand:20024}]};

test('shipped Help menu includes Report a Bug after Help and room host information beside About Area',async()=>{
 const menu=validateBrowserHelpMenu(JSON.parse(await readFile(new URL('../../web/content/help-menu.json',import.meta.url),'utf8')));
 // Petz 5.exe MENU 120: &Help... (20020), -, How To &Order... (20021), &Startup Screens... (20022), -, About A&rea... (20025), &About... (20024).
 assert.deepEqual(menu.items.map(x=>x.separator?'-':[x.label,x.command,x.nativeCommand]),[['Help...',20020,20020],['Report a Bug...',61312,undefined],'-',['How To Order...',20021,20021],['Startup Screens...',20022,20022],'-',['About Area...',20025,20025],['About Host...',61310,undefined],['About...',20024,20024],['Licence...',61311,undefined]]);
 // The Help window's own pages are web/content/help's (contents.json), so the Help row names none.
 assert.equal(menu.helpPage,null);assert.equal(menu.aboutPage,'about.md');
 const read=async page=>(await readFile(new URL(`../../web/content/${page}`,import.meta.url),'utf8')).replace(/\r\n/g,'\n');
 assert.equal(browserAboutTitle(await read(menu.aboutPage)),'About Petz Reframed');assert.ok((await read(menu.aboutPage)).startsWith('---\ntitle: About Petz Reframed\n---\n'));
 assert.equal(Object.isFrozen(menu.items[0]),true);
});

test('a former page row becomes its Help or About action, so earlier version 1 menus keep working',()=>{
 const menu=validateBrowserHelpMenu(FORMER);
 assert.deepEqual(menu.items.filter(x=>!x.separator).map(x=>[x.key,x.command,x.nativeCommand]),[['help',20020,20020],['original_help',61300,20020],['how_to_order',20021,20021],['startup_screens',20022,20022],['about_area',20025,20025],['about',20024,20024],['original_about',61301,20024]]);
 assert.equal(menu.helpPage,'help.md');assert.equal(menu.aboutPage,'about.md');
 assert.throws(()=>validateBrowserHelpMenu(config([{key:'guide',label:'Guide',command:61305,page:'extra-guide.md'}])),/page panel was removed/);
 assert.equal(validateBrowserHelpMenu(config([{key:'plain',label:'Help...',command:20020,nativeCommand:20020}])).helpPage,null);
});

test('menu rejects ambiguous actions, ID collisions, native bypasses, paths, unsafe URLs and a second page',()=>{
 for(const patch of [{command:1},{command:6101},{command:61399.1},{key:'Bad'},{page:'../help.md'},{page:'%2e%2e.md'},{page:'help.md?x'},{page:'Help.md'},{label:'\n'},{url:'https://example.test'},{nativeCommand:20025},{nativeCommand:1},{extra:true}])assert.throws(()=>validateBrowserHelpMenu(config([{...item,...patch}])));
 for(const url of ['javascript:alert(1)','data:text/html,hello','//example.test','https://user:pass@example.test'])assert.throws(()=>validateBrowserHelpMenu(config([{key:'link',label:'Link',command:61302,url}])));
 assert.throws(()=>validateBrowserHelpMenu(config([item,{...item,key:'other'}])));assert.throws(()=>validateBrowserHelpMenu(config([item,{...item,command:61302}])));
 assert.throws(()=>validateBrowserHelpMenu(config([item,{...item,key:'other',command:61302,page:'other.md'}])),/only one page/);
 assert.equal(validateBrowserHelpMenu(config([item,{...item,key:'other',command:61302}])).helpPage,'help.md');
 assert.throws(()=>validateBrowserHelpMenu(config([{separator:true,page:'help.md'}])));
 assert.throws(()=>validateBrowserHelpMenu(config([{key:'native',label:'Native',command:61302}])),/url or nativeCommand/);
 assert.equal(validateBrowserHelpMenu(config([{key:'link',label:'Link',command:61399,url:'https://example.test/a'}])).items.length,1);
});

test('About Host action uses only its reserved command and cannot hide another action',()=>{
 const host={key:'about_host',label:'About Host...',command:61310,action:'about-host'};
 assert.equal(validateBrowserHelpMenu(config([host])).items[0].action,'about-host');
 for(const changes of [{action:'anything'},{command:61311},{nativeCommand:20025},{page:'help.md'},{url:'https://example.test'}])assert.throws(()=>validateBrowserHelpMenu(config([{...host,...changes}])));
});

test('Report a Bug action uses only its reserved key and command and cannot run another action',()=>{
 const bug={key:'report_a_bug',label:'Report a Bug...',command:61312,action:'bug-report'},menu=validateBrowserHelpMenu(config([bug]));
 assert.deepEqual({...menu.items[0]},bug);assert.equal(Object.isFrozen(menu.items[0]),true);
 for(const changes of [{key:'bug'},{command:61313},{command:61310},{nativeCommand:20020},{page:'help.md'},{url:'https://example.test'}])assert.throws(()=>validateBrowserHelpMenu(config([{...bug,...changes}])),/bug-report must use key report_a_bug and command 61312/);
 assert.throws(()=>validateBrowserHelpMenu(config([bug,{...bug}])),/key must be unique/);
});

test('menu and page loaders read current files without cache and report invalid or missing data',async()=>{
 const calls=[],fetch=async(...args)=>{calls.push(args);return{ok:true,json:async()=>config([item]),text:async()=>'# Page'};};
 await loadBrowserHelpMenu(fetch);await loadBrowserHelpMenu(fetch);assert.deepEqual(calls,Array(2).fill(['/content/help-menu.json',{cache:'no-store'}]));
 assert.equal(await loadBrowserHelpPage('about.md',fetch),'# Page');assert.deepEqual(calls.at(-1),['/content/about.md',{cache:'no-store'}]);
 await assert.rejects(loadBrowserHelpPage('../x.md',fetch),/basename/);
 await assert.rejects(loadBrowserHelpPage('help.md',async()=>({ok:false,status:404})),/HTTP 404/);
 await assert.rejects(loadBrowserHelpMenu(async()=>({ok:false,status:404})),/HTTP 404/);
 await assert.rejects(loadBrowserHelpMenu(async()=>({ok:true,json:async()=>({version:2,items:[]})})),/version 1/);
});

// The Help window's own pages: web/content/help/contents.json names them in Contents order, each help/<name>.md.
test('the list of help pages names each page once, by a lowercase name',()=>{
 assert.deepEqual(validateBrowserHelpPages({version:1,pages:['welcome','breed-tool']}),['welcome','breed-tool']);
 for(const value of [null,{version:2,pages:[]},{version:1},{version:1,pages:'welcome'},{version:1,pages:['Welcome']},{version:1,pages:['../x']},{version:1,pages:['x.md']},{version:1,pages:['a--b']},{version:1,pages:['a','a']},{version:1,pages:[1]}])
  assert.throws(()=>validateBrowserHelpPages(value),TypeError,JSON.stringify(value));
});

test('the help pages are read from their folder without cache; a page or a list that cannot be read says why',async()=>{
 const calls=[],files={'/content/help/contents.json':'{"version":1,"pages":["welcome","missing"]}','/content/help/welcome.md':'# Welcome'};
 const fetch=async(...args)=>{calls.push(args);const body=files[args[0]];return body===undefined?{ok:false,status:404}:{ok:true,text:async()=>body};};
 const pages=await loadBrowserHelpPages(fetch,PETZ_HELP_PAGES);
 assert.deepEqual(calls,[['/content/help/contents.json',{cache:'no-store'}],['/content/help/welcome.md',{cache:'no-store'}],['/content/help/missing.md',{cache:'no-store'}]]);
 assert.deepEqual(pages.map(p=>[p.name,typeof p.source==='string'?p.source:p.source.message]),[['welcome','# Welcome'],['missing','HTTP 404']]);
 calls.length=0;
 const selected=await loadBrowserHelpPages(fetch,PETZ_HELP_PAGES,name=>name==='welcome');
 assert.deepEqual(selected.map(page=>page.name),['welcome']);
 assert.deepEqual(calls.map(([url])=>url),['/content/help/contents.json','/content/help/welcome.md']);
 // A missing, malformed or invalid list is one page, named contents, that carries the error.
 for(const list of [undefined,'not json','{"version":1,"pages":["Bad"]}']){
  files['/content/help/contents.json']=list;const read=await loadBrowserHelpPages(fetch,PETZ_HELP_PAGES);
  assert.equal(read.length,1,list);assert.equal(read[0].name,'contents');assert.ok(read[0].source instanceof Error,list);
 }
});

// A converted help file in the shape of server/shared/help_resources.py output. Its second topic is laid out as
// Petz Door is: a heading in the title band's font, numbered steps, a note in the note colour and a bullet row, each
// with metrics of its own here, so that a port page is seen to take them over.
function helpFile(){
 const font=(size,extra={})=>({face:'Comic Sans MS',size,bold:false,italic:false,underline:false,strike:false,color:'#010100',...extra});
 const p=(extra,runs)=>({align:'left',spaceAbove:8,spaceBelow:0,leftIndent:12,rightIndent:13,firstIndent:0,tabs:[12],...extra,runs});
 const hanging={leftIndent:72,firstIndent:-34,tabs:[72]};
 return{title:'Petz 5 Help System',defaultTopic:0,fonts:[font(14,{bold:true}),font(12),font(12,{color:'#0000ff',underline:true}),font(12,{color:'#ff00ff'})],bitmaps:[{name:'bm0'},{name:'bm1'}],
  topics:[{title:'Welcome',prev:null,next:1,nonScroll:[p({spaceAbove:12,spaceBelow:4},[{t:'text',text:'Welcome',font:0}])],body:[p({},[]),p({},[{t:'text',text:'Hello',font:1}])]},
   {title:'Door',prev:0,next:null,nonScroll:[p({spaceAbove:12,spaceBelow:4},[{t:'text',text:'Door',font:0}])],body:[p({},[]),p({spaceBelow:1},[{t:'text',text:'Putting Petz Away',font:0}]),p({},[]),
    p(hanging,[{t:'text',text:'1.',font:1},{t:'tab'},{t:'text',text:'Pick it up.',font:1}]),p({},[]),p({rightIndent:14},[{t:'text',text:'Note: The door must be open.',font:3}]),p({},[]),
    p({...hanging,spaceBelow:2},[{t:'image',bitmap:1,align:'inline'},{t:'tab'},{t:'text',text:'A bullet',font:1}])]}],
  contents:[],keywords:[]};
}
const metrics=({runs,...rest})=>rest;

test('a port page is a topic in the help file\'s own styles: title band, headings, steps, bullets, notes and fonts',()=>{
 const help=helpFile(),[,heading,,step,,note,,bullet]=help.topics[1].body.map(metrics),text=metrics(help.topics[0].body[1]);
 const topic=browserHelpPortTopic('# Port guide\n\nHello **bold** *it* `code`.\n\n## Saving\n\n1. First\n2. Second\n\n- One [site](https://example.test/a)\n- Two\n\nNote: Keep a copy.\n\n<img src=x onerror=alert(1)> [bad](javascript:alert) [About](about.md)',help,'port-guide');
 assert.deepEqual([topic.name,topic.title,topic.prev,topic.next],['port-guide','Port guide',null,null]);
 // The title band: the default topic's non-scrolling paragraph, with its metrics and font.
 assert.deepEqual(topic.nonScroll,[{...metrics(help.topics[0].nonScroll[0]),runs:[{t:'text',text:'Port guide',font:0}]}]);
 // As in the file's topics, an empty paragraph comes first and after each block, but not between the rows of a list.
 assert.deepEqual(topic.body.map(p=>p.runs.length?'x':''),['','x','','x','','x','x','','x','x','','x','','x','']);
 for(const blank of topic.body.filter(p=>!p.runs.length))assert.deepEqual(blank,{...text,runs:[]});
 // Bold and italic body text join the fonts once (4 and 5); the file's blue underlined link font (2) is reused.
 const bold=4,italic=5;assert.equal(help.fonts.length,6);assert.deepEqual([help.fonts[bold],help.fonts[italic]],[{...help.fonts[1],bold:true},{...help.fonts[1],italic:true}]);
 assert.deepEqual(topic.body[1],{...text,runs:[['Hello ',1],['bold',bold],[' ',1],['it',italic],[' ',1],['code',1],['.',1]].map(([text,font])=>({t:'text',text,font}))});
 browserHelpPortTopic('**again**',help,'again');assert.equal(help.fonts.length,6);
 assert.deepEqual(topic.body[3],{...heading,runs:[{t:'text',text:'Saving',font:0}]});
 assert.deepEqual(topic.body.slice(5,7),[['1.','First'],['2.','Second']].map(([n,text])=>({...step,runs:[{t:'text',text:n,font:1},{t:'tab'},{t:'text',text,font:1}]})));
 assert.deepEqual(topic.body[8],{...bullet,runs:[{t:'image',bitmap:1,align:'inline'},{t:'tab'},{t:'text',text:'One ',font:1},{t:'link',kind:'macro',topic:null,macro:'JumpHtml(`https://example.test/a\')',runs:[{t:'text',text:'site',font:2}],anchor:null}]});
 assert.deepEqual(topic.body[9].runs.slice(2),[{t:'text',text:'Two',font:1}]);
 assert.deepEqual(topic.body[11],{...note,runs:[{t:'text',text:'Note: Keep a copy.',font:3}]});
 assert.equal(topic.body[13].runs.map(r=>r.text).join(''),'<img src=x onerror=alert(1)> [bad](javascript:alert) About');assert.ok(topic.body[13].runs.every(r=>r.t==='text'));
 assert.equal(browserHelpPortTopic('No heading',helpFile(),'extra-guide').title,'extra-guide');
 const failed=browserHelpPortTopic(Error('HTTP 404'),helpFile(),'breed-tool');assert.equal(failed.title,'breed-tool');assert.match(failed.body[1].runs[0].text,/could not be loaded \(HTTP 404\)/);
});

test('a kind of paragraph the help file does not have is drawn as its body text',()=>{
 const help=helpFile();help.topics.pop();const text=metrics(help.topics[0].body[1]);
 const topic=browserHelpPortTopic('# Page\n\n## Part\n\n1. Step\n\n- Bullet\n\nNote: A note.',help,'page');
 assert.deepEqual(topic.body.filter(p=>p.runs.length),[[{t:'text',text:'Part',font:1}],[{t:'text',text:'1.',font:1},{t:'tab'},{t:'text',text:'Step',font:1}],[{t:'text',text:'•',font:1},{t:'tab'},{t:'text',text:'Bullet',font:1}],[{t:'text',text:'Note: A note.',font:1}]].map(runs=>({...text,runs})));
});

test('the shipped help pages: each listed page is written for players, and each window\'s Help button names one of them',async()=>{
 const text=async name=>(await readFile(new URL('../../web/'+name,import.meta.url),'utf8')).replace(/\r\n/g,'\n');
 const names=validateBrowserHelpPages(JSON.parse(await text('content/help/contents.json')));
 assert.deepEqual(names,['welcome','saving-your-petz','sound-and-general-options','playpen','keybind-options','hosts-options','room-items','behavior-options','mutation-options','hex-options','cheat-options','breed-tool','pet-manager','pet-editor','asset-editor','debug-options','resetting-the-game','problems']);
 for(const name of names){
  const source=await text(`content/help/${name}.md`),topic=browserHelpPortTopic(source,helpFile(),name);
  assert.ok(source.startsWith('# ')&&topic.title!==name,name);
  // No file names, addresses or words of the code: those belong in the documentation.
  assert.doesNotMatch(source,/\.(?:md|js|json)\b|0x[0-9a-f]|\b[0-9a-f]{6}\b|\bport\b|`/i,name);
 }
 // Each Help button is a footer(p,{help:'<page>'}) of a panel (shared/browser-options-panels.js).
 const panels=(await Promise.all(['petz/browser-options-panels.js','petz/browser-breed-panel.js','petz/browser-pet-editor-panel.js','petz/browser-cheat-panel.js','petz/browser-cheat-room-items-panel.js','shared/browser-options-panels.js'].map(text))).join('\n');
 const named=[...panels.matchAll(/footer\(p,\{[^}]*help:'([a-z-]+)'/g)].map(m=>m[1]).sort();
 assert.deepEqual(named,['behavior-options','breed-tool','cheat-options','debug-options','hex-options','hosts-options','keybind-options','mutation-options','pet-editor','pet-manager','room-items','sound-and-general-options']);
 for(const name of named)assert.ok(names.includes(name),name);
});

function dom(){
 const doc={};doc.createElement=tag=>{const e={tag,style:{},dataset:{},attributes:{},children:[],listeners:{},textContent:'',className:'',setAttribute(k,v){this.attributes[k]=v;},append(...c){this.children.push(...c);},addEventListener(type,fn){this.listeners[type]=fn;}};return e;};
 return doc;
}
const all=(n,out=[])=>{out.push(n);for(const c of n.children)all(c,out);return out;};
const words=n=>n.textContent+n.children.map(words).join('');

test('About: two classic group boxes, the page in a scrolling white list box; front matter titles the window and is not shown',()=>{
 const opened=[],{node:box,focusable}=createBrowserAboutBox(dom(),'---\ntitle: My About\n---\n# Port\n\nHello **bold** *it*.\n\n## Part\n\n- [site](https://example.test) and [About](help.md)\n\n<script>alert(1)</script> [bad](javascript:alert)',url=>opened.push(url));
 assert.equal(browserAboutTitle('---\ntitle: My About\n---\nx'),'My About');for(const source of ['---\ntitle:\n---\nx','# x','---\ntitle: x',Error('HTTP 404')])assert.equal(browserAboutTitle(source),'About Petz Reframed'); //blank, missing, unclosed front matter, or no page
 assert.equal(box.dataset.portAbout,'true');const nodes=all(box),groups=nodes.filter(n=>n.className==='nd-group');
 assert.deepEqual(groups.map(g=>g.attributes['aria-label']),['Petz Reframed','Petz 5 Original']);assert.deepEqual(groups.map(g=>g.children.map(c=>c.className)),[['nd-frame','nd-label','nd-list nd-sunken nd-scroll'],['nd-frame','nd-label']]);
 assert.ok(groups.every(g=>g.children[0].style.pointerEvents==='none')); //the frame never covers the links
 const list=nodes.find(n=>n.dataset.portAboutList==='true');assert.deepEqual([list.style.height,list.style.overflowY],['108px','scroll']);assert.equal(groups[1].style.pointerEvents,'none');
 assert.ok(!words(box).includes('title:'));assert.match(words(list),/^PortHello bold it\./);
 assert.ok(!nodes.some(n=>['script','img','iframe'].includes(n.tag)));assert.match(words(box),/<script>alert\(1\)<\/script> \[bad\]\(javascript:alert\)/);
 assert.deepEqual(nodes.filter(n=>n.tag==='b'||n.tag==='i').map(n=>[n.tag,n.textContent]),[['b','bold'],['i','it']]);
 const links=nodes.filter(n=>n.tag==='a');assert.deepEqual(focusable,links);assert.equal(links.length,1);
 assert.deepEqual([links[0].href,links[0].dataset.href,links[0].tabIndex,links[0].attributes.role,links[0].style.cursor],[undefined,'https://example.test',0,'link','pointer']);
 let prevented=0;links[0].listeners.click({preventDefault:()=>prevented++});links[0].listeners.keydown({key:'Enter',preventDefault:()=>prevented++});links[0].listeners.keydown({key:'a',preventDefault:()=>prevented++});
 assert.deepEqual(opened,['https://example.test','https://example.test']);assert.equal(prevented,2);
 const failed=createBrowserAboutBox(dom(),Error('HTTP 404')).node,alert=all(failed).find(n=>n.attributes.role==='alert');assert.match(alert.textContent,/could not be loaded \(HTTP 404\)/);
});

test('About, Licence and port Help fallbacks come from the catalog; authored titles and the reason stay as given',()=>{
 const english=createBrowserI18n(),i18n=createBrowserI18n({messages:{'helpPage.loadError':'Page test ({error})','helpPage.aboutTitle':'About test','helpPage.aboutReframed':'Reframed test','helpPage.aboutOriginal':'Original test'}});
 assert.deepEqual(['helpPage.aboutTitle','helpPage.aboutReframed','helpPage.aboutOriginal'].map(key=>english.t(key)),['About Petz Reframed','Petz Reframed','Petz 5 Original']);
 const reason=Error('HTTP 404 <b>{error}</b>'),groups=box=>all(box).filter(n=>n.className==='nd-group').map(g=>g.attributes['aria-label']);
 assert.equal(english.t('helpPage.loadError',{error:reason.message}),'This page could not be loaded (HTTP 404 <b>{error}</b>).');
 assert.equal(browserAboutTitle(reason,i18n),'About test');assert.equal(browserAboutTitle('---\ntitle: Authored {title}\n---\nx',i18n),'Authored {title}');
 const about=createBrowserAboutBox(dom(),reason,undefined,{i18n}).node;assert.deepEqual(groups(about),['Reframed test','Original test']);
 assert.equal(all(about).find(n=>n.attributes.role==='alert').textContent,'Page test (HTTP 404 <b>{error}</b>)');
 // The Licence window names its one group itself.
 const licence=createBrowserAboutBox(dom(),reason,undefined,{standalone:true,title:'Licence {title}',i18n}).node;assert.deepEqual(groups(licence),['Licence {title}']);
 const topic=browserHelpPortTopic(reason,helpFile(),'breed-tool',undefined,i18n);assert.equal(topic.title,'breed-tool');assert.equal(topic.body[1].runs[0].text,'Page test (HTTP 404 <b>{error}</b>)');
 assert.equal(browserHelpPortTopic(reason,helpFile(),'breed-tool').body[1].runs[0].text,'This page could not be loaded (HTTP 404 <b>{error}</b>).');
});
