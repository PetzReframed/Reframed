import test from 'node:test';import assert from 'node:assert/strict';import {createBrowserNativePopupPlatform} from '../../web/petz/browser-native-popup-platform.js';import {TEST_PETS} from './test-pets.js';
import {takeToyPaint} from '../../web/petz/native-toy-color-menu.js';
// A pet's row in the popup is labelled with its name: the test male cat's.
const NAME=TEST_PETS.maleCat.name;
function fixture(options={}){class Element{constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.events={};}get offsetWidth(){return this.tag==='span'?6*(this.text??'').length:Math.min(180,parseFloat(this.style.maxWidth)||Infinity);}get offsetHeight(){return Math.min(8+this.children.length*28,parseFloat(this.style.maxHeight)||Infinity);}setAttribute(){}appendChild(x){this.children.push(x);x.parent=this;}remove(){this.parent.children=this.parent.children.filter(x=>x!==this);}addEventListener(n,f){this.events[n]=f;}removeEventListener(n){delete this.events[n];}contains(x){return x===this||this.children.includes(x);}querySelector(){return this.children.find(x=>x.tag==='button'&&!x.disabled);}focus(){this.focused=true;}get textContent(){return this.text??this.children.map(c=>c.textContent??'').join('');}set textContent(v){this.text=v;}getBoundingClientRect(){return{width:6*(this.text??'').length};}}
 const doc=new Element('document');doc.createElement=t=>new Element(t);const container=new Element('container');container.ownerDocument=doc;container.clientWidth=1024;container.clientHeight=768;const shell={flag554:1},world={getShlGlobals:()=>shell,global6587ec:1,global6587ed:1,capture:{},getCapture(){return this.capture;},releaseCapture(){this.capture=null;}},events=[],rows=[{id:3004,text:NAME,type:0,state:0,children:null},{id:3005,text:'Disabled',type:0,state:3,children:null}],api=createBrowserNativePopupPlatform(world,{container,resources:{menuItems:()=>rows},sendMessage:(...a)=>{assert.equal(container.children.length,0);assert.equal(shell.flag554,0);assert.equal(world.capture,null);events.push(a);},...options});return{api,container,doc,world,events,rows};}
test('actual menu command identity survives DOM selection and cleanup precedes synchronous dispatch',()=>{const f=fixture();f.api.hostServices.showNativeBrowserPopup407cc0({},'menu',0,12,24,0,'window',0);const p=f.container.children[0];assert.equal(p.style.position,'absolute');assert.equal(p.style.visibility,'visible','shown only once laid out');assert.equal(p.style.left,'12px');assert.equal(f.world.capture,null);assert.equal(p.children[0].textContent,NAME);assert.equal(p.children[1].disabled,true);p.children[1].events.click();assert.equal(f.events.length,0);p.children[0].events.click();assert.deepEqual(f.events,[['window',0x111,3004,0]]);assert.equal(f.world.global6587ec,0);assert.equal(f.api.diagnostics().open,false);});
// WinMenu::EndMenu 407ee0 ends with its SendMessageA and returns: the owner's final-message path receives it.
test('EndMenu final WM_COMMAND and cancellation go to the final-message owner after cleanup',()=>{for(const cancel of [false,true]){const finals=[];let f;f=fixture({sendFinalMessage:(...a)=>{assert.equal(f.container.children.length,0);assert.equal(f.world.getShlGlobals().flag554,0);assert.equal(f.world.capture,null);assert.equal(f.api.diagnostics().open,false);finals.push(a);return 0;}});f.api.hostServices.showNativeBrowserPopup407cc0({},'menu',0,0,0,0,'dialog',0);if(cancel)f.api.cancel();else f.container.children[0].children[0].events.click();assert.deepEqual(finals,[cancel?['dialog',0x861,0x84a50000,0]:['dialog',0x111,3004,0]]);assert.deepEqual(f.events,[]);}});
test('Escape and outside cancellation send original custom cancellation once',()=>{for(const outside of [false,true]){const f=fixture();f.api.hostServices.showNativeBrowserPopup407cc0({},'menu',0,0,0,0,'window',0);if(outside)f.doc.events.pointerdown({target:{}});else{let stopped=0;f.doc.events.keydown({key:'Escape',preventDefault(){},stopPropagation(){stopped++;}});assert.equal(stopped,1);}f.api.cancel();assert.deepEqual(f.events,[['window',0x861,0x84a50000,0]]);assert.deepEqual(f.doc.events,{});}});
test('Case checkboxes fit the viewport and handle keys, clicks and dismissal without native commands',()=>{
 const f=trackFixture(),chosen=[];
 function open(){
  f.api.checks(1010,764,[false,true].map((checked,i)=>({key:String(i),text:'Option '+i,checked,toggle:()=>chosen.push(i)})));
  return f.container.children[0];
 }
 const key=key=>f.doc.events.keydown({key,preventDefault(){},stopPropagation(){}});
 const p=open();
 assert.ok(parseFloat(p.style.left)+p.offsetWidth<=1024&&parseFloat(p.style.top)+p.offsetHeight<=768);
 assert.deepEqual(p.children.map(b=>[b.role,b['aria-checked']]),[['menuitemcheckbox','false'],['menuitemcheckbox','true']]);
 p.children[1].events.click();
 assert.equal(f.api.diagnostics().open,false);
 open();key('ArrowDown');key('Enter');
 open();key('Escape');
 open();f.doc.events.pointerdown({target:{}});
 assert.deepEqual(chosen,[1,0]);
 assert.deepEqual(f.sent,[]);
 assert.deepEqual(f.posted,[]);
 assert.equal(f.container.children.length,0);
});

