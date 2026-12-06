import test from 'node:test';
import assert from 'node:assert/strict';
import {createWideSnowFixtureBackdrop,createWideSnowSmoke} from '../../web/petz/native-wide-snow-fixtures.js';
import {createNativeTextureSpritePixels} from '../../web/petz/native-texture-sprite-pixels.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeWideRoom} from '../../web/petz/native-wide-room.js';
import {nativeSnowScenePropTables} from '../../web/petz/native-snow-scene-props.js';

function film(){
 const descriptor=new Uint8Array(4*24),d=new DataView(descriptor.buffer);
 // Literal palette indexes 250 and 253 are opaque in mode 1. Only skip runs
 // are transparent, and the sheet origin differs from every placed tree.
 const payload=Uint8Array.of(14,0,0,0,1,250,129,2,3,4,130,2,5,253),source=new Uint8Array(payload.length*4);
 for(let i=0;i<4;i++){
  const at=i*24;d.setInt16(at,400,true);d.setInt16(at+2,500,true);
  d.setUint16(at+8,2,true);d.setUint16(at+10,4,true);d.setUint32(at+12,i*payload.length,true);d.setUint32(at+20,1,true);
  source.set(payload,i*payload.length);
 }
 const sprite={field14:0,field1c:4,field18:descriptor,field8:source};
 return {fieldc:1,field112:0,field148:{field84:[sprite],field88:1}};
}

test('Snow tree masks sample actual placement and keep geese visible only through native transparent runs',()=>{
 const source=film(),entry=source.field148.field84[0],before=entry.field8.slice(),descriptors=entry.field18.slice();
 const stride=1920*3,backdrop=new Uint8Array(stride*1080),shade=createWideSnowFixtureBackdrop(backdrop,stride);
 const locations=[[0,22],[41,1],[856,1],[991,41]],surface={};
 const pixels=new Uint8Array(8*6*3),views={lock:()=>pixels,unlock(){},stride:()=>24,bitDepth:()=>24,
  origin:(_surface,out)=>Object.assign(out,{field0:0,field4:0}),
  rectangle:(_surface,out)=>Object.assign(out,{field0:0,field4:0,field8:8,fieldc:6}),
  palette:()=>assert.fail('the sampled tree is true color')};
 const drawing=createNativeTextureSpritePixels({},views),actor={execution:{field140:0,field144:0}};
 for(const [index,[x,y]]of locations.entries()){
  Object.assign(actor.execution,{field140:x,field144:y});
  for(let row=0;row<2;row++)for(let col=0;col<4;col++)backdrop.set([index+11,row*4+col+21,index+31],(1079-y-row)*stride+(448+x+col)*3);
  const mapped=shade(actor,source,index),sprite=mapped.field148.field84[0];
  assert.equal(shade(actor,source,index),mapped);assert.equal(mapped.field112,index);
  assert.equal(new DataView(sprite.field18.buffer).getUint32(20,true),2);
  pixels.fill(9); // A goose has already drawn behind the stationary tree.
  assert.equal(drawing.blit(sprite,0,surface,{field0:2,field4:1,field8:6,fieldc:3},{field0:0,field4:0}),true);
  const expected=new Uint8Array(pixels.length).fill(9);
  for(const [row,col]of [[0,0],[0,2],[0,3],[1,2],[1,3]])expected.set([index+11,row*4+col+21,index+31],(5-1-row)*24+(2+col)*3);
  assert.deepEqual(pixels,expected,'opaque tree pixels occlude, transparent runs keep the goose');
 }
 assert.deepEqual(entry.field8,before);assert.deepEqual(entry.field18,descriptors);
 actor.execution.field140=-449;assert.equal(shade(actor,source,0),source);
 assert.equal(shade(actor,source,99),source);assert.equal(shade(actor,{fieldc:2},0).fieldc,2);
});

