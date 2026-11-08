import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserApplicationMenuPlatform} from '../web/browser-application-menu-platform.js';
import {validateBrowserHelpMenu} from '../web/browser-help-content.js';

function target(){const listeners=new Map();return{listeners,addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},removeEventListener(type,fn){listeners.get(type)?.delete(fn);},fire(type,event={}){for(const fn of [...listeners.get(type)??[]])fn(event);}};}
function fixture(nativeMenuLoop=false,configuration={}){
 const doc={...target(),defaultView:target()};
 doc.createElement=tag=>({...target(),tag,ownerDocument:doc,style:{},dataset:{},children:[],disabled:false,offsetLeft:0,setAttribute(){},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);},replaceWith(other){const p=this.parentElement;other.parentElement=p;p.children[p.children.indexOf(this)]=other;},contains(node){return node===this||this.children.some(c=>c.contains(node));},querySelector(){return null;},focus(){doc.fire('focusin',{target:this});}});
 const root=doc.createElement('div');root.parentElement={clientHeight:500};
 const menu={},help={},options={},file={},sub={},hwnd={},sent=[],rows=new Map([[menu,[{text:'Help',children:help,flags:0},{text:'Options',children:options,flags:0},{text:'File',children:file,flags:0}]],[file,[{text:'Exit',id:9,flags:0}]],[help,[{text:'About...',id:1,flags:0}]],[options,[{text:'Nested',children:sub,flags:0}]],[sub,[{text:'Setting',id:2,flags:0}]]]);
 const platform=createBrowserApplicationMenuPlatform({menuItems:h=>rows.get(h)},{...configuration,sendMessage:(...args)=>sent.push(args)}),binding=platform.attachMenu(menu,root,hwnd,{nativeMenuLoop});
 const panel=()=>root.children.find(e=>e.tag==='div'),open=()=>{root.children[0].fire('click');return panel();};
 return{doc,root,sent,binding,open,panel};
}
for(const native of [false,true])test(`outside pointer closes the ${native?'native-loop':'application'} menu without dispatching a command`,()=>{
 const f=fixture(native);f.open();f.doc.fire('pointerdown',{target:{}});assert.equal(f.panel(),undefined);assert.ok(!f.sent.some(([,m])=>m===0x111));assert.equal(f.sent.filter(([,m])=>m===0x212).length,Number(native));f.doc.fire('focusin',{target:{}});assert.equal(f.sent.filter(([,m])=>m===0x212).length,Number(native));
});
test('clicking empty menubar space dismisses menus but nested rows and top-level switching remain usable',()=>{
 const f=fixture();f.open();f.doc.fire('pointerdown',{target:f.root});assert.equal(f.panel(),undefined);
 f.open();const options=f.root.children[1];f.doc.fire('pointerdown',{target:options});assert.ok(f.panel());options.fire('click');const nested=f.panel().children[0];f.doc.fire('pointerdown',{target:nested});nested.fire('click');const leaf=f.panel().children[0].children[0];f.doc.fire('pointerdown',{target:leaf});assert.ok(f.panel());leaf.fire('click');assert.equal(f.panel(),undefined);assert.equal(f.sent.filter(([,m])=>m===0x111).length,1);assert.equal(f.sent.at(-1)[2],2);
});
test('outside focus and browser blur dismiss menus; disposal releases every listener',()=>{
 const f=fixture();f.open();f.doc.fire('focusin',{target:{}});assert.equal(f.panel(),undefined);f.open();f.doc.defaultView.fire('blur');assert.equal(f.panel(),undefined);f.open();f.binding.dispose();assert.equal(f.panel(),undefined);for(const listeners of[f.doc.listeners,f.doc.defaultView.listeners])for(const handlers of listeners.values())assert.equal(handlers.size,0);
});

test('Sound, Debug, Cheat and Hosts panels use page callbacks, close the menu, and honor deployment restrictions',()=>{
 for(const [kind,id] of [['sound',61200],['debug',61201],['cheat',61202],['hosts',61204]]){
  let calls=0;const setup=config=>{const f=fixture(false,{uiConfiguration:config,optionsPanels:{[kind]:()=>calls++}});f.root.children[1].fire('click');return[f,f.panel()?.children.find(n=>n.dataset.portCommand===kind+'-options')];};
  const [f,row]=setup({});assert.ok(row);row.fire('click');assert.equal(calls,1);assert.equal(f.panel(),undefined);assert.ok(!f.sent.some(([,message])=>message===0x111));
  for(const key of ['menu.options.'+kind+'_options','command.'+id]){
   assert.equal(setup({hidden:[key]})[1],undefined);const disabled=setup({disabled:[key]})[1];assert.equal(disabled.disabled,true);disabled.fire('click');assert.equal(calls,1);
  }
 }
});