function trackFixture({rows:gotoRows=null,uiConfiguration={},goto=false}={}){class Element{constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.events={};}get offsetWidth(){return Math.min(180,parseFloat(this.style.maxWidth)||Infinity);}get offsetHeight(){return Math.min(8+this.children.length*28,parseFloat(this.style.maxHeight)||Infinity);}setAttribute(n,v){this[n]=v;}appendChild(x){this.children.push(x);x.parent=this;}remove(){this.parent.children=this.parent.children.filter(x=>x!==this);}replaceWith(x){const c=this.parent.children;c[c.indexOf(this)]=x;x.parent=this.parent;}addEventListener(n,f){this.events[n]=f;}removeEventListener(n){delete this.events[n];}contains(x){return x===this||this.children.some(c=>c.contains?.(x));}querySelector(){return null;}focus(){}get textContent(){return this.text??this.children.map(c=>c.textContent??'').join('');}set textContent(v){this.text=v;}getBoundingClientRect(){return{width:6*(this.text??'').length};}}
 const doc=new Element('document');doc.createElement=t=>new Element(t);const container=new Element('container');container.ownerDocument=doc;container.clientWidth=1024;container.clientHeight=768;const shell={flag554:1,field540:'window'},sent=[],posted=[],child=[{id:0x4e94,text:'No custom scenes',type:0,state:3,children:null}];
 const rows=[{id:11000,text:'Adoption Center',type:0x100,state:3,children:null},{id:0x2afc,text:'',type:0x800,state:0,children:null},{id:0x2b5d,text:'Family Room',type:0x100,state:0,children:null},{id:0x2b00,text:'Custom Scenes',type:0x100,state:0,children:'custom'}];
 const world={getShlGlobals:()=>shell,postMessageA:(...a)=>posted.push(a),global658868:goto?{field5c:'goto'}:undefined},api=createBrowserNativePopupPlatform(world,{container,uiConfiguration:{desktopScene:true,...uiConfiguration},resources:{menuItems:m=>m==='custom'?child:gotoRows??rows},sendMessage:(...a)=>{sent.push(a);if(a[1]===0x11f&&a[3]===0)shell.flag554=0;}});return{api,container,doc,shell,sent,posted};}
test('TrackPopupMenu presents rows and submenus, closes with WM_MENUSELECT and posts the chosen command',()=>{const f=trackFixture();assert.equal(f.api.hostServices.trackPopupMenu('goto',0,30,40,0,'window',0),1);assert.deepEqual(f.sent,[['window',0x117,'goto',0]]);const p=f.container.children[0];assert.equal(p.dataset.nativeTrackPopup,'true');assert.equal(p.style.left,'30px');assert.deepEqual(p.children.map(c=>c.tag==='hr'?'-':[c.textContent,c.disabled,c.dataset.commandId??null]),[['Adoption Center',true,'11000'],'-',['Family Room',false,String(0x2b5d)],['Custom Scenes',false,null]]);assert.equal(f.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0),0);
 p.children[3].events.click();assert.deepEqual(f.sent.at(-1),['window',0x117,'custom',3]);const sub=f.container.children[1];assert.equal(sub.dataset.nativeSubmenuPanel,'true');assert.equal(sub.children[0].textContent,'No custom scenes');assert.equal(sub.children[0].disabled,true);
 p.children[0].events.click();assert.equal(f.api.diagnostics().open,true);assert.equal(f.posted.length,0);
 p.children[2].events.click();assert.equal(f.api.diagnostics().open,false);assert.equal(f.container.children.length,0);assert.deepEqual(f.sent.at(-1),['window',0x11f,0xffff0000,0]);assert.equal(f.shell.flag554,0);assert.deepEqual(f.posted,[['window',0x111,0x2b5d,0]]);});
