import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserCaseOptions,createNativeCaseSearch,createBrowserCaseSearch,createBrowserCaseMenuToggle} from '../../web/petz/browser-case-search.js';

test('the menu button follows the large and medium Case, hides on the small Case and returns on expansion',()=>{
 const element=()=>({dataset:{},style:{},children:[],appendChild(child){this.children.push(child);}});
 const host=element(),button=element(),records=[];
 host.ownerDocument={createElement:element};
 const gear=createBrowserCaseMenuToggle({},{client:()=>host,button:()=>button,overlay:record=>records.push(record)});
 const s={field3c24:{},field3c60:2,field3df0:263,field140:90,field144:70,field148:290,field14c:270},actor={execution:s};
 gear.input();gear.drawn(actor);gear.endUpdate();
 assert.deepEqual(host.children,[]);
 s.field3c60=1;gear.input();
 gear.drawn(actor);gear.endUpdate();
 assert.deepEqual(host.children[0].children,[button]);
 assert.deepEqual([records.at(-1).x,records.at(-1).y,records.at(-1).actor],[267,238,actor]);
 s.field3c60=0;s.field140=135;s.field148=235;s.field14c=152;
 gear.input();gear.drawn(actor);gear.endUpdate();
 assert.deepEqual([records.at(-1).x,records.at(-1).y,records.at(-1).actor],[211,120,actor]);
 s.field3c60=2;
 gear.input();gear.drawn(actor);gear.endUpdate();
 assert.equal(records.at(-1).hidden,true);
 s.field3c60=0;
 gear.input();gear.drawn(actor);gear.endUpdate();
 assert.deepEqual([records.at(-1).hidden,records.at(-1).x,records.at(-1).y],[false,211,120]);
 gear.endUpdate();
 assert.equal(records.at(-1).hidden,true);
 assert.equal(records.at(-1).actor,null);
 gear.drawn(actor);gear.close();
 assert.equal(records.at(-1).hidden,true);
 assert.equal(host.children.length,1);
});

test('Case options hide and restore each button, clear the search and remember the choices',()=>{
 const saved=new Map(),controls=[],alternate=new Map(),element=()=>({style:{},dataset:{},setAttribute(){},appendChild(){},addEventListener(){},focus(){}});
 const host=element(),toggle=element(),world={nativeCaseControls:{add:control=>controls.push(control)}};
 host.ownerDocument={createElement:element};
 let rows,redraws=0;
 const options={storage:{getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)},i18n:{t:key=>key},show:items=>{rows=items;},alternatePress:(el,fn)=>alternate.set(el,fn)};
 const setup=()=>world.nativeCaseOptions=createBrowserCaseOptions(world,options);
 const ui={client:()=>host,button:()=>toggle,overlay(){},i18n:options.i18n};
 setup();
 const search=createBrowserCaseSearch(world,ui),menu=world.nativeCaseMenuToggle=createBrowserCaseMenuToggle(world,ui);
 const actor={execution:{field3c24:{},field3c60:1,field3de8:100,field3dec:200,field3df0:300,field140:90,field144:150,field148:332,field14c:400}};
 function frame(){
  world.nativeCaseOptions.input(()=>redraws++);search.input(actor,()=>{});menu.input();search.drawn(actor);menu.drawn(actor);
  return controls.map(c=>c.area(actor)!==null);
 }
 assert.deepEqual(frame(),[true,true]);
 search.setText('ball');
 alternate.get([...alternate.keys()].find(el=>el.dataset.caseSearchButton))();
 assert.deepEqual(rows.map(r=>[r.key,r.checked]),[['search',false],['menu',false]]);
 rows[0].toggle();
 assert.deepEqual(frame(),[false,true]);
 assert.equal(search.text(),'');
 alternate.get(toggle)();
 rows[1].toggle();
 assert.deepEqual(frame(),[false,false]);
 assert.equal(redraws,2);
 setup().open();
 assert.deepEqual(rows.map(r=>r.checked),[true,true]);
 rows[0].toggle();
 assert.deepEqual(frame(),[true,false]);
 world.nativeCaseOptions.open();
 rows[1].toggle();
 assert.deepEqual(frame(),[true,true]);
 assert.equal(redraws,4);
});

