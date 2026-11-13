import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeClothesCloset} from '../web/native-clothes-closet.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {nativeLoadInfoRows} from '../web/native-breed-load-info.js';
import {NATIVE_CASE_TABLES} from '../web/native-case-construction.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY} from '../web/native-garment-resource-inventory.js';
import {CLOTHES_CLOSET_CATEGORIES,clothingRows,clothesClosetRowKind,clothesClosetCategory,clothesClosetRowClothing,clothesClosetArt,clothesClosetLook,createNativeClothesClosetFilter,createBrowserClothesClosetFilter} from '../web/browser-clothes-closet-filter.js';

// Port addition (owner request, 2026-11-11): the Salon clothes closet's wheel, name search and kind
// filter (native-clothes-closet.js, browser-clothes-closet-filter.js). The kind of a garment is where
// its own CLZ text says it is worn (the slot and, for an added garment, the pet ball it hangs from);
// the search and the kind are a view over the closet's rows that changes none of them, nor the
// closet's own scroll column.
const bytes=text=>Uint8Array.from([...text].map(c=>c.charCodeAt(0)));
// A module's RT_STRING block 63 with string 0x3ea (the garment's name, entry 10).
const stringBlock=name=>{const out=[];for(let i=0;i<16;i++){const s=i===10?name:'';out.push(s.length&255,s.length>>8);for(const c of s)out.push(c.charCodeAt(0),0);}return Uint8Array.from(out);};
// Module services over {basename: {name, clz}} (the registry's findResource / loadResource / lockResource / freeResource).
function moduleServices(modules,counts={loads:0,frees:0,leases:0}){
 return{counts,loadLibraryA(path){const key=path.slice(path.lastIndexOf('\\')+1).toLowerCase(),m=modules.get(key);if(!m)return null;counts.loads++;return m;},freeLibrary(){counts.frees++;return true;},
  findResource(module,name,type){if(type===6)return name===63&&module.name!==undefined?{string:module.name}:null;return type==='CLZ'&&module.clz!==undefined&&String(name).toUpperCase()===module.name.toUpperCase()?{clz:module.clz}:null;},
  loadResource(_module,resource){counts.leases++;return resource;},lockResource(resource){return resource.string!==undefined?stringBlock(resource.string):resource.clz;},freeResource(){counts.leases--;return true;}};
}

test('clothing rows come from the section the game keeps, with each added row\'s base ball',()=>{
 const flat=bytes('[Flat Clothing] ; socks\r\n; kind: Shirt,Pant\r\nSock_BackL\r\n\\art\\textures\\a.bmp 0\r\nend ; textures\r\n#2.A ; Dog\r\n0 15 -1\r\n##\r\nend\r\nend ; linez\r\nSock_FrontL ; left hand\r\nend\r\n');
 assert.deepEqual(clothingRows(flat),[{slot:'Sock_BackL',dog:undefined,cat:undefined},{slot:'Sock_FrontL',dog:undefined,cat:undefined}]);assert.equal(clothesClosetCategory(clothingRows(flat)),'socks');
 // An added row: the textures, the sizes, then the base ball of the dog (#2) and of the cat (#1), its sign dropped.
 const hat='[Add Clothing] ; hat\r\n;kind: Shirt,Hat\r\nHat2\r\n\\art\\textures\\hair4.bmp 1\r\nend ; textures\r\n; petscale\r\n 110 104 77\r\n#2.A ; Dog\r\n-52    0,-65,5   115\r\n#1 ; Cat\r\n-24 0,-66,10 115\r\n##\r\n0, -23, 7, -55\r\nend\r\n1 2 0\r\nend\r\n';
 assert.deepEqual(clothingRows(bytes(hat)),[{slot:'Hat2',dog:52,cat:24}]);
 // Without branches the line after the sizes is the base ball of both; a cat-only branch leaves the dog's unknown.
 assert.deepEqual(clothingRows(bytes('[Add Clothing]\nNoseThing\nend\n100 100 50\n-55, 0 0 0\n1 2 3\nend\n')),[{slot:'NoseThing',dog:55,cat:55}]);
 assert.deepEqual(clothingRows(bytes('[Add Clothing]\nEarringL\na.bmp 0\nend\n1 1 1\n#1\n-7 0 0\n##\nend\n')),[{slot:'EarringL',dog:undefined,cat:7}]);
 // Two rows; both sections: the [Add Clothing] one is the one 426070 keeps; a section ends at the next one.
 assert.deepEqual(clothingRows(bytes(hat+'Glasses\nend\n1 1 1\n#2.A\n-32 0\n#1\n-15 0\n##\nend\n')).map(r=>[r.slot,r.dog,r.cat]),[['Hat2',52,24],['Glasses',32,15]]);
 assert.deepEqual(clothingRows(bytes('[Flat Clothing]\nShirt\nend\n[Add Clothing]\nGlasses\nend\n')).map(r=>r.slot),['Glasses']);
 assert.deepEqual(clothingRows(bytes('[Flat Clothing]\nPant_Long\n[Other]\nHat\n')).map(r=>r.slot),['Pant_Long']);
 // Slot 18: a first line that is no slot name is kept as written; names are case-sensitive.
 assert.deepEqual(clothingRows(bytes('[Add Clothing]\nCape\n1 2 3\nend\n')).map(r=>r.slot),['Cape']);assert.deepEqual(clothingRows(bytes('[Add Clothing]\nhat\nend\n')).map(r=>r.slot),['hat']);
 assert.deepEqual(clothingRows(bytes('[Flat Clothing]\nend\n')),[]);assert.deepEqual(clothingRows(bytes('no clothing here\nHat\n')),[]);assert.deepEqual(clothingRows(new Uint8Array(0)),[]);
});
test('a row\'s kind is where it is worn: its slot and, for an added row, its base ball',()=>{
 const kind=(slot,dog,cat)=>clothesClosetRowKind({slot,dog,cat});
 for(const [slot,want]of[['Shirt','shirts'],['Pant','pants'],['Pant_Long','pants'],['Sock_FrontL','socks'],['Sock_FrontR','socks'],['Sock_BackL','socks'],['Sock_BackR','socks'],['Glasses','glasses'],['Tail','accessories']])
  for(const balls of[[undefined,undefined],[52,24],[49,25]])assert.equal(kind(slot,...balls),want,slot);
 // The head ball (dog 52, cat 24): hats and headwear; a Hat row elsewhere is an accessory (the hip knife).
 for(const slot of['Hat','Hat2']){assert.equal(kind(slot,52,24),'hats');assert.equal(kind(slot,49,25),'accessories');assert.equal(kind(slot,undefined,24),'hats');assert.equal(kind(slot,undefined,25),'accessories');assert.equal(kind(slot),'hats');}
 // Nose things on the head, nose (55, 37) or chin (51, 7): noses and beards; on the chest an accessory (the badge).
 for(const slot of['NoseThing','NoseThing2']){for(const balls of[[52,24],[55,37],[51,7],[undefined,37],[undefined,undefined]])assert.equal(kind(slot,...balls),'face');assert.equal(kind(slot,50,6),'accessories');assert.equal(kind(slot,undefined,6),'accessories');}
 // Earring rows are accessories (epaulets, spurs) unless they hang from the nose or the chin (a beard).
 for(const slot of['EarringL','EarringR','EarringL2','EarringR2']){for(const balls of[[42,6],[36,35],[52,24],[undefined,undefined]])assert.equal(kind(slot,...balls),'accessories');assert.equal(kind(slot,51,7),'face');assert.equal(kind(slot,55,37),'face');assert.equal(kind(slot,undefined,7),'face');}
 // The dog's ball decides when both are given.
 assert.equal(kind('Hat',52,25),'hats');assert.equal(kind('Hat',49,24),'accessories');
 for(const slot of['Cape','hat','constructor',''])assert.equal(kind(slot,52,24),'other');
 // A garment is the one kind of all its rows; none, or two kinds, is other.
 assert.equal(clothesClosetCategory([{slot:'Pant'},{slot:'Pant_Long'}]),'pants');assert.equal(clothesClosetCategory([{slot:'EarringL',dog:42},{slot:'NoseThing',dog:50}]),'accessories');
 assert.equal(clothesClosetCategory([]),'other');assert.equal(clothesClosetCategory([{slot:'Hat',dog:52},{slot:'Shirt'}]),'other');
 assert.deepEqual(CLOTHES_CLOSET_CATEGORIES,['hats','glasses','face','shirts','pants','socks','accessories','other']);
});

