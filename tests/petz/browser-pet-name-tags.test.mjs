// Draw name tags on petz, the game's side (web/petz/browser-pet-name-tags.js): the head point a Ballz draw gives, the
// frame's tags for the pets out in the room, when a list goes to the page, and the camera's part. The pets here are
// made by the port's own code and no saved pet file: registry rows through the pet registry, Ballz frames through the
// frame storage the draw itself reads, heap blocks for the sprites with the fields the module reads (+140 draw
// rectangle, +1c8, +3694). A whole pet drawn by the running game is left to a browser check.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserPetNameTags,nativePetHeadTop,stampBrowserPhotoNameTags} from '../../web/petz/browser-pet-name-tags.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorRemoval} from '../../web/petz/native-actor-removal.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {createNativeBallFrameStorage} from '../../web/petz/native-ball-frame-construction.js';
import {BROWSER_NAME_TAG_ROOM} from '../../web/shared/browser-name-tags.js';
import {ADOPTION_NAMES} from './test-pets.js';

// The pets' names, by role (tests/petz/test-pets.js); the one Latin-1 name below is the character case under test.
const FIRST=ADOPTION_NAMES.adopted,SECOND=ADOPTION_NAMES.secondAdopted;

const ansi=text=>Uint8Array.from(text+'\0',c=>c.charCodeAt(0));
// A Ballz of four base balls and one added ball: the body (area 1, the largest ball), a small ball of the head area
// (8: an eye), the head (area 8, the area's largest), an ear (area 11) larger than the head, and an added ball of the
// head area larger than everything. The frame's origin is (10, 20).
function ballzOf(heap,alloc,{head=[40,-30],radii=[30,12,20,25,60],areas=[1,8,8,11,8]}={}){
 const model=alloc(0x200),data=new DataView(heap.bytes(model).buffer,heap.bytes(model).byteOffset,0x200);
 areas.forEach((area,i)=>data.setInt32(0x74+i*4,area,true));
 // The frame as browser-ballz-pose-frames.js makes its own: registered bytes behind a frame view, points beside it.
 const frameBytes=heap.registerStaticStorage(new Uint8Array(0x550)),points=heap.registerStaticStorage(new Uint8Array(512*10));
 const frame=createNativeBallFrameStorage(frameBytes);heap.bindView(frame,frameBytes);frame.field544=points;
 const words=new DataView(frameBytes.buffer,frameBytes.byteOffset,0x550),at=new DataView(points.buffer,points.byteOffset,points.byteLength);
 words.setInt16(0,10,true);words.setInt16(2,20,true);
 radii.forEach((radius,i)=>words.setInt16(0x144+i*2,radius,true));
 [[0,0],[35,-28],head,[55,-45],[40,-30]].forEach(([x,y],i)=>{at.setInt16(i*10,x,true);at.setInt16(i*10+2,y,true);});
 const move=(x,y)=>{at.setInt16(20,x,true);at.setInt16(22,y,true);};
 return{ballz:{field150:4,field10c0:1,field184:model},frame,move,radius:i=>({set:value=>words.setInt16(0x144+i*2,value,true)})};
}
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>{const block=heap.hostServices.allocateNativePetConstruction(n);heap.bytes(block).fill(0);return block;};
 const world={...heap.hostServices,mapNativeLoadInfoId:id=>id,nextUnixTime:()=>0,global66a85c:alloc(64),global66a860:0};
 const registry=createNativePetRegistry(world,alloc(28));registry.constructDescriptors(4);registry.constructInfos(4);registry.bind();
 const rows=[];
 const adopt=(id,name)=>{const row=registry.appendDescriptor();row.field0=id;row.field2.set(ansi(name));rows.push(row);return row;};
 // A host as the game has it: its policy (+10c), its children (+110) and their count (+114). put and take change the
 // list as the game's own moves between hosts do.
 const hostOf=policy=>({flag8:1,field10c:policy,field110:alloc(256),field114:0});
 const put=(host,actor)=>{heap.writePointer(host.field110,host.field114*4,actor);host.field114++;};
 function take(host,actor){
  const kept=[];for(let i=0;i<host.field114;i++){const child=heap.readPointer(host.field110,i*4);if(child!==actor)kept.push(child);}
  for(let i=0;i<host.field114;i++)heap.writePointer(host.field110,i*4,kept[i]??null);
  host.field114=kept.length;
 }
 // The room (an area: policy 3) and its Case, a child of the room whose own host (policy 1) holds the pets put away.
 const area=hostOf(3),caseSprite=alloc(0x400);caseSprite.execution={field3430:hostOf(1)};
 world.global66a820=area;put(area,caseSprite);
 // A sprite out in the room: in the pet roster and in the room's list, with its draw rectangle and an unused host of its own.
 function pet(id,rect=[200,300,280,380],bytes=0x400){
  const actor=alloc(bytes);
  actor.execution={field140:rect[0],field144:rect[1],field148:rect[2],field14c:rect[3],field3694:id,flag1c8:0,field3430:{flag8:0,field10c:0,field110:null,field114:0}};
  heap.writePointer(world.global66a85c,world.global66a860*4,actor);world.global66a860++;
  put(area,actor);
  return actor;
 }
 const room={bitmap:'room',origin:{x:0,y:0}},other={bitmap:'portrait',origin:{x:0,y:0}};
 const surface={bitmapForSurface:destination=>destination.bitmap,bitmapOriginForSurface:destination=>destination.origin};
 const made=[],client={children:[],appendChild(node){this.children.push(node);},ownerDocument:{createElement(tag){const node={tag,dataset:{},style:{},attributes:{},setAttribute(k,v){this.attributes[k]=v;}};made.push(node);return node;}}};
 const canvas={width:640,height:480},records=[];
 const tags=createBrowserPetNameTags(world,{surface,pets:registry,client:()=>client,canvas:()=>canvas,overlay:record=>records.push(record)});
 const bounds=actor=>({field0:actor.execution.field140,field4:actor.execution.field144,field8:actor.execution.field148,fieldc:actor.execution.field14c});
 // The game draws the pet into the room's picture, then shows the picture.
 const draw=(actor,body,destination=room)=>world.nativePetNameTags.head(actor,body.ballz,body.frame,bounds(actor),destination);
 const show=(write={source:'room',x:0,y:0,sourceX:0,sourceY:0},target=canvas)=>world.nativePetNameTags.display(target,write);
 return{heap,alloc,world,registry,rows,adopt,pet,room,other,client,made,canvas,records,tags,draw,show,area,caseHost:caseSprite.execution.field3430,hostOf,put,take,body:options=>ballzOf(heap,alloc,options)};
}