test('Case options cannot restore a deployment-disabled search and still work without storage',()=>{
 let rows;
 const world={};
 world.nativeCaseSearch=createNativeCaseSearch(world);
 const options=createBrowserCaseOptions(world,{uiConfiguration:{disabled:['case.search']},i18n:{t:key=>key},show:items=>{rows=items;}});
 options.open();
 assert.deepEqual(rows.map(r=>r.key),['menu']);
 rows[0].toggle();
 options.open();
 assert.equal(rows[0].checked,true);
});

// case.search disabled behaves as hidden: no button, no field, no search view.
test('a hidden or disabled case.search creates no Case search', ()=>{
 const client=()=>{throw Error('no element is built before the Case opens');};
 for(const uiConfiguration of [{hidden:['case.search']},{disabled:['case.search']},{disabled:['case']}]){const world={};
  assert.equal(createBrowserCaseSearch(world,{uiConfiguration,client}),null,JSON.stringify(uiConfiguration));assert.equal(world.nativeCaseSearch,undefined);}
 const world={},search=createBrowserCaseSearch(world,{uiConfiguration:{},client});assert.equal(world.nativeCaseSearch,search);assert.equal(typeof search.view,'function');
});

// The search exists only while an open Case runs input. A world update
// with no Case input (the Case is gone) or a scene change closes it; Case drawing places it.
test('Case search closes when no open Case ran input in a world update, and follows the drawn Case',()=>{
 const calls=[],search=createNativeCaseSearch({},{show:()=>calls.push('show'),hide:()=>calls.push('hide'),place:(...a)=>calls.push(a.slice(0,5))});
 const s={field3c60:1,field3de8:100,field3dec:200,field3df0:300,field144:150,field14c:400},actor={execution:s},live=()=>{};
 search.drawn(actor);assert.deepEqual(calls,[],'a closed search is not placed');
 search.input(actor,live);search.drawn(actor);search.drawn(actor);search.endUpdate();
 assert.deepEqual(calls,['show',[100,200,300,150,400]],'placed once per change');
 s.field3de8+=7;s.field144-=2;search.drawn(actor);assert.deepEqual(calls.at(-1),[107,200,300,148,400]);
 search.setText('ball');search.endUpdate();assert.equal(calls.at(-1),'hide','an update without Case input closes it');
 search.endUpdate();assert.equal(calls.filter(c=>c==='hide').length,1);
 search.input(actor,live);search.drawn(actor);assert.deepEqual(calls.slice(-2),['show',[107,200,300,148,400]],'an open Case shows it again');
 assert.equal(search.text(),'','text typed before it closed is dropped');
 search.close();search.close();assert.equal(calls.filter(c=>c==='hide').length,2,'a scene change closes it once');
});
// The size buttons (Case phases, buttons 5 and 6) change +3c60 after the search's input ran in that update.
test('a Case drawn smaller in the update that pressed its size button closes the search with that drawing',()=>{
 for(const smaller of[0,2]){
  const calls=[],search=createNativeCaseSearch({},{show:()=>calls.push('show'),hide:()=>calls.push('hide'),place:(...a)=>calls.push(a.slice(0,5))});
  const s={field3c60:1,field3de8:100,field3dec:200,field3df0:300,field144:150,field14c:400},actor={execution:s},live=()=>{};
  search.input(actor,live);search.drawn(actor);search.endUpdate();
  // Next update: input still sees the open Case, then the button makes it smaller and it is drawn.
  search.input(actor,live);s.field3c60=smaller;s.field3de8=40;search.drawn(actor);
  assert.deepEqual(calls,['show',[100,200,300,150,400],'hide'],'hidden with the smaller drawing, never placed on it');assert.equal(search.text(),'');assert.equal(search.view(actor),null);
  search.drawn(actor);search.endUpdate();search.input(actor,live);search.endUpdate();assert.equal(calls.filter(c=>c==='hide').length,1,'closed once');
  s.field3c60=1;search.input(actor,live);search.drawn(actor);assert.deepEqual(calls.slice(-2),['show',[40,200,300,150,400]],'reopening shows it again');
 }
});