// Every stock clothing module (all 187 files of \Resource\Clothes and the nine imported earlier-game
// garments) with the kind it lands in, read as the port reads it: the module's string 0x3ea names its
// CLZ resource. Hosts' garments are modules too; the closet lists the 189 with a thumbnail.
// The complete table: a change that moves any stock garment to another kind fails here.
const STOCK={
 hats:['Admiral Hat SouthHost','Antennae','Antlers','Arrow Hat','Black Cap','Blue Baseball Cap','Bowler Hat','Bunny Ears','Clown Hat','Cowboy Hat WestHost','Coyboy Hat','Crown','Daredevil Hat','Desert Camouflage Cap','Devil Horns','Earmuffs SnowHost','Easter Hat','Elephant Ears','Feather Hat','Fedora Hat','Fez','Flower Hat','Flowered Kerchief','Giraffe Hat','Golf Hat','Grey Beret','Halo','Hat SnowHost','Jones Hat ArabHost','Jughead Hat CircHost','Jungle Camouflage Cap','Knight Helmet','Knit Cap','Lion Mane','Mate Hat','Mohawk','Orange Hat','Outlaw Hat','Party Hat','Pilgrim Hat','Pink Bow','Pirate Hat SouthHost','Pirate Hat','Pith Hat','Princess Hat','Red Kerchief','RingMaster Hat CircHost','Santa Hat','Scout Hat','Sheriff Hat','Sombrero WestHost','Sombrero','Sorcerer Hat','Sphinx Hat ArabHost','Tie Dye Hat','Top Hat','Turban','Uncle Sam Hat','Viking Helmet','Wedding Veil','White Fedora','Witch Hat','Zebra Mane','Elf Hat','Winter Earmuffs'],
 glasses:['Blue Ski Goggles','Dark Ski Goggles','Eye Patch','Funky Glasses','Glasses SnowHost','Glasses','Red Ski Goggles','Sunglasses','Yellow Ski Goggles'],
 face:['Clown Nose','Elephant Nose','Mustache WestHost','Santa Beard','Sphinx Beard ArabHost','Uncle Sam Beard'],
 shirts:['Admiral Shirt SouthHost','Argyle Sweater','Black Sweater','Blue Vest','Circus Sweater','Clown Shirt','Clown Sweater CircHost','Clown Sweater','Cowboy Vest WestHost','Daredevil Sweater','Duck PJ Sweater','Easter Sweater','Elephant Sweater','Explorer Sweater','Flower Shirt','Giraffe Sweater','Golf Sweater','Gray Sweater','Hawaiian Shirt','Heart Sweater','Jones Shirt ArabHost','Lion Sweater','Maroon Sweater','Mexican Shirt WestHost','Orange Sweater','Pilgrim Sweater','Pink Sweater','Pirate Shirt SouthHost','Pirate Shirt','Plaid Sweater','Princess Shirt','Red Sweater','Red Vest','Reindeer Sweater','RingMaster Sweater CircHost','Santa Sweater','Sheriff Vest','Ski Sweater','Sorcerer Shirt','Sweater Pink SnowHost','Sweater Plaid SnowHost','TieDye Sweater','Tiger Sweater','Uncle Sam Sweater','Witch Sweater','Zebra Sweater','Bunny Sweater','Desert Camouflage Sweater','Elf Sweater','Jungle Camouflage Sweater','Winter Sweater'],
 pants:['Ameoba Pants','Buckskin Pants','Bunny Pants','Chainmail Pants','Chaps','Circus Pants','Clown Pants CircHost','Clown Pants','Daredevil Pants','Denim Pants','Desert Camouflage Pants','Duck PJ Pants','Easter Pants','Elephant Pants','Explorer Pants','Giraffe Pants','Golf Pants','Heart Pants','Jones Pants ArabHost','Jungle Camouflage Pants','Leather Pants','Leopard Pants','Lion Pants','Pilgrim Pants','Plaid Pants','Princess Pants','Reindeer Pants','Ripped Pants','Santa Pants','Ski Pants','Sorcerer Pants','Sphinx Pants ArabHost','TieDye Pants','Tiger Pants','Witch Pants','Wrap Pants','Zebra Pants','Elf Pants','Winter Pants'],
 socks:['Blue Mittens','Blue Socks','Camping Socks','Chainmail Sock','Cotton Socks','Cowboy Boots WestHost','Desert Camouflage Sock','Green Mittens','Jungle Camouflage Sock','Pink Socks','Plaid Socks','Red Mittens','Red Socks','Red Winter Socks','Sox Dark CircHost','Sox Dark SnowHost','Sox Preppy SnowHost','Tan Rib Mittens','White Socks'],
 accessories:['Epaulets Left SouthHost','Epaulets Right SouthHost','Jones Knife ArabHost','Sheriff Badge','Sherrif Star WestHost','Spur Left WestHost','Spur Right WestHost'],
 other:[],
};
test('every stock clothing module lands in exactly one kind by its own clothing text',context=>{
 const root=fileURLToPath(new URL('../build/assets/source/Resource/',import.meta.url));
 if(!NATIVE_GARMENT_RESOURCE_INVENTORY.every(m=>existsSync(root+m.container))){context.skip('Imported original clothing modules required');return;}
 assert.equal(NATIVE_GARMENT_RESOURCE_INVENTORY.length,196);
 const expected=new Map();for(const [kind,names]of Object.entries(STOCK))for(const name of names){assert.ok(!expected.has(name),name);expected.set(name,kind);}
 assert.equal(expected.size,196);assert.deepEqual(Object.keys(STOCK),CLOTHES_CLOSET_CATEGORIES);
 const files=new Map(NATIVE_GARMENT_RESOURCE_INVENTORY.map(m=>[m.container.slice(8).toLowerCase(),{...m,data:readFileSync(root+m.container)}]));
 const slice=(m,r)=>new Uint8Array(m.data.buffer,m.data.byteOffset+r.offset,r.size);
 let leases=0,loads=0;
 const world={getShlGlobals:()=>({field38:'C:\\Petz'}),getNativeModulePathBuffer:()=>new Uint8Array(260),
  loadLibraryA(path){assert.match(path,/^C:\\Petz\\Resource\\Clothes\\/);loads++;return files.get(path.slice(path.lastIndexOf('\\')+1).toLowerCase())??null;},freeLibrary(){loads--;return true;},
  findResource(m,name,type){const kind=String(type).toUpperCase(),key=String(name).toUpperCase();return m.resources.find(r=>r.type===kind&&r.name.toUpperCase()===key)??null;},
  loadResource(m,r){leases++;return slice(m,r);},lockResource:lease=>lease,freeResource(){leases--;return true;}};
 const landed=Object.fromEntries(CLOTHES_CLOSET_CATEGORIES.map(kind=>[kind,[]])),listed={...Object.fromEntries(CLOTHES_CLOSET_CATEGORIES.map(kind=>[kind,0]))};
 for(const m of files.values()){
  const name=m.container.slice(8,-4),rows=clothesClosetRowClothing(world,{field202:bytes(`\\Resource\\Clothes\\${name}.clo\0`)});
  assert.ok(rows.length>0,name);const kind=clothesClosetCategory(rows);landed[kind].push(name);assert.equal(kind,expected.get(name),`${name}: ${JSON.stringify(rows)}`);
  // Every added row names a base ball for both species; no flat row has one.
  const added=m.resources.some(r=>r.type==='CLZ'&&new TextDecoder('latin1').decode(slice(m,r)).includes('[Add Clothing]'));for(const row of rows)assert.equal(row.dog!==undefined&&row.cat!==undefined,added,name);
  // The game's own category of the garment's first clothing row (ClothingInfo +4) is the first line of the section it keeps: the first row's slot.
  for(const r of m.resources.filter(r=>r.type==='CLZ')){const lines=new TextDecoder('latin1').decode(slice(m,r)).split('\n').map(l=>l.split(';')[0].trim()),at=lines.findIndex(l=>l==='[Add Clothing]')>=0?lines.findIndex(l=>l==='[Add Clothing]'):lines.findIndex(l=>l==='[Flat Clothing]');
   assert.ok(at>=0,name);assert.equal(lines.slice(at+1).find(l=>l!==''),rows[0].slot,name);}
  // The closet lists the modules with a thumbnail: bit 2 of LoadInfo +314 and an ID of 15000 or more (4c9130), from resource 10/1003.
  const info=m.resources.find(r=>r.type==='10'&&r.name==='1003'),d=new DataView(m.data.buffer,m.data.byteOffset+info.offset,info.size);
  if((d.getInt32(0x48,true)&2)&&d.getInt16(0x44,true)>=15000)listed[kind]++;
 }
 assert.equal(leases,0);assert.equal(loads,0);
 assert.deepEqual(Object.fromEntries(Object.entries(landed).map(([k,v])=>[k,v.length])),{hats:65,glasses:9,face:6,shirts:51,pants:39,socks:19,accessories:7,other:0});
 assert.deepEqual(listed,{hats:64,glasses:9,face:6,shirts:50,pants:39,socks:17,accessories:4,other:0});assert.equal(Object.values(listed).reduce((a,b)=>a+b),189);
});

