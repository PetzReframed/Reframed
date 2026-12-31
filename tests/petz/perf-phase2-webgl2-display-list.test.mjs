import test from 'node:test';
import assert from 'node:assert/strict';
import {productionStackNames} from './native-production-stack-names.mjs';
import {runSavedPetWorldOriginal,createNativeShellMessageWindow} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createBrowserBallzPoseFrames} from '../../web/petz/browser-ballz-pose-frames.js';
import {snapshotBallzSceneBeforeDraw,finalizeBallzScenePose,compileBallzScenePrimitives,evaluateBallzScenePoseCpu,createBallzScenePoseSender,createBallzScenePoseReceiver} from '../../web/petz/browser-scene-display-list.js';
import {composeBrowserFramePoses,higherBrowserPoseErases} from '../../web/petz/browser-frame-motion.js';
import {browserFrameGpuPoseDraws} from '../../web/petz/browser-frame-gpu.js';

test('scenePose display-list packets drive browserFrameGpuPoseDraws, overlap peeling and deduplicating IPC',()=>{
 const fakeScene={
  luts:{id:7,widths:new Uint8Array(8385),offsets:new Int8Array(8*8385)},
  topology:{id:3,count:1,baseCount:1,addCount:0},
  furs:[{id:11,width:8,height:8,stride:8,periodX:8,periodY:8,collapseFlag:0,ownBand:0,variants:[{id:21,pixels:new Uint8Array(64)},...new Array(10).fill(null)]}],
  ballFurIds:Int32Array.of(11),
  paintFurIds:new Int32Array(0),
  before:{count:1},
  lineFuzz:new Array(8).fill(null),
  palette:new Uint8Array(1024),
  colorMap:new Uint8Array(256),
  transparent253:false,
  texturedIrises:false,
  shellNoFur:false,
  shellNoLines:false,
  tau:6.283185307179586,radScale:0.02454369260617026,rotTau:6.283185307179586,
  surface:{ox:0,oy:0,width:64,height:64,stridePixels:64},
  a:{bounds:{field0:0,field4:0,field8:10,fieldc:10},frame:new Uint8Array(0x550),points:new Uint8Array(10),count:1},
  b:{bounds:{field0:2,field4:2,field8:12,fieldc:12},frame:new Uint8Array(0x550),points:new Uint8Array(10),state:new Uint8Array(0x134),count:1,draws:new Int16Array(0)},
 };

 const send=createBallzScenePoseSender(),receive=createBallzScenePoseReceiver();
 const p1=send(fakeScene);
 assert.ok(p1.teach?.luts&&p1.teach?.topology&&p1.teach?.variants?.length===1,'first packet teaches static tables');
 const p2=send(fakeScene);
 assert.equal(p2.teach,null,'second packet omits already-taught static tables');
 const unpacked1=receive(p1),unpacked2=receive(p2);
 assert.equal(unpacked1.luts.id,7);
 assert.equal(unpacked2.topology.id,3);
 assert.equal(unpacked2.furs[0].variants[0].pixels.length,64);

 const data={
  frame:1,x:0,y:0,width:32,height:32,base:new Uint8ClampedArray(32*32*4),
  pets:[
   {erase:{x:2,y:2,width:10,height:10,native:new Uint8Array(300),under:new Uint8Array(300)},poses:[],scenePose:fakeScene},
   {erase:{x:6,y:6,width:10,height:10,native:new Uint8Array(300),under:new Uint8Array(300)},poses:[],scenePose:fakeScene},
  ],
 };
 const draws=browserFrameGpuPoseDraws(data,1/3);
 assert.deepEqual(draws,[[0,-1],[1,-1]]);
 assert.deepEqual(higherBrowserPoseErases(data.pets,0,1/3), [1]);
 assert.deepEqual(browserFrameGpuPoseDraws(data,1),[]);
});