test('TrackPopupMenu cancellation closes the menu without a command',()=>{for(const outside of [false,true]){const f=trackFixture();f.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);if(outside)f.doc.events.pointerdown({target:{}});else{let stopped=0;f.doc.events.keydown({key:'Escape',preventDefault(){},stopPropagation(){stopped++;}});assert.equal(stopped,1);}f.api.cancel();assert.deepEqual(f.sent,[['window',0x117,'goto',0],['window',0x11f,0xffff0000,0]]);assert.equal(f.posted.length,0);assert.equal(f.shell.flag554,0);assert.throws(()=>f.api.hostServices.trackPopupMenu('goto',1,0,0,0,'window',0),/recovered flags/);}});
test('native closing guard prevents a capture callback from closing or opening the popup twice',()=>{const f=fixture(),show=()=>f.api.hostServices.showNativeBrowserPopup407cc0({},'menu',0,0,0,0,'window',0);show();f.world.capture={};f.world.releaseCapture=()=>{f.api.cancel();assert.equal(show(),1);f.world.capture=null;};f.container.children[0].children[0].events.click();assert.deepEqual(f.events,[['window',0x111,3004,0]]);assert.equal(f.api.diagnostics().open,false);});

// Layout metrics are supplied by this DOM double; production browser coverage checks real row/scroll geometry.
test('thirty breed rows fit the game desktop and keep final command identity when the menu scrolls',()=>{
 const f=fixture();f.rows.splice(0,f.rows.length,...Array.from({length:30},(_,i)=>({id:3000+i,text:`Breed ${i}`,state:0,type:0,children:null})));
 f.api.hostServices.showNativeBrowserPopup407cc0({},'breeds',0,980,510,0,'window',0);const p=f.container.children[0];
 // 407cc0 frame 4 px each side; 406b00 rows are SM_CXMENUCHECK+10+text by SM_CYMENU (19); MeasureMenu
 // 407fd0 moves the window left and up until it ends at the desktop's right and bottom edges.
 assert.equal(p.style.boxSizing,'content-box');assert.deepEqual([p.style.borderWidth,p.style.padding],['1px','3px']);assert.equal(p.style.maxHeight,'760px');assert.equal(p.style.maxWidth,'1016px');assert.equal(p.style.overflowY,'auto');
 assert.equal(p.style.width,`${13+10+6*'Breed 29'.length}px`);assert.ok(p.children.every(row=>row.style.height==='19px'));
 assert.equal(p.style.left,`${1024-(71+8)}px`);assert.equal(p.style.top,`${768-(30*19+8)}px`);assert.equal(p.children.length,30);
 p.children.at(-1).events.click();assert.deepEqual(f.events,[['window',0x111,3029,0]]);assert.deepEqual(f.doc.events,{});
});
test('negative coordinates and a container narrower than the menu minimum remain bounded',()=>{
 const f=fixture();f.container.clientWidth=120;f.container.clientHeight=100;
 f.api.hostServices.showNativeBrowserPopup407cc0({},'menu',0,-20,-10,0,'window',0);const p=f.container.children[0];
 // 407fd0 clamps x to 0 and y to -(frame height/2), so the top frame may leave the desktop.
 assert.equal(p.style.maxWidth,'112px');assert.equal(p.style.maxHeight,'92px');assert.equal(p.style.left,'0px');assert.equal(p.style.top,'-4px');f.api.cancel();
 assert.deepEqual(f.events,[['window',0x861,0x84a50000,0]]);
});