// A closet with the given garments (name, CLZ slot line), 5 columns of 3 cells, real geometry.
function fixture(garments,{filter=true}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2da:0,flag2db:0,field2f8:0,field2fc:0,field38:'C:\\Petz'},loads=[],sounds=[],draws=[],dirty=[];
 const modules=new Map(garments.map(([name,slot])=>[`${name}.clo`.toLowerCase(),{name:`Clot_${name.replaceAll(' ','')}`,clz:bytes(`[Add Clothing] ; ${name}\r\n${slot}\r\nend\r\n`)}]));
 const world={...heap.hostServices,...moduleServices(modules),getScriptCallbackGlobals:()=>({field4fc:3}),getShlGlobals:()=>shell,getNativeModulePathBuffer:()=>new Uint8Array(260),getNativeClothesClosetStackBytes:(_a,n)=>new Uint8Array(n),global66a094:null,global66a0a4:null,
  loadNativeClothesClosetDownload:(_type,path)=>{loads.push(String.fromCharCode(...path.subarray(0,path.indexOf(0))));return null;},playNativeClothesClosetSound:(_a,index)=>{sounds.push(index);},
  invokeNativeClothesClosetVirtual:(_actor,_table,slot,...args)=>{if(slot===0x48||slot===0x4c){dirty.push(slot);return;}throw Error(`unexpected closet slot ${slot.toString(16)}`);},
  drawNativeBitmap:(strip,frame,_port,rect)=>{draws.push({row:strip.row,frame,rect:[rect.field0,rect.field4,rect.field8,rect.fieldc]});},
  // A thumbnail frame's bounds, 42 by 30 (the frame rectangle these strips answer with).
  getNativeFilmstripFrameStackBytes:n=>{const b=new Uint8Array(n),d=new DataView(b.buffer),at=n===0x18?8:4;d.setInt32(at+8,42,true);d.setInt32(at+12,30,true);return b;}};
 const api=createNativeClothesCloset(world),actor=api.construct(world.allocateNativePetConstruction(0x3d34)),s=actor.execution,n=garments.length;
 const rect=(r,a)=>[r.field0,r.field4,r.field8,r.fieldc]=a;
 rect(s.field3cd0,[718,159,903,423]);rect(s.field3ce0,[655,149,968,432]);s.field3ccc=0;
 s.field3c24={fieldc:3,field148:{field88:2,field84:[{field10:'ButtA',field14:0},{field10:'ButtB',field14:2}]}}; //ClosetButtons.spr: the two arrows
 s.field3ca4.field0=world.allocateNativePetConstruction(n*0x430);s.field3ca4.field4=n;s.field3cbc.field0=world.allocateNativePetConstruction(n*4);s.field3cbc.field4=n;
 const rows=nativeLoadInfoRows(s.field3ca4.field0);
 garments.forEach(([name],i)=>{rows[i].field102.set(bytes(name+'\0'));rows[i].field202.set(bytes(`\\Resource\\Clothes\\${name}.clo\0`));heap.writePointer(s.field3cbc.field0,i*4,{row:i,fieldc:3,field11c:{field4:42,field0:30},field148:{field88:1,field84:[{field10:'AwayA',field14:0}]}});});
 const cells=createNativeHeapRecordViews(heap,s.field3d00.field0);
 for(let i=0;i<15;i++){const col=Math.trunc(i/3),row=i%3;rect(cells.record(i*16,16),[693+col*47,159+row*89,740+col*47,248+row*89]);}
 const events={shown:0,hidden:0,places:[],results:[],kinds:[]};
 if(filter)world.nativeClothesClosetFilter=createNativeClothesClosetFilter(world,{show:()=>events.shown++,hide:()=>events.hidden++,place:(...a)=>events.places.push(a),result:c=>events.results.push(c),kinds:k=>events.kinds.push(k)});
 const input=(x=0,y=0,down=0)=>{shell.field2f8=x;shell.field2fc=y;shell.flag2da=down;shell.flag2db=0;api.runClicks(actor,()=>{});};
 // A press on cell i, on its drawn thumbnail (the outer columns' lie outside ToysA): the module DownloadInfo::Load is asked for.
 const press=i=>{const before=loads.length;input(693+Math.trunc(i/3)*47+23,159+(i%3)*89+64,1);input(0,0,0);return loads.slice(before).map(p=>p.slice(p.lastIndexOf('\\')+1,-4));};
 const draw=()=>{draws.length=0;const all={field0:-9999,field4:-9999,field8:9999,fieldc:9999};api.draw(actor,all,all,{});return draws.filter(d=>d.row!==undefined).map(d=>d.row);};
 const wheel=(delta,x=800,y=300)=>{world.nativeMouseWheelDelta=delta;input(x,y,0);return world.nativeMouseWheelDelta;};
 const query=(text,kind)=>{world.nativeClothesClosetFilter.setQuery(text,kind);input();};
 const cooldowns=()=>{const d=new DataView(heap.bytes(s.field3d0c.field0).buffer,heap.bytes(s.field3d0c.field0).byteOffset);return Array.from({length:15},(_,i)=>d.getInt32(i*4,true));};
 const setCooldown=(i,v)=>{const b=heap.bytes(s.field3d0c.field0);new DataView(b.buffer,b.byteOffset).setInt32(i*4,v,true);};
 const names=()=>Array.from({length:s.field3ca4.field4},(_,i)=>String.fromCharCode(...rows[i].field102.subarray(0,rows[i].field102.indexOf(0))));
 return{heap,world,api,actor,s,shell,loads,sounds,dirty,events,input,press,draw,arrowsDrawn:()=>draws.filter(d=>d.row===undefined).map(d=>d.frame),wheel,query,cooldowns,setCooldown,names,rect,filter:world.nativeClothesClosetFilter};
}
// 20 garments: 7 columns (the last holds 2).
const GARMENTS=[['Top Hat','Hat'],['Red Sweater','Shirt'],['Blue Socks','Sock_BackL'],['Santa Hat','Hat'],['Pink Sweater','Shirt'],['Denim Pants','Pant'],['Sunglasses','Glasses'],['Witch Hat','Hat'],['Lion Pants','Pant_Long'],['Clown Nose','NoseThing'],
 ['Party Hat','Hat'],['Gray Sweater','Shirt'],['Red Socks','Sock_FrontR'],['Lion Mane','Hat2'],['Red Vest','Shirt'],['Spur Left','EarringL'],['Fez','Hat'],['Halo','Hat'],['Crown','Hat'],['Mystery Cape','Cape']];

