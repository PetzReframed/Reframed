import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateBrowserHelpMenu,loadBrowserHelpMenu,loadBrowserHelpPage,browserHelpPortTopic,createBrowserAboutBox} from '../web/browser-help-content.js';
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

test('shipped menu is the original Help menu: its rows, order and separators, with the Help and About pages',async()=>{
 const menu=validateBrowserHelpMenu(JSON.parse(await readFile(new URL('../web/content/help-menu.json',import.meta.url),'utf8')));
 // Petz 5.exe MENU 120: &Help... (20020), -, How To &Order... (20021), &Startup Screens... (20022), -, About A&rea... (20025), &About... (20024).
 assert.deepEqual(menu.items.map(x=>x.separator?'-':[x.label,x.command,x.nativeCommand]),[['Help...',20020,20020],'-',['How To Order...',20021,20021],['Startup Screens...',20022,20022],'-',['About Area...',20025,20025],['About...',20024,20024]]);
 assert.equal(menu.helpPage,'help.md');assert.equal(menu.aboutPage,'about.md');
 for(const page of [menu.helpPage,menu.aboutPage])assert.ok((await readFile(new URL(`../web/content/${page}`,import.meta.url),'utf8')).startsWith('# '));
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

test('menu and page loaders read current files without cache and report invalid or missing data',async()=>{
 const calls=[],fetch=async(...args)=>{calls.push(args);return{ok:true,json:async()=>config([item]),text:async()=>'# Page'};};
 await loadBrowserHelpMenu(fetch);await loadBrowserHelpMenu(fetch);assert.deepEqual(calls,Array(2).fill(['/content/help-menu.json',{cache:'no-store'}]));
 assert.equal(await loadBrowserHelpPage('about.md',fetch),'# Page');assert.deepEqual(calls.at(-1),['/content/about.md',{cache:'no-store'}]);
 await assert.rejects(loadBrowserHelpPage('../x.md',fetch),/basename/);
 await assert.rejects(loadBrowserHelpPage('help.md',async()=>({ok:false,status:404})),/HTTP 404/);
 await assert.rejects(loadBrowserHelpMenu(async()=>({ok:false,status:404})),/HTTP 404/);
 await assert.rejects(loadBrowserHelpMenu(async()=>({ok:true,json:async()=>({version:2,items:[]})})),/version 1/);
});

// A converted help file in the shape of petz/native_help_resources.py output.
function helpFile(){
 const font=(size,extra={})=>({face:'Comic Sans MS',size,bold:false,italic:false,underline:false,strike:false,color:'#010100',...extra});
 const p=(extra,runs)=>({align:'left',spaceAbove:8,spaceBelow:0,leftIndent:12,rightIndent:13,firstIndent:0,tabs:[12],...extra,runs});
 return{title:'Petz 5 Help System',defaultTopic:0,fonts:[font(14,{bold:true}),font(12),font(12,{color:'#0000ff',underline:true})],bitmaps:[{name:'bm0'},{name:'bm1'}],
  topics:[{title:'Welcome',prev:null,next:1,nonScroll:[p({spaceAbove:12,spaceBelow:4},[{t:'text',text:'Welcome',font:0}])],body:[p({},[]),p({},[{t:'text',text:'Hello',font:1}])]},
   {title:'Steps',prev:0,next:null,nonScroll:[],body:[p({leftIndent:72,firstIndent:-34,tabs:[72]},[{t:'image',bitmap:1,align:'inline'},{t:'tab'},{t:'text',text:'Step',font:1}])]}],
  contents:[],keywords:[]};
}

test('the Help page is a topic drawn with the help file\'s own fonts, paragraph metrics, bullets and links',()=>{
 const help=helpFile(),topic=browserHelpPortTopic('# Port guide\n\nHello **bold** *it* `code`.\n\n## Saving\n\n- One [site](https://example.test/a)\n1. First\n2. Second\n\n<img src=x onerror=alert(1)> [bad](javascript:alert) [About](about.md)',help,'help.md');
 assert.equal(topic.title,'Port guide');assert.equal(topic.prev,null);assert.equal(topic.next,null);
 assert.deepEqual(topic.nonScroll,[{align:'left',spaceAbove:12,spaceBelow:4,leftIndent:12,rightIndent:13,firstIndent:0,tabs:[12],runs:[{t:'text',text:'Port guide',font:0}]}]);
 const [text,heading,bullet,first,second,literal]=topic.body;
 // Bold and italic body text join the fonts once (3 and 4); the file's blue underlined link font (2) is reused.
 const bold=3,italic=4;assert.equal(help.fonts.length,5);assert.deepEqual([help.fonts[bold],help.fonts[italic]],[{...help.fonts[1],bold:true},{...help.fonts[1],italic:true}]);
 assert.deepEqual(text.runs.map(r=>[r.text,r.font]),[['Hello ',1],['bold',bold],[' ',1],['it',italic],[' ',1],['code',1],['.',1]]);
 assert.equal(text.spaceAbove,8);assert.equal(text.leftIndent,12);
 browserHelpPortTopic('**again**',help,'help.md');assert.equal(help.fonts.length,5);
 assert.deepEqual(heading.runs,[{t:'text',text:'Saving',font:bold}]);assert.equal(heading.spaceAbove,12);
 assert.deepEqual(bullet.runs.slice(0,2),[{t:'image',bitmap:1,align:'inline'},{t:'tab'}]);assert.equal(bullet.leftIndent,72);assert.equal(bullet.firstIndent,-34);
 assert.deepEqual(bullet.runs[3],{t:'link',kind:'macro',topic:null,macro:'JumpHtml(`https://example.test/a\')',runs:[{t:'text',text:'site',font:2}],anchor:null});
 assert.deepEqual([first.runs[0].text,second.runs[0].text],['1.','2.']);
 assert.equal(literal.runs.map(r=>r.text).join(''),'<img src=x onerror=alert(1)> [bad](javascript:alert) About');assert.ok(literal.runs.every(r=>r.t==='text'));
 assert.equal(browserHelpPortTopic('No heading',helpFile(),'extra-guide.md').title,'extra-guide');
 const failed=browserHelpPortTopic(Error('HTTP 404'),helpFile(),'help.md');assert.equal(failed.title,'help');assert.match(failed.body[0].runs[0].text,/could not be loaded \(HTTP 404\)/);
});

function dom(){
 const doc={};doc.createElement=tag=>({tag,style:{},dataset:{},attributes:{},children:[],textContent:'',className:'',setAttribute(k,v){this.attributes[k]=v;},append(...c){this.children.push(...c);}});
 return doc;
}
const all=(n,out=[])=>{out.push(n);for(const c of n.children)all(c,out);return out;};
const words=n=>n.textContent+n.children.map(words).join('');

test('the About page is a classic group box captioned with its title; text stays text and links open a protected tab',()=>{
 const box=createBrowserAboutBox(dom(),'# Port\n\nHello **bold** *it*.\n\n## Part\n\n- [site](https://example.test) and [About](help.md)\n\n<script>alert(1)</script> [bad](javascript:alert)');
 assert.equal(box.dataset.portAbout,'true');const group=box.children[0],nodes=all(box);
 assert.equal(group.className,'nd-group');assert.deepEqual(group.children.slice(0,2).map(n=>[n.className,n.textContent]),[['nd-frame',''],['nd-label','Port']]);assert.equal(group.attributes['aria-label'],'Port');
 assert.ok(!nodes.some(n=>['script','img','iframe'].includes(n.tag)));assert.match(words(box),/<script>alert\(1\)<\/script> \[bad\]\(javascript:alert\)/);
 assert.deepEqual(nodes.filter(n=>n.tag==='b'||n.tag==='i').map(n=>[n.tag,n.textContent]),[['b','bold'],['i','it']]);
 const links=nodes.filter(n=>n.tag==='a');assert.equal(links.length,1);assert.deepEqual([links[0].href,links[0].target,links[0].rel],['https://example.test','_blank','noopener noreferrer']);
 assert.ok(!words(box).includes('Port\nHello'));assert.equal(nodes.filter(n=>n.className==='nd-label').length,1);
 const failed=createBrowserAboutBox(dom(),Error('HTTP 404')),alert=all(failed).find(n=>n.attributes.role==='alert');assert.match(alert.textContent,/could not be loaded \(HTTP 404\)/);
});
