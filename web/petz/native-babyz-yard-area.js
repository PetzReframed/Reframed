import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAreaHeadDeletion} from './native-area-head-deletion.js';
import {createNativeAreaLedgeRegistration} from './native-area-ledge-registration.js';
import {createNativeAreaSurfaceMap,NATIVE_AREA_SURFACE_MAP_TABLE} from './native-area-surface-map.js';
import {createNativePlaypenArea} from './native-playpen-area.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSpriteBoundary} from './native-sprite-boundary.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {drainTrialScene} from './browser-asset-trial-cleanup.js';

// Exact 8px-column bottom contour (+4px grass clearance) of the Back Yard's Dinosaur Slide
// (BACKYARD_DINO, x=120..344, columns 15..42) and tree root flare (columns 102..112) in 1024x768,
// keeping the rabbit's feet on the lawn around fixed room props rather than clipping over them.
const DINO_SLIDE_MIN_HORIZONS=Object.freeze([
 378,392,400,406,410,414,417,420,422,425,427,430,434,440,
 444,448,452,455,458,460,463,464,465,465,465,463,458,450,
]);

export function effectiveYardHorizons({width=1024,height=768,cell=8,horizons=[],hasSlide=false}={}){
 const cellSize=Math.max(1,Math.trunc(Number(cell)||8));
 const columns=Math.max(1,horizons.length||Math.ceil(width/cellSize));
 const fallbackHorizon=Math.trunc(height*0.42);
 const out=new Array(columns);
 const applyYardProps=hasSlide&&width===1024&&height===768&&cellSize===8&&columns>=128;
 for(let c=0;c<columns;c++){
  let value=Number.isFinite(horizons[c])?Math.max(0,Math.min(height-8,Math.trunc(horizons[c]))):fallbackHorizon;
  if(applyYardProps){
   if(c>=15&&c<15+DINO_SLIDE_MIN_HORIZONS.length){
    value=Math.max(value,DINO_SLIDE_MIN_HORIZONS[c-15]);
   }else if(c>=102&&c<=112){
    value=Math.max(value,388);
   }
  }
  out[c]=value;
 }
 return out;
}

// Build a native 32-byte SurfaceMap (4eaff0 layout) directly from Babyz Back Yard's
// authored floor horizon and hex material rows so PetSprite uses 3D yard floor physics.
export function createBabyzNativeSurfaceMap(world,{width=1024,height=768,cell=8,horizons=[],materials=[],hasSlide=false}={}){
 const cellSize=Math.max(1,Math.trunc(Number(cell)||8));
 const clampedHorizons=effectiveYardHorizons({width,height,cell:cellSize,horizons,hasSlide});
 const columns=clampedHorizons.length;
 const rows=Math.max(1,materials.length||Math.ceil(height/cellSize));
 const allocate=bytes=>{
  const ptr=world.allocateNativePetConstruction(Math.max(1,bytes>>>0));
  if(!ptr)throw Error('Could not allocate Babyz Back Yard SurfaceMap.');
  nativeRuntimeMemoryFor(ptr).bytes(ptr).fill(0);
  return ptr;
 };
 const raw=allocate(32),heap=nativeRuntimeMemoryFor(raw);
 let pixels=null,horizonWords=null,lowestWords=null;
 try{
  pixels=allocate(columns*rows);
  horizonWords=allocate(columns*4);
  lowestWords=allocate(columns*4);
  const pixelBytes=heap.bytes(pixels);
  for(let r=0;r<rows;r++){
   const line=typeof materials[r]==='string'?materials[r]:'';
   const rowOffset=r*columns;
   for(let c=0;c<columns;c++){
    const parsed=c<line.length?Number.parseInt(line[c],16):0;
    pixelBytes[rowOffset+c]=Number.isInteger(parsed)&&parsed>=0&&parsed<=15?parsed:0;
   }
  }
  const hBytes=heap.bytes(horizonWords),lBytes=heap.bytes(lowestWords);
  const hView=new DataView(hBytes.buffer,hBytes.byteOffset,hBytes.byteLength);
  const lView=new DataView(lBytes.buffer,lBytes.byteOffset,lBytes.byteLength);
  for(let c=0;c<columns;c++){
   hView.setInt32(c*4,clampedHorizons[c],true);
   lView.setInt32(c*4,height,true);
  }
  const views=createNativeHeapRecordViews(heap,raw);
  for(const offset of [0,8,24,28])views.pointers.add(offset);
  const map=views.record(0,32);
  map.field0=NATIVE_AREA_SURFACE_MAP_TABLE;
  map.field4=-1;
  map.field8=pixels;
  map.fieldc=rows;
  map.field10=columns;
  map.field14=cellSize;
  map.field18=horizonWords;
  map.field1c=lowestWords;
  return map;
 }catch(error){
  for(const ptr of [lowestWords,horizonWords,pixels,raw])if(ptr)world.freeNativePetConstruction(ptr);
  throw error;
 }
}

