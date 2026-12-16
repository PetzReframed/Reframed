// Vase send (port addition): a Marble Vase with flowers is sent to another room.
// A real Marble Vase and real flowers (module tables, the real toy dispatcher)
// decide which right press offers the room list; the rooms follow Go To's
// catalog filter, and the move sets the draw point inside the first-fill
// rectangle before the Area transfer. The Areas here are stand-ins: the page
// checks (tests/petz/check_browser_vase_send.py) run the transfer in the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeMarbleVase} from '../../web/petz/native-marble-vase.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createUiAvailability} from '../../web/shared/ui-availability.js';
import {createNativeVaseSend,nativeVaseSendPoint,nativeVaseSendOrder,NATIVE_VASE_SEND_CONTROL} from '../../web/petz/native-vase-send.js';
import {browserVaseSendRows} from '../../web/petz/browser-vase-send.js';

const ansi=s=>new TextEncoder().encode(s+'\0'),text=b=>new TextDecoder().decode(b).split('\0')[0];
const module=name=>inventory.find(r=>r.container===`Toyz/${name}.toy`);
const CLIENT={left:0,top:0,right:1020,bottom:718};
// Catalog rows as 4c9090 keeps them: name +102, flags +314 (0x40 travel, 0x20 not listed).
const CATALOG=[['Adoption Center',5],['Arabia',0x41],['Back Yard',1],['Editor',5],['Family Room',5],['Fantasy Castle',1],['Haunted Mansion',1],['Kitchen',1],['Nursery',1],['Secret',0x21],['Snow Scene',0x41]];
const HIDDEN=new Set(['Adoption Center','Editor','Family Room']);