test('queued travel clears tags before the backdrop changes and ignores late departing draws',()=>{
 const f=fixture(),pet=f.pet(1),body=f.body(),next=f.hostOf(3);
 f.adopt(1,FIRST);f.tags.use({on:true});f.draw(pet,body);f.show();
 assert.equal(f.records.at(-1).tags.length,1);
 f.world.nativePetNameTags.sceneRequested(next);
 assert.deepEqual(f.records.at(-1).tags,[]);
 f.draw(pet,body);f.show();assert.deepEqual(f.records.at(-1).tags,[]);
 f.put(next,pet);f.world.global66a820=next;
 f.show(null);f.show();assert.deepEqual(f.records.at(-1).tags,[]);
 f.draw(pet,body);f.show();assert.equal(f.records.at(-1).tags[0].name,FIRST);
});

test('a pet traveling between rooms gets a tag only after its first draw in the new room',()=>{
 const f=fixture(),actor=f.pet(1),body=f.body();
 f.adopt(1,FIRST);f.tags.use({on:true});f.draw(actor,body);f.show();
 const old=f.records.at(-1).tags[0];
 const next=f.hostOf(3);f.put(next,actor);f.world.global66a820=next;
 f.show();
 assert.deepEqual(f.records.at(-1).tags,[]);
 f.draw(actor,body);f.show();
 const fresh=f.records.at(-1).tags[0];
 assert.equal(fresh.name,FIRST);
 assert.notEqual(fresh.id,old.id,'the presenter cannot interpolate from the old room');
});