test('the Case menu and search use camera-sized cells with centered ink inside a full rim',()=>{
 const controls=[],world={nativeCaseControls:{add:control=>controls.push(control)}};
 createBrowserCaseSearch(world,{});
 createBrowserCaseMenuToggle(world,{});
 assert.equal(controls.length,2);
 for(const ink of [[255,255,255],[44,11,77]]){
  world.nativeCaseTextRgb=ink;
  for(const {picture} of controls){
   assert.equal(picture.length,22*24*3);
   const xs=[],ys=[];
   for(let y=0;y<24;y++)for(let x=0;x<22;x++){
    if(!x||!y||x===21||y===23){
     const i=(y*22+x)*3;
     assert.deepEqual([...picture.subarray(i,i+3)],[243,194,88]);
    }
    if(!ink.every((value,k)=>picture[(y*22+x)*3+2-k]===value))continue;
    xs.push(x);ys.push(y);
   }
   assert.deepEqual([Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)],[3,18,4,19]);
  }
 }
});

test('an open search follows Case colors and their reset without moving or changing the query',()=>{
 const properties=new Map(),nodes=[];
 const element=()=>{const node={style:{setProperty:(k,v)=>properties.set(k,v)},dataset:{},setAttribute(){},appendChild(){},addEventListener(k,fn){this[k]=fn;},focus(){}};
  nodes.push(node);return node;};
 const host={...element(),ownerDocument:{createElement:element}},world={nativeCaseTextRgb:[240,180,60]};
 const search=createBrowserCaseSearch(world,{client:()=>host,overlay(){},i18n:{t:key=>key}});
 const actor={execution:{field3c60:1}};
 search.input(actor,()=>{});
 nodes.find(n=>n.dataset.caseSearchButton).click({detail:0});
 const input=nodes.find(n=>n.type==='text');
 input.value='ball';
 assert.equal(properties.get('--case-ink'),'rgb(240,180,60)');
 world.nativeCaseBackgroundRgb=[55,20,35];world.nativeCaseDividerRgb=[170,70,0];world.nativeCaseTextRgb=[215,114,97];
 search.refreshColors();
 const palette=()=>['fill','edge','ink'].map(key=>properties.get('--case-'+key));
 assert.deepEqual(palette(),['rgb(55,20,35)','rgb(170,70,0)','rgb(215,114,97)']);
 world.nativeCaseBackgroundRgb=world.nativeCaseDividerRgb=world.nativeCaseTextRgb=null;
 search.refreshColors();
 assert.deepEqual(palette(),['rgb(11,96,158)','rgb(88,194,243)','rgb(255,255,255)']);
 assert.equal(input.value,'ball');
 assert.equal(nodes.find(n=>n.dataset.caseSearchField).hidden,false);
});