test('with no query the closet draws, presses, scrolls and wheels exactly as without the filter',()=>{
 const plain=fixture(GARMENTS,{filter:false}),f=fixture(GARMENTS);
 for(const x of[plain,f]){x.s.field3ccc=1;x.input();}
 assert.equal(f.filter.view(f.actor),null);assert.equal(f.events.shown,1);assert.deepEqual(f.events.results,[]);
 // The strip's place: SizeA's left, top and right and the middle of the inventory (this world has no drawn backdrop: no colours).
 assert.deepEqual(f.events.places,[[655,149,968,810,291,655,968,-1,-1,-1,-1]]);f.input();assert.equal(f.events.places.length,1);
 assert.deepEqual(f.draw(),plain.draw());assert.deepEqual(f.draw(),[3,4,5,6,7,8,9,10,11,12,13,14,15,16,17]);
 for(const i of[0,4,14])assert.deepEqual(f.press(i),plain.press(i));assert.deepEqual(f.loads,['Santa Hat','Witch Hat','Halo'].map(n=>`\\Resource\\Clothes\\${n}.clo`));
 for(const delta of[-120,-120,-1200,120,3600,-240]){assert.equal(f.wheel(delta),plain.wheel(delta));assert.equal(f.s.field3ccc,plain.s.field3ccc);}
 assert.deepEqual(f.sounds,plain.sounds);assert.deepEqual(f.events.kinds,[[...CLOTHES_CLOSET_CATEGORIES]]);assert.equal(f.world.counts.loads,20,'each module is read once, for the list of kinds');assert.equal(f.heap.stackDiagnostics().frames,0);
});

// 40 garments: 14 columns (the last holds 1), so the corrected column runs 0..9.
const MANY=Array.from({length:40},(_,i)=>[`${i%2?'Wool':'Silk'} Hat ${i}`,i%4===3?'Shirt':'Hat']);
test('the wheel is one arrow step a notch, stops where the arrows stop and leaves what it does not take',()=>{
 const f=fixture(MANY,{filter:false}),arrow=fixture(MANY,{filter:false});
 // An arrow press: the button's rectangle pressed for one update (the first of its every-fourth-update repeats).
 arrow.rect(arrow.s.field3c60,[660,280,680,300]);arrow.rect(arrow.s.field3c70,[945,280,965,300]);
 const pressArrow=b=>{arrow.input(b?950:670,290,1);arrow.shell.flag2da=0;arrow.shell.flag2db=1;arrow.api.runClicks(arrow.actor,()=>{});return arrow.s.field3ccc;};
 // Toward the user (negative delta): the right arrow's step, one column; away: the left arrow's.
 assert.equal(f.wheel(-120),0);assert.equal(f.s.field3ccc,1);assert.equal(pressArrow(1),1);
 // The wheel's step is silent (owner decision); the arrow's press still plays CaseButt01 (sound 0).
 assert.deepEqual(f.sounds,[]);assert.deepEqual(arrow.sounds,[0]);
 assert.equal(f.wheel(120),0);assert.equal(f.s.field3ccc,0);assert.equal(pressArrow(0),0);
 // The ends (corrected: column 0 and the column that puts the last garment in the last shown column, 14 - 5 = 9):
 // a notch or a press there moves nothing and makes no sound.
 assert.equal(f.wheel(120),0);assert.equal(f.s.field3ccc,0);const quiet=arrow.sounds.length;pressArrow(0);assert.equal(arrow.s.field3ccc,0);assert.equal(arrow.sounds.length,quiet);
 for(let i=0;i<12;i++){f.wheel(-120);pressArrow(1);}assert.equal(f.s.field3ccc,9);assert.equal(arrow.s.field3ccc,9);assert.equal(arrow.sounds.length,2+9);
 // Several notches in one update: that many steps; every cooldown is cleared and the shelves and both arrows are dirty, as a step does.
 f.setCooldown(2,9);f.dirty.length=0;assert.equal(f.wheel(360),0);assert.equal(f.s.field3ccc,6);assert.deepEqual(f.cooldowns(),Array(15).fill(0));assert.deepEqual(f.dirty,[0x48,0x48,0x48]);
 // Partial notches (a touchpad) add up while the pointer stays on the shelves, and are marked kept for the update.
 f.world.nativeMouseWheelKept=false;assert.equal(f.wheel(-50),-50);assert.equal(f.world.nativeMouseWheelKept,true);assert.equal(f.s.field3ccc,6);assert.equal(f.wheel(-50-50),-100);assert.equal(f.wheel(-100-50),-30);assert.equal(f.s.field3ccc,7);
 // SizeA's edges (left and top inside, right and bottom outside), the arrows' places included; elsewhere the delta is left untouched.
 f.world.nativeMouseWheelKept=false;
 for(const [x,y,over]of[[655,149,true],[967,431,true],[660,290,true],[654,290,false],[968,290,false],[800,148,false],[800,432,false],[300,500,false]]){const column=f.s.field3ccc;assert.equal(f.wheel(120,x,y),over?0:120,`${x},${y}`);assert.equal(f.s.field3ccc,over?column-1:column,`${x},${y}`);}
 assert.equal(f.world.nativeMouseWheelKept,false);
 // It works while something is on the cursor, as the Case's wheel does.
 f.world.global66a094={};const held=f.s.field3ccc;assert.equal(f.wheel(-120),0);assert.equal(f.s.field3ccc,held+1);f.world.global66a094=null;
 // A same-room Case under the pointer keeps the wheel; one elsewhere, or in another room, does not.
 const area={},k={field0:NATIVE_CASE_TABLES.root,flag3667:1,field3b64:area,field140:700,field144:200,field148:900,field14c:400};f.s.field3b64=area;f.world.global66a820=area;f.world.global66ab54={execution:k};
 const at=f.s.field3ccc;assert.equal(f.wheel(120,800,300),120);assert.equal(f.s.field3ccc,at);assert.equal(f.wheel(120,800,410),0);assert.equal(f.s.field3ccc,at-1);
 k.field3b64={};assert.equal(f.wheel(-120,800,300),0);assert.equal(f.s.field3ccc,at);assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.deepEqual(f.sounds,[],'no wheel step made a sound');
});