test('the head point is the top of the largest ball of the head area, placed as the draw places every ball',()=>{
 const {heap,alloc}=fixture(),body=ballzOf(heap,alloc);
 // Bounds corner (200, 300) - frame origin (10, 20) + the head's point (40, -30), up by its radius 20.
 assert.deepEqual(nativePetHeadTop(body.ballz,body.frame,{field0:200,field4:300,field8:280,fieldc:380}),{x:230,y:230});
 assert.deepEqual(nativePetHeadTop(body.ballz,body.frame,{field0:-50,field4:7,field8:30,fieldc:87}),{x:-20,y:-63});
 body.move(44,-36);assert.deepEqual(nativePetHeadTop(body.ballz,body.frame,{field0:200,field4:300}),{x:234,y:224},'it follows the pose');
 // The head grows (a pet's growth): its top goes up with its radius.
 body.radius(2).set(26);assert.deepEqual(nativePetHeadTop(body.ballz,body.frame,{field0:200,field4:300}),{x:234,y:218});
 // A larger ball of another area (the ear, the body) and an added ball are never the head; a ball that is not drawn
 // (radius 0) is not either: the area's other ball is then its largest.
 body.radius(2).set(0);assert.deepEqual(nativePetHeadTop(body.ballz,body.frame,{field0:200,field4:300}),{x:225,y:240});
 const none=ballzOf(heap,alloc,{areas:[1,2,3,11,8]});assert.equal(nativePetHeadTop(none.ballz,none.frame,{field0:200,field4:300}),null,'a model without a head ball');
});