test('Case search exposes its translated controls and keyboard works after an interrupted button press',()=>{
 const nodes=[];
 function element(type){
  const node=Object.assign(new EventTarget(),{type,value:'',style:{},dataset:{},attributes:new Map(),children:[],
   setAttribute(k,v){this.attributes.set(k,String(v));},appendChild(child){this.children.push(child);},focus(){}});
  nodes.push(node);return node;
 }
 const host=element('host');host.ownerDocument={createElement:element};
 const messages={'caseSearch.find':'Look in the Toy Case','caseSearch.clear':'Clear toy search'};
 const search=createBrowserCaseSearch({},{client:()=>host,overlay(){},i18n:{t:key=>messages[key]}});
 const actor={execution:{field3c60:1}};
 search.input(actor,()=>{});
 const button=nodes.find(n=>n.dataset.caseSearchButton),edit=nodes.find(n=>n.type==='text');
 const field=nodes.find(n=>n.dataset.caseSearchField),clear=nodes.find(n=>n.dataset.caseSearchClear);
 const fire=(node,event,detail=0)=>node.dispatchEvent(Object.assign(new Event(event),{detail}));
 fire(button,'click');fire(button,'pointerdown');fire(edit,'blur');
 assert.ok(field.hidden);fire(button,'pointercancel');fire(button,'click');
 assert.equal(field.hidden,false,'keyboard activation should reopen the empty search');
 assert.deepEqual([button,edit,clear].map(n=>n.attributes.get('aria-label')),[messages['caseSearch.find'],messages['caseSearch.find'],messages['caseSearch.clear']]);
 assert.equal(button.attributes.get('aria-expanded'),'true');
 fire(button,'pointerdown');fire(edit,'blur');fire(button,'click',1);
 assert.equal(field.hidden,true,'a completed pointer click still closes an initially open search');
 assert.equal(button.attributes.get('aria-expanded'),'false');
 fire(button,'click');actor.execution.field3c60=0;search.input(actor,()=>{});
 assert.equal(button.attributes.get('aria-expanded'),'false');
});

// The field sits just above the Case bounds (handle included), or below them near the top of the game area.
test('the Case search field is placed above the Case, or below it at the top of the client',()=>{
 const element=()=>({style:{},dataset:{},hidden:false,setAttribute(){},appendChild(){},addEventListener(){},focus(){}});
 const host={...element(),ownerDocument:{createElement:element}},records=[],world={};
 const search=createBrowserCaseSearch(world,{uiConfiguration:{},client:()=>host,overlay:r=>records.push(r)});
 const s={field3c60:1,field3de8:100,field3dec:200,field3df0:300,field144:150,field14c:400},actor={execution:s};
 search.input(actor,()=>{});assert.equal(records.length,0,'nothing is shown before the Case is drawn');
 search.drawn(actor);let r=records.at(-1);
 assert.deepEqual([r.x,r.y,r.hidden,r.actor,r.styles.map(([,k,v])=>[k,v])],[98,195,false,actor,[['width','199px'],['left','206px'],['top','-70px']]],'shelf-wide, 2 pixels above the bounds: 150 - 23 - 2 = 125 = 195 - 70');
 s.field144=20;s.field3dec=70;search.drawn(actor);r=records.at(-1);
 assert.deepEqual([r.y,r.styles.map(([,k,v])=>[k,v])],[65,[['top','337px']]],'no room above: 2 pixels below the bounds (402 = 65 + 337)');
 const placements=[];
 for(let i=0;i<2;i++){
  s.field3de8+=5;s.field3df0+=5;search.drawn(actor);placements.push(records.at(-1));
 }
 assert.deepEqual(placements.map(p=>p.x),[103,108]);
 assert.deepEqual(placements[0].styles,[]);
 assert.equal(placements[0].styles,placements[1].styles);
 s.field3c60=0;search.input(actor,()=>{});r=records.at(-1);assert.deepEqual([r.hidden,r.seq],[true,5]);
});

test('the shade follows the level 43e770 applied, reporting only changes (port addition)', () => {
 const bits = n => { const d = new DataView(new ArrayBuffer(4)); d.setFloat32(0, n, true); return d.getInt32(0, true); }, seen = [];
 const search = createNativeCaseSearch({}, {shade: index => seen.push(index)});
 assert.equal(search.level(), 8);
 search.shade(bits(1)); search.shade(bits(.5)); search.shade(bits(.5)); search.shade(bits(.13)); search.shade(bits(2)); search.shade(bits(1));
 assert.deepEqual(seen, [4, 1, 8]); assert.equal(search.level(), 8);
});