test('file-backed Help menu retains stable policy keys when labels change, runs page rows as their native action and routes links separately',()=>{
 const menu=validateBrowserHelpMenu({version:1,items:[{key:'help',label:'Edited guide',command:20020,page:'help.md'},{key:'site',label:'Project site',command:61302,url:'https://example.test'},{separator:true},{key:'about_area',label:'Room information',command:20025,nativeCommand:20025}]});let requests=[];
 const setup=config=>fixture(false,{helpMenu:menu,uiConfiguration:config,onHelpMenuRequest:item=>requests.push(item)});
 const f=setup({});f.open();let rows=f.panel().children;assert.deepEqual(rows.filter(n=>n.tag==='button').map(n=>n.textContent),['Edited guide','Project site','Room information']);
 rows[0].fire('click');assert.deepEqual(f.sent.at(-1).slice(1),[0x111,20020,0]);assert.equal(f.panel(),undefined);assert.deepEqual(requests,[]); //the Help page is a topic of the original help window
 f.open();f.panel().children[1].fire('click');assert.deepEqual(requests,[menu.items[1]]);assert.equal(f.sent.filter(([,m])=>m===0x111).length,1);
 f.open();f.panel().children.at(-1).fire('click');assert.deepEqual(f.sent.at(-1).slice(1),[0x111,20025,0]);
 const hidden=setup({hidden:['menu.help.help']});hidden.open();assert.ok(!hidden.panel().children.some(n=>n.textContent==='Edited guide'));
 const disabled=setup({disabled:['command.20025']});disabled.open();const row=disabled.panel().children.at(-1);assert.equal(row.disabled,true);row.fire('click');assert.ok(!disabled.sent.some(([,m])=>m===0x111));
});

test('About Host follows the current room and policy without dispatching native commands',()=>{
 const helpMenu=validateBrowserHelpMenu({version:1,items:[{key:'about_host',label:'About Host...',command:61310,action:'about-host'}]});
 let present=false,opened=0;const aboutHost={available:()=>present,open:()=>opened++};
 const f=fixture(false,{helpMenu,aboutHost});f.open();assert.equal(f.panel().children.length,0);
 present=true;f.open();const row=f.panel().children[0];assert.equal(row.textContent,'About Host...');row.fire('click');assert.equal(opened,1);assert.equal(f.panel(),undefined);assert.ok(!f.sent.some(([,m])=>m===0x111));
 f.open();present=false;f.panel().children[0].fire('click');assert.equal(opened,1);
 present=true;for(const key of ['menu.help.about_host','command.61310']){const hidden=fixture(false,{helpMenu,aboutHost,uiConfiguration:{hidden:[key]}});hidden.open();assert.equal(hidden.panel().children.length,0);const disabled=fixture(false,{helpMenu,aboutHost,uiConfiguration:{disabled:[key]}});disabled.open();assert.equal(disabled.panel().children[0].disabled,true);disabled.panel().children[0].fire('click');assert.equal(opened,1);}
});

test('File backup and restore close the menu, use page callbacks and retain legacy deployment restrictions',()=>{
 for(const [kind,id,key,alias] of [['backup',61400,'menu.file.back_up','toolbar.back_up'],['restore',61401,'menu.file.restore','toolbar.restore']]){
  let calls=0;const setup=config=>{const f=fixture(true,{uiConfiguration:config,playerFiles:action=>{assert.equal(action,kind);calls++;}});f.root.children.find(n=>n.textContent==='File')?.fire('click');return[f,f.panel()?.children.find(n=>n.dataset.portCommand===kind)];};
  const[f,row]=setup({});assert.ok(row);row.fire('click');assert.equal(calls,1);assert.equal(f.panel(),undefined);assert.equal(f.sent.filter(([,m])=>m===0x212).length,1);assert.ok(!f.sent.some(([,m])=>m===0x111));
  for(const restriction of ['menu.file',key,alias,'command.'+id]){const[hidden,hiddenRow]=setup({hidden:[restriction]});assert.equal(hiddenRow,undefined);hidden.binding.dispose();const[disabled,disabledRow]=setup({disabled:[restriction]});if(disabledRow){assert.equal(disabledRow.disabled,true);disabledRow.fire('click');}assert.equal(calls,1);disabled.binding.dispose();}
 }
});

test('Options has only its own rows: the port Frame Rate submenu is gone (Presentation FPS is in General Options)',async()=>{
 const menuModule=await import('../web/browser-application-menu-platform.js');assert.equal(menuModule.BROWSER_FRAME_RATE_COMMANDS,undefined);
 const frameRate={fps:60,set:()=>assert.fail('the menu must not change the frame rate'),subscribe(){}};
 const f=fixture(false,{frameRate});f.root.children[1].fire('click');const rows=f.panel().children;
 assert.deepEqual(rows.map(n=>[n.tag,n.textContent]),[['button','Nested']]);assert.ok(!rows.some(n=>n.dataset.uiControl==='menu.options.frame_rate'||n.dataset.portCommand==='frame-rate'));
});