test('Snow smoke uses all atlas cells, preserves native frames, and blends soft edges without opaque sky',()=>{
 const descriptors=new Uint8Array(24*24),d=new DataView(descriptors.buffer),rgba=new Uint8Array(192*320*4);
 const nativePixels=Uint8Array.of(4,0,0,0),source={fieldc:1,field148:{field84:[{field14:0,field1c:24,field18:descriptors,field8:nativePixels}],field88:1}};
 for(let index=0;index<24;index++){
  d.setInt16(index*24,500+index,true);d.setInt16(index*24+2,100,true);
  d.setUint16(index*24+8,2,true);d.setUint16(index*24+10,4,true);d.setUint32(index*24+20,1,true);
  for(const [row,col,alpha]of [[0,0,255],[0,1,128],[0,2,0],[0,3,64],[1,0,255]]){
   const at=((Math.floor(index/6)*80+row)*192+(index%6)*32+col)*4;
   rgba.set([index+50,row+100,col+150,alpha],at);
  }
 }
 const before=descriptors.slice(),stride=1920*3,backdrop=new Uint8Array(stride*1080),actor={execution:{field140:583,field144:0}};
 for(let row=0;row<2;row++)for(let col=0;col<4;col++)backdrop.set([10,20,30],(1079-row)*stride+(448+583+col)*3);
 const shade=createWideSnowSmoke(backdrop,stride,rgba),pixels=new Uint8Array(8*6*3),surface={};
 const drawing=createNativeTextureSpritePixels({},{lock:()=>pixels,unlock(){},stride:()=>24,bitDepth:()=>24,
  origin:(_surface,out)=>Object.assign(out,{field0:0,field4:0}),
  rectangle:(_surface,out)=>Object.assign(out,{field0:0,field4:0,field8:8,fieldc:6}),palette:()=>assert.fail('smoke uses RGBA art')});
 let first;
 for(let index=0;index<24;index++){
  const mapped=shade(actor,source,index),sprite=mapped.field148.field84[0];first??=mapped;
  assert.equal(mapped.field112,index);assert.deepEqual(sprite.field18.subarray(0,12),descriptors.subarray(index*24,index*24+12));
  assert.equal(shade(actor,source,index),mapped);pixels.fill(9);
  assert.equal(drawing.blit(sprite,0,surface,{field0:2,field4:1,field8:6,fieldc:3},{field0:0,field4:0}),true);
  const expected=new Uint8Array(pixels.length).fill(9);
  for(const [row,col,alpha]of [[0,0,255],[0,1,128],[0,3,64],[1,0,255]]){
   const rgb=[index+50,row+100,col+150],bgr=[10,20,30].map((under,c)=>Math.trunc((rgb[2-c]*alpha+under*(255-alpha))/255));
   expected.set(bgr,(5-1-row)*24+(2+col)*3);
  }
  assert.deepEqual(pixels,expected,'transparent smoke pixels keep the bird and soft pixels match the room lighting');
 }
 assert.equal(shade(actor,source,0),first,'cycling the animation reuses its bounded frame cache');
 actor.execution.field140++;assert.notEqual(shade(actor,source,0),first,'moving the actor samples its new backdrop');
 assert.equal(shade(actor,source,24),source);assert.deepEqual(descriptors,before);assert.deepEqual(nativePixels,Uint8Array.of(4,0,0,0));
});