// Original defect (bug-fixes.md "The clothes closet scrolls into empty shelves"): Sprite_CClo::RunClicks 4e5bf0 bounds
// the scroll column at 2 - columns on the left and rows / 3 - 1 on the right, so the last steps at either end show
// bare shelves; LoadClotData 4e6670 starts at (rows / 3) / 2 - columns / 2. The closet's 189 stock rows give -3 and 62.
test('the original closet scrolls three and four bare columns past its garments; corrected, none',()=>{
 const stock=Array.from({length:189},(_,i)=>[`Garment ${i}`,'Shirt']),bare=f=>{const drawn=new Set(f.draw().map(row=>Math.trunc(row/3)-f.s.field3ccc));return[0,1,2,3,4].filter(column=>!drawn.has(column)).length;};
 const arrows=f=>{f.rect(f.s.field3c60,[660,280,680,300]);f.rect(f.s.field3c70,[945,280,965,300]);return b=>{f.input(b?950:670,290,1);f.shell.flag2da=0;f.shell.flag2db=1;f.api.runClicks(f.actor,()=>{});return f.s.field3ccc;};};
 const shownArrows=f=>{f.draw();return f.arrowsDrawn();};
 // The original, kept behind world.nativeClothesClosetOriginalScroll for this record.
 const o=fixture(stock,{filter:false});o.world.nativeClothesClosetOriginalScroll=true;const press=arrows(o);o.s.field3ccc=29;
 for(let i=0;i<40;i++)press(0);assert.equal(o.s.field3ccc,-3);assert.deepEqual(o.draw(),[0,1,2,3,4,5]);assert.equal(bare(o),3);assert.deepEqual(shownArrows(o),[0,2]);
 for(let i=0;i<80;i++)press(1);assert.equal(o.s.field3ccc,62);assert.deepEqual(o.draw(),[186,187,188]);assert.equal(bare(o),4);assert.deepEqual(shownArrows(o),[0,2]);
 for(let i=0;i<70;i++)o.wheel(120);assert.equal(o.s.field3ccc,-3);for(let i=0;i<70;i++)o.wheel(-120);assert.equal(o.s.field3ccc,62);
 // Corrected (the default): column 0 to 63 - 5 = 58, by the arrows and by the wheel; every view is full.
 const f=fixture(stock,{filter:false}),step=arrows(f);f.s.field3ccc=29;
 for(let i=0;i<40;i++){step(0);assert.equal(bare(f),0);}assert.equal(f.s.field3ccc,0);assert.deepEqual(f.draw(),Array.from({length:15},(_,i)=>i));
 // An arrow that can move nothing is not drawn (frames: ButtA 0, ButtB 2).
 assert.deepEqual(shownArrows(f),[2]);step(1);assert.deepEqual(shownArrows(f),[0,2]);step(0);
 for(let i=0;i<80;i++){step(1);assert.equal(bare(f),0);}assert.equal(f.s.field3ccc,58);assert.deepEqual(f.draw(),Array.from({length:15},(_,i)=>174+i));assert.deepEqual(shownArrows(f),[0]);
 for(let i=0;i<70;i++){f.wheel(120);assert.equal(bare(f),0);}assert.equal(f.s.field3ccc,0);for(let i=0;i<70;i++){f.wheel(-120);assert.equal(bare(f),0);}assert.equal(f.s.field3ccc,58);
 // A last column that is not full ends the same way; a closet smaller than one view does not scroll and has no arrow.
 const odd=fixture(stock.slice(0,40),{filter:false});for(let i=0;i<30;i++)odd.wheel(-120);assert.equal(odd.s.field3ccc,9);assert.deepEqual(odd.draw(),Array.from({length:13},(_,i)=>27+i));
 for(const count of[1,14,15]){const small=fixture(stock.slice(0,count),{filter:false}),tap=arrows(small);small.wheel(-120);tap(1);small.wheel(120);tap(0);assert.equal(small.s.field3ccc,0,count);assert.deepEqual(small.draw(),Array.from({length:count},(_,i)=>i));assert.deepEqual(shownArrows(small),[]);assert.deepEqual(small.sounds,[]);}
 // With a filter the same holds for the filtered garments, and a new query never leaves the view in bare shelves.
 const q=fixture(stock);q.s.field3ccc=58;q.input();q.query('garment 1','');const view=q.filter.view(q.actor);assert.equal(view.count,100);assert.equal(view.last,29);
 for(let i=0;i<40;i++)q.wheel(-120);assert.equal(view.column,29);assert.deepEqual(q.draw(),view.rows.slice(87));assert.equal(q.draw().length,13,'the hundredth garment alone in the last column');assert.deepEqual(shownArrows(q),[0]);
 q.query('garment 18','');assert.equal(q.filter.view(q.actor).column,0);assert.deepEqual(q.draw(),[18,180,181,182,183,184,185,186,187,188]);assert.deepEqual(shownArrows(q),[]);
 q.query('','');assert.equal(q.s.field3ccc,58);assert.equal(q.draw().length,15);
});