test('with the option off the game has no name tag owner, and the Ballz draw calls it only when there is one',()=>{
 const f=fixture();
 assert.equal('nativePetNameTags' in f.world,false);
 f.tags.use({on:false,photos:false});assert.equal('nativePetNameTags' in f.world,false);assert.deepEqual(f.records,[]);assert.deepEqual(f.made,[]);
 f.tags.use({on:true});assert.equal(typeof f.world.nativePetNameTags.head,'function');
 f.tags.use({on:false});assert.equal('nativePetNameTags' in f.world,false);assert.deepEqual(f.records,[],'nothing was shown, so nothing is hidden');
 // The one place the game reaches it: the Ballz draw, read-only, beside the pose capture; the display write tells it of a frame.
 const drawing=['native-ballz-drawing.js','native-ballz-drawing-core.js'].map(name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8')).join('\n');
 assert.equal(drawing.match(/nativePetNameTags/g).length,1);assert.ok(drawing.includes('world.nativePetNameTags?.head(actor,ballz,frame,bounds,destination);'));
 const game=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
 assert.ok(game.includes('onDisplayWrite:(canvas,blit)=>{world.nativePetNameTags?.display(canvas,blit)'));
 // Nothing here writes the game's memory, draws on a surface or draws a random number.
 const source=readFileSync(new URL('../../web/petz/browser-pet-name-tags.js',import.meta.url),'utf8').replace(/^\/\/.*$/gm,'');
 assert.doesNotMatch(source,/writePointer|nextRandom|setInt(8|16|32)|setUint|\.execution\.[a-z0-9]+\s*=[^=]|bitmapPixels|drawNative/);
});

test('a frame\'s tags: every named pet out in the room, at its head point in the window\'s pixels, sent only when the list changed',()=>{
 const f=fixture();f.adopt(3000,FIRST);f.adopt(3001,SECOND);
 const firstPet=f.pet(3000),secondPet=f.pet(3001,[400,100,470,180]),a=f.body(),b=f.body({head:[30,-20]});
 f.tags.use({on:true});
 f.show();assert.deepEqual(f.records,[],'no pet drawn yet: nothing to send, and no element made');assert.deepEqual(f.made,[]);
 f.draw(firstPet,a);f.show();
 assert.equal(f.records.length,1);
 const [first]=f.records,host=first.element;
 assert.deepEqual(first,{seq:1,element:host,x:0,y:0,hidden:false,actor:null,styles:[],tags:[{id:1,name:FIRST,x:230,y:230}]});
 // The element the page draws in: made once in the main window's client, at its corner, under every window over the game.
 assert.deepEqual([f.made.length,f.client.children[0]===host,host.tag,host.dataset.petNameTags,host.attributes['aria-hidden']],[1,true,'div','true','true']);
 assert.deepEqual(host.style,{position:'absolute',left:'0',top:'0',width:'0',height:'0',zIndex:'0',pointerEvents:'none'});
 f.show();f.show();assert.equal(f.records.length,1,'the same list is not sent again');
 // The other pet is drawn: both tags, in the roster's order; a pet keeps its id.
 f.draw(secondPet,b);f.show();
 assert.deepEqual(f.records[1].tags,[{id:1,name:FIRST,x:230,y:230},{id:2,name:SECOND,x:420,y:40}]);assert.equal(f.records[1].seq,2);assert.equal(f.records[1].element,host);
 // A pet moved and drawn again: its new place, with the frame that has the drawing.
 a.move(46,-33);firstPet.execution.field140=206;firstPet.execution.field148=286;f.draw(firstPet,a);f.show();
 assert.deepEqual(f.records[2].tags[0],{id:1,name:FIRST,x:242,y:227});assert.equal(f.records[2].tags[1],f.records[1].tags[1],'unchanged entries can be shared across frame snapshots');
 assert.deepEqual(f.records[1].tags[0],{id:1,name:FIRST,x:230,y:230},'the earlier frame keeps its original position');
 // A pet whose rectangle moved without a new drawing (carried along): its head moved with it.
 secondPet.execution.field140+=3;secondPet.execution.field144-=5;f.show();
 assert.deepEqual(f.records[3].tags[1],{id:2,name:SECOND,x:423,y:35});
 assert.equal(f.made.length,1);
});

test('an empty roster avoids traversing the room for display and camera name tags',()=>{
 const f=fixture();
 f.tags.use({on:true,photos:true});
 Object.defineProperty(f.area,'field110',{get(){assert.fail('empty roster read the room child list');}});
 f.show();
 const area={field0:0,field4:0,field8:640,fieldc:480};
 assert.equal(f.tags.photo.room(area),0);
 assert.deepEqual(f.tags.photo.tags(area,{x:0,y:0}),[]);
 assert.deepEqual(f.records,[]);
});

test('the window\'s pixels: the surface\'s origin and the place the picture is shown at are added',()=>{
 const f=fixture();f.adopt(3000,FIRST);const firstPet=f.pet(3000),a=f.body();
 f.tags.use({on:true});f.room.origin={x:5,y:7};
 f.draw(firstPet,a);f.show({source:'room',x:10,y:20,sourceX:4,sourceY:6});
 assert.deepEqual(f.records[0].tags,[{id:1,name:FIRST,x:230+5+6,y:230+7+14}]);
});

test('which pets: named ones of the roster whose head was drawn into the room, on the screen',()=>{
 const f=fixture();f.adopt(3000,FIRST);f.adopt(3001,'');f.adopt(3002,'  ');
 const firstPet=f.pet(3000),blank=f.pet(3001),spaces=f.pet(3002),host=f.pet(0x3f5),a=f.body();
 // A sprite that is not in the roster (put away, or of another scene).
 const away=f.alloc(0x400);away.execution={field140:200,field144:300,field148:280,field14c:380,field3694:3000,flag1c8:0};
 f.tags.use({on:true});
 for(const actor of [firstPet,blank,spaces,host,away])f.draw(actor,a);
 f.show();
 assert.deepEqual(f.records.at(-1).tags.map(tag=>tag.name),[FIRST],'no name in the registry (a host has no row), no tag');
 // A pet being deleted is not tagged.
 firstPet.execution.flag1c8=1;f.show();assert.deepEqual(f.records.at(-1).tags,[]);
 firstPet.execution.flag1c8=0;f.show();assert.deepEqual(f.records.at(-1).tags,[],'await the returning pet’s first room draw');
 f.draw(firstPet,a);f.show();assert.equal(f.records.at(-1).tags.length,1);
 // A head off the window's left, right or bottom edge has no tag; above the top it keeps one (the drawing holds it on the screen).
 const sent=f.records.length;
 for(const [x,y,shown] of [[-300,300,false],[700,300,false],[200,600,false],[200,-200,true],[200,300,true]]){
  firstPet.execution.field140=x;firstPet.execution.field144=y;f.draw(firstPet,a);f.show();
  assert.equal(f.records.at(-1).tags.length,Number(shown),`${x},${y}`);
 }
 assert.ok(f.records.length>sent);
});

// Reported case: tags stayed on the floor of a room with no pet out, after leaving the Nursery. The pet
// roster holds every pet sprite, the ones in the Case too, so being in it does not mean being out.
test('a tag lives only while its pet is out in the room: put away or left in another room it is gone with the next frame, and a still pet keeps its tag',()=>{
 const f=fixture();f.adopt(3000,FIRST);f.adopt(3001,SECOND);
 const firstPet=f.pet(3000),secondPet=f.pet(3001,[400,100,470,180]),a=f.body(),b=f.body({head:[30,-20]});
 f.tags.use({on:true});f.draw(firstPet,a);f.draw(secondPet,b);f.show();
 assert.deepEqual(f.records.at(-1).tags.map(tag=>tag.name),[FIRST,SECOND]);
 // Frames go by in which neither pet is drawn again (they stand still): both keep their tags, and nothing is sent.
 const sent=f.records.length;for(let i=0;i<30;i++)f.show();assert.equal(f.records.length,sent);
 // One pet is put away: it is a child of the Case now, still in the pet roster, and no drawing tells of it.
 f.take(f.area,secondPet);f.put(f.caseHost,secondPet);f.show();
 assert.deepEqual(f.records.at(-1).tags,[{id:1,name:FIRST,x:230,y:230}],'the pet in the Case has no tag; the still pet keeps its own');
 // It comes back out: no tag from where it stood before; the tag returns with its drawing in the room.
 f.take(f.caseHost,secondPet);f.put(f.area,secondPet);f.show();
 assert.deepEqual(f.records.at(-1).tags.map(tag=>tag.name),[FIRST],'not drawn yet');
 secondPet.execution.field140=100;secondPet.execution.field148=170;f.draw(secondPet,b);f.show();
 assert.deepEqual(f.records.at(-1).tags,[{id:1,name:FIRST,x:230,y:230},{id:2,name:SECOND,x:120,y:40}]);
 // The player goes to another room and the pets stay behind: the new area has none of them, so no tag at all.
 const before=f.area;f.world.global66a820=f.hostOf(3);f.show();
 assert.deepEqual(f.records.at(-1).tags,[]);assert.equal(f.records.at(-1).hidden,false);
 for(let i=0;i<5;i++)f.show();assert.deepEqual(f.records.at(-1).tags,[]);
 // Back in the first room the pets are out again, and tagged once the room has drawn them.
 f.world.global66a820=before;f.show();assert.deepEqual(f.records.at(-1).tags,[]);
 f.draw(firstPet,a);f.draw(secondPet,b);f.show();assert.deepEqual(f.records.at(-1).tags.map(tag=>tag.name),[FIRST,SECOND]);
 // No area at all (between scenes), or an area whose list the camera would not enter: no tag.
 f.world.global66a820=null;f.show();assert.deepEqual(f.records.at(-1).tags,[]);
 f.world.global66a820=before;f.draw(firstPet,a);f.show();assert.equal(f.records.at(-1).tags.length,1);
 before.field10c=1;f.show();assert.deepEqual(f.records.at(-1).tags,[]);
});

test('returning a pet to the Case clears its published name before another room frame',()=>{
 const f=fixture();
 f.adopt(3000,FIRST);f.adopt(3001,SECOND);
 const first=f.pet(3000,undefined,0x3b69),second=f.pet(3001,[400,100,470,180],0x3b69);
 const body=f.body(),removal=createNativeActorRemoval(f.world),table={address:0x5b88c0};
 first.execution.field0=second.execution.field0=table;
 f.world.getShell=()=>null;
 f.tags.use({on:true});f.draw(first,body);f.draw(second,body);f.show();
 const last=()=>f.records.at(-1).tags;
 const [firstTag,secondTag]=last();
 assert.deepEqual(last().map(tag=>tag.name),[FIRST,SECOND]);

 removal.invoke(second,table,0x6c,1);
 assert.deepEqual(last(),[firstTag], 'the peer keeps its tag before the next display write');
 f.draw(second,body); // A late draw before the marked sprite leaves the room.
 removal.invoke(second,table,0x6c,0);
 f.show();
 assert.deepEqual(last(),[firstTag], 'restoring availability cannot reveal the cached head');
 second.execution.field140+=40;second.execution.field148+=40;
 f.draw(second,body);f.show();
 assert.deepEqual(last().map(({name,x})=>[name,x]),[[FIRST,firstTag.x],[SECOND,secondTag.x+40]]);

 removal.invoke(first,table,0x6c,1);
 removal.invoke(second,table,0x6c,1);
 assert.deepEqual(last(),[], 'returning the last pet clears the overlay with the room idle');
});

test('a pet inside another sprite that is out (carried) is out too, as for the camera; the camera\'s part follows the same rule',()=>{
 const f=fixture();f.adopt(3000,FIRST);f.adopt(3001,SECOND);
 const firstPet=f.pet(3000),secondPet=f.pet(3001),a=f.body(),b=f.body({head:[30,-20]});
 // The second pet is a child of the first one's own host (policy 3, in use), not of the room.
 f.take(f.area,secondPet);firstPet.execution.field3430=f.hostOf(3);f.put(firstPet.execution.field3430,secondPet);
 f.tags.use({on:true});f.draw(firstPet,a);f.draw(secondPet,b);f.show();
 assert.deepEqual(f.records.at(-1).tags.map(tag=>tag.name),[FIRST,SECOND]);
 // The same pet inside a host of another policy (the Case) is not.
 f.take(firstPet.execution.field3430,secondPet);f.put(f.caseHost,secondPet);f.show();
 assert.deepEqual(f.records.at(-1).tags.map(tag=>tag.name),[FIRST]);
 const area={field0:0,field4:0,field8:640,fieldc:480},photo=f.world.nativePetNameTags.photo;
 assert.deepEqual(photo.tags(area,{x:0,y:0}).map(tag=>tag.name),[FIRST],'a photo has no tag of a pet that is put away');
});

test('only the game\'s own drawing of the room counts: another surface and the port\'s in-between poses are left out',()=>{
 const f=fixture();f.adopt(3000,FIRST);const firstPet=f.pet(3000),a=f.body(),portrait=f.body({head:[5,-5]});
 f.tags.use({on:true});f.draw(firstPet,a);f.show();assert.deepEqual(f.records[0].tags,[{id:1,name:FIRST,x:230,y:230}]);
 // The pet's picture is drawn somewhere else (its portrait, a photo's own surface): the room's head point stays.
 f.draw(firstPet,portrait,f.other);f.show();assert.equal(f.records.length,1);
 // An in-between pose (browser-ballz-pose-frames.js render) is the port's drawing, not the game's.
 f.world.nativeBallzPoseFrames={rendering:true};a.move(60,-60);f.draw(firstPet,a);f.show();assert.equal(f.records.length,1);
 f.world.nativeBallzPoseFrames={rendering:false};f.draw(firstPet,a);f.show();assert.deepEqual(f.records[1].tags,[{id:1,name:FIRST,x:250,y:200}]);
 // Another window's picture is not the room: nothing is sent for it and it does not change where the room is shown.
 a.move(40,-30);f.draw(firstPet,a);f.show({source:'room',x:50,y:50,sourceX:0,sourceY:0},{width:100,height:100});assert.equal(f.records.length,2);
 f.show();assert.deepEqual(f.records[2].tags,[{id:1,name:FIRST,x:230,y:230}]);
 // A head point drawn before the room was ever shown belongs to the room only if its surface is the room's.
 const g=fixture();g.adopt(3000,FIRST);const pet=g.pet(3000);g.tags.use({on:true});
 g.draw(pet,g.body(),g.other);g.show();assert.deepEqual(g.records,[]);
});

test('turning the option off hides the tags at once and takes the owner away; on again shows them without waiting for a drawing',()=>{
 const f=fixture();f.adopt(3000,FIRST);const firstPet=f.pet(3000),a=f.body();
 f.tags.use({on:true});f.draw(firstPet,a);f.show();
 const host=f.records[0].element;
 f.tags.use({on:false});
 assert.deepEqual(f.records[1],{seq:2,element:host,x:0,y:0,hidden:true,actor:null,styles:[],tags:[]});assert.equal('nativePetNameTags' in f.world,false);
 f.tags.use({on:false});assert.equal(f.records.length,2);
 f.tags.use({on:true});
 assert.deepEqual(f.records[2],{seq:3,element:host,x:0,y:0,hidden:false,actor:null,styles:[],tags:[{id:1,name:FIRST,x:230,y:230}]});
 // The photo box alone keeps the head points and shows nothing.
 const g=fixture();g.adopt(3000,FIRST);const pet=g.pet(3000);
 g.tags.use({photos:true});g.draw(pet,g.body());g.show();g.show();assert.deepEqual(g.records,[]);assert.deepEqual(g.made,[]);
 g.tags.use({on:true,photos:true});assert.equal(g.records.length,1,'the box ticked later shows the tags at once from them');
 g.tags.use({photos:true});assert.equal(g.records.at(-1).hidden,true);assert.equal(typeof g.world.nativePetNameTags.head,'function');
});

test('a name is the registry\'s, as the game shows it, and a new name is taken up within twenty pictures',()=>{
 const f=fixture(),row=f.adopt(3000,'Zo\xeb');const firstPet=f.pet(3000),a=f.body();
 f.tags.use({on:true});f.draw(firstPet,a);f.show();assert.equal(f.records[0].tags[0].name,'Zoë');
 row.field2.fill(0);row.field2.set(ansi('Caf\x80'));
 for(let i=0;i<20;i++)f.show();
 assert.equal(f.records.at(-1).tags[0].name,'Caf€','Windows-1252, as the game\'s own text');assert.equal(f.records.length,2);
});

test('the camera: the room a photo needs above its pets\' heads, and their tags in the photo\'s pixels',()=>{
 const f=fixture();f.adopt(3000,FIRST);f.adopt(3001,SECOND);
 const firstPet=f.pet(3000),secondPet=f.pet(3001,[400,100,470,180]),a=f.body(),b=f.body({head:[30,-20]});
 const full={field0:0,field4:0,field8:640,fieldc:480};
 assert.equal(f.tags.photo.names(full),FIRST+' & '+SECOND,'the gallery reads names with both tag options off');
 assert.equal(f.tags.photo.names(full,new Set([secondPet])),SECOND,'a cutout draws only the collected sprites');
 assert.equal(f.tags.photo.names({...full,field8:300}),FIRST,'a pet outside the crop is omitted');
 f.tags.use({photos:true});
 const photo=f.world.nativePetNameTags.photo,area={field0:200,field4:225,field8:280,fieldc:380};
 // Before any drawing a pet counts as reaching its rectangle's top: the whole room, and no tag yet.
 assert.equal(BROWSER_NAME_TAG_ROOM,19);assert.equal(photo.room(area),19);assert.deepEqual(photo.tags(area,{x:200,y:206}),[]);
 f.show();f.draw(firstPet,a);f.draw(secondPet,b);
 // The head's top is at 230, five pixels under the photo's top: fourteen more are needed.
 assert.equal(photo.room(area),14);
 assert.equal(photo.room({...area,field4:100}),0,'room enough already');assert.equal(photo.room({...area,field4:230}),19);assert.equal(photo.room({...area,field4:260}),19,'never more than a tag\'s room');
 // The photo's rectangle moved up by that room; its corner is the tags' origin. Only the pets it touches.
 area.field4-=14;
 assert.deepEqual(photo.tags(area,{x:area.field0,y:area.field4}),[{name:FIRST,x:30,y:19}]);
 assert.deepEqual(photo.tags({field0:0,field4:0,field8:640,fieldc:480},{x:0,y:0}),[{name:FIRST,x:230,y:230},{name:SECOND,x:420,y:40}]);
 assert.equal(photo.room({field0:0,field4:0,field8:10,fieldc:10}),0,'no pet in the photo');
 assert.deepEqual(f.records,[],'the camera sends nothing to the page');
});

// A canvas whose drawing covers the top left pixel wholly in white and nothing else.
function tagCanvas(width,height,made){
 const drawn=new Uint8ClampedArray(width*height*4);drawn.set([255,255,255,255]);
 const context={font:'',save(){},restore(){},measureText:name=>({width:name.length*6}),strokeText(...call){made.push(['stroke',...call]);},fillText(...call){made.push(['fill',...call]);},getImageData:()=>({data:drawn})};
 return{getContext:()=>context};
}
// A 24-bit bottom-up DIB of 3 by 2 pixels, each pixel's bytes its own number.
function dib(bits=24){
 const bytes=new Uint8Array(40+24),header=new DataView(bytes.buffer);
 header.setUint32(0,40,true);header.setInt32(4,3,true);header.setInt32(8,2,true);header.setUint16(12,1,true);header.setUint16(14,bits,true);
 for(let i=40;i<64;i++)bytes[i]=i;
 return bytes;
}

test('a photo\'s tags are stamped on its own bytes: only the pixels a tag took change, and they are told',()=>{
 const photo=dib(),before=photo.slice(),made=[];
 const taken=stampBrowserPhotoNameTags(photo,[{name:FIRST,x:1,y:1}],(width,height)=>{assert.deepEqual([width,height],[3,2]);return tagCanvas(width,height,made);});
 assert.deepEqual([...taken],[1,0,0,0,0,0],'rows from the top');
 assert.deepEqual(made.map(call=>call.slice(0,2)),[['stroke',FIRST],['fill',FIRST]]);
 // The top row is the DIB's second (rows from the bottom, 12 bytes a row): its first pixel is white now.
 const expected=before.slice();expected.set([255,255,255],40+12);
 assert.deepEqual([...photo],[...expected]);
 // Nothing to draw, no canvas, or a picture that is not a 24-bit DIB: the bytes are not touched.
 for(const [bytes,tags,canvas] of [[dib(),[],(w,h)=>tagCanvas(w,h,[])],[dib(),[{name:FIRST,x:1,y:1}],null],[dib(8),[{name:FIRST,x:1,y:1}],(w,h)=>tagCanvas(w,h,[])],[dib().subarray(0,50),[{name:FIRST,x:1,y:1}],(w,h)=>tagCanvas(w,h,[])],[dib(),[{name:'',x:1,y:1}],(w,h)=>tagCanvas(w,h,[])]]){
  const kept=bytes.slice();assert.equal(stampBrowserPhotoNameTags(bytes,tags,canvas),null);assert.deepEqual([...bytes],[...kept]);
 }
});

test('the Petz Photo dialog asks for tags only with its Name tags box ticked, around the capture it always made',()=>{
 const source=readFileSync(new URL('../../web/petz/native-photo-dialog.js',import.meta.url),'utf8');
 assert.ok(source.includes("nameTags:o?.nameTags===true};"),'the box is read with the other two');
 // Unticked (or with no head points kept) tagged is null: the rectangle, the capture and the photo are untouched.
 assert.ok(source.includes('const tagged=chosen.nameTags?world.nativePetNameTags?.photo??null:null;if(tagged)area.field4=(area.field4-tagged.room(area))|0;'));
 assert.ok(source.includes("if(tagged&&!nil(world.global65975c))stampNameTags(tagged,area,byte(shell(),0x3e5)[0]);"));
 const collect=source.indexOf('collect(target().execution.field32fc,area,list,chosen.toys);'),room=source.indexOf('tagged.room(area)'),capture=source.indexOf("world.global65975c=capture(global('global668e30'),list,area,byte(shell(),0x3e5)[0],chosen)??0;"),stamp=source.indexOf('stampNameTags(tagged,area,byte('),kept=source.indexOf('yield* save(file,world.global65975c,true);');
 assert.ok(collect>0&&collect<room&&room<capture&&capture<stamp&&stamp<kept,'the sprites are gathered, the room is added, the photo is taken, stamped, then kept');
 const game=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
 assert.ok(game.includes('world.getBrowserPhotoOptions=()=>({toys:photoFormat.toys,transparent:photoFormat.transparent,nameTags:photoFormat.nameTags===true});'));
});