function fixture({policy=null,custom=['Meadow.env','My.Scene.env'],random=()=>0.5}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),stored=new Map();
 const storage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,String(v)),removeItem:k=>stored.delete(k)},platform=createBrowserOptionPlatform({storage,namespace:'vase-send'}),files=createBrowserOptionFilePlatform({storage,namespace:'vase-send-files',keysDirectory:'C:\\Petz\\Resource\\Keys'});
 const areas=new Map([...CATALOG.map(([name])=>name),'Meadow','My'].map(name=>[name,{name,floor:name==='Kitchen'?352:name==='Meadow'?700:300,hidden:HIDDEN.has(name)?1:0,field0:{area:name}}]));
 const current=areas.get('Family Room'),actors=[],moves=[],requests=[],draws={count:0},suitcase={execution:{field140:-500,field144:-500,field148:-400,field14c:-400}};
 const shell={field288:0,field28c:0,field290:1024,field294:768,field368:100,flag2c:1,field30:1,field38:'C:\\Petz',field2f8:0,field2fc:0,field550:0,field2ac:{left:CLIENT.left},field2b0:CLIENT.top,field2b4:CLIENT.right,field2b8:CLIENT.bottom};
 const world={...heap.hostServices,...platform.hostServices,...files.hostServices,getNativeModulePathBuffer:()=>new Uint8Array(260),nextRandom:()=>{draws.count++;return 0;},global66a094:null,global66a088:{fieldc:null},global66a820:current,
  global66a810:{field4:{fieldc:current},field14:{fieldc:null},field4c:null,field50:0,get actors(){return actors;},get actorCount(){return actors.length;}},
  global66ab54:suitcase,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeMarbleVaseStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),castNativeMarbleVaseArea:h=>h,castNativeHost:()=>null,castNativeDrawPointAlpo:()=>null,castNativeAreaHost:()=>null,getNativeRegionAddStackBytes:n=>new Uint8Array(n).fill(0xa5),getShell:()=>shell,global66a85c:null,global66a860:0,
  global66a578:CATALOG.map(([name,flags])=>({field102:ansi(name),field314:flags})),global66a57c:CATALOG.length,
  findNativeArea4ced30:(_m,name)=>areas.get(typeof name==='string'?name:text(name))??null,getNativeGotoAreaHidden:area=>area.hidden,translateNativeOberonAreaName:()=>0,translateNativeGotoShellLabel:()=>0,
  invokeNativeRestoredAreaVirtual:(area,_table,slot)=>{assert.equal(slot,0xbc);return area.floor;},
  moveNativeVaseSendToArea:(manager,actor,area,index)=>{moves.push({manager,actor,area,index,rect:rect(actor),flowers:children(actor).map(rect)});actor.execution.field3b64=area;}};
 world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 // AreaFileList: +4 the 0x208-byte file cells, their count in 66a368.
 const list=world.allocateNativePetConstruction(8),cells=world.allocateNativePetConstruction(Math.max(1,custom.length)*0x208);heap.bytes(cells).fill(0);custom.forEach((name,i)=>heap.bytes(cells,i*0x208,260).set(ansi(name)));heap.writePointer(list,4,cells);
 world.global66a360=list;world.global66a368=custom.length;
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);
 const factory=createNativeFamilyRoomToyFactory(world,heap);
 function make(name,selector,id){info.field0=id;info.field308=selector;const a=factory.getSprite(module(name),info,null),s=a.execution;
  s.field3896.fill(0);s.field3896.set(ansi(`\\Resource\\Toyz\\${name}.toy`));s.field3696.fill(0);s.field3696.set(ansi(name));s.field399c=selector;s.field3694=id;
  createNativeFamilyRoomToyInitialization(world).properties(a,s.field0,1,null);actors.push(a);return a;}
 const rect=a=>{const s=a.execution;return[s.field140,s.field144,s.field148,s.field14c];};
 const children=vase=>{const host=vase.execution.field3430,out=[];for(let i=0;i<host.field114;i++)out.push(heap.readPointer(host.field110,i*4));return out;};
 world.moveNativeMarbleVaseChild=(vase,child)=>{const host=vase.execution.field3430,n=host.field114,slots=world.allocateNativePetConstruction((n+1)*4);for(let i=0;i<n;i++)heap.writePointer(slots,i*4,heap.readPointer(host.field110,i*4));heap.writePointer(slots,n*4,child);if(host.field110)world.freeNativePetConstruction(host.field110);host.field110=slots;host.field114=n+1;child.execution.field3b64=host;return 1;};
 world.removeNativeMarbleVaseSeedFromHost=()=>{};
 // A Vase standing in the current Area, with count potted flowers in it.
 function vase(count,id=130){
  const v=make('Marble Vase',0,id),s=v.execution,host=s.field3430;[s.field140,s.field144,s.field148,s.field14c]=[100,400,139,447];[s.field3c68,s.field3c6c,s.field3c70,s.field3c74]=[110,400,129,420];
  s.field3b64=null;host.flag8=1;host.field9.fill(0);host.field9.set(ansi(`Marble Vase ${id}`));host.field110=null;host.field114=0;
  for(let i=0;i<count;i++){const f=make('Flowers',0,id+1+i),e=f.execution;[e.field140,e.field144,e.field148,e.field14c]=[400,300,440,360];createNativeMarbleVase(world).moveInside(v,f,null);}
  s.field3b64=current;return v;
 }
 const send=createNativeVaseSend(world,{policy,random,request:token=>requests.push(token)});
 return{heap,world,shell,areas,current,actors,moves,requests,draws,suitcase,make,vase,rect,children,send,token:a=>heap.token(a)};
}

test('the landing point lies in the original first-fill rectangle',()=>{
 // Kitchen: floor line 352, so the top is max(718-250,352)+50 = 518; the sides and bottom are in by 50.
 assert.deepEqual(nativeVaseSendPoint(CLIENT,352,()=>0),{x:50,y:518});
 assert.deepEqual(nativeVaseSendPoint(CLIENT,352,()=>0.999999),{x:969,y:667});
 // Salon: floor line 552 is below bottom-250.
 assert.deepEqual(nativeVaseSendPoint(CLIENT,552,()=>0),{x:50,y:602});
 // A floor line too low for the rectangle: the bottom row, never a negative range.
 assert.deepEqual(nativeVaseSendPoint(CLIENT,700,()=>0.7),{x:50+Math.floor(0.7*920),y:668});
 for(let i=0;i<200;i++){const p=nativeVaseSendPoint(CLIENT,300,Math.random);assert.ok(p.x>=50&&p.x<970&&p.y>=518&&p.y<668,JSON.stringify(p));}
});