test('a name narrows the rows, ignoring case, and clearing it restores the exact earlier view',()=>{
 const f=fixture(GARMENTS);f.s.field3ccc=2;f.input();const before={draw:f.draw(),names:f.names(),column:f.s.field3ccc};f.setCooldown(4,7);
 f.query('HAT','');const view=f.filter.view(f.actor);
 assert.deepEqual(view.rows,[0,3,7,10]);assert.equal(view.count,4);assert.equal(view.column,0);assert.equal(view.last,0);assert.deepEqual(f.events.results,[4]);
 // The new view is redrawn like a scroll: every cooldown cleared and the closet dirty.
 assert.deepEqual(f.cooldowns(),Array(15).fill(0));assert.ok(f.dirty.includes(0x4c));
 // Drawing and the press use the view from its first column; the closet's rows, their order and its own column stay.
 assert.deepEqual(f.draw(),[0,3,7,10]);assert.deepEqual(f.press(0),['Top Hat']);assert.deepEqual(f.press(3),['Party Hat']);assert.deepEqual(f.press(4),[]);
 assert.equal(f.s.field3ccc,2);assert.deepEqual(f.names(),before.names);
 // Four garments fit the five columns: the arrows and the wheel have nowhere to go.
 assert.equal(f.wheel(-120),0);assert.equal(view.column,0);assert.equal(f.wheel(120),0);assert.equal(view.column,0);assert.equal(f.s.field3ccc,2);
 f.query('sweater','');assert.deepEqual(f.filter.view(f.actor).rows,[1,4,11]);assert.deepEqual(f.events.results,[4,3]);
 f.query('','');assert.equal(f.filter.view(f.actor),null);assert.deepEqual(f.events.results,[4,3,-1]);
 assert.deepEqual(f.draw(),before.draw);assert.equal(f.s.field3ccc,before.column);assert.deepEqual(f.press(0),['Sunglasses']);assert.equal(f.world.counts.loads,20,'a name reads no module beyond the list of kinds');
});