export function registerYardLedges(world,area,{width=1024,height=768,ledges=[]}={}){
 if(!Array.isArray(ledges)||!ledges.length)return [];
 const boundaries=createNativeSpriteBoundary(world);
 const registration=createNativeAreaLedgeRegistration(world);
 const created=[];
 for(const box of ledges){
  if(!Array.isArray(box)||box.length<4)continue;
  const l=Math.max(0,Math.min(width,Math.trunc(box[0])));
  const t=Math.max(0,Math.min(height,Math.trunc(box[1])));
  const r=Math.max(0,Math.min(width,Math.trunc(box[2])));
  const b=Math.max(0,Math.min(height,Math.trunc(box[3])));
  if(r<=l||b<=t)continue;
  const raw=world.allocateNativePetConstruction(48);
  if(!raw)throw Error('Could not allocate Babyz Back Yard Ledge.');
  nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);
  // Stone-wall ledges allow front-paw lean (flag28 = 1); high tree branches jump without wall lean (flag28 = 0),
  // matching Petz 5 Back Yard's fence vs tree-limb ledge flags. All yard ledges admit pets (flag29 = 1).
  const isHighTreeBranch=l>=800&&t<135;
  let ledge=null;
  try{
   ledge=boundaries.construct(raw,{field0:l,field4:t,field8:r,fieldc:b},isHighTreeBranch?0:1,1);
   registration.add(area,ledge);
   created.push(ledge);
  }catch(error){
   if(!ledge)world.freeNativePetConstruction(raw);
   else boundaries.destroy(ledge,1);
   throw error;
  }
 }
 return created;
}

function populateYardRegions(world,area,{width=1024,height=768,cell=8,horizons=[],floorRects=null}={}){
 const heap=nativeRuntimeMemoryFor(area);
 if(!heap||!area.field668)return;
 const add=createNativeRegionAdd(world).add;
 const scratch=heap.registerStackStorage(new Uint8Array(16));
 try{
  const rect=createNativeHeapRecordViews(heap,scratch).record(0,16);
  const regionAt=row=>{
   const owner=heap.owner(area.field668);
   const start=heap.bytes(area.field668).byteOffset-heap.bytes(owner).byteOffset+row*52;
   const views=createNativeHeapRecordViews(heap,owner);
   for(const p of [0,12,44])views.pointers.add(start+p);
   return views.record(start,52);
  };
  const rects=[];
  if(Array.isArray(floorRects)&&floorRects.length){
   for(const box of floorRects)rects.push(box);
  }else if(horizons.length){
   const step=Math.max(1,Math.trunc(Number(cell)||8));
   let startX=0,currentY=Math.max(0,Math.min(height-16,Math.trunc(horizons[0])));
   for(let i=1;i<=horizons.length;i++){
    const nextY=i<horizons.length?Math.max(0,Math.min(height-16,Math.trunc(horizons[i]))):-1;
    if(i===horizons.length||Math.abs(nextY-currentY)>16){
     const endX=Math.min(width,i*step);
     if(endX>startX&&height>currentY+8)rects.push([startX,currentY,endX,height]);
     startX=endX;
     currentY=nextY;
    }
   }
  }
  if(!rects.length)rects.push([0,Math.trunc(height*0.42),width,height]);
  // Populate diggable (0), grass (2), walkable floor (4) and play/rollable (8) regions,
  // inset slightly from the 1024x768 edges so autonomous wandering stays inside the visible yard
  // while Area::GetWorldBoundary (-200..width+200) still admits offscreen arrivals.
  const minX=Math.min(36,Math.trunc(width*0.1)),maxX=Math.max(minX+16,width-minX);
  for(const row of [0,2,4,8]){
   for(const [l,t,r,b] of rects){
    const cl=Math.max(minX,l|0),cr=Math.min(maxX,r|0),ct=t|0,cb=Math.min(height-16,b|0);
    if(cr<=cl||cb<=ct)continue;
    rect.field0=cl;rect.field4=ct;rect.field8=cr;rect.fieldc=cb;
    add(regionAt(row),rect);
   }
  }
 }finally{
  heap.releaseStackStorage(scratch);
 }
}

// Fill the private 24-bit stage backdrop with the Desktop transparency chroma key
// RGB(1, 254, 3) -> BGR(3, 254, 1), cleared to alpha 0 by clearDesktopPixels.
export function paintDesktopKeyBackdrop(heap,tile){
 const pixels=heap.bytes(tile.field94);
 const width=tile.field14|0,height=tile.field18|0,stride=tile.field1c|0;
 for(let y=0;y<height;y++){
  for(let i=y*stride,end=i+width*3;i<end;i+=3){
   pixels[i]=3;pixels[i+1]=254;pixels[i+2]=1;
  }
 }
}

