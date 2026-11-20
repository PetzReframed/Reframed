import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {existsSync,readFileSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext} from './native-adoption-audio-fixture.js';
import {buildNativePet} from './native-built-pet-fixture.js';
import {runNativeSavedPetWorldFixture} from './native-saved-pet-world-fixture.js';
import {createNativeCaseSearch,createBrowserCaseSearch} from '../../web/petz/browser-case-search.js';
import {createBrowserCheatInventory} from '../../web/petz/browser-cheat-inventory.js';
import {createNativeCasePhases} from '../../web/petz/native-case-phases.js';
import {createNativeCaseDrawing} from '../../web/petz/native-case-drawing.js';
import {createNativeCaseGeometry} from '../../web/petz/native-case-geometry.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeCaseHostAdd} from '../../web/petz/native-case-host-add.js';

// Port addition (owner request): the Case name search (browser-case-search.js) is a
// view over the Case's row indices. In the saved Family Room world with every
// supported toy unlocked (the Cheat Options path), Case drawing 4e40e0, the cell
// press 4e1952..4e1ae7, the slider 4e4880 and the wheel run the same bodies with an
// empty search as without one, and with text they draw, press and scroll only the
// matching rows while the Case's own rows, scroll row, range, knob and options stay.
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));

async function savedFamilyRoom(context,body){
 const root=fileURLToPath(new URL('../..',import.meta.url)),python=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`;
 if(!existsSync(python)||!existsSync(`${root}/resources/petz/index.json`)){context.skip('Imported originals and project Python required');return;}
 const result=spawnSync(python,['-c','import json;from tests.petz.native_saved_pet_world_inputs import payload;print(json.dumps(payload()))'],{cwd:root,encoding:'utf8',maxBuffer:512*1024*1024});assert.equal(result.status,0,result.stderr);
 // The room's pet is a male cat the test adopts through the port's code (native-built-pet-fixture.js); no saved pet file is read.
 const built=await buildNativePet({name:'Pouncer',species:'cat',breed:'B+W Shorthair',sex:'male',age:33}),source=JSON.parse(result.stdout),original=built.bytes.slice(),audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),source.sounds);
 await runNativeSavedPetWorldFixture({source,petName:'Pouncer',savedBytes:original,savedStat:built.stat,audio,assert,digest:b=>createHash('sha256').update(b).digest('hex'),writable:true,tickCount:1,familyMode:2,afterLiveTicks:body});
 assert.deepEqual(built.bytes,original);
}

function caseHarness({world,heap}){
 for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 const unlock=createBrowserCheatInventory(world).apply({action:'unlock-toys'});assert.ok(unlock.toys.available>=12,JSON.stringify(unlock.toys));
 const actor=createNativeActorStorage(heap,heap.owner(world.global66ab54),'alpo'),s=actor.execution,api=createNativeCasePhases(world,()=>{throw Error('no scene phase in this harness');});
 // This world loads no Case thumbnails (+3dd4 rows are null); each row gets its own one-frame
 // AwayA filmstrip so 4e40e0 draws its cell (removed again before the world is torn down).
 const thumbnails=[];for(let i=0;i<s.field3dcc;i++)if(heap.readPointer(s.field3dd4,i*4)===null){const b=new Uint8Array(48),d=new DataView(b.buffer);d.setUint16(24+8,20,true);d.setUint16(24+10,20,true);const strip={fieldc:1,field112:0,field114:{},field148:{field88:1,field84:[{field10:'AwayA',field14:0,field1c:2,field18:b}]}};heap.writePointer(s.field3dd4,i*4,strip);thumbnails.push(i);}
 const release=()=>{for(const i of thumbnails)heap.writePointer(s.field3dd4,i*4,null);};
 const live=(slot,...args)=>api.root(actor,s.field0,slot,...args);
 const paths=()=>Array.from({length:s.field3dcc},(_,i)=>text(nativeLoadInfoRows(s.field3dc8)[i].field202));
 const names=()=>Array.from({length:s.field3dcc},(_,i)=>text(nativeLoadInfoRows(s.field3dc8)[i].field102));
 const strips=()=>Array.from({length:s.field3dcc},(_,i)=>heap.readPointer(s.field3dd4,i*4));
 const knob=()=>{const b=heap.bytes(actor,0x3ce4,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(o=>d.getInt32(o,true));};
 const listSize=()=>{const raw=heap.registerStackStorage(new Uint8Array(4));try{createNativeOptionStorage(world).read(world.global6658d0,'Case ListSize',raw,4,3,0);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}finally{heap.releaseStackStorage(raw);}};
 const state=()=>({row:s.field3de4,range:s.field3e40,knobX:s.field3e44,knob:knob(),rows:s.field3dcc,paths:paths()});
 const restore=x=>{s.field3de4=x.row;s.field3e40=x.range;s.field3e44=x.knobX;const b=heap.bytes(actor,0x3ce4,16),d=new DataView(b.buffer,b.byteOffset,16);x.knob.forEach((v,i)=>d.setInt32(i*4,v,true));};
 const cell=i=>{const b=heap.bytes(s.field3e0c,i*16,16),d=new DataView(b.buffer,b.byteOffset,16);return[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];};
 const shell=world.getShlGlobals(),mouse=(x,y,down=0,up=0)=>{shell.field2f8=x;shell.field2fc=y;shell.flag2da=down;shell.flag2db=up;};
 // The slider track 4e4880 maps: start < x < end.
 const track=()=>{const f=createNativeFilmstripFrames(world),named=f.namedRectangle(s.field3c24,{},'ToyzA'),left=f.rectangle(s.field3c24,{},s.field3c24.field112).field0,delta=(s.field140-left)|0;return{start:delta+named.field0+8,end:delta+named.field8-12};};
 // One Case draw 4e40e0 with its paints recorded: the cell paints (limit = the grid +3de8) and the knob.
 function draw(){
  const paints=[],saved={paint:world.drawNativeCaseFilmstrip435540,text:world.drawNativeCaseText440040,measure:world.measureNativeCaseText4405d0,virtual:world.invokeNativeCaseDrawingVirtual};
  world.drawNativeCaseFilmstrip435540=(film,frame,_d,placed,limit)=>{paints.push({film,frame,rect:[placed.field0,placed.field4,placed.field8,placed.fieldc],cell:limit.field0===s.field3de8&&limit.field4===s.field3dec});};
  world.drawNativeCaseText440040=()=>0;world.measureNativeCaseText4405d0=(_d,out)=>{out.field0=0;out.field4=0;out.field8=10;out.fieldc=10;return out;};
  world.invokeNativeCaseDrawingVirtual=(a,t,slot,...args)=>slot===0x70?undefined:createNativeCaseGeometry(world).invoke(a,t,slot,...args); //the Door draws itself
  // The Case composes its blank row backgrounds on the destination itself (paintRow), so the stand-in destination is a 24-bit surface.
  const surface={getNativeTextureOrigin:(_s,o)=>Object.assign(o,{field0:0,field4:0}),getNativeTextureRectangle:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:1024,fieldc:768}),getNativeTextureStride:()=>1024*3,getNativeTextureBitDepth:()=>24,lockNativeTexturePixels:()=>surfacePixels,unlockNativeTexturePixels(){},castNativeTextureSpriteSurface:x=>x},surfacePixels=new Uint8Array(1024*768*3),priorSurface=Object.fromEntries(Object.keys(surface).map(k=>[k,world[k]]));Object.assign(world,surface);
  try{const all={field0:-100000,field4:-100000,field8:100000,fieldc:100000};createNativeCaseDrawing(world).draw(actor,all,all,{},0);}
  finally{for(const [k,v]of Object.entries(priorSurface)){if(v===undefined)delete world[k];else world[k]=v;}for(const [k,n]of[['paint','drawNativeCaseFilmstrip435540'],['text','drawNativeCaseText440040'],['measure','measureNativeCaseText4405d0'],['virtual','invokeNativeCaseDrawingVirtual']]){if(saved[k]===undefined)delete world[n];else world[n]=saved[k];}}
  return paints;
 }
 // A press on cell i (input 4e17a0's inventory part): the row DownloadInfo::Load is asked for.
 function press(i){
  const loads=[],saved=['loadNativeCaseInventoryDownload','runNativeCaseBaseInput','invokeNativeCaseDoorHostPhase','global66a094','global66a0a4'].map(k=>[k,world[k]]);
  world.loadNativeCaseInventoryDownload=(_type,path)=>{loads.push(text(path));return null;};world.runNativeCaseBaseInput=()=>{};world.invokeNativeCaseDoorHostPhase=()=>{};world.global66a094=null;world.global66a0a4=null;
  const[x,y]=cell(i);mouse(x,y,1,0);
  try{api.input(actor);}finally{mouse(x,y,0,0);for(const [k,v]of saved){if(v===undefined)delete world[k];else world[k]=v;}}
  return loads;
 }
 const scroll=x=>{mouse(x,cell(0)[1]);api.scroll(actor);};
 const wheel=notches=>{const[x,y]=cell(4);mouse(x,y);world.nativeMouseWheelDelta=-120*notches;api.wheel(actor);};
 return{release,actor,s,api,live,paths,names,strips,knob,listSize,state,restore,cell,mouse,track,draw,press,scroll,wheel};
}

test('Case search: an empty search draws, presses and scrolls exactly as no search, and text filters only the view',context=>savedFamilyRoom(context,async live=>{
 const {world}=live,c=caseHarness(live),{s}=c;
 assert.equal(s.field3c60,1,'the saved world has the inventory open');
 const shown=[];const search=createNativeCaseSearch(world,{show:()=>shown.push('show'),hide:()=>shown.push('hide'),place:(...a)=>shown.push(a.slice(0,5))});
 const before=c.state(),stored=c.listSize(),{start,end}=c.track(),points=[start+1,(start+end)>>1,end-1,start,end];
 assert.ok(before.range>=3,`several scroll rows (${before.range})`);

 // 1. Empty search versus no search: draw, every cell press, slider and wheel.
 const run=()=>{const out={draw:c.draw(),press:Array.from({length:s.field3e10},(_,i)=>c.press(i)),scroll:[],wheel:[]};
  for(const x of points){c.restore(before);c.scroll(x);out.scroll.push(c.state());}
  for(const n of[1,-1,3,-50,50]){c.restore(before);c.wheel(n);out.wheel.push(c.state());}
  c.restore(before);return out;};
 delete world.nativeCaseSearch;const plain=run();
 world.nativeCaseSearch=search;search.input(c.actor,c.live);const empty=run();
 assert.deepEqual(empty,plain,'an empty search is the unfiltered path');
 assert.deepEqual(shown,['show',[s.field3de8,s.field3dec,s.field3df0,s.field144,s.field14c]],'the button shows with the open Case, placed by its drawn grid and bounds once');
 assert.equal(plain.draw.filter(p=>p.cell).length,s.field3e10);assert.ok(plain.press.every(l=>l.length===1));

 // 2. Text: only rows whose name contains it (ignoring case), in Case order.
 const names=c.names(),paths=c.paths(),strips=c.strips();
 // A letter that more rows than cells (but not every row) contain, typed in upper case.
 const matching=needle=>names.map((n,i)=>n.toLowerCase().includes(needle)?i:-1).filter(i=>i>=0);
 const needle=[...'eaoilrnst'].find(l=>matching(l).length>s.field3e10&&matching(l).length<names.length);assert.ok(needle,JSON.stringify(names));
 search.setText(needle.toUpperCase());search.input(c.actor,c.live);
 const view=search.view(c.actor),expected=matching(needle);
 assert.deepEqual(view.rows,expected);assert.ok(expected.length>s.field3e10,`more matches (${expected.length}) than cells`);
 assert.equal(view.row,0);assert.equal(view.range,Math.ceil(expected.length/s.field3dfc)-Math.trunc(s.field3e10/s.field3dfc)+1);
 const visible=()=>Array.from({length:s.field3e10},(_,i)=>expected[Math.imul(view.row,s.field3dfc)+i]).filter(i=>i!==undefined);
 const check=label=>{
  const cells=c.draw().filter(p=>p.cell).map(p=>strips.indexOf(p.film));
  assert.deepEqual(cells,visible(),`${label}: drawn cells are the visible matching rows`);
  for(let i=0;i<s.field3e10;i++){const row=expected[Math.imul(view.row,s.field3dfc)+i];assert.deepEqual(c.press(i),row===undefined?[]:[paths[row]],`${label}: cell ${i} loads its own toy`);}
 };
 check('first page');
 // The slider and the wheel move the filtered row and knob, not the Case's.
 c.scroll(end-1);assert.equal(view.row,view.range-1);check('slider at the end');
 assert.deepEqual([s.field3de4,s.field3e40,s.field3e44],[before.row,before.range,before.knobX],'the Case scroll row, range and knob stay');
 c.wheel(-1);assert.equal(view.row,view.range-2);check('one notch up');
 c.wheel(50);assert.equal(view.row,view.range-1,'the wheel stops at the last filtered row');
 c.wheel(-50);assert.equal(view.row,0);check('wheel back to the top');

 // 3. No match: nothing is drawn or pressed; the rows, their order and the options are unchanged.
 search.setText('zzz-no-toy');search.input(c.actor,c.live);assert.equal(search.view(c.actor).count,0);
 assert.deepEqual(c.draw().filter(p=>p.cell),[]);assert.deepEqual(Array.from({length:s.field3e10},(_,i)=>c.press(i)).flat(),[]);
 assert.deepEqual(c.paths(),paths);assert.deepEqual(c.strips(),strips);assert.equal(c.listSize(),stored);

 // 4. Closing clears it; reopening is unfiltered with the Case's own scroll state.
 s.field3c60=0;search.input(c.actor,c.live);assert.equal(search.text(),'');assert.equal(shown.at(-1),'hide');
 search.setText(needle);search.input(c.actor,c.live);assert.equal(search.text(),'','text typed while closed is dropped');
 s.field3c60=1;search.input(c.actor,c.live);assert.equal(search.view(c.actor),null);assert.equal(shown.at(-1),'show');
 c.restore(before);const again=run();
 assert.deepEqual(again.press,plain.press);assert.deepEqual(again.scroll,plain.scroll);assert.deepEqual(again.wheel,plain.wheel);
 assert.deepEqual(again.draw.filter(p=>p.cell),plain.draw.filter(p=>p.cell));
 // 5. A row appended while filtered (Case Host +14, the cheat) is added to the real list
 // and joins the view when its name matches; one that does not match is not shown.
 const catalog=nativeLoadInfoRows(world.global66a348),find=name=>{for(let i=0;i<world.global66a34c;i++)if(text(catalog[i].field102)===name)return catalog[i];assert.fail(name);};
 search.setText(needle);search.input(c.actor,c.live);const count=search.view(c.actor).count,rows=s.field3dcc;
 const other=names.find(n=>!n.toLowerCase().includes(needle)),same=names[expected[0]];
 createNativeCaseHostAdd(world).addLoadInfo(c.actor,find(other));assert.equal(s.field3dcc,rows+1);assert.equal(search.view(c.actor).count,count,`a ${other} row is not shown`);
 createNativeCaseHostAdd(world).addLoadInfo(c.actor,find(same));assert.equal(s.field3dcc,rows+2);assert.deepEqual(search.view(c.actor).rows.slice(-1),[rows+1],`a ${same} row joins the end of the view`);
 assert.equal(c.listSize(),stored+2,'the real list and Case ListSize gain both rows');
 c.scroll(end-1);const last=search.view(c.actor),at=(rows+1)-0;const index=last.rows.indexOf(at)-Math.imul(last.row,s.field3dfc);
 assert.ok(index>=0&&index<s.field3e10);assert.deepEqual(c.press(index),[c.paths()[at]]);
 delete world.nativeCaseSearch;c.release();
 context.diagnostic(`rows ${s.field3dcc}, '${needle}' matches ${expected.length}, filtered range ${view.range}`);
}));

// Owner choice (2026-11-01): case.search disabled behaves as hidden: no button, no field, no search view.
test('a hidden or disabled case.search creates no Case search', ()=>{
 const client=()=>{throw Error('no element is built before the Case opens');};
 for(const uiConfiguration of [{hidden:['case.search']},{disabled:['case.search']},{disabled:['case']}]){const world={};
  assert.equal(createBrowserCaseSearch(world,{uiConfiguration,client}),null,JSON.stringify(uiConfiguration));assert.equal(world.nativeCaseSearch,undefined);}
 const world={},search=createBrowserCaseSearch(world,{uiConfiguration:{},client});assert.equal(world.nativeCaseSearch,search);assert.equal(typeof search.view,'function');
});

// Owner report (2026-11-01): the search exists only while an open Case runs input. A world update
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
 s.field3c60=0;search.input(actor,()=>{});r=records.at(-1);assert.deepEqual([r.hidden,r.seq],[true,3]);
});

test('the shade follows the level 43e770 applied, reporting only changes (port addition)', () => {
 const bits = n => { const d = new DataView(new ArrayBuffer(4)); d.setFloat32(0, n, true); return d.getInt32(0, true); }, seen = [];
 const search = createNativeCaseSearch({}, {shade: index => seen.push(index)});
 assert.equal(search.level(), 8);
 search.shade(bits(1)); search.shade(bits(.5)); search.shade(bits(.5)); search.shade(bits(.13)); search.shade(bits(2)); search.shade(bits(1));
 assert.deepEqual(seen, [4, 1, 8]); assert.equal(search.level(), 8);
});