test('a kind shows only that kind, combines with the name, and an empty result is an empty closet',()=>{
 const f=fixture(GARMENTS);f.s.field3ccc=2;f.input();const before=f.draw();
 // The kinds the closet holds were told at its first input, in list order; every module was read once and released.
 assert.deepEqual(f.events.kinds,[['hats','glasses','face','shirts','pants','socks','accessories','other']]);
 assert.equal(f.world.counts.loads,20);assert.equal(f.world.counts.frees,20);assert.equal(f.world.counts.leases,0);
 f.query('','hats');assert.deepEqual(f.filter.view(f.actor).rows,[0,3,7,10,13,16,17,18]);assert.deepEqual(f.draw(),[0,3,7,10,13,16,17,18]);assert.deepEqual(f.press(4),['Lion Mane']);
 f.query('','pants');assert.deepEqual(f.filter.view(f.actor).rows,[5,8]);
 f.query('','socks');assert.deepEqual(f.filter.view(f.actor).rows,[2,12]);
 f.query('','accessories');assert.deepEqual(f.filter.view(f.actor).rows,[15]);
 f.query('','face');assert.deepEqual(f.filter.view(f.actor).rows,[9]);
 f.query('','glasses');assert.deepEqual(f.filter.view(f.actor).rows,[6]);
 f.query('','other');assert.deepEqual(f.filter.view(f.actor).rows,[19]);
 // Both apply.
 f.query('red','shirts');assert.deepEqual(f.filter.view(f.actor).rows,[1,14]);assert.deepEqual(f.press(1),['Red Vest']);
 f.query('red','socks');assert.deepEqual(f.filter.view(f.actor).rows,[12]);
 // Nothing matches: an empty closet (count 0 for the hint), nothing to press, no error.
 f.query('zebra','hats');assert.equal(f.filter.view(f.actor).count,0);assert.equal(f.events.results.at(-1),0);assert.deepEqual(f.draw(),[]);for(let i=0;i<15;i++)assert.deepEqual(f.press(i),[]);assert.equal(f.wheel(-120),0);
 f.query('','');assert.equal(f.events.results.at(-1),-1);assert.deepEqual(f.draw(),before);assert.equal(f.s.field3ccc,2);
 assert.equal(f.world.counts.loads,20,'kinds are read once for the closet\'s rows');assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('the arrows and the wheel scroll the filtered rows in their own column, leaving the closet column',()=>{
 const many=Array.from({length:40},(_,i)=>[`${i%2?'Wool':'Silk'} Hat ${i}`,i%4===3?'Shirt':'Hat']),f=fixture(many);f.s.field3ccc=4;f.input();
 f.query('hat','hats');const view=f.filter.view(f.actor);
 // 30 hats: 10 columns, the view's column runs 0..5 (the last column in the last shown one).
 assert.equal(view.count,30);assert.equal(view.last,5);assert.deepEqual(f.draw(),view.rows.slice(0,15));
 assert.equal(f.wheel(-120),0);assert.equal(view.column,1);assert.deepEqual(f.draw(),view.rows.slice(3,18));assert.deepEqual(f.press(0),[many[view.rows[3]][0]]);
 assert.equal(f.wheel(-1200),0);assert.equal(view.column,5);assert.deepEqual(f.draw(),view.rows.slice(15,30));assert.equal(f.wheel(-120),0);assert.equal(view.column,5);assert.deepEqual(f.sounds,[]);
 assert.equal(f.wheel(240),0);assert.equal(view.column,3);
 // The closet's own arrows step the same column.
 f.rect(f.s.field3c60,[660,280,680,300]);f.rect(f.s.field3c70,[945,280,965,300]);
 const arrow=b=>{f.input(b?950:670,290,1);f.shell.flag2da=0;f.shell.flag2db=1;f.api.runClicks(f.actor,()=>{});};
 arrow(0);assert.equal(view.column,2);arrow(1);arrow(1);assert.equal(view.column,4);for(let i=0;i<4;i++)arrow(0);assert.equal(view.column,0);arrow(0);assert.equal(view.column,0);assert.equal(f.sounds.length,7,'each arrow step that moved played its sound');
 assert.equal(f.s.field3ccc,4);
 // A narrower query starts at its first column; the closet column still stays, and comes back with no query.
 f.wheel(-360);f.query('wool','hats');assert.equal(f.filter.view(f.actor).column,0);assert.equal(f.filter.view(f.actor).count,10);
 f.query('','');assert.equal(f.s.field3ccc,4);assert.equal(f.wheel(-120),0);assert.equal(f.s.field3ccc,5);
});

test('the filter closes when the closet stops running input, and follows a rebuilt closet list',()=>{
 const f=fixture(GARMENTS);f.s.field3ccc=1;f.input();f.filter.endUpdate();f.query('hat','hats');f.filter.endUpdate();
 assert.equal(f.filter.text(),'hat');assert.equal(f.filter.category(),'hats');assert.equal(f.events.hidden,0);
 // LoadClotData replaced the rows (a change in \Resource\Clothes): the view and the kinds are read again.
 nativeLoadInfoRows(f.s.field3ca4.field0)[1].field102.set(bytes('Sun Hat\0'));f.filter.changed();f.input();f.filter.endUpdate();
 assert.equal(f.events.kinds.length,2);assert.equal(f.world.counts.loads,40);assert.deepEqual(f.filter.view(f.actor).rows,[0,3,7,10]);
 // An update with no closet input (another scene): closed, emptied, and the closet is as it was.
 f.filter.endUpdate();assert.equal(f.events.hidden,1);assert.equal(f.filter.view(f.actor),null);assert.equal(f.filter.text(),'');assert.equal(f.filter.category(),'');assert.equal(f.s.field3ccc,1);
 f.filter.endUpdate();f.filter.close();assert.equal(f.events.hidden,1);
 // Back in the Salon: shown and placed again, with no query left.
 f.input();assert.equal(f.events.shown,2);assert.equal(f.events.places.length,2);assert.equal(f.filter.view(f.actor),null);assert.deepEqual(f.draw(),[3,4,5,6,7,8,9,10,11,12,13,14,15,16,17]);
 // The kinds are told again for the shown list; the rows did not change, so no module is read again.
 assert.equal(f.events.kinds.length,3);assert.equal(f.world.counts.loads,40);f.query('','socks');assert.deepEqual(f.filter.view(f.actor).rows,[2,12]);f.query('','');
 // A scene change closes it at once (native-world-update.js).
 f.query('fez','');f.filter.close();assert.equal(f.events.hidden,2);assert.equal(f.filter.view(f.actor),null);
});

test('a module the port cannot read, or one with no clothing text, is of no known kind',()=>{
 const none={getShlGlobals:()=>({field38:'C:\\Petz'}),...moduleServices(new Map([['a.clo',{name:'Clot_A'}],['b.clo',{}]]))},path=name=>({field202:bytes(`\\Resource\\Clothes\\${name}.clo\0`)});
 for(const name of['A','B','Missing']){assert.deepEqual(clothesClosetRowClothing(none,path(name)),[],name);assert.equal(clothesClosetCategory(clothesClosetRowClothing(none,path(name))),'other');}
 assert.equal(none.counts.loads,none.counts.frees);assert.equal(none.counts.leases,0);
});

// The wardrobe's artwork: a 24-bit bottom-up background surface (blue first) behind the renderer's +8, drawn here as
// wall, a dark side panel, the cabinet's wood and its darker top rail and shadow.
function artWorld({wall=[150,180,200],wood=[140,73,46],surface=8,depth=24}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),W=1024,H=768,stride=W*3,data=new Uint8Array(stride*H),put=(x,y,[r,g,b])=>{const i=(H-y-1)*stride+x*3;data[i]=b;data[i+1]=g;data[i+2]=r;};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)put(x,y,x>=640&&x<989&&y>=149?(x<655?[60,26,13]:y===152&&x>=690&&x<952?[13,6,4]:y>152&&y<157&&x>=690&&x<952?[33,15,8]:y<152&&x>=690&&x<952?[70,36,22]:wood):wall);
 const texture={},world={...heap.hostServices,getNativeTextureOrigin:(_s,o)=>Object.assign(o,{field0:0,field4:0}),getNativeTextureRectangle:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:W,fieldc:H}),getNativeTextureStride:()=>stride,getNativeTextureBitDepth:()=>depth,lockNativeTexturePixels:s=>{assert.equal(s,texture);world.locks++;return data;},unlockNativeTexturePixels:()=>{world.locks--;},locks:0};
 world.global668e30=world.allocateNativePetConstruction(0xbc);if(surface)heap.writePointer(world.global668e30,surface,texture);
 return{world,put,rect:{field0:655,field4:149,field8:968,fieldc:432}};
}
test('the strip takes its ends and colours from the wardrobe as the game draws it',()=>{
 const a=artWorld(),art=clothesClosetArt(a.world,a.rect);
 // The lit wood of the left post, the rail's wood, the shadow under the rail, the outline; the opening from the left
 // post's inner edge to the right post's on the shadow's row; the cabinet's own ends on the rail's row.
 assert.deepEqual(art,{frame:0x8c492e,rail:0x462416,inset:0x210f08,line:0x0d0604,left:690,right:952,outerLeft:640,outerRight:989});assert.equal(a.world.locks,0);
 // The backdrop itself (+4) serves when there is no composed background.
 assert.deepEqual(clothesClosetArt(artWorld({surface:4}).world,a.rect),art);
 // Another backdrop: other colours, the same ends while the wall is still brighter than the wood and the shadow darker.
 const night=clothesClosetArt(artWorld({wall:[160,172,210],wood:[120,60,70]}).world,a.rect);assert.deepEqual([night.frame,night.left,night.right,night.outerLeft,night.outerRight],[0x783c46,690,952,640,989]);
 // Wood so dark that the shadow under the rail is no darker than 0.35 of it: no opening is found, the closet's own rectangle serves.
 const flat=clothesClosetArt(artWorld({wall:[60,72,110],wood:[50,30,40]}).world,a.rect);assert.deepEqual([flat.left,flat.right,flat.outerLeft,flat.outerRight],[655,968,640,989]);
 // A wall no brighter than half again the wood within 48 pixels: the closet's own rectangle.
 const dim=clothesClosetArt(artWorld({wall:[150,90,60]}).world,a.rect);assert.deepEqual([dim.left,dim.right,dim.outerLeft,dim.outerRight],[690,952,655,968]);
 const far=artWorld();for(let x=989;x<1020;x++)far.put(x,150,[140,73,46]);assert.equal(clothesClosetArt(far.world,a.rect).outerRight,968);
 // No renderer, no background or another pixel format: no artwork.
 assert.equal(clothesClosetArt({},a.rect),null);assert.equal(clothesClosetArt(artWorld({surface:0}).world,a.rect),null);assert.equal(clothesClosetArt(artWorld({depth:8}).world,a.rect),null);
 // The controls' colours: light text on a dark inset, dark on a light one; plain greys without artwork.
 assert.deepEqual(clothesClosetLook(art.frame,art.rail,art.inset,art.line),{frame:'rgb(140, 73, 46)',rail:'rgb(70, 36, 22)',inset:'rgb(33, 15, 8)',line:'rgb(13, 6, 4)',text:'rgb(238, 228, 224)'});
 assert.equal(clothesClosetLook(0x8c492e,0x462416,0xf0e0d0,0x402010).text,'rgb(21, 11, 7)');
 assert.deepEqual(clothesClosetLook(-1,-1,-1,-1),{frame:'rgb(106, 106, 106)',rail:'rgb(74, 74, 74)',inset:'rgb(28, 28, 28)',line:'rgb(0, 0, 0)',text:'rgb(233, 233, 233)'});
 // The filter places the strip by the artwork, and again when the drawn backdrop changes.
 const places=[],filter=createNativeClothesClosetFilter(a.world,{place:(...args)=>places.push(args)}),s={field3ce0:a.rect,field3cd0:{field0:718,field4:159,field8:903,fieldc:423},field3ca4:{field0:null,field4:0},field3cf0:5,field3cf4:3};
 // (This closet is still empty, as before its first LoadClotData: the kinds of no rows are asked for without reading row storage.)
 const told=[],listing=createNativeClothesClosetFilter(a.world,{kinds:list=>told.push(list)});listing.input({execution:s},()=>{});assert.deepEqual(told,[[]]);
 filter.input({execution:s},()=>{});filter.input({execution:s},()=>{});assert.deepEqual(places,[[690,149,952,810,291,640,989,0x8c492e,0x462416,0x210f08,0x0d0604]]);
 a.put(663,157,[120,60,70]);filter.input({execution:s},()=>{});assert.equal(places.length,2);assert.deepEqual(places[1].slice(0,3).concat(places[1][7]),[690,149,952,0x783c46]);
});