test('the landing point is drawn again while the Vase and its flowers would lie under the Case',()=>{
 const avoid={left:20,top:400,right:327,bottom:632},box={left:-20,top:-66,right:26,bottom:24},sequence=values=>{let i=0;return()=>values[i++%values.length];};
 // First draw (x 50, y 518) is under the Case, the second (x 510, y 593) is clear.
 assert.deepEqual(nativeVaseSendPoint(CLIENT,352,sequence([0,0,0.5,0.5]),{avoid,box}),{x:510,y:593});
 // Just clear on the right: the box's left edge touches the Case's right edge.
 assert.deepEqual(nativeVaseSendPoint(CLIENT,352,sequence([(347-50)/920,0]),{avoid,box}),{x:347,y:518});
 // Never clear: the 16th draw is used, not an endless search.
 let draws=0;assert.deepEqual(nativeVaseSendPoint(CLIENT,352,()=>{draws++;return 0;},{avoid,box}),{x:50,y:518});assert.equal(draws,32);
 for(let i=0;i<200;i++){const p=nativeVaseSendPoint(CLIENT,352,Math.random,{avoid,box});assert.ok(p.x+box.left>=avoid.right||p.y+box.top>=avoid.bottom,JSON.stringify(p));}
});

test('rooms are presented in Go To order with the Castle and the Mansion among the travel scenes',()=>{
 const rows=[['Back Yard','home'],['Fantasy Castle','home'],['Haunted Mansion','home'],['Kitchen','home'],['Arabia','travel'],['Circus','travel'],['Snow Scene','travel'],['Meadow','custom']].map(([label,group])=>({name:label,label,group,key:'goto.'+label.toLowerCase().replace(/ /g,'_')}));
 assert.deepEqual(nativeVaseSendOrder(rows).map(r=>[r.label,r.group]),[['Back Yard','home'],['Kitchen','home'],['Arabia','travel'],['Circus','travel'],['Fantasy Castle','travel'],['Haunted Mansion','travel'],['Snow Scene','travel'],['Meadow','custom']]);
 assert.deepEqual(browserVaseSendRows(nativeVaseSendOrder(rows)).map(r=>r.separator?'-':r.room.label),['Back Yard','Kitchen','-','Arabia','Circus','Fantasy Castle','Haunted Mansion','Snow Scene','-','Meadow']);
});

test('a hidden or disabled vase.send creates nothing',()=>{
 for(const config of [{hidden:[NATIVE_VASE_SEND_CONTROL]},{disabled:[NATIVE_VASE_SEND_CONTROL]},{hidden:['vase']}])assert.equal(createNativeVaseSend({},{policy:createUiAvailability(config)}),null);
 assert.notEqual(createNativeVaseSend({},{policy:createUiAvailability({})}),null);
});