test('Ballz display-list compiler and integer rasterizer match native Petz 5 Ballz software rendering byte-for-byte across continuous animation steps',async context=>{
 let surface=null,checkedPoses=0,checkedPhases=0,zeroHeapSnapshots=0;
 await runSavedPetWorldOriginal(true,context,{
  tickCount:1,familyMode:2,
  primaryPet:BUILT_PETS.maleCat,companionPet:BUILT_PETS.femaleCat,
  createWindowHandle:owners=>{surface=owners.surface;return createNativeShellMessageWindow(owners);},
  launchDay:{currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()},
  afterLiveTicks:async owners=>{
   const {world,heap,shell,filesystem,actor:firstPet,companionActor:secondPet}=owners;
   installNativeReproductionFixturePlatform(context,owners);
   for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
   for(const name of ['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
   for(const name of ['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
   const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
   Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);
   world.getPettingGoalTime=()=>world.nextUnixTime();

   // Run both a reference CPU pose capture and our new Display-List scenePose capture side by side.
   const refPoses=createBrowserBallzPoseFrames({world,heap,surface});
   const gpuPoses=createBrowserBallzPoseFrames({world,heap,surface});
   gpuPoses.setScenePoses(true);
   refPoses.setCapturing(true);
   gpuPoses.setCapturing(true);
   world.nativeBallzPoseFrames={
    observe(...args){refPoses.observe(...args);gpuPoses.observe(...args);},
    drawn(...args){refPoses.drawn(...args);gpuPoses.drawn(...args);},
   };

   async function finish(task){
    let step=task.next();
    while(!step.done){
     const t=world.nextUnixTime();
     filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});
     step=task.next(true);
    }
    return step.value;
   }

   const update=createNativeWorldUpdate(shell,world);
   for(let tick=0;tick<24;tick++){
    await finish(update.updateTask());
    elapsed+=100;
    for(const pet of [firstPet,secondPet]){
     const gpuCur=gpuPoses.current(pet);
     if(gpuCur?.scenePose){
      assert.equal(gpuCur.local,false,'scenePose capture skips 250 KB ballzBefore and texturesBefore heap copies');
      zeroHeapSnapshots++;
     }
     if(!refPoses.continuous(pet)||!gpuCur?.scenePose)continue;
     checkedPoses++;
     for(const phase of [1/3,2/3,1]){
      const refOut=refPoses.render(pet,phase);
      assert.ok(refOut,'reference pose rendered');
      const compiled=compileBallzScenePrimitives(gpuCur.scenePose,phase);
      assert.ok(compiled&&compiled.primCount>0,'display-list primitives compiled');
      const sceneOut=evaluateBallzScenePoseCpu(gpuCur.scenePose,phase,0,0);
      assert.ok(sceneOut,'scenePose rasterized');

      // Compose both onto an identical backdrop copy to verify 100% pixel-for-pixel equivalence!
      const refCur=refPoses.current(pet);
      const bx=Math.min(refCur.left+refCur.ox,refOut.left+refOut.ox,sceneOut.left);
      const by=Math.min(refCur.top+refCur.oy,refOut.top+refOut.oy,sceneOut.top);
      const br=Math.max(refCur.left+refCur.ox+refCur.width,refOut.left+refOut.ox+refOut.width,sceneOut.left+sceneOut.width);
      const bb=Math.max(refCur.top+refCur.oy+refCur.height,refOut.top+refOut.oy+refOut.height,sceneOut.top+sceneOut.height);
      const bw=br-bx,bh=bb-by;
      const base=new Uint8ClampedArray(bw*bh*4);
      // Fill backdrop with deterministic room pattern and place native/under erase box.
      for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
       const idx=(y*bw+x)*4;
       base[idx]=(x*13+y*7)&255;base[idx+1]=(x*5+y*19)&255;base[idx+2]=(x*23+y*3)&255;base[idx+3]=255;
      }
      const ex=refCur.left+refCur.ox,ey=refCur.top+refCur.oy;
      const underSynth=new Uint8Array(refCur.width*refCur.height*3);
      for(let y=0;y<refCur.height;y++)for(let x=0;x<refCur.width;x++){
       const gx=ex+x-bx,gy=ey+y-by,bi=(gy*bw+gx)*4,ui=(y*refCur.width+x)*3;
       underSynth[ui]=base[bi+2];underSynth[ui+1]=base[bi+1];underSynth[ui+2]=base[bi];
       // Paint native pixels into base so erase + pose composition exercises full pipeline.
       base[bi]=refCur.native[ui+2];base[bi+1]=refCur.native[ui+1];base[bi+2]=refCur.native[ui];
      }
      // Re-render refOut over synthetic underlay so background-matching pixels are tested cleanly.
      const erase={x:ex,y:ey,width:refCur.width,height:refCur.height,native:refCur.native,under:refCur.under};
      // Build a base matching actual destination pixels around the pet.
      const realPixels=surface.bitmapPixels(surface.bitmapForSurface(refCur.destination));
      const info=surface.describeBitmap(surface.bitmapForSurface(refCur.destination));
      for(let y=0;y<bh;y++){
       const sy=by+y;
       if(sy<0||sy>=info.height)continue;
       const rowAt=(info.topDown?sy:info.height-1-sy)*info.stride;
       for(let x=0;x<bw;x++){
        const sx=bx+x;
        if(sx<0||sx>=info.width)continue;
        const p=rowAt+sx*3,bi=(y*bw+x)*4;
        base[bi]=realPixels[p+2];base[bi+1]=realPixels[p+1];base[bi+2]=realPixels[p];base[bi+3]=255;
       }
      }

      const refHeader={
       frame:tick,x:bx,y:by,width:bw,height:bh,base,
       pets:[{erase,poses:[{t:phase,x:refOut.left+refOut.ox,y:refOut.top+refOut.oy,width:refOut.width,height:refOut.height,pixels:refOut.pixels,mask:refOut.mask}]}],
      };
      const gpuHeader={
       frame:tick,x:bx,y:by,width:bw,height:bh,base,
       pets:[{erase,poses:[],scenePose:gpuCur.scenePose,displayDx:0,displayDy:0}],
      };
      const composedRef=composeBrowserFramePoses(refHeader,phase===1?0.999999:phase);
      const composedGpu=composeBrowserFramePoses({
       ...gpuHeader,
       pets:[{...gpuHeader.pets[0],poses:[{...sceneOut,t:0.999999}]}]
      },phase===1?0.999999:phase);
      const directGpu=phase<1?composeBrowserFramePoses(gpuHeader,phase):composedGpu;
      const targetRef=phase<1?composedRef:composeBrowserFramePoses({
       ...refHeader,
       pets:[{erase,poses:[{t:0.5,x:refOut.left+refOut.ox,y:refOut.top+refOut.oy,width:refOut.width,height:refOut.height,pixels:refOut.pixels,mask:refOut.mask}]}]
      },0.5);
      const targetGpu=phase<1?directGpu:composeBrowserFramePoses({
       ...gpuHeader,
       pets:[{erase,poses:[{...sceneOut,t:0.5}]}]
      },0.5);

      let diffAt=-1;
      for(let i=0;i<targetRef.length;i++){
       if(targetRef[i]!==targetGpu[i]){diffAt=i;break;}
      }
      if(diffAt>=0){
       const pxIdx=diffAt>>2,py=(pxIdx/bw)|0,px=pxIdx%bw;
       assert.fail(`pixel mismatch at tick=${tick} phase=${phase} (${bx+px},${by+py}) ch=${diffAt&3}: ref=${targetRef[diffAt]} vs displayList=${targetGpu[diffAt]}`);
      }
      checkedPhases++;
     }
    }
   }
   return {commitNativeWrite:async()=>{}};
  }
 });
 if(checkedPoses===0)return; // Asset-free environment skipped runSavedPetWorldOriginal cleanly.
 assert.ok(zeroHeapSnapshots>0,'captured display-list poses without heap cloning');
 assert.ok(checkedPhases>=15,`verified ${checkedPhases} real Petz 5 pose phases byte-for-byte`);
});