// Deployment keys: closet.search and closet.category leave their control out; without both there is no filter at all.
test('the strip is always shown with the closet; hidden or disabled keys leave out their control, both leave no filter',()=>{
 for(const uiConfiguration of[{hidden:['closet']},{disabled:['closet']},{hidden:['closet.search'],disabled:['closet.category']}]){const world={};
  assert.equal(createBrowserClothesClosetFilter(world,{uiConfiguration,client:()=>{throw Error('no page element may be made');},overlay(){},i18n:{t:k=>k}}),null);assert.equal(world.nativeClothesClosetFilter,undefined);}
 for(const [uiConfiguration,search,kind]of[[{},true,true],[{hidden:['closet.search']},false,true],[{disabled:['closet.category']},true,false]]){
  const made=[],element=tag=>{const e={tag,style:{},dataset:{},children:[],attributes:{},listeners:{},hidden:false,value:'',ownerDocument:doc,appendChild(c){e.children.push(c);return c;},setAttribute(k,v){e.attributes[k]=v;},addEventListener(k,fn){e.listeners[k]=fn;},remove(){e.removed=true;},focus(){e.focused=true;}};made.push(e);return e;},doc={createElement:element,createElementNS:(_ns,tag)=>element(tag)},host=element('div');
  const a=artWorld(),records=[],filter=createBrowserClothesClosetFilter(a.world,{uiConfiguration,client:()=>host,overlay:r=>{for(const [e,key,value]of r.styles)e.style[key]=value;records.push(r);},i18n:{t:k=>k}});
  assert.equal(a.world.nativeClothesClosetFilter,filter);
  // The first closet input shows it, with no press: the strip in the opening, from post to post under the crown, 23 pixels high.
  const modules=moduleServices(new Map([['top hat.clo',{name:'Clot_TopHat',clz:bytes('[Add Clothing]\nHat\nend\n')}],['red vest.clo',{name:'Clot_RedVest',clz:bytes('[Flat Clothing]\nShirt\nend\n')}]]));Object.assign(a.world,modules,{getShlGlobals:()=>({field38:'C:\\Petz'})});
  const s={field3ce0:a.rect,field3cd0:{field0:718,field4:159,field8:903,fieldc:423},field3ca4:{field0:a.world.allocateNativePetConstruction(2*0x430),field4:2},field3cf0:5,field3cf4:3},rows=nativeLoadInfoRows(s.field3ca4.field0);
  ['Top Hat','Red Vest'].forEach((name,i)=>{rows[i].field102.set(bytes(name+'\0'));rows[i].field202.set(bytes(`\\Resource\\Clothes\\${name}.clo\0`));});
  filter.input({execution:s},()=>{});const root=host.children[0],find=key=>made.find(e=>e.dataset[key]==='true'),strip=find('closetFilterStrip'),bar=find('closetFilterBar');
  assert.equal(root.dataset.closetFilter,'true');assert.deepEqual([records.at(-1).x,records.at(-1).y,records.at(-1).hidden],[690,149,false]);assert.equal(strip.style.width,'262px');assert.equal(strip.style.height,'23px');
  // The cabinet's own ends, for the phone layout's stand: 50 left of the strip, 349 wide.
  assert.equal(strip.dataset.closetFilterStand,'-50,349');assert.equal(bar.style.padding,'2px');assert.equal(bar.style.borderWidth,'1px');assert.equal(bar.style.gap,'3px');
  assert.equal(bar.style.display,'flex');assert.equal(bar.style.width,'100%');assert.equal(made.some(e=>e.tag==='button'&&e.dataset.closetFilterClear!=='true'),false,'no button opens or closes the strip');
  assert.equal(Boolean(find('closetFilterField')),search);assert.equal(Boolean(find('closetFilterKind')),kind);
  // A recess in the cabinet's colours: the rail's wood on the bar, the shadow in the controls, the outline on the top and
  // left edges and the post's lit wood on the bottom and right ones, readable text.
  const edit=made.find(e=>e.tag==='input'),select=made.find(e=>e.tag==='select');
  assert.equal(bar.style.backgroundColor,'rgb(70, 36, 22)');
  for(const box of[bar,edit,select].filter(Boolean))assert.deepEqual([box.style.borderTopColor,box.style.borderLeftColor,box.style.borderBottomColor,box.style.borderRightColor],['rgb(13, 6, 4)','rgb(13, 6, 4)','rgb(140, 73, 46)','rgb(140, 73, 46)']);
  for(const control of[edit,select].filter(Boolean)){assert.equal(control.style.backgroundColor,'rgb(33, 15, 8)');assert.equal(control.style.color,'rgb(238, 228, 224)');}
  if(kind){assert.deepEqual(made.filter(e=>e.tag==='option'&&!e.removed).map(e=>e.value),['','hats','shirts']);assert.equal(select.style.width,search?'auto':'100%');}else assert.equal(modules.counts.loads,0,'no kinds are read without the list');
  // The controls only record the query; closet input applies it.
  if(search){edit.value='hat';edit.listeners.input();}if(kind){select.value='hats';select.listeners.change();}
  let redrawn=0;filter.input({execution:s},()=>redrawn++);assert.equal(redrawn,1);assert.equal(filter.text(),search?'hat':'');assert.equal(filter.category(),kind?'hats':'');assert.deepEqual(filter.view({execution:s}).rows,[0]);
  // Nothing matches: the line shows with that frame's record, in the cabinet's colours.
  if(search){edit.value='zz';edit.listeners.input();}else{select.value='pants';select.listeners.change();}
  filter.input({execution:s},()=>redrawn++);const hint=find('closetFilterEmpty');assert.equal(hint.style.display,'block');assert.equal(hint.style.backgroundColor,'rgb(70, 36, 22)');
  // Escape empties the query and gives the keys back to the game; the strip stays.
  let stopped=0;bar.listeners.keydown({key:'a'});bar.listeners.keydown({key:'Escape',preventDefault(){stopped++;},stopPropagation(){stopped++;}});assert.equal(stopped,2);assert.equal(host.focused,true);
  filter.input({execution:s},()=>redrawn++);assert.equal(filter.view({execution:s}),null);assert.equal(hint.style.display,'none');assert.equal(bar.style.display,'flex');assert.equal(records.at(-1).hidden,false);
  // The clear button empties the field only.
  if(search){edit.value='vest';edit.listeners.input();if(kind){select.value='shirts';select.listeners.change();}find('closetFilterClear').listeners.click();filter.input({execution:s},()=>{});assert.equal(filter.text(),'');assert.equal(filter.category(),kind?'shirts':'');}
  // A night backdrop repaints the strip with a frame's record.
  a.put(663,157,[120,60,70]);filter.input({execution:s},()=>{});assert.equal(bar.style.borderBottomColor,'rgb(120, 60, 70)');assert.equal(bar.style.backgroundColor,'rgb(70, 36, 22)');
  // Leaving the Salon hides it with a record and empties the query.
  filter.endUpdate();filter.endUpdate();assert.equal(records.at(-1).hidden,true);if(edit)assert.equal(edit.value,'');if(select)assert.equal(select.value,'');
 }
});