test('Paint popup displays all eighteen ten-shade BGR bands and selects the exact command',()=>{
 const f=fixture();f.world.global662cd8=Uint8Array.from({length:1024},(_,i)=>i%251);
 f.rows.splice(0,f.rows.length,...Array.from({length:18},(_,i)=>({id:100+i,text:`Colour ${i+1}`,type:0x100,state:0,children:null,paintColor:i})));
 f.api.hostServices.showNativeBrowserPopup407cc0({},'paint',0,980,710,0,'window',0);const panel=f.container.children[0];assert.equal(panel.children.length,19);
 assert.equal(panel.children[18].textContent,'Custom Color...');assert.equal(panel.children[18].dataset.commandId,undefined);
 assert.equal(panel.dataset.nativePaintMenu,'true');
 for(let i=0;i<18;i++){const button=panel.children[i],swatch=button.children[0],palette=f.world.global662cd8,at=(i*10+10)*4;assert.equal(button.textContent,`Colour ${i+1}`);assert.equal(button.dataset.paintColor,String(i));assert.equal((swatch.style.background.match(/rgb\(/g)||[]).length,10);assert.ok(swatch.style.background.includes(`rgb(${palette[at+2]}, ${palette[at+1]}, ${palette[at]}) 0% 10%`));assert.ok(swatch.style.background.endsWith('90% 100%)'));}
 panel.children[17].events.click();assert.deepEqual(f.events,[['window',0x111,117,0]]);assert.equal(f.api.diagnostics().open,false);
});

function customPaint(keyboard,track=false){
 const messages=[],f=fixture(track?{sendMessage:(...args)=>{messages.push(args);}}:{}),{doc,world,container}=f;
 const target={execution:{field3c7c:7}},shell=world.getShlGlobals();
 shell.field540='window';world.postMessageA=(...args)=>f.events.push(args);
 shell.field510=target;
 world.global662cd8=new Uint8Array(1024);
 world.global662cd8.set([0x56,0x34,0x12],82*4);
 world.global662cd8.set([0xfa,0xee,0x11],138*4);
 f.rows.splice(0,f.rows.length,...Array.from({length:18},(_,paintColor)=>({id:100+paintColor,text:'Paint',type:0x100,state:0,paintColor})));
 if(track)f.api.hostServices.trackPopupMenu('paint',0,30,40,0,'window',0);
 else f.api.hostServices.showNativeBrowserPopup407cc0({},'paint',0,30,40,0,'window',0);
 assert.equal(container.children[0].children.at(-1).dataset.commandId,undefined);
 const elements=[],create=doc.createElement;
 doc.defaultView={CSSStyleSheet:class{replaceSync(){}}};doc.adoptedStyleSheets=[];
 container.append=node=>container.appendChild(node);
 doc.createElement=tag=>{
  const node=create(tag);elements.push(node);
  node.style.setProperty=()=>{};
  return Object.assign(node,{ownerDocument:doc,childNodes:node.children,classList:{add(){}},
   append(...children){for(const child of children){if(child.parent)child.remove();node.appendChild(child);}},
   setCustomValidity(){},select(){},showModal(){node.open=true;},close(){if(node.open){node.open=false;node.events.close();}},
  });
 };
 if(keyboard)for(const key of['ArrowUp','Enter'])doc.events.keydown({key,preventDefault(){},stopPropagation(){}});
 else container.children[0].children.at(-1).events.click();
 const dialog=container.children[0],hex=elements.find(e=>e.tag==='input'),codes=()=>elements.filter(e=>e.tag==='code').map(e=>e.textContent);
 assert.equal(dialog.open,true);assert.equal(hex.value,'123456');assert.deepEqual(doc.events,{});
 assert.equal(f.api.diagnostics().open,true);assert.equal(shell.flag554,1);
 const wheel=elements.find(e=>e.className==='case-color-wheel');
 wheel.getBoundingClientRect=()=>({left:0,top:0,width:140,height:140});
 wheel.setPointerCapture=()=>{throw Object.assign(Error('Pointer released'),{name:'NotFoundError'});};
 wheel.events.pointerdown({button:0,isPrimary:true,pointerId:1,clientX:70,clientY:70});
 assert.equal(hex.value,'565656');
 elements.find(e=>e.textContent==='Reset').events.click();assert.equal(hex.value,'123456');
 hex.value='#12eeff';hex.events.input();
 assert.deepEqual(codes(),['#12EEFF','#11EEFA']);assert.deepEqual(f.events,[]);
 return {...f,target,shell,dialog,elements,messages,submit:()=>elements.find(e=>e.tag==='form').events.submit({preventDefault(){}})};
}

test('custom paint previews the nearest classic shade and commits exact RGB through one original command',async()=>{
 const f=customPaint(true,true);
 assert.equal(f.submit(),undefined,'the worker event callback returns synchronously');
 await Promise.resolve();
 assert.deepEqual(f.events,[['window',0x111,112,0]]);
 assert.deepEqual(f.messages,[['window',0x117,'paint',0],['window',0x11f,0xffff0000,0]]);
 assert.equal(takeToyPaint(f.target,112),0x112eeff);
 assert.equal(takeToyPaint(f.target,112),12);
 assert.equal(f.api.diagnostics().open,false);
});

test('custom paint cancellation and a changed target never apply a pending selection',async()=>{
 for(const how of['Cancel','caption','external','target']){
  const track=how!=='external',f=customPaint(false,track);
  if(how==='target'){f.shell.field510={};f.submit();await Promise.resolve();}
  else if(how==='external')f.api.cancel();
  else f.elements.find(e=>how==='caption'?e.className==='nd-close':e.textContent==='Cancel').events.click();
  f.api.cancel();
  assert.deepEqual(f.events,track?[]:[['window',0x861,0x84a50000,0]]);
  if(track)assert.deepEqual(f.messages,[['window',0x117,'paint',0],['window',0x11f,0xffff0000,0]]);
  assert.equal(takeToyPaint(f.target,112),12);assert.equal(takeToyPaint(f.shell.field510,112),12);
 }
});

// Go To as 408db0 builds it from menu resource 122 and the catalog Beach (here a travel scene), Family Room, Kitchen:
// home rows from row 2, after the first separator, and travel rows after the second.
const GOTO=[[11000,'Adoption Center'],[0x2afc,''],[0x2b5e,'Family Room'],[0x2b5f,'Kitchen'],[0x2afc,''],[0x2cef,'Beach'],[0x2afc,''],[11003,'Editor'],[0x2b00,'Custom Scenes','custom'],[0x2afc,''],[11019,'Desktop'],[0x2afc,''],[11020,'www.petz.com'],[11022,'Petz Publisher'],[0x2afc,''],[11021,'Exit']].map(([id,text,children=null])=>({id,text,type:text?0x100:0x800,state:id===11019?3:0,children}));
// The same menu from a catalog without travel scenes: the second and third separators stand in a row.
const GOTO_HOME_ONLY=GOTO.filter(row=>row.id!==0x2cef);
const gotoRows=f=>f.container.children[0].children.map(c=>c.tag==='hr'?'-':c.dataset.commandId??c.dataset.nativeSubmenu);
test('Go To omits Desktop on hosts without the desktop scene capability',()=>{
 const f=trackFixture({rows:GOTO,goto:true,uiConfiguration:{desktopScene:false}});
 f.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);
 assert.ok(!gotoRows(f).includes('11019'));
 assert.ok(gotoRows(f).includes('11020'));
});