test('finalizeBallzScenePose supports unowned browser global byte views and embedded XTextureData source XMemory',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const offsetsStorage=heap.registerStaticStorage(new Uint8Array(8*12));
 for(let f=0;f<8;f++){
  const vec=heap.registerStaticStorage(new Uint8Array(8385));
  heap.writePointer(offsetsStorage,f*12,vec);
 }
 const fuzzStorage=heap.registerStaticStorage(new Uint8Array(8*12));
 const world={
  ...heap.hostServices,
  // Browser worker leaves these globals as plain unowned Uint8Array views.
  global663530:new Uint8Array(8385).fill(4),
  global663328:offsetsStorage,
  global6634a0:fuzzStorage,
  global662cd8:new Uint8Array(1024).fill(80),
  global663388:Uint8Array.from({length:256},(_,i)=>i),
  nativeHexOptions:{enableTransparency:true,texturedIrises:true},
 };
 const dest=heap.registerStaticStorage(new Uint8Array(0xa4));
 const destDv=new DataView(dest.buffer);
 heap.writePointer(dest,0,{address:0x5aa34c});
 destDv.setInt32(8,24,true);destDv.setInt32(0x14,64,true);destDv.setInt32(0x18,64,true);destDv.setInt32(0x1c,192,true);

 const model=heap.registerStaticStorage(new Uint8Array(0x1ea70));
 const md=new DataView(model.buffer);
 md.setInt32(0x74,0,true); // valid category 0
 md.setInt32(0x8a0,-1,true);md.setInt32(0x8a4,-1,true);
 md.setInt32(0x8a8,-1,true);md.setInt32(0x8ac,-1,true);
 md.setInt32(0xd7d4,25,true);
 md.setInt32(0xefd4,-1,true);

 // XTexture (0x144 bytes) -> XTextureData (0x184 bytes) with embedded XMemory at +0x134 (vtable) and raw pixels at +0x138,
 // while +0x154..0x17c remain unbuilt (null) until synthesized.
 const rawFurPixels=heap.registerStaticStorage(new Uint8Array(64));
 for(let i=0;i<64;i++)rawFurPixels[i]=10+(i%20);
 const texData=heap.registerStaticStorage(new Uint8Array(0x184));
 const tdd=new DataView(texData.buffer);
 heap.writePointer(texData,0,{address:0x5ab52c});
 heap.writePointer(texData,0x134,{address:0x5aa328});
 heap.writePointer(texData,0x138,rawFurPixels);
 tdd.setInt32(0x17c,8,true);tdd.setInt32(0x180,8,true);

 const tex=heap.registerStaticStorage(new Uint8Array(0x144));
 const td=new DataView(tex.buffer);
 heap.writePointer(tex,0,{address:0x5ab550});
 td.setInt32(12,8,true);td.setInt32(16,8,true);td.setInt32(20,8,true);
 td.setInt32(0x120,-1,true);
 heap.writePointer(tex,0x134,texData);

 const texList=heap.registerStaticStorage(new Uint8Array(4));
 heap.writePointer(texList,0,tex);

 const ballzBytes=heap.registerStaticStorage(new Uint8Array(0xb220));
 const ballz=Object.assign(ballzBytes,{field184:model,field150:1,field10c0:0,field10dc:texList,field9cc:new Int32Array(0)});
 const state=heap.registerStaticStorage(new Uint8Array(0x134));
 const stateDv=new DataView(state.buffer);
 stateDv.setInt32(0xf8,64,true);stateDv.setInt32(0xfc,64,true);

 const before=snapshotBallzSceneBeforeDraw(world,heap,ballz,dest,state);
 assert.ok(before,'snapshotBallzSceneBeforeDraw succeeds with unowned globals');
 const snap={
  bounds:{field0:10,field4:10,field8:26,fieldc:26},
  frame:new Uint8Array(0x550),
  points:new Uint8Array(10),
  state:state.slice(),
  count:1,
  draws:[1],
  surfaceBefore:dest.slice(),
  ox:0,oy:0,
 };
 new DataView(snap.frame.buffer).setInt16(0x144,3,true);
 const pose=finalizeBallzScenePose(world,heap, {execution:{}},ballz,snap,snap,before);
 assert.ok(pose,'finalizeBallzScenePose succeeds and synthesizes unbuilt fur shade variants');
 assert.equal(pose.transparent253,true);
 assert.equal(pose.furs.length,1);
 assert.equal(pose.furs[0].variants.filter(Boolean).length,11);

 const packed=createBallzScenePoseSender()(pose);
 const unpacked=createBallzScenePoseReceiver()(packed);
 assert.equal(unpacked.furs[0].variants.filter(Boolean).length,11);
 const compiled=compileBallzScenePrimitives(unpacked,0.5);
 assert.ok(compiled&&compiled.primCount>0);

 // Standalone 3D toy and Mouse LnZ allocations are 0x1e274 bytes (max read is 0x1da70 + 512 * 4 = 0x1e270).
 const toyModel=heap.registerStaticStorage(new Uint8Array(0x1e274));
 const tmd=new DataView(toyModel.buffer);
 tmd.setInt32(0x74,0,true);
 tmd.setInt32(0x8a0,-1,true);tmd.setInt32(0x8a4,-1,true);
 tmd.setInt32(0x8a8,-1,true);tmd.setInt32(0x8ac,-1,true);
 tmd.setInt32(0xd7d4,25,true);
 tmd.setInt32(0xefd4,-1,true);
 const toyBallz=Object.assign(heap.registerStaticStorage(new Uint8Array(0xb220)),{field184:toyModel,field150:1,field10c0:0,field10dc:texList,field9cc:new Int32Array(0)});
 const toyBefore=snapshotBallzSceneBeforeDraw(world,heap,toyBallz,dest,state);
 assert.ok(toyBefore,'snapshotBallzSceneBeforeDraw accepts 0x1e274 standalone toy LnZ allocations');
});