test('Snow fixture stage hook follows installed lighting and restores original films in Classic and travel scenes',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),gdi=createBrowserSurfacePlatform(heap);
 const shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
 Object.assign(shell,{field298:24,field290:1024,field294:768,field2a4:1024,field2a8:768,field2b4:1024,field2b8:768});
 const info=heap.registerStaticStorage(new Uint8Array(1064)),header=new DataView(info.buffer);
 header.setUint32(0,40,true);header.setUint16(12,1,true);
 const world={...heap.hostServices,...gdi.hostServices,getShell:()=>shell,getShlGlobals:()=>shell,
  global662cb0:info,global6626b4:gdi.createMemoryContext(),global6626b8:gdi.createMemoryContext(),global668e20:16,
  initializeNativeScreenSurface464790(){},global663500:{},global66a820:{},
  restoredRoomSet:{'Snow Scene':{},'Snow SceneTrn':{}},readNativeAreaHelpOption:(_registry,_key,out)=>{out[0]=0;}};
 world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);
 const surfaces=createNativeWorldRendererSurfaces(world),source=surfaces.constructSurface(world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface(source,{field0:0,field4:0,field8:1024,fieldc:768},24,0,1,0);
 const wide=createNativeWideRoom({world,heap,canvas:{width:1024,height:768},resizeWindow(){},notify(){}});
 Object.assign(world,wide.hostServices);
 const module={container:'Area/Snow Scene.env',sha256:'3648acbad9c0cf02f4ebc93ca745dd267264668358a227c9cf9988a8210d0d63'};
 const tables=nativeSnowScenePropTables(module),tree={execution:{field0:tables.tree.root,field140:41,field144:1}},sourceFilm=film();
 const smoke={execution:{field0:tables.smoke.root,field140:583,field144:0}},atlas=new Uint8Array(192*320*4);atlas.set([90,100,110,128]);
 const geese=[tables.geeseNS.root,tables.geeseEW.root].map(field0=>({execution:{field0,field140:-450,field144:-3}}));
 const nightAtlas=new Uint8Array(192*322*4);nightAtlas.set(atlas);
 for(let i=0;i<256;i++)nightAtlas.set([i,21,43,255],atlas.length+i*4);
 const bitmap={},art=new Uint8Array(1920*1080*4).fill(173),paint=rgb=>{
  art.set([...rgb,255],(1920+448+41)*4);art.set([...rgb,255],(448+583)*4);
 };
 const sampled=view=>[...view.field148.field84[0].field8.slice(5,8)];
 world.rememberRoomBitmap(bitmap,new TextEncoder().encode('\\Art\\Sprites\\Area\\SnowScene\\SnowScene.bmp\0'),module.container);
 world.selectRoomBitmap(bitmap,source);paint([11,21,31]);
 assert.equal(wide.install('p4-snowscene',art),false,'backdrop and smoke must install together');
 assert.equal(wide.install('p4-snowscene',art,undefined,new Uint8Array(4)),false);
 assert.equal(wide.install('p4-snowscene',art,undefined,atlas),true);
 const day=world.shadeWideRoomFixture(tree,sourceFilm,0);assert.deepEqual(sampled(day),[31,21,11]);
 const smokeDay=world.shadeWideRoomFixture(smoke,sourceFilm,0);
 assert.deepEqual(sampled(smokeDay),[70,60,50]);
 for(const table of [tables.geeseNS.root,tables.geeseEW.root,tables.lights.root,{...tables.tree.root}]){
  assert.equal(world.shadeWideRoomFixture({execution:{...tree.execution,field0:table}},sourceFilm,0),sourceFilm);
 }
 shell.field4fc=3;world.updateRestoredWideRoomLighting(world.global66a820);assert.equal(world.holdWideRoomFrame(),true);
 assert.equal(world.shadeWideRoomFixture(tree,sourceFilm,0),day,'pending art keeps the previous matching tree pixels');
 assert.equal(world.shadeWideRoomFixture(smoke,sourceFilm,0),smokeDay);
 paint([31,41,51]);assert.equal(wide.install('p4-snowscenen',art,-1,nightAtlas),false);
 assert.equal(world.shadeWideRoomFixture(tree,sourceFilm,0),day);
 assert.equal(wide.install('p4-snowscenen',art),false);
 assert.equal(wide.install('p4-snowscenen',art,undefined,atlas),false,'the old smoke-only sheet cannot supply night goose colours');
 assert.equal(wide.install('p4-snowscenen',art,undefined,nightAtlas.subarray(0,-1)),false);
 for(const goose of geese)assert.equal(world.shadeWideRoomFixture(goose,sourceFilm,0),sourceFilm);
 assert.equal(wide.install('p4-snowscenen',art,undefined,nightAtlas),true);
 const night=world.shadeWideRoomFixture(tree,sourceFilm,0);assert.notEqual(night,day);assert.deepEqual(sampled(night),[51,41,31]);
 const smokeNight=world.shadeWideRoomFixture(smoke,sourceFilm,0);assert.notEqual(smokeNight,smokeDay);assert.deepEqual(sampled(smokeNight),[80,70,60]);
 const entry=sourceFilm.field148.field84[0],nativeBytes=entry.field8.slice(),nativeDescriptors=entry.field18.slice(),nightGeese=[];
 const pixels=new Uint8Array(8*6*3),target={},draw=createNativeTextureSpritePixels({},{lock:()=>pixels,unlock(){},stride:()=>24,bitDepth:()=>24,
  origin:(_surface,out)=>Object.assign(out,{field0:0,field4:0}),
  rectangle:(_surface,out)=>Object.assign(out,{field0:0,field4:0,field8:8,fieldc:6}),palette:()=>assert.fail('night geese use authored true colour')});
 for(const goose of geese){
  const mapped=world.shadeWideRoomFixture(goose,sourceFilm,0),frame=mapped.field148.field84[0];nightGeese.push(mapped);
  assert.notEqual(mapped,sourceFilm);assert.deepEqual(sampled(mapped),[43,21,250]);
  assert.deepEqual(frame.field18.subarray(0,12),nativeDescriptors.subarray(0,12),'frame origins and extents remain native even offscreen');
  pixels.fill(9);assert.equal(draw.blit(frame,0,target,{field0:2,field4:1,field8:6,fieldc:3},{field0:0,field4:0}),true);
  const expected=new Uint8Array(pixels.length).fill(9);
  for(const [row,col,index]of [[0,0,250],[0,2,3],[0,3,4],[1,2,5],[1,3,253]])expected.set([43,21,index],(5-1-row)*24+(2+col)*3);
  assert.deepEqual(pixels,expected,'night tint retains every opaque and transparent native run');
 }
 assert.deepEqual(entry.field8,nativeBytes);assert.deepEqual(entry.field18,nativeDescriptors);
 for(const table of [tables.lights.root,{...tables.geeseNS.root},{...tables.geeseEW.root}]){
  assert.equal(world.shadeWideRoomFixture({execution:{field0:table}},sourceFilm,0),sourceFilm);
 }
 shell.field4fc=0;world.updateRestoredWideRoomLighting(world.global66a820);
 for(const [index,goose]of geese.entries())assert.equal(world.shadeWideRoomFixture(goose,sourceFilm,0),nightGeese[index],'pending day keeps the complete previous night state');
 assert.equal(wide.install('p4-snowscene',art,undefined,atlas),true);
 for(const goose of geese)assert.equal(world.shadeWideRoomFixture(goose,sourceFilm,0),sourceFilm,'day clears the night palette');
 shell.field4fc=3;world.updateRestoredWideRoomLighting(world.global66a820);
 assert.equal(wide.install('p4-snowscenen',art,undefined,nightAtlas),true);
 wide.end();assert.equal(world.shadeWideRoomFixture(tree,sourceFilm,0),sourceFilm);
 assert.equal(world.shadeWideRoomFixture(smoke,sourceFilm,0),sourceFilm);
 for(const goose of geese)assert.equal(world.shadeWideRoomFixture(goose,sourceFilm,0),sourceFilm,'Classic clears the night palette');
 const intro={};world.rememberRoomBitmap(intro,new TextEncoder().encode('\\Art\\Sprites\\Area\\SnowScene\\SnowSceneTrn.bmp\0'),'Area/Snow SceneTrn.env');
 world.selectRoomBitmap(intro,source);assert.equal(wide.install('p4-snowscenetrn',art),true);
 assert.equal(world.shadeWideRoomFixture(tree,sourceFilm,0),sourceFilm);assert.equal(world.shadeWideRoomFixture(smoke,sourceFilm,0),sourceFilm);
 for(const goose of geese)assert.equal(world.shadeWideRoomFixture(goose,sourceFilm,0),sourceFilm);
 const stock={};delete world.restoredRoomSet;
 world.rememberRoomBitmap(stock,new TextEncoder().encode('\\Art\\Sprites\\Area\\SnowScene\\SnowSceneN.bmp\0'),module.container);
 world.selectRoomBitmap(stock,source);assert.equal(wide.install('snowscenen',art),false,'stock rooms keep their Classic presentation');
 assert.equal(world.wideRoomActive(),false);
 for(const goose of geese)assert.equal(world.shadeWideRoomFixture(goose,sourceFilm,0),sourceFilm,'stock Snow does not use the restored palette');
 wide.dispose();
 assert.equal(heap.stackDiagnostics().frames,0);
});