test('only a right press on a Vase with flowers, standing free in the current room, asks for the room list',()=>{
 const f=fixture(),filled=f.vase(2),empty=f.vase(0,140);
 f.send.clicked(empty);assert.deepEqual(f.requests,[],'an empty Vase offers nothing');
 f.send.clicked(f.actors.find(a=>a.execution.field3b64===filled.execution.field3430));assert.deepEqual(f.requests,[f.token(filled)],'a press on a flower in the Vase means the Vase');
 f.send.clicked(filled);assert.equal(f.requests.length,1,'the Vase and its flower answer one press once');
 assert.deepEqual(f.send.offer(f.token(filled)).vase,f.token(filled));
 f.shell.field368++;f.send.clicked(filled);assert.equal(f.requests.length,2,'a press in a later update asks again, whether or not the first was answered');
 f.shell.field368++;const loose=f.make('Flowers',0,160);loose.execution.field3b64=f.current;f.send.clicked(loose);assert.equal(f.requests.length,2,'a flower standing in the room is not a Vase');
 filled.execution.field3c38={holder:true};f.send.clicked(filled);assert.equal(f.requests.length,2,'a held Vase offers nothing');filled.execution.field3c38=null;
 filled.execution.field3b64=f.areas.get('Kitchen');f.send.clicked(filled);assert.equal(f.requests.length,2,'a Vase that is not in the current room offers nothing');filled.execution.field3b64=f.current;
 // A pet under the pointer: the right press lifts the pet.
 const pet={execution:{field0:{address:0x5b88c0},field3b64:f.current,field140:90,field144:380,field148:200,field14c:460}};f.actors.push(pet);f.shell.field2f8=120;f.shell.field2fc=420;
 f.send.clicked(filled);assert.equal(f.requests.length,2,'a press over a pet is the pet\'s');
 f.shell.field2f8=300;f.send.clicked(filled);assert.equal(f.requests.length,3);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('the offer is withdrawn when the pointer holds something, a scene change is pending or a dialog is open',()=>{
 const f=fixture(),filled=f.vase(1),token=f.token(filled);
 assert.ok(f.send.offer(token));
 f.world.global66a088.fieldc={held:true};assert.equal(f.send.offer(token),null);f.world.global66a088.fieldc=null;
 f.world.global66a810.field14.fieldc=f.areas.get('Kitchen');assert.equal(f.send.offer(token),null);f.world.global66a810.field14.fieldc=f.current;assert.ok(f.send.offer(token));
 f.shell.field550=1;assert.equal(f.send.offer(token),null);f.shell.field550=0;
 assert.equal(f.send.offer(0x7fff0001),null,'an unknown Vase');
});

test('the rooms are Go To\'s scenes without the current one, and follow the deployment\'s Go To keys',()=>{
 const f=fixture();
 // Adoption Center and Editor are hidden Areas, Nursery and flag 0x20 rows are never listed, the Family Room is the current room.
 assert.deepEqual(f.send.rooms(),[{name:'Back Yard',label:'Back Yard',group:'home'},{name:'Kitchen',label:'Kitchen',group:'home'},{name:'Arabia',label:'Arabia',group:'travel'},{name:'Fantasy Castle',label:'Fantasy Castle',group:'travel'},{name:'Haunted Mansion',label:'Haunted Mansion',group:'travel'},{name:'Snow Scene',label:'Snow Scene',group:'travel'},{name:'Meadow',label:'Meadow',group:'custom'},{name:'My',label:'My',group:'custom'}]);
 // In another room the Family Room is listed although its Area is hidden (408db0's exception).
 f.world.global66a820=f.areas.get('Kitchen');assert.deepEqual(f.send.rooms().filter(r=>r.group==='home').map(r=>r.name),['Back Yard','Family Room']);
 const limited=fixture({policy:createUiAvailability({hidden:['goto.kitchen','goto.custom_scenes.meadow'],disabled:['goto.arabia']})});
 assert.deepEqual(limited.send.rooms().map(r=>r.name),['Back Yard','Fantasy Castle','Haunted Mansion','Snow Scene','My']);
 assert.deepEqual(fixture({policy:createUiAvailability({hidden:['goto.custom_scenes']})}).send.rooms().filter(r=>r.group==='custom'),[]);
 assert.deepEqual(fixture({custom:[]}).send.rooms().filter(r=>r.group==='custom'),[]);
 const none=fixture({policy:createUiAvailability({hidden:['goto']})}),vase=none.vase(1);assert.equal(none.send.offer(none.token(vase)),null,'no room to offer: no list');
});

test('Vase offers and sends follow live Petz 4 and Petz 5 room changes',()=>{
 const f=fixture({custom:['Meadow.env']}),token=f.token(f.vase(1));
 for(const [name,flags] of [['Salon',1],['AsianTemple',0x41]]){
  f.areas.set(name,{name,hidden:0});
  f.world.global66a578.push({field102:ansi(name),field314:flags});
  f.world.global66a57c++;
 }
 const names=()=>f.send.offer(token).rooms.map(r=>r.name);
 const classic=names(),exclusive=['AsianTemple','Salon','Fantasy Castle','Haunted Mansion'];
 for(const name of exclusive)assert.ok(classic.includes(name));
 f.world.restoredRoomSet={};
 assert.deepEqual(names(),['Back Yard','Kitchen','Arabia','Snow Scene','Meadow']);
 for(const name of exclusive)assert.deepEqual(f.send.send(token,name),{sent:false,reason:'room'});
 assert.equal(f.moves.length,0);
 f.world.restoredRoomSet=null;
 assert.deepEqual(names(),classic);
 assert.equal(f.send.send(token,'Fantasy Castle').sent,true);
});

test('sending sets the draw point in the room\'s fill rectangle, lets the flowers follow, then transfers the Vase',()=>{
 const f=fixture({random:()=>0.5}),filled=f.vase(2),token=f.token(filled),before=f.children(filled).map(f.rect),drawn=f.draws.count;
 assert.deepEqual(f.send.send(token,'Nowhere'),{sent:false,reason:'room'});assert.deepEqual(f.send.send(token,'Family Room'),{sent:false,reason:'room'},'the current room is not a destination');
 assert.deepEqual(f.send.send(token,'Editor'),{sent:false,reason:'room'});assert.equal(f.moves.length,0);
 const result=f.send.send(token,'Kitchen');
 // Kitchen floor 352: x in [50,970), y in [518,668); random 0.5 gives the middle.
 assert.deepEqual(result,{sent:true,room:'Kitchen',point:{x:510,y:593}});
 assert.equal(f.moves.length,1);const move=f.moves[0];
 assert.equal(move.manager,f.world.global66a810);assert.equal(move.actor,filled);assert.equal(move.area,f.areas.get('Kitchen'));assert.equal(move.index,-1);
 // SetDrawPt centres the Vase's rectangle on the point before the transfer.
 assert.deepEqual([(move.rect[0]+move.rect[2])>>1,(move.rect[1]+move.rect[3])>>1],[510,593]);assert.deepEqual([move.rect[2]-move.rect[0],move.rect[3]-move.rect[1]],[39,47]);
 // The flowers are still the Vase's children and were placed at its new mouth by its own FixRects.
 assert.equal(f.children(filled).length,2);
 for(const [i,r] of move.flowers.entries()){assert.notDeepEqual(r,before[i]);assert.ok(r[2]>move.rect[0]&&r[0]<move.rect[2]&&r[3]>=move.rect[1]-80&&r[1]<=move.rect[3],JSON.stringify({flower:r,vase:move.rect}));}
 assert.deepEqual(f.send.send(token,'Back Yard'),{sent:false,reason:'vase'},'the Vase is no longer in the current room');
 // With the Case over the middle of the fill rectangle the Vase and its flowers land clear of it.
 const g=fixture({random:(()=>{const values=[0.5,0.5,0.95,0.9];let i=0;return()=>values[i++%values.length];})()}),other=g.vase(2);Object.assign(g.suitcase.execution,{field140:350,field144:400,field148:660,field14c:640});
 assert.deepEqual(g.send.send(g.token(other),'Kitchen').point,{x:50+Math.floor(0.95*920),y:518+Math.floor(0.9*150)});
 assert.equal(f.draws.count,drawn,'the game rand is not drawn');
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('sending is refused while the game is busy or the Vase lost its flowers',()=>{
 const f=fixture(),filled=f.vase(1),token=f.token(filled);
 f.world.global66a088.fieldc={held:true};assert.deepEqual(f.send.send(token,'Kitchen'),{sent:false,reason:'busy'});f.world.global66a088.fieldc=null;
 const host=filled.execution.field3430;f.heap.writePointer(host.field110,0,null);assert.deepEqual(f.send.send(token,'Kitchen'),{sent:false,reason:'vase'});
 assert.deepEqual(f.send.send(0x7fff0001,'Kitchen'),{sent:false,reason:'vase'});assert.equal(f.moves.length,0);
});