test('Go To keeps every original row and separator without deployment restrictions',()=>{
 for(const uiConfiguration of [{},{hidden:['menu.web','command.20048']}]){const f=trackFixture({rows:GOTO,goto:true,uiConfiguration});assert.equal(f.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0),1);
  assert.deepEqual(gotoRows(f),['11000','-',String(0x2b5e),String(0x2b5f),'-',String(0x2cef),'-','11003','Custom Scenes','-','11019','-','11020','11022','-','11021']);}
});
test('Go To draws the two separators around an empty travel group as one line',()=>{
 const f=trackFixture({rows:GOTO_HOME_ONLY,goto:true});assert.equal(f.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0),1);
 assert.deepEqual(gotoRows(f),['11000','-',String(0x2b5e),String(0x2b5f),'-','11003','Custom Scenes','-','11019','-','11020','11022','-','11021']);
 const other=trackFixture({rows:GOTO_HOME_ONLY});other.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);assert.deepEqual(gotoRows(other).slice(3,7),[String(0x2b5f),'-','-','11003'],'other popups draw every separator');
});
test('desktop Go To hides both retired websites and keeps Exit beside a single separator',()=>{
 for(const desktopScene of [false,true]){
  const f=trackFixture({rows:GOTO,goto:true,uiConfiguration:{desktopBuild:true,desktopScene}});
  f.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);
  const rows=gotoRows(f);
  assert.ok(!rows.includes('11020')&&!rows.includes('11022'));
  assert.deepEqual(rows.slice(-3),[desktopScene?'11019':'Custom Scenes','-','11021']);
 }
});
test('both legacy Case Web rows are disabled by default and cannot post commands',()=>{
 const f=trackFixture({rows:GOTO,goto:true});
 f.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);
 for(const id of ['11020','11022']){
  const row=f.container.children[0].children.find(child=>child.dataset.commandId===id);
  assert.equal(row.disabled,true);
  row.events.click();
 }
 assert.deepEqual(f.posted,[]);
});
test('goto.www_petz_com and goto.petz_publisher hide the website rows and their orphaned separator only',()=>{
 for(const hidden of [['goto.www_petz_com','goto.petz_publisher'],['command.11020','command.11022']]){
  const f=trackFixture({rows:GOTO,goto:true,uiConfiguration:{hidden}});f.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);
  assert.deepEqual(gotoRows(f),['11000','-',String(0x2b5e),String(0x2b5f),'-',String(0x2cef),'-','11003','Custom Scenes','-','11019','-','11021']);
  const p=f.container.children[0];p.children.at(-1).events.click();assert.deepEqual(f.posted,[['window',0x111,11021,0]]);assert.equal(GOTO.length,16,'the native rows are unchanged');
 }
 const one=trackFixture({rows:GOTO,goto:true,uiConfiguration:{hidden:['goto.petz_publisher']}});one.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);assert.deepEqual(gotoRows(one).slice(-5),['11019','-','11020','-','11021']);
 const last=trackFixture({rows:GOTO,goto:true,uiConfiguration:{hidden:['goto.www_petz_com','goto.petz_publisher','goto.exit']}});last.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);assert.deepEqual(gotoRows(last).slice(-3),['Custom Scenes','-','11019']);
 const first=trackFixture({rows:GOTO,goto:true,uiConfiguration:{hidden:['goto.adoption_center','goto.family_room','goto.kitchen']}});first.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);assert.deepEqual(gotoRows(first).slice(0,3),[String(0x2cef),'-','11003']);
});
test('a disabled Go To row stays visible but cannot post its command; other popups ignore goto keys',()=>{
 const f=trackFixture({rows:GOTO,goto:true,uiConfiguration:{disabled:['goto.www_petz_com']}});f.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);const row=f.container.children[0].children.find(c=>c.dataset.commandId==='11020');
 assert.equal(row.disabled,true);row.events.click();assert.deepEqual(f.posted,[]);assert.equal(f.api.diagnostics().open,true);
 const other=trackFixture({rows:GOTO,uiConfiguration:{hidden:['goto']}});assert.equal(other.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0),1);assert.equal(gotoRows(other).length,16,'other popups keep every separator');
 const all=trackFixture({rows:GOTO,goto:true,uiConfiguration:{hidden:['goto']}});assert.equal(all.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0),0);assert.deepEqual(all.sent,[['window',0x117,'goto',0],['window',0x11f,0xffff0000,0]]);assert.equal(all.container.children.length,0);assert.equal(all.api.diagnostics().open,false);
});
test('Custom Scenes rows use their submenu path goto.custom_scenes',()=>{
 const f=trackFixture({rows:GOTO,goto:true,uiConfiguration:{hidden:['goto.custom_scenes.no_custom_scenes']}});f.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);const p=f.container.children[0],sub=p.children.find(c=>c.dataset.nativeSubmenu==='Custom Scenes');sub.events.click();
 const child=f.container.children[1];assert.equal(child.dataset.nativeSubmenuPanel,'true');assert.deepEqual(child.children,[]);
});
test('TrackPopupMenu sends WM_EXITMENULOOP to an owner dialog after the closing WM_MENUSELECT (TPM_RIGHTBUTTON)',()=>{const f=trackFixture();f.shell.field540='main';assert.equal(f.api.hostServices.trackPopupMenu('goto',2,30,40,0,'dialog',0),1);f.container.children[0].children[2].events.click();assert.deepEqual(f.sent.slice(-2),[['dialog',0x11f,0xffff0000,0],['dialog',0x212,1,0]]);assert.deepEqual(f.posted,[['dialog',0x111,0x2b5d,0]]);assert.throws(()=>f.api.hostServices.trackPopupMenu('goto',4,0,0,0,'dialog',0),/flags/);});
// Port presentation override: Fantasy Castle and Haunted Mansion (LoadInfo flags 0x1, home rows
// 0x2b5c+n from 408db0) are shown in the travel group in label order; the native rows are unchanged.
// The rows and ids are 408db0's for the installed catalog (tests/petz/native-goto-menu-order.test.mjs) up to Desktop,
// without the port's Playpen row.
const SCENES=[[11000,'Adoption Center'],[0x2afc,''],[0x2b5e,'Back Yard'],[0x2b5f,'Beach'],[0x2b60,'Family Room'],[0x2b61,'Fantasy Castle'],[0x2b62,'Haunted Mansion'],[0x2b63,'Kitchen'],[0x2b64,'Salon'],[0x2afc,''],[0x2cef,'Arabia'],[0x2cf0,'AsianTemple'],[0x2cf3,'Circus'],[0x2cf9,'Snow Scene'],[0x2cfa,'South Seas'],[0x2cfb,'Wild West'],[0x2afc,''],[11003,'Editor'],[0x2b00,'Custom Scenes','custom'],[0x2afc,''],[11019,'Desktop']].map(([id,text,children=null])=>({id,text,type:text?0x100:0x800,state:id===11019||id===0x2b61?3:0,children}));
const sceneRows=f=>f.container.children[0].children.map(c=>c.tag==='hr'?'-':c.textContent);
test('Go To shows Fantasy Castle and Haunted Mansion in the travel group with their native ids and states',()=>{
 const native=SCENES.map(r=>({...r}));const f=trackFixture({rows:native,goto:true});assert.equal(f.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0),1);
 assert.deepEqual(sceneRows(f),['Adoption Center','-','Back Yard','Beach','Family Room','Kitchen','Salon','-','Arabia','AsianTemple','Circus','Fantasy Castle','Haunted Mansion','Snow Scene','South Seas','Wild West','-','Editor','Custom Scenes','-','Desktop']);
 const p=f.container.children[0],row=t=>p.children.find(c=>c.textContent===t);
 assert.equal(row('Fantasy Castle').dataset.commandId,String(0x2b61));assert.equal(row('Fantasy Castle').disabled,true);assert.equal(row('Haunted Mansion').dataset.commandId,String(0x2b62));assert.equal(row('Haunted Mansion').disabled,false);
 assert.deepEqual(native,SCENES,'the native rows are unchanged');
 row('Custom Scenes').events.click();assert.deepEqual(f.sent.at(-1),['window',0x117,'custom',18],'WM_INITMENUPOPUP keeps the native submenu position');
 f.container.children[1].remove();row('Haunted Mansion').events.click();assert.deepEqual(f.posted,[['window',0x111,0x2b62,0]]);
});
test('Go To regrouping applies before deployment hiding',()=>{
 const view=hidden=>{const f=trackFixture({rows:SCENES,goto:true,uiConfiguration:{hidden}});f.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);return sceneRows(f);};
 assert.deepEqual(view(['goto.haunted_mansion']).slice(6,15),['Salon','-','Arabia','AsianTemple','Circus','Fantasy Castle','Snow Scene','South Seas','Wild West']);
 const travel=['goto.arabia','goto.asiantemple','goto.circus','goto.snow_scene','goto.south_seas','goto.wild_west'];
 assert.deepEqual(view(travel).slice(0,11),['Adoption Center','-','Back Yard','Beach','Family Room','Kitchen','Salon','-','Fantasy Castle','Haunted Mansion','-']);
 assert.deepEqual(view([...travel,'goto.fantasy_castle','command.11106']).slice(0,10),['Adoption Center','-','Back Yard','Beach','Family Room','Kitchen','Salon','-','Editor','Custom Scenes'],'an emptied travel group drops its separator');
 assert.deepEqual(view(['goto.adoption_center','goto.back_yard','goto.beach','goto.family_room','goto.kitchen','goto.salon']).slice(0,4),['Arabia','AsianTemple','Circus','Fantasy Castle'],'an emptied home group drops its separator');
 const other=trackFixture({rows:SCENES});other.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);assert.deepEqual(sceneRows(other).slice(5,7),['Fantasy Castle','Haunted Mansion'],'other popups keep the native order');
});
// The worker page can dispatch a key while the worker is still laying out the inserted
// (hidden) panel; Windows' menu loop reads such a queued Escape. The cancel listeners
// are on the document before the panel is in it, so the first Escape closes the menu.
test('Escape listener is registered before the popup panel is inserted',()=>{
 for(const track of [false,true]){const f=track?trackFixture():fixture(),insert=f.container.appendChild.bind(f.container);let ready=null;
  f.container.appendChild=x=>{ready??=[typeof f.doc.events.keydown,typeof f.doc.events.pointerdown];insert(x);};
  if(track)f.api.hostServices.trackPopupMenu('goto',0,0,0,0,'window',0);else f.api.hostServices.showNativeBrowserPopup407cc0({},'menu',0,0,0,0,'window',0);
  assert.deepEqual(ready,['function','function']);f.doc.events.keydown({key:'Escape',preventDefault(){},stopPropagation(){}});
  assert.equal(f.api.diagnostics().open,false);assert.equal(f.container.children.length,0);assert.deepEqual(f.doc.events,{});}
});