// Open a private, Case-free, chroma-keyed Back Yard Area inside an initialized
// Petz 5 runtime, backed by Babyz Back Yard's floor SurfaceMap and bounds.
export function openBabyzYardScene(context,geometry={}){
 const {world,heap,manager,windows,surface,stage,drive}=context;
 const width=Math.max(320,Math.trunc(Number(geometry.width)||1024));
 const height=Math.max(240,Math.trunc(Number(geometry.height)||768));
 const home=manager.field4.fieldc,pending=manager.field14.fieldc;
 const shell=world.getShlGlobals(),tip=heap.bytes(shell,0x3f1,1)[0];
 const admission=shell.field370,mode=shell.field274,retiring=world.retiringDormantRoom,prevResize=world.nativePlaypenResize;
 const renderer=world.global668e30,backdrop=renderer.field4,brightness=renderer.fieldb8;
 const membership=createNativeSceneMembership(world),cursor=world.global66a338;
 const raw=world.allocateNativePetConstruction(0xaf4);
 if(!raw)throw Error('Could not allocate Babyz Back Yard Area.');
 heap.bytes(raw).fill(0);
 let area=null,tile=null,surfaceMap=null,yardLedges=[],restoreStage=null,moved=false,closed=false;
 try{area=createNativePlaypenArea(world).construct(raw);}
 catch(error){world.freeNativePetConstruction(raw);throw error;}
 const name=Uint8Array.from('Babyz Back Yard\0',c=>c.charCodeAt(0));
 area.field32a.set(name);
 area.field9.set(name);
 area.flag8=1;
 area.field10c=3;
 area.field6a4=0;
 area.field9c4=0;
 area.flag9c9=0;
 area.field9cc=0x3f800000;

 function restore(){
  const hwnd=shell.field540;
  world.nativePlaypenResize=prevResize;
  surface?.setDesktopTransparency?.(false,hwnd);
  if(hwnd&&world.isWindow?.(hwnd))windows?.setDesktopBounds?.(hwnd,null);
  restoreStage?.();
  world.assignWorldSceneReference(manager.field4,home);
  world.assignWorldSceneReference(manager.field14,pending);
  renderer.fieldb8=brightness;
  shell.field370=admission;
  shell.field274=mode;
  heap.bytes(shell,0x3f1,1)[0]=tip;
  renderer.field4=backdrop;
  renderer.flag10=1;
  if(tile)createNativeSurfaceDestruction(world).invoke(tile,tile.field0,0,1);
  if(yardLedges.length){
   const boundaries=createNativeSpriteBoundary(world);
   for(const ledge of yardLedges)boundaries.destroy(ledge,1);
   yardLedges=[];
   area.field65c=0;
  }
  if(surfaceMap){
   area.babyzSurfaceMap=null;
   createNativeAreaSurfaceMap(world).destroy(surfaceMap,1);
   surfaceMap=null;
  }
  const head=area.fieldae8;
  try{createNativeAreaHeadDeletion(world).invoke(area,head,head.field0,8,1);}
  finally{world.retiringDormantRoom=retiring;}
  membership.collectOrdinals(manager);
 }

 try{
  surfaceMap=createBabyzNativeSurfaceMap(world,{...geometry,width,height});
  area.babyzSurfaceMap=surfaceMap;
  populateYardRegions(world,area,{...geometry,width,height});
  yardLedges=registerYardLedges(world,area,{...geometry,width,height});
  const tileRaw=world.allocateNativePetConstruction(0xac);
  if(!tileRaw)throw Error('Could not allocate Babyz Back Yard backdrop.');
  heap.bytes(tileRaw).fill(0);
  const surfaces=createNativeWorldRendererSurfaces(world);
  tile=surfaces.constructSurface(tileRaw);
  surfaces.initializeSurface(tile,{field0:0,field4:0,field8:width,fieldc:height},24,0,1,0);
  paintDesktopKeyBackdrop(heap,tile);
  world.retiringDormantRoom=true;
  world.nativeCaseSearch?.close();
  world.nativeCaseMenuToggle?.close();
  world.nativeCameraOptions?.endUpdate();
  heap.bytes(shell,0x3f1,1)[0]=0;
  shell.field370=0x7fffffff;
  shell.field274=2;
  world.assignWorldSceneReference(manager.field14,null);
  world.assignWorldSceneReference(manager.field4,area);
  membership.rebindEquivalentArea(cursor,area);
  moved=true;
  renderer.field4=tile;
  renderer.fieldb8=0x3f800000;
  renderer.flag10=1;
  if(stage?.openTrial)restoreStage=stage.openTrial();
  const hwnd=shell.field540;
  if(hwnd&&world.isWindow?.(hwnd)&&windows?.setDesktopBounds){
   windows.setDesktopBounds(hwnd,{left:0,top:0,right:width,bottom:height});
  }
  if(shell.field2ac)Object.assign(shell.field2ac,{left:0,top:0,right:width,bottom:height});
  // Keep Area::GetWorldBoundary's 200px outer margin active so rabbits enter from outside the yard.
  world.nativePlaypenResize=false;
  surface?.setDesktopTransparency?.(true,hwnd);
  membership.collectOrdinals(manager);
  return {
   area,
   surfaceMap,
   repaintBackdrop(){
    paintDesktopKeyBackdrop(heap,tile);
    renderer.flag10=1;
   },
   async close(){
    if(closed)return;
    closed=true;
    membership.rebindEquivalentArea(cursor,home);
    try{await drainTrialScene({world,heap,drive},area);}
    finally{restore();}
   },
  };
 }catch(error){
  if(moved)membership.rebindEquivalentArea(cursor,home);
  restore();
  throw error;
 }
}