function adoptionPopup(){
 const f=fixture(),{world,rows,api,container,doc}=f;
 world.global66a598=['Alley Cat.cat','Calico.cat','Extra.cat','Calico.dog','Tabby.cat'].map(file=>({field202:'Resource\\'+file}));
 rows.splice(0,rows.length,...['Random','Alley Cat','Calico','Calico','Calico','Tabby'].map((text,i)=>({text,id:i?2999+i:0xef01,type:0,state:0,children:null})));
 api.hostServices.showNativeBrowserPopup407cc0({},'menu',0,980,20,0,'window',0);
 return {...f,panel:container.children[0],key:key=>doc.events.keydown({key,preventDefault(){},stopPropagation(){}})};
}
const labels=panel=>panel.children.map(b=>b.textContent);
test('Adoption keeps Random first in the menu and each available species, with separate commands',()=>{
 for(const [index,command] of [[0,0xef01],[1,0xef03],[2,0xef04]]){
  const f=adoptionPopup();
  assert.deepEqual(labels(f.panel),['Random','Catz','Dogz']);
  if(index){
   const heading=f.panel.children[index];
   assert.equal(heading.dataset.commandId,undefined);
   heading.events.pointerenter();
   assert.deepEqual(labels(f.container.children[1]),index===1?['Random','Alley Cat','Calico','Tabby']:['Random','Calico']);
   assert.equal(f.events.length,0);
  }
  f.container.children.at(-1).children[0].events.click();
  assert.deepEqual(f.events,[['window',0x111,command,0]]);
 }
});
test('Adoption opens variants inside a species and keeps breed file commands distinct',()=>{
 const f=adoptionPopup(),p=f.panel;
 p.children[1].events.pointerenter();
 const breeds=f.container.children[1];
 assert.ok(parseFloat(breeds.style.left)<parseFloat(p.style.left));
 assert.equal(breeds.children[1].style.height,'19px');
 breeds.children[1].events.pointerenter();
 const side=f.container.children[2];
 assert.deepEqual(labels(side),['Original','Mostly Flealess']);
 assert.equal(side.children[0].style.height,'18px');
 f.doc.events.pointerdown({target:side.children[1]});assert.equal(f.events.length,0);
 side.children[1].events.click();assert.deepEqual(f.events,[['window',0x111,0xef02,0]]);
 const g=adoptionPopup();g.panel.children[1].events.click();g.container.children[1].children[1].events.click();
 g.container.children[2].children[0].events.click();assert.deepEqual(g.events,[['window',0x111,3000,0]]);
 const h=adoptionPopup();h.panel.children[1].events.click();h.container.children[1].children[2].events.click();
 assert.deepEqual(labels(h.container.children[2]),['Calico.cat','Extra.cat']);
 h.container.children[2].children[1].events.click();assert.deepEqual(h.events,[['window',0x111,3002,0]]);
 const single=adoptionPopup();single.panel.children[2].events.click();single.container.children[1].children[1].events.click();
 assert.deepEqual(single.events,[['window',0x111,3003,0]]);
});
test('Adoption keyboard navigation returns one level at a time and selects the highlighted leaf',()=>{
 const f=adoptionPopup();
 for(const key of ['ArrowDown','ArrowDown','ArrowRight','ArrowDown','ArrowRight','Escape'])f.key(key);
 assert.equal(f.container.children.length,2);assert.equal(f.events.length,0);
 f.key('ArrowLeft');assert.equal(f.container.children.length,1);
 for(const key of ['Enter','ArrowDown','Enter','ArrowDown','Enter'])f.key(key);
 assert.deepEqual(f.events,[['window',0x111,0xef02,0]]);
 const g=adoptionPopup();g.panel.children[1].events.pointerenter();g.container.children[1].children[1].events.pointerenter();
 g.panel.children[2].events.pointerenter();
 assert.equal(g.container.children.length,2);assert.deepEqual(labels(g.container.children[1]),['Random','Calico']);
 g.doc.events.pointerdown({target:{}});
 assert.deepEqual(g.events,[['window',0x861,0x84a50000,0]]);
});
