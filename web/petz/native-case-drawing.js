import {caseControlColors,caseToolbarGlyph,paintCaseCamera,paintCaseFace} from './native-case-control-colors.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativeCaseGeometry} from './native-case-geometry.js';
import {caseButtonName,createNativeCaseButtonFrames} from './native-case-button-frames.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeSurfaceText} from './native-surface-text.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {createNativeAdoptionDoorDrawing} from './native-adoption-door-drawing.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
import {nativeTextureBitmapSpan} from './native-texture-bitmap-storage.js';
import {nativeToySpriteTint} from './native-filmstrip-color-remap.js';
import {nativeRuntimeMemoryFor,nativeRuntimeOptionalOwner,nativeRuntimeSpan,nativeByteDataView,nativeRuntimePointerWordsAreDirect} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews,nativePlainHeapRecord,nativeHeapRecordHasDirectFields} from './native-actor-storage.js';

// Case4e40e0..4e4851. The unused zero-capacity vector is still an owned
// calloc(1) allocation; thumbnail and button rectangles remain live heap views.
// Speed (port): the two fixed labels are kept as their terminated ANSI bytes,
// the button flag names are built once, and each overridable service is
// tested where it is called: its arguments first, then world[name]===undefined
// for the port body, otherwise the world service.
const ansiLabel=text=>Uint8Array.from([...text].map(c=>c.charCodeAt(0)).concat(0));
const PICK_A_PET=ansiLabel('Pick A Pet'),GO_TO=ansiLabel('Go To'),BUTTON_FLAGS=Object.freeze(Array.from({length:10},(_,i)=>`flag${(0x3e30+i).toString(16)}`));
export function createNativeCaseDrawing(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native Case drawing requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Case drawing requires synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0,half=n=>Math.trunc((n|0)/2)|0;
 const frames=createNativeFilmstripFrames(world),buttons=createNativeCaseButtonFrames(world),textures=createNativeTextureDrawing(world),textApi=createNativeSurfaceText(world),grid=createNativeCaseConnectedGrid(world);
 let caseGeometry,adoptionDoorDrawing,petDrawing;
 const frameRefs=new WeakMap();
 const owner=a=>a.execution?a:createNativeActorStorage(nativeRuntimeMemoryFor(a),nativeRuntimeMemoryFor(a).owner(a),'alpo');
 const copy=(a,b)=>{a.field0=b.field0;a.field8=b.field8;a.field4=b.field4;a.fieldc=b.fieldc;};
 const shift=(r,x,y)=>{r.field0=(r.field0+x)|0;r.field4=(r.field4+y)|0;r.field8=(r.field8+x)|0;r.fieldc=(r.fieldc+y)|0;};
 function center(r,inRect){const y=half(r.fieldc+r.field4),x=half(r.field8+r.field0),top=inRect.field4,bottom=inRect.fieldc,left=inRect.field0,right=inRect.field8;shift(r,(half(right+left)-x)|0,(half(bottom+top)-y)|0);}
 function virtual(a,t,slot,...args){if(world.invokeNativeCaseDrawingVirtual!==undefined)return call('invokeNativeCaseDrawingVirtual',a,t,slot,...args);if(t===NATIVE_CASE_TABLES.root&&(slot===0x28||slot===0x1ac))return (caseGeometry??=createNativeCaseGeometry(world)).invoke(a,t,slot,...args);if(t===NATIVE_DOOR_TABLES.root)return (adoptionDoorDrawing??=createNativeAdoptionDoorDrawing(world)).invoke(a,t,slot,...args);return invoke(a,t,slot,...args);}
 function draw(value,clip,bounds,destination,_flags){
  const actor=owner(value),s=actor.execution,heap=nativeRuntimeMemoryFor(actor);
  const search=world.nativeCaseSearch,film0=s.field3c24;
  const canFastCache=stockCaseWorld(world)&&world.allocateNativePetConstruction===heap.hostServices.allocateNativePetConstruction&&
   world.freeNativePetConstruction===heap.hostServices.freeNativePetConstruction&&!nil(film0)&&film0.fieldc===1&&s.flag43a8===0&&!caseBlendedFilms.has(film0);
  let view=null,cachedLayer=null;
  if(canFastCache){
   view=search?search.view(actor):null; //port addition: Case search's filtered rows, scroll row and knob (browser-case-search.js)
   if(search)search.drawn(actor); //port addition: the Case search's placement follows this drawing (browser-case-search.js)
   world.nativeCaseMenuToggle?.drawn(actor);
   cachedLayer=tryCheckCaseLayerCache({world,actor,s,heap,frames,buttons,textures,virtual,nil,half,film:film0,clip,bounds,destination,view});
   if(cachedLayer?.hit){
    const vec=call('allocateNativePetConstruction',1);
    if(nil(vec)){
     const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;
     call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);
     throw Object.assign(Error('Case drawing allocation failed'),{nativeCode:e.code});
    }
    heap.token(vec);
    let vecLive=true;
    try{
     const door=s.field3dc4;if(!nil(door)&&s.field3c60!==2)virtual(door,door.execution?.field0??heap.readPointer(door,0),0x70,destination,0);
     world.nativeCaseControls?.painted(actor,destination,clip);
     vecLive=false;call('freeNativePetConstruction',vec);
    }catch(error){
     if(vecLive&&Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',vec);
     throw error;
    }
    return;
   }
  }
  const raw=heap.registerStackStorage(call('getNativeCaseDrawingStackBytes',actor,0x1d0)),v=createNativeHeapRecordViews(heap,raw),av=createNativeHeapRecordViews(heap,heap.owner(actor)),rect=v.record(4,16),labelRect=v.record(0x18,16),index=v.record(0,4),text=heap.bytes(raw,0xd0,256);let allocation=null,ready=false,rowClip=clip;
  const rectAt=(p,o)=>nativePlainHeapRecord(heap,p,o,16),at=o=>av.record(o,16),readInt=(p,o)=>nativeByteDataView(heap.bytes(p)).getInt32(o,true);
  let skinColors,buttonColors,badges;
  // Darken the pressed face without shifting the glyph or the shared border.
  const toolbarColors=pressed=>pressed?{...buttonColors,fill:buttonColors.fill.map((c,k)=>Math.round((c+buttonColors.shadow[k])/2))}:buttonColors;
  const face=(cell,glyph=null,pressed=false,petIcon=false,ownIcon=false)=>{
   if(world.drawNativeCaseFilmstrip435540!==undefined||(!glyph&&!world.nativeCaseBackgroundRgb&&!(petIcon&&s.field3c24.toolbarOpenings)))return;
   skinColors??=grid.colors(s.field3c24);
   if(!skinColors)return;
   buttonColors??=caseControlColors(world,skinColors);
   paintCaseFace(textures,destination,rowClip,cell,buttonColors,glyph,pressed,petIcon?skinColors.fill:null,ownIcon?textures.palette():null);
  };
  const paint=(film,frame,placed,limit)=>world.drawNativeCaseFilmstrip435540===undefined?textures.draw(film,frame,destination,placed,limit,253):call('drawNativeCaseFilmstrip435540',film,frame,destination,placed,limit,253);
  // Native SPR drawing ignores narrow clip widths. Compose these blank row
  // backgrounds privately, then copy bounded spans; keep the shared decoder intact.
  const paintRow=(frame,row,slot)=>{
   const source=frames.rectangle(s.field3c24,{},frame),width=source.field8-source.field0,height=source.fieldc-source.field4;
   if(width<=4||height<=0)return;
   const origin=textures.origin(destination,{}),bounds=textures.rectangle(destination,{}),stride=textures.stride(destination),depth=textures.bitDepth(destination);
   if(depth!==24)throw Error('Case row composition requires native 24-bit surface.');
   const pixels=textures.lock(destination),screenWidth=bounds.field8-bounds.field0,screenHeight=bounds.fieldc-bounds.field4;
   const pitch=(width+1)*3,spares=casePixelSpares(world),data=takeCasePixels(spares,slot,pitch*(height+1)),area={field0:0,field4:0,field8:width,fieldc:height};
   const offset=(x,y)=>x>=0&&x<screenWidth&&y>=0&&y<screenHeight?(screenHeight-1-y)*stride+x*3:-1;
   // Seed decoded pixels from each span's destination so transparent and
   // blended custom-skin runs preserve their real background.
   const seedCols=(startCol,endCol,left,sourceLeft,y)=>{for(let x=startCol;x<endCol;x++){const to=(height-y)*pitch+x*3,from=offset(origin.field0+left+x-sourceLeft,origin.field4+row.field4+y);if(from<0){data[to]=0;data[to+1]=0;data[to+2]=0;}else{data[to]=pixels[from];data[to+1]=pixels[from+1];data[to+2]=pixels[from+2];}}};
   const storeCols=(left,right,sourceLeft,y,top)=>{for(let x=Math.max(left,rowClip.field0);x<Math.min(right,rowClip.field8);x++){const to=offset(origin.field0+x,origin.field4+top);if(to<0)continue;const from=(height-y)*pitch+(sourceLeft+x-left)*3;pixels[to]=data[from];pixels[to+1]=data[from+1];pixels[to+2]=data[from+2];}};
   const seedSpan=(startCol,endCol,left,sourceLeft,total)=>{
    const cols=endCol-startCol,base=origin.field0+left+startCol-sourceLeft,first=Math.min(cols,Math.max(0,-base)),last=Math.max(first,Math.min(cols,screenWidth-base)),size=(last-first)*3;
    for(let y=0;y<height;y++){
     const to=(height-y)*pitch+startCol*3,line=origin.field4+row.field4+y;
     if(line<0||line>=screenHeight||size===0){typedFill.call(data,0,to,to+cols*3);continue;}
     const from=(screenHeight-1-line)*stride+(base+first)*3;
     if(from<0||from+size>total){seedCols(startCol,endCol,left,sourceLeft,y);continue;}
     if(first>0)typedFill.call(data,0,to,to+first*3);
     typedSet.call(data,typedSubarray.call(pixels,from,from+size),to+first*3);
     if(last<cols)typedFill.call(data,0,to+last*3,to+cols*3);
    }
   };
   const writeSpan=(left,right,sourceLeft)=>{
    if(rowSteady(pixels,stride,screenWidth,screenHeight,width,height,left,right,sourceLeft,origin,row,rowClip)){
     const x0=origin.field0,y0=origin.field4,rowTop=row.field4,rows=Math.min(height,row.fieldc-rowTop),clipTop=rowClip.field4,clipBottom=rowClip.fieldc;
     const first=Math.max(left,rowClip.field0,-x0),last=Math.min(right,rowClip.field8,screenWidth-x0),size=(last-first)*3,total=typedLength.call(pixels);
     for(let y=0;y<rows;y++){
      const top=rowTop+y,line=y0+top;
      if(top<clipTop||top>=clipBottom||line<0||line>=screenHeight||size<=0)continue;
      const to=(screenHeight-1-line)*stride+(x0+first)*3,from=(height-y)*pitch+(sourceLeft+first-left)*3;
      if(to<0||to+size>total||from<0||from+size>data.length){storeCols(left,right,sourceLeft,y,top);continue;}
      typedSet.call(pixels,typedSubarray.call(data,from,from+size),to);
     }
    }else for(let y=0;y<Math.min(height,row.fieldc-row.field4);y++){const top=row.field4+y;if(top<rowClip.field4||top>=rowClip.fieldc)continue;storeCols(left,right,sourceLeft,y,top);}
   };
   const slice=(left,right,sourceLeft)=>{
    // Speed (port): a row's in-screen pixels are one run of the surface, so
    // each loop moves it whole (rowSteady below); the per-pixel bodies above
    // remain for every other surface, record and out-of-range row.
    if(rowSteady(pixels,stride,screenWidth,screenHeight,width,height,left,right,sourceLeft,origin,row,null)){
     seedSpan(0,width,left,sourceLeft,typedLength.call(pixels));
    }else for(let y=0;y<height;y++)seedCols(0,width,left,sourceLeft,y);
    drawCaseScratchFrame(world,s.field3c24,frame,width,height,pitch,data,area);
    writeSpan(left,right,sourceLeft);
   };
   try{
    // Speed (port): when the row is at least 4 px wide, records and surface are
    // steady, and no filmstrip/descriptor/run/palette view aliases the surface
    // buffer, one decode serves the left cap, first middle piece and right cap.
    if(canMergeCaseRow(world,s,frame,pixels,stride,screenWidth,screenHeight,width,height,origin,row,rowClip)){
     const r0=row.field0,r8=row.field8,leftCols=width-2,end1=Math.min(r8-2,r0+leftCols),total=typedLength.call(pixels);
     seedSpan(0,leftCols,r0,0,total);
     seedSpan(leftCols,width,r8-2,leftCols,total);
     drawCaseScratchFrame(world,s.field3c24,frame,width,height,pitch,data,area);
     writeSpan(r0,end1,0);
     writeSpan(r8-2,r8,leftCols);
     for(let x=end1;x<r8-2;){const end=Math.min(r8-2,x+width-4);slice(x,end,2);x=end;}
    }else{
     slice(row.field0,row.field0+2,0);
     for(let x=row.field0+2;x<row.field8-2;){const end=Math.min(row.field8-2,x+width-4);slice(x,end,2);x=end;}
     slice(row.field8-2,row.field8,width-2);
    }
   }
   finally{releaseCasePixels(spares,slot,data);textures.unlock(destination);}
  };
  const frame=i=>world.getNativeCaseButtonFrame4e3fd0===undefined?buttons.frame(actor,i):call('getNativeCaseButtonFrame4e3fd0',actor,i);
  const putText=source=>{const n=source.indexOf(0)+1;if(!n)throw Error('Native Case drawing requires terminated ANSI label.');const output=heap.bytes(raw,0xd0,n);for(let i=0;i<n;i++)output[i]=source[i];};
  const translate=()=>{const shell=call('getShlGlobals');return world.translateNativeCaseLabel47b0a0===undefined?translateNativeShellLabel(shell,text,world):call('translateNativeCaseLabel47b0a0',shell,text);};
  const measure=size=>{const output=v.record(size===1?0xb0:0x68,16),r=world.measureNativeCaseText4405d0===undefined?textApi.measure(destination,output,text,1,size):call('measureNativeCaseText4405d0',destination,output,text,1,size);copy(labelRect,r);center(labelRect,rect);if(labelRect.field0<rect.field0){const dx=(rect.field0-labelRect.field0)|0;labelRect.field0=(labelRect.field0+dx)|0;labelRect.field8=(labelRect.field8+dx)|0;}};
  const label=size=>{const width=(rect.field8-rect.field0)|0,color=world.nativeCaseTextRgb??245;return world.drawNativeCaseText440040===undefined?textApi.draw(destination,text,labelRect,color,-1,1,size,width):call('drawNativeCaseText440040',destination,text,labelRect,color,-1,1,size,width);};
  const renderBody=renderClip=>{
   rowClip=renderClip;badges=undefined;
   let film=s.field3c24;
   if(!nil(film)){
    // The native SPR body repaints its whole frame despite a dirty subrect.
    // Restore the extended rows AND paging arrows over that same extent.
    // Custom drawing hooks and rejected/offscreen bodies retain their clip.
    if(film.fieldc===1&&world.drawNativeCaseFilmstrip435540===undefined&&world.drawNativeBitmap===undefined&&world.drawNativeBitmapSpriteClipped===undefined&&world.blitNativeBitmapSpriteFrame===undefined){
     const r=frames.rectangle(film,{},film.field112),w=r.field8-r.field0,h=r.fieldc-r.field4;
     if(Math.max(bounds.field0,renderClip.field0)<Math.min(bounds.field8,bounds.field0+w,renderClip.field8)&&Math.max(bounds.field4,renderClip.field4)<Math.min(bounds.fieldc,bounds.field4+h,renderClip.fieldc)){
      const origin=textures.origin(destination,{}),surface=textures.rectangle(destination,{}),x=origin.field0+bounds.field0,y=surface.fieldc-surface.field4-origin.field4-bounds.field4-1;
      if(x>=0&&x+w<surface.field8-surface.field0&&y<surface.fieldc-surface.field4&&y-h>=0)rowClip=bounds;
     }
    }
    paint(film,film.field112,bounds,renderClip);
   }
   const skinToolbar=film?.toolbarOpenings?.[s.field3c60]&&world.drawNativeCaseFilmstrip435540===undefined;
   for(index.field0=0;index.field0<10;index.field0=(index.field0+1)|0){let i=index.field0;if(s[BUTTON_FLAGS[i]]!==1||(skinToolbar&&i>=2&&i<=6))continue;const button=at(0x3c74+i*16);
    if(i===0||i===1){
     if(s.flag43a8){const t=s.field0;s.flag43a8=0;virtual(actor,t,0x1ac,1);}
     const base=i*16,slots=world.nativeCaseSlots,k=slots?slots.visible(s,i):i,slotTarget=()=>slots?slots.target(s,k):heap.readPointer(actor,0x3da4+base); //port addition: the logical slot this button shows (native-case-slots.js)
     let target=slotTarget();copy(rect,button);
     s[i===0?'flag3e38':'flag3e39']=nil(target)?0:1;
     if(!nil(target)){target=slotTarget();putText(heap.bytes(target,0x3696));}else{putText(PICK_A_PET);translate();}
     i=index.field0;if((slots?slots.flag(s,k):s[`flag${(0x3d6e+i).toString(16)}`])&&!slotTarget()){
      if(slots)slots.setFlag(s,k,0);else s[`flag${(0x3d6e+i).toString(16)}`]=0;const f=frame(i-2),r=frames.rectangle(s.field3c24,v.record(0x90,16),f);copy(button,r);virtual(actor,s.field0,0x1ac,1);copy(rect,button);
     }
     const f=frame(i);
     if(s.field3c60===0||s.field3c60===1){const toolbar=at(0x3ca4),end=at(0x3cc4);paintRow(f,{field0:toolbar.field0,field4:button.field4,field8:end.field8,fieldc:button.fieldc},i===0?0:1);}else paint(s.field3c24,f,button,button);
     if(s.field3c60===0||s.field3c60===1){rect.field0+=2;rect.field8-=2;}
     face(button,null,Boolean(s['field'+(0x3d3c+i*4).toString(16)]));measure(1);label(1);
    }else if(i===3||i===4){
     rect.fieldc=button.fieldc;const delta=s[`field${(0x3d3c+i*4).toString(16)}`],left=button.field0,right=button.field8,top=button.field4;rect.field0=(left+delta)|0;rect.fieldc=(rect.fieldc+delta)|0;rect.field8=(right+delta)|0;rect.field4=(top+delta)|0;
     putText(GO_TO);translate();measure(1);const f=frame(index.field0);paint(s.field3c24,f,button,button);face(button,null,Boolean(delta));label(1);
    }else if(i===7){
     frames.namedRectangle(s.field3c24,v.record(0xc0,16),'ToyzA');film=s.field3c24;const r=frames.rectangle(film,v.record(0xa0,16),film.field112),left=r.field0,b=virtual(actor,s.field0,0x28),boundsLeft=b.field0,x=((view?view.knob:s.field3e44)+boundsLeft-left)|0,slider=at(0x3ce4),top=slider.field4,y=half(slider.fieldc+top),oldTop=slider.field4,oldBottom=slider.fieldc,oldLeft=slider.field0,oldRight=slider.field8;shift(slider,(x-half(oldRight+oldLeft))|0,(y-half(oldBottom+oldTop))|0);const f=frame(7);paint(s.field3c24,f,slider,slider);
    }else if(i===8||i===9){
     const own=buttons.icon(actor,i),strip=own?.film??s.field3c24,f=own?.frame??frame(i);
     const badge=skinToolbar&&!own&&strip.badgeFrames?.[f];
     if(badge&&textures.bitDepth(destination)===24){
      // The connected grid clears two pixels around each old skin crop.
      // Paint the clean faces with the toolbar after that cleanup.
      (badges??=[]).push({button,badge,lastRow:i===9});
      continue;
     }
     let placed=button;
     if(skinToolbar){
      const source=frames.rectangle(strip,{},f);
      copy(rect,button);
      // The skin's 20-22 px badge crops share a left inset. Extra padding is
      // at the right, where the joined grid draws the name divider.
      const dx=own?Math.max(0,Math.ceil((button.field8-button.field0-(source.field8-source.field0))/2)):1;
      const dy=Math.max(0,Math.ceil((button.fieldc-button.field4-(source.fieldc-source.field4))/2));
      shift(rect,dx,dy);placed=rect;
     }
     paint(strip,f,placed,button);face(button,null,false,true,own);
    }else{const f=frame(i);/*Port toolbar: the 24 px pressed camera needs its 25 px normal underlay.*/if(i===2&&(s.field3c60===0||s.field3c60===1)){const normal=frames.find(s.field3c24,caseButtonName(s,2));if(f!==normal)paint(s.field3c24,normal,button,button);}paint(s.field3c24,f,button,button);
     if(i===5||i===6){
      const offset=s['field'+(0x3d3c+i*4).toString(16)]+(i===5&&s.field3c60===1?2:0);
      face(button,caseToolbarGlyph(i,offset),Boolean(offset&1));
     }
    } //port addition: a pig's or bunny's own CaseIcon (native-case-button-frames.js)
   }
   if(world.nativeCaseSlots){
    if(skinToolbar&&world.nativeCaseTextRgb)skinColors??=grid.colors(film);
    world.nativeCaseSlots.draw(actor,destination,rowClip,skinColors);
   }
   if((s.field3c60===0||s.field3c60===1)&&world.drawNativeCaseFilmstrip435540===undefined){
    const cells=[3,2,6,5].map(i=>at(0x3c74+i*16)),left=cells[0].field0;
    for(let i=0;i<2;i++){const row=at(0x3c74+i*16);
     // Occupied rows have a separate icon cell. Preserve its shared divider
     // instead of erasing it as an interior pixel of one full-width row.
     if(row.field0>left)cells.push({field0:left,field4:row.field4,field8:row.field0,fieldc:row.fieldc});
     cells.push(row);if(world.nativeCaseSlots)cells.push(world.nativeCaseSlots.arrow(s,i===0?-1:1));}
    skinColors??=grid.colors(s.field3c24);
    grid.draw(s.field3c24,destination,rowClip,cells,skinColors);
   }
   if(skinToolbar){
    const folded=s.field3c60===2,indices=folded?[4,2,6]:[3,2,6,5];
    skinColors??=grid.colors(film);buttonColors??=caseControlColors(world,skinColors);
    if(badges)for(const {button,badge,lastRow} of badges){
     const colors={...toolbarColors(badge.pressed),glyph:badge.ink};
     paintCaseFace(textures,destination,rowClip,button,colors,badge.glyph,badge.pressed,null,null,{last:false,folded:lastRow});
    }
    for(const i of indices){
     if(s[BUTTON_FLAGS[i]]!==1)continue;
     const cell=at(0x3c74+i*16),offset=s['field'+(0x3d3c+i*4).toString(16)]+(i===5&&s.field3c60===1?2:0);
     const pressed=Boolean(offset&1),glyph=i===5||i===6?caseToolbarGlyph(i,offset):null;
     const colors=toolbarColors(pressed);
     paintCaseFace(textures,destination,rowClip,cell,colors,glyph,pressed,null,null,{last:i===indices.at(-1),folded});
     if(i===2)paintCaseCamera(textures,destination,rowClip,cell,film.cameraFrames[offset&1],skinColors.fill,colors,folded);
     if(i===3||i===4){
      copy(rect,cell);rect.field0++;rect.field8--;
      putText(GO_TO);translate();measure(1);label(1);
     }
    }
   }
   let registerEDI=10;
   if(s.field3c60===1){for(index.field0=0;index.field0<s.field3e10;index.field0=(index.field0+1)|0){const i=index.field0,shown=(Math.imul(view?view.row:s.field3de4,s.field3dfc)+i)|0;if(shown<0||shown>=(view?view.count:s.field3dcc))continue;const item=view?view.rows[shown]:shown;let image=heap.readPointer(s.field3dd4,item*4);if(nil(image)||!image.fieldc||readInt(s.field3e24,i*4)!==0)continue;
     const found=frames.find(image,'AwayA');registerEDI=(((registerEDI&0xffff0000)|(found&65535))+1)|0;image=heap.readPointer(s.field3dd4,item*4);const r=frames.rectangle(image,v.record(0x68,16),registerEDI);copy(rect,r);const cell=rectAt(s.field3e0c,i*16);center(rect,cell);
     if(rect.field0>=renderClip.field8||rect.field4>=renderClip.fieldc||rect.field8<=renderClip.field0||rect.fieldc<=renderClip.field4)continue;const grid=at(0x3de8);image=heap.readPointer(s.field3dd4,item*4);
     if(world.nativePetPalettes)world.nativePetPalettes.aroundFile(nativeLoadInfoRows(s.field3dc8)[item].field202,()=>paint(image,registerEDI,rect,grid));
     else paint(image,registerEDI,rect,grid);
   }}
  };
  try{
   v.pointers.add(0x4c);const unused=v.record(0x4c,12);unused.field4=0;unused.field8=0;
   allocation=call('allocateNativePetConstruction',1);if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Case drawing allocation failed'),{nativeCode:e.code});}heap.bytes(allocation).fill(0);heap.writePointer(raw,0x40,allocation);unused.field0=allocation;ready=true;
   if(!canFastCache){
    view=search?search.view(actor):null; //port addition: Case search's filtered rows, scroll row and knob (browser-case-search.js)
    if(search)search.drawn(actor); //port addition: the Case search's placement follows this drawing (browser-case-search.js)
    world.nativeCaseMenuToggle?.drawn(actor);
   }
   if(cachedLayer?.build){
    captureCaseLayerCache(cachedLayer,textures,destination,s,at,clip,renderBody);
   }else{
    renderBody(clip);
   }
   const door=s.field3dc4;if(!nil(door)&&s.field3c60!==2)virtual(door,door.execution?.field0??heap.readPointer(door,0),0x70,destination,0);
   world.nativeCaseControls?.painted(actor,destination,clip); //port addition: the port's controls on the Case are part of its picture (browser-case-controls.js)
   const original=heap.readPointer(raw,0x40);ready=false;if(!nil(original))call('freeNativePetConstruction',original);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(ready){const live=heap.readPointer(raw,0x4c);if(!nil(live)){call('freeNativePetConstruction',live);heap.writePointer(raw,0x4c,null);}}heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(value,table,slot,...args){if(table!==NATIVE_CASE_TABLES.root)return call('invokeUnknownNativeCaseDrawingVirtual',value,table,slot,...args);const actor=owner(value);if(slot===0x74)return draw(actor,...args);if(slot===0x50){(petDrawing??=createNativePetDrawing(world)).afterDrawRegions(actor);return invoke(actor,actor.execution.field0,0x120,1);}if(slot===0x120){let ref=frameRefs.get(actor);if(!ref){ref=createNativeFrameReference(actor,world);frameRefs.set(actor,ref);}return ref.advanceToNextBallState(Boolean(Number(args[0])&255));}return call('invokeUnknownNativeCaseDrawingVirtual',actor,table,slot,...args);}
 return{draw,invoke};
}

// Whole-row copies of a Case row slice (paintRow) stand for its per-pixel
// loops only while nothing they read can change or be observed between
// pixels: the surface is an intrinsic Uint8Array (its length, set and subarray
// are the intrinsics'), every size and position is an integer, and origin, row
// and the clip (when given) are stable scalar records (gridData) with integer
// fields. The loops then only read those values and store bytes into the
// private scratch or the surface, neither of which can back them.
const TYPED_ARRAY_PROTOTYPE=Object.getPrototypeOf(Uint8Array.prototype),typedLength=Object.getOwnPropertyDescriptor(TYPED_ARRAY_PROTOTYPE,'length').get,typedSet=TYPED_ARRAY_PROTOTYPE.set,typedSubarray=TYPED_ARRAY_PROTOTYPE.subarray,typedFill=TYPED_ARRAY_PROTOTYPE.fill;

// The skin loader crops ButtA/ButtB to at most 85×22 and ButtD to 45×23.
// Keep one buffer per slot within those sizes (15,180 bytes per world).
// Other frame sizes can still draw using temporary storage.
// Remove a buffer while it is in use so palette callbacks can reenter drawing.
// Restore the initial zeros, including padding and the extra scratch row.
const casePixels=new WeakMap(),GRID_SCRATCH=2;
const PET_ROW_SCRATCH_LIMIT=(85+1)*(22+1)*3,GRID_SCRATCH_LIMIT=(45+1)*(23+1)*3;
function casePixelSpares(world){
 let spares=casePixels.get(world);
 if(spares===undefined){spares=[null,null,null];casePixels.set(world,spares);}
 return spares;
}
function takeCasePixels(spares,slot,size){
 const pixels=spares[slot];
 if(pixels===null||typedLength.call(pixels)!==size)return new Uint8Array(size);
 spares[slot]=null;
 typedFill.call(pixels,0);
 return pixels;
}
function releaseCasePixels(spares,slot,pixels){
 const length=typedLength.call(pixels),limit=slot===GRID_SCRATCH?GRID_SCRATCH_LIMIT:PET_ROW_SCRATCH_LIMIT;
 if(length>0&&length<=limit)spares[slot]=pixels;
}

const rowIntegers=(value,names,pixelBuffer)=>{if(!gridData(value,names,pixelBuffer))return false;for(const name of names)if(!Number.isInteger(value[name]))return false;return true;};
function rowSteady(pixels,stride,screenWidth,screenHeight,width,height,left,right,sourceLeft,origin,row,clip){
 if(!ArrayBuffer.isView(pixels)||Object.getPrototypeOf(pixels)!==Uint8Array.prototype||Object.hasOwn(pixels,'buffer'))return false;
 const buffer=pixels.buffer;if(!(buffer instanceof ArrayBuffer)&&!(typeof SharedArrayBuffer==='function'&&buffer instanceof SharedArrayBuffer))return false;
 if(!Number.isInteger(stride)||!Number.isInteger(screenWidth)||!Number.isInteger(screenHeight)||!Number.isInteger(width)||!Number.isInteger(height)||!Number.isInteger(left)||!Number.isInteger(right)||!Number.isInteger(sourceLeft))return false;
 return rowIntegers(origin,gridPointFields,buffer)&&rowIntegers(row,gridRectFields,buffer)&&(clip===null||rowIntegers(clip,gridRectFields,buffer));
}
// The expanded Case controls share one border. Original button interiors and
// icons remain native artwork; their separate bevels must not leave seams.
const gridRectFields=Object.freeze(['field0','field4','field8','fieldc']),gridPointFields=Object.freeze(['field0','field4']);
// Only stable scalar inputs can bypass the original per-pixel reads. Reject
// foreign getters, changed heap methods, dead owners and pixel-backed records.
function gridData(value,names,pixelBuffer){
 if(nativeHeapRecordHasDirectFields(value,names,true)){
  const backing=Object.getOwnPropertyDescriptor(value,'backing');
  if(!backing||!('value'in backing))return false;
  const span=nativeRuntimeSpan(value);return !!span&&span.bytes.buffer!==pixelBuffer;
 }
 if(!value||![Object.prototype,null].includes(Object.getPrototypeOf(value)))return false;
 return names.every(name=>{const d=Object.getOwnPropertyDescriptor(value,name);return !!d&&'value'in d&&Number.isFinite(d.value);});
}
function gridArray(value,count){
 if(!Array.isArray(value)||Object.getPrototypeOf(value)!==Array.prototype||['map','every','slice',Symbol.iterator].some(k=>Object.hasOwn(value,k)))return false;
 for(let i=0;i<count;i++){const d=Object.getOwnPropertyDescriptor(value,String(i));if(!d||!('value'in d))return false;}
 return true;
}
const CASE_FILM_FIELD=Object.freeze(['field3c24']),FILM_FIELDS=Object.freeze(['fieldc','field148']),SHARED_SPRITE_FIELDS=Object.freeze(['field84','field88']),SPRITE_ENTRY_FIELDS=Object.freeze(['field8','field14','field18','field1c']);
function plainCaseBytes(value){
 return ArrayBuffer.isView(value)&&Object.getPrototypeOf(value)===Uint8Array.prototype&&
  !Object.hasOwn(value,'buffer')&&!Object.hasOwn(value,'byteOffset')&&
  !Object.hasOwn(value,'byteLength')&&!Object.hasOwn(value,'length');
}
function plainDataObject(value,names){
 if(!value||![Object.prototype,null].includes(Object.getPrototypeOf(value)))return false;
 for(let i=0;i<names.length;i++){
  const d=Object.getOwnPropertyDescriptor(value,names[i]);
  if(!d||!('value'in d))return false;
 }
 return true;
}
function steadyRecordOrPlain(value,names,pixelBuffer){
 if(nativeHeapRecordHasDirectFields(value,names)){
  const backing=Object.getOwnPropertyDescriptor(value,'backing');
  if(!backing||!('value'in backing))return false;
  const mem=nativeRuntimeMemoryFor(value),raw=mem?nativeRuntimeOptionalOwner(mem,value):null;
  const span=raw instanceof Uint8Array?nativeRuntimeSpan(raw):nativeRuntimeSpan(value);
  return span!==null&&!span.life.freed&&span.direct()&&span.bytes.buffer!==pixelBuffer&&
   (!(backing.value instanceof Uint8Array)||backing.value.buffer!==pixelBuffer);
 }
 return plainDataObject(value,names);
}
function steadySpriteEntries(entries,count,pixelBuffer){
 if(gridArray(entries,count))return true;
 if(!Array.isArray(entries)||Object.getPrototypeOf(entries)!==Array.prototype||entries.length<count||
    ['map','every','slice',Symbol.iterator].some(k=>Object.hasOwn(entries,k)))return false;
 const span=nativeRuntimeSpan(entries);
 return span!==null&&!span.life.freed&&span.direct()&&nativeRuntimePointerWordsAreDirect(span.memory)&&
  span.bytes.buffer!==pixelBuffer&&entries===span.memory.pointerWords(span.bytes,span.offset,entries.length);
}
function canMergeCaseRow(world,s,frame,pixels,stride,screenWidth,screenHeight,width,height,origin,row,clip){
 if(!Number.isInteger(frame)||!rowSteady(pixels,stride,screenWidth,screenHeight,width,height,0,0,0,origin,row,clip))return false;
 const r0=row.field0,r8=row.field8;
 if(!Number.isSafeInteger(r0)||!Number.isSafeInteger(r8)||!Number.isSafeInteger(row.field4)||!Number.isSafeInteger(row.fieldc)||
    !Number.isSafeInteger(origin.field0)||!Number.isSafeInteger(origin.field4)||r8-r0<4)return false;
 if(world.drawNativeBitmap!==undefined||world.drawNativeBitmapSpriteClipped!==undefined||
    world.blitNativeBitmapSpriteFrame!==undefined||world.blitNativeBitmapDib!==undefined)return false;
 const pixelBuffer=pixels.buffer;
 if(!steadyRecordOrPlain(s,CASE_FILM_FIELD,pixelBuffer))return false;
 const film=s.field3c24;
 const filmSpan=nativeTextureBitmapSpan(film);
 if(filmSpan!==null){
  if(filmSpan.life.freed||!filmSpan.direct()||filmSpan.bytes.buffer===pixelBuffer)return false;
 }else if(!plainDataObject(film,FILM_FIELDS))return false;
 if(film.fieldc!==1)return false;
 const shared=film.field148;
 if(!steadyRecordOrPlain(shared,SHARED_SPRITE_FIELDS,pixelBuffer))return false;
 const count=shared.field88;
 if(!Number.isInteger(count)||count<=0||count>0x100000)return false;
 const entries=shared.field84;
 if(!steadySpriteEntries(entries,count,pixelBuffer))return false;
 if(!steadyRecordOrPlain(entries[0],SPRITE_ENTRY_FIELDS,pixelBuffer))return false;
 const at=Math.max((frame<<16)>>16,0);
 let index=1;
 while(index<count){
  const nextEntry=entries[index];
  if(!steadyRecordOrPlain(nextEntry,SPRITE_ENTRY_FIELDS,pixelBuffer))return false;
  const f14=nextEntry.field14;
  if(!Number.isInteger(f14)||f14<0||f14>0xffffffff)return false;
  if((at>>>0)<(f14>>>0))break;
  index++;
 }
 const sprite=entries[index-1],s14=sprite.field14,s1c=sprite.field1c;
 if(!Number.isInteger(s14)||s14<0||s14>0xffffffff||!Number.isInteger(s1c)||s1c<=0||s1c>0x7fffffff)return false;
 if(index===count&&(at>>>0)>=((s14+s1c)>>>0))return false;
 const relFrame=(at-s14)|0;
 if(relFrame<0||relFrame>=(s1c|0))return false;
 const descriptors=sprite.field18,encoded=sprite.field8;
 if(!plainCaseBytes(descriptors)||!plainCaseBytes(encoded)||descriptors.buffer===pixelBuffer||encoded.buffer===pixelBuffer)return false;
 const descAt=Math.imul(relFrame,24)>>>0;
 if(descAt+24>descriptors.length)return false;
 const dView=descriptors.buffer instanceof ArrayBuffer&&!descriptors.buffer.resizable
  ?nativeByteDataView(descriptors):new DataView(descriptors.buffer,descriptors.byteOffset,descriptors.byteLength);
 if(dView.getUint16(descAt+8,true)!==height||dView.getUint16(descAt+10,true)!==width)return false;
 const srcOff=dView.getUint32(descAt+12,true),mode=dView.getUint32(descAt+20,true);
 if(mode<1||mode>4||srcOff+4>encoded.length)return false;
 const eView=encoded.buffer instanceof ArrayBuffer&&!encoded.buffer.resizable
  ?nativeByteDataView(encoded):new DataView(encoded.buffer,encoded.byteOffset,encoded.byteLength);
 const streamLen=eView.getUint32(srcOff,true);
 if(streamLen<4||srcOff+streamLen>encoded.length)return false;
 if(mode===1&&nativeToySpriteTint(encoded))return false;
 if(mode===1||mode===4){
  if(typeof world.getNativeBitmapDibPalette!=='function')return false;
  try{
   const pal=world.getNativeBitmapDibPalette.call(world);
   if(!pal||typeof pal.then==='function'||!plainCaseBytes(pal)||pal.length<1024||pal.buffer===pixelBuffer)return false;
  }catch{return false;}
 }else if(world.nativePetPalettes?.spriteTable){
  const table=world.nativePetPalettes.spriteTable;
  if(!plainCaseBytes(table)||table.buffer===pixelBuffer||typeof world.getNativeBitmapPaletteLookup!=='function')return false;
  try{
   const lookup=world.getNativeBitmapPaletteLookup.call(world);
   if(!lookup||typeof lookup.then==='function'||!plainCaseBytes(lookup)||lookup.length<4096||lookup.buffer===pixelBuffer)return false;
  }catch{return false;}
 }
 return true;
}
const caseScratchRenderers=new WeakMap();
function drawCaseScratchFrame(world,film,frame,width,height,pitch,data,area){
 let entry=caseScratchRenderers.get(world);
 if(entry===undefined){
  const stack=[],pool=[],current=()=>stack[stack.length-1];
  const services={
   getNativeTextureOrigin:(_s,o)=>Object.assign(o,{field0:0,field4:0}),
   getNativeTextureRectangle:(_s,o)=>{const c=current();return Object.assign(o,{field0:0,field4:0,field8:c.width+1,fieldc:c.height+1});},
   getNativeTextureStride:()=>current().pitch,
   getNativeTextureBitDepth:()=>24,
   lockNativeTexturePixels:()=>current().data,
   unlockNativeTexturePixels:()=>{},
   castNativeTextureSpriteSurface:()=>current().scratch,
  };
  const adapter=new Proxy(world,{get(o,k){if(Object.hasOwn(services,k))return services[k];const v=o[k];return typeof v==='function'?v.bind(world):v;}});
  entry={stack,pool,renderer:createNativeTextureDrawing(adapter)};
  caseScratchRenderers.set(world,entry);
 }
 const depth=entry.stack.length;
 let slot=entry.pool[depth];
 if(slot===undefined)slot=entry.pool[depth]={width:0,height:0,pitch:0,data:null,scratch:{}};
 slot.width=width;slot.height=height;slot.pitch=pitch;slot.data=data;
 entry.stack.push(slot);
 try{entry.renderer.draw(film,frame,slot.scratch,area,area,253);}
 finally{entry.stack.pop();slot.data=null;}
}

const STOCK_CASE_HOOKS=['drawNativeCaseFilmstrip435540','getNativeCaseButtonFrame4e3fd0','translateNativeCaseLabel47b0a0','measureNativeCaseText4405d0','drawNativeCaseText440040','invokeNativeCaseDrawingVirtual','drawNativeBitmap','drawNativeBitmapSpriteClipped','blitNativeBitmapSpriteFrame','blitNativeBitmapDib','getNativeTextureOrigin','getNativeTextureRectangle','getNativeTextureStride','getNativeTextureBitDepth','lockNativeTexturePixels','unlockNativeTexturePixels'];
function stockCaseWorld(world){for(let i=0;i<STOCK_CASE_HOOKS.length;i++)if(world[STOCK_CASE_HOOKS[i]]!==undefined)return false;return true;}
function hashBytesFnv(bytes){
 if(!(bytes instanceof Uint8Array))return -1;
 let h=2166136261;
 for(let i=0;i<bytes.length;i++)h=Math.imul(h^bytes[i],16777619);
 return h>>>0;
}
function optionalDibPaletteHash(world){
 if(typeof world?.getNativeBitmapDibPalette!=='function')return 0;
 try{
  const palette=world.getNativeBitmapDibPalette.call(world);
  if(palette&&typeof palette.then==='function')return -1;
  return palette instanceof Uint8Array&&palette.length>=1024?hashBytesFnv(palette):-1;
 }catch{return -1;}
}
function findCaseSpriteEntry(film,frame){
 const entries=film?.field148?.field84,count=film?.field148?.field88;
 if(!Array.isArray(entries)||!Number.isInteger(count)||count<=0||frame<0)return null;
 for(let i=0;i<count&&i<entries.length;i++){
  const e=entries[i];
  if(e&&typeof e==='object'&&Number.isInteger(e.field14)&&Number.isInteger(e.field1c)&&frame>=e.field14&&frame<e.field14+e.field1c)return e;
 }
 return null;
}
function terminatedText(bytes){
 const end=bytes.indexOf(0);
 if(end<=0)return '';
 let out='';
 for(let i=0;i<end;i++)out+=String.fromCharCode(bytes[i]);
 return out;
}
const caseLayerCache=new WeakMap(),caseBlendedFilms=new WeakSet(),caseButtDCache=new WeakMap();
const rgbKey=(value,fallback='')=>Array.isArray(value)?value.join(','):(value??fallback);
function copySurfaceBoxRows(pixels,stride,col0,row0,rowBytes,rows,out){
 const need=rowBytes*rows;
 const buffer=out&&out.length===need?out:new Uint8Array(need);
 for(let r=0;r<rows;r++){
  const src=(row0+r)*stride+col0*3;
  typedSet.call(buffer,typedSubarray.call(pixels,src,src+rowBytes),r*rowBytes);
 }
 return buffer;
}
function fillSurfaceBoxRows(pixels,stride,col0,row0,rowBytes,rows,value){
 for(let r=0;r<rows;r++){
  const dst=(row0+r)*stride+col0*3;
  typedFill.call(pixels,value,dst,dst+rowBytes);
 }
}
function writeSurfaceBoxRows(pixels,stride,col0,row0,rowBytes,rows,source){
 for(let r=0;r<rows;r++){
  const dst=(row0+r)*stride+col0*3,base=r*rowBytes;
  typedSet.call(pixels,typedSubarray.call(source,base,base+rowBytes),dst);
 }
}
function blitCaseLayerCache(pixels,stride,col0,row0,entry,bodyIntersectsClip,clip,uLeft,uTop){
 const {width,height,bgr,mask,rowFirst,rowLast,rowSolid}=entry,rowBytes=width*3;
 let bx0=0,bx1=width,rStart=0,rEnd=height;
 if(!bodyIntersectsClip){
  bx0=Math.max(0,clip.field0-uLeft);bx1=Math.min(width,clip.field8-uLeft);
  const by0=Math.max(0,clip.field4-uTop),by1=Math.min(height,clip.fieldc-uTop);
  if(bx0>=bx1||by0>=by1)return;
  rStart=height-by1;rEnd=height-by0;
 }
 for(let r=rStart;r<rEnd;r++){
  const first=rowFirst[r];
  if(first<0)continue;
  const s0=bx0>first?bx0:first,last=rowLast[r],s1=bx1<last?bx1:last;
  if(s0>=s1)continue;
  const dstRow=(row0+r)*stride+(col0+s0)*3,srcRow=r*rowBytes+s0*3;
  if(rowSolid[r]){
   typedSet.call(pixels,typedSubarray.call(bgr,srcRow,srcRow+(s1-s0)*3),dstRow);
  }else{
   let dst=dstRow,src=srcRow,m=r*width+s0;
   for(let x=s0;x<s1;x++,dst+=3,src+=3,m++){
    if(mask[m]){pixels[dst]=bgr[src];pixels[dst+1]=bgr[src+1];pixels[dst+2]=bgr[src+2];}
   }
  }
 }
}
function tryCheckCaseLayerCache(ctx){
 const {world,actor,s,heap,frames,buttons,textures,virtual,nil,half,film,clip,bounds,destination,view}=ctx;
 const destTable=nativeRuntimeMemoryFor(destination)?nativeRuntimeMemoryFor(destination).readPointer(destination,0):destination?.field0;
 if(destTable?.address!==0x5aa34c||textures.bitDepth(destination)!==24)return null;
 const door=s.field3dc4;
 if(!nil(door)&&s.field3c60!==2){
  const doorExec=door.execution;
  if(!doorExec||doorExec.field0!==NATIVE_DOOR_TABLES.root||doorExec.flag3c94!==0)return null;
 }
 const slots=world.nativeCaseSlots,shell=world.getShlGlobals?.();
 if(slots&&shell?.flag2da)return null;
 const pixels=textures.lock(destination);
 let unlocked=false;
 const release=()=>{if(!unlocked){unlocked=true;textures.unlock(destination);}};
 try{
  if(!ArrayBuffer.isView(pixels)||Object.getPrototypeOf(pixels)!==Uint8Array.prototype||Object.hasOwn(pixels,'buffer')||!(pixels.buffer instanceof ArrayBuffer))return null;
  if(!rowIntegers(clip,gridRectFields,pixels.buffer)||!rowIntegers(bounds,gridRectFields,pixels.buffer))return null;
  const origin=textures.origin(destination,{}),surface=textures.rectangle(destination,{}),stride=textures.stride(destination);
  const screenWidth=surface.field8-surface.field0,screenHeight=surface.fieldc-surface.field4;
  if(!Number.isInteger(stride)||stride<=0||screenWidth<=0||screenHeight<=0||stride*screenHeight>typedLength.call(pixels))return null;
  for(let i=0;i<2;i++){
   if(s[BUTTON_FLAGS[i]]!==1)continue;
   const k=slots?slots.visible(s,i):i,target=slots?slots.target(s,k):heap.readPointer(actor,0x3da4+i*16);
   if((slots?slots.flag(s,k):s[i===0?'flag3d6e':'flag3d6f'])&&nil(target))return null;
  }
  const actorView=nativeByteDataView(heap.bytes(actor));
  const skinToolbar=Boolean(film?.toolbarOpenings?.[s.field3c60]);
  const slotLabels=['',''],slotFlags=[s.flag3e38,s.flag3e39];
  for(let i=0;i<2;i++){
   if(s[BUTTON_FLAGS[i]]!==1)continue;
   const k=slots?slots.visible(s,i):i,target=slots?slots.target(s,k):heap.readPointer(actor,0x3da4+i*16);
   slotFlags[i]=nil(target)?0:1;
   if(!nil(target))slotLabels[i]=terminatedText(heap.bytes(target,0x3696));
  }
  const mainRect=frames.rectangle(film,{},film.field112),mainW=mainRect.field8-mainRect.field0,mainH=mainRect.fieldc-mainRect.field4;
  const bx=bounds.field0,by=bounds.field4,bx8=bounds.field8,byc=bounds.fieldc;
  const mainScreenX=origin.field0+bx,mainScreenY=screenHeight-origin.field4-by-1;
  if(mainScreenX<0||mainScreenX+mainW>=screenWidth||mainScreenY>=screenHeight||mainScreenY-mainH<0)return null;
  let sliderDx=0,sliderDy=0;
  if(s.flag3e37===1){
   if(frames.find(film,'ToyzA')<0)return null;
   const b=virtual(actor,s.field0,0x28);
   const x=((view?view.knob:s.field3e44)+b.field0-mainRect.field0)|0;
   const sl0=actorView.getInt32(0x3ce4,true),sl8=actorView.getInt32(0x3cec,true);
   sliderDx=(x-half(sl8+sl0))|0;
  }
  let uLeft=bx,uTop=by,uRight=Math.max(bx8,bx+mainW),uBottom=Math.max(byc,by+mainH);
  const includeBox=(l,t,r,b)=>{if(l<uLeft)uLeft=l;if(t<uTop)uTop=t;if(r>uRight)uRight=r;if(b>uBottom)uBottom=b;};
  for(let i=0;i<10;i++){
   const bo=0x3c74+i*16;
   let l=actorView.getInt32(bo,true),t=actorView.getInt32(bo+4,true),r=actorView.getInt32(bo+8,true),b=actorView.getInt32(bo+12,true);
   if(i===7&&s.flag3e37===1){l=(l+sliderDx)|0;t=(t+sliderDy)|0;r=(r+sliderDx)|0;b=(b+sliderDy)|0;}
   includeBox(l,t,r,b);
  }
  if(s.field3c60===1)includeBox(actorView.getInt32(0x3de8,true),actorView.getInt32(0x3dec,true),actorView.getInt32(0x3df0,true),actorView.getInt32(0x3df4,true));
  let a0=null,a1=null;
  if(slots){
   a0=slots.arrow(s,-1);a1=slots.arrow(s,1);
   includeBox(a0.field0,a0.field4,a0.field8,a0.fieldc);
   includeBox(a1.field0,a1.field4,a1.field8,a1.fieldc);
  }
  const col0=origin.field0+uLeft,col1=origin.field0+uRight,y0=origin.field4+uTop,y1=origin.field4+uBottom;
  if(col0<0||col1>screenWidth||y0<0||y1>screenHeight||col0>=col1||y0>=y1)return null;
  const width=col1-col0,rows=y1-y0,row0=screenHeight-y1,rowBytes=width*3;
  const paletteHash=optionalDibPaletteHash(world);
  if(paletteHash<0)return null;
  const spritePaletteFn=world.getNativeTextureSpritePaletteEntries===undefined?world.getPaletteEntries:world.getNativeTextureSpritePaletteEntries;
  const spritePaletteHandle=world.nativeTextureSpritePalette===undefined?world.global6626a8:world.nativeTextureSpritePalette;
  if(typeof spritePaletteFn!=='function'||spritePaletteHandle===undefined||typeof spritePaletteHandle==='boolean')return null;
  const rel=uLeft>=0&&uTop>=0&&bx>=0&&by>=0;
  const offX=uLeft-bx,offY=uTop-by;
  const parts=[
   film.field112,s.field3c60,skinToolbar?1:0,rel?1:0,
   rel?0:bx,rel?0:by,bx8-bx,byc-by,offX,offY,width,rows,
   paletteHash,shell?.field378??0,shell?.field298??0,
   rgbKey(world.nativeCaseTextRgb,245),rgbKey(world.nativeCaseBackgroundRgb,''),rgbKey(world.nativeCaseDividerRgb,''),
   slotLabels[0],slotLabels[1],
  ];
  for(let i=0;i<10;i++){
   const bf=s[BUTTON_FLAGS[i]],bo=0x3c74+i*16;
   let b0=actorView.getInt32(bo,true),b4=actorView.getInt32(bo+4,true),b8=actorView.getInt32(bo+8,true),bc=actorView.getInt32(bo+12,true);
   if(i===7&&s.flag3e37===1){b0=(b0+sliderDx)|0;b4=(b4+sliderDy)|0;b8=(b8+sliderDx)|0;bc=(bc+sliderDy)|0;}
   parts.push(bf,actorView.getInt32(0x3d3c+i*4,true),buttons.frame(actor,i),b0-bx,b4-by,b8-b0,bc-b4);
  }
  const icon8=buttons.icon(actor,8),icon9=buttons.icon(actor,9);
  parts.push(icon8?.frame??-1,icon9?.frame??-1);
  if(slots){
   parts.push(slots.visible(s,0),slots.visible(s,1),slots.enabled(s,-1)?1:0,slots.enabled(s,1)?1:0,
    a0.field0-bx,a0.field4-by,a0.field8-a0.field0,a0.fieldc-a0.field4,
    a1.field0-bx,a1.field4-by,a1.field8-a1.field0,a1.fieldc-a1.field4,s.field3d44??0,s.field3d58??0);
  }
  const thumbFilms=[];
  if(s.field3c60===1){
   const row=view?view.row:s.field3de4,count=view?view.count:s.field3dcc;
   const g0=actorView.getInt32(0x3de8,true),g4=actorView.getInt32(0x3dec,true),g8=actorView.getInt32(0x3df0,true),gc=actorView.getInt32(0x3df4,true);
   parts.push(s.field3e10,row,s.field3dfc,count,g0-bx,g4-by,g8-g0,gc-g4);
   const loadRows=world.nativePetPalettes?nativeLoadInfoRows(s.field3dc8):null;
   let cellsView=null,coolView=null;
   for(let i=0;i<s.field3e10;i++){
    const shown=(Math.imul(row,s.field3dfc)+i)|0;
    if(shown<0||shown>=count){parts.push(-1);continue;}
    const item=view?view.rows[shown]:shown,image=heap.readPointer(s.field3dd4,item*4);
    if(nil(image)||!image.fieldc){parts.push(item,0);continue;}
    coolView??=nativeByteDataView(heap.bytes(s.field3e24));
    const cool=coolView.getInt32(i*4,true);
    if(cool!==0){parts.push(item,image.fieldc,cool);continue;}
    cellsView??=nativeByteDataView(heap.bytes(s.field3e0c));
    const co=i*16,c0=cellsView.getInt32(co,true),c4=cellsView.getInt32(co+4,true),c8=cellsView.getInt32(co+8,true),cc=cellsView.getInt32(co+12,true);
    thumbFilms.push(image);
    parts.push(item,image.fieldc,0,c0-bx,c4-by,c8-c0,cc-c4,loadRows?terminatedText(loadRows[item].field202):'');
   }
  }
  const bodyIntersectsClip=Math.max(bx,clip.field0)<Math.min(bx8,bx+mainW,clip.field8)&&Math.max(by,clip.field4)<Math.min(byc,by+mainH,clip.fieldc);
  const key=parts.join('|');
  const prev=caseLayerCache.get(actor);
  let thumbsMatch=prev?.thumbFilms?.length===thumbFilms.length;
  if(thumbsMatch)for(let i=0;i<thumbFilms.length;i++)if(prev.thumbFilms[i]!==thumbFilms[i]){thumbsMatch=false;break;}
  if(prev&&prev.world===world&&prev.film===film&&prev.icon8Film===(icon8?.film??null)&&prev.icon9Film===(icon9?.film??null)&&
     prev.drawTextA===world.drawTextA&&prev.petPalettes===world.nativePetPalettes&&
     prev.spritePaletteFn===spritePaletteFn&&prev.spritePaletteHandle===spritePaletteHandle&&thumbsMatch&&
     prev.width===width&&prev.height===rows&&prev.offX===offX&&prev.offY===offY&&prev.key===key){
   if(s.flag3e30===1)s.flag3e38=slotFlags[0];
   if(s.flag3e31===1)s.flag3e39=slotFlags[1];
   if(s.flag3e37===1&&(sliderDx!==0||sliderDy!==0)){
    actorView.setInt32(0x3ce4,(actorView.getInt32(0x3ce4,true)+sliderDx)|0,true);
    actorView.setInt32(0x3ce8,(actorView.getInt32(0x3ce8,true)+sliderDy)|0,true);
    actorView.setInt32(0x3cec,(actorView.getInt32(0x3cec,true)+sliderDx)|0,true);
    actorView.setInt32(0x3cf0,(actorView.getInt32(0x3cf0,true)+sliderDy)|0,true);
   }
   blitCaseLayerCache(pixels,stride,col0,row0,prev,bodyIntersectsClip,clip,uLeft,uTop);
   return {hit:true};
  }
  return {hit:false,build:true,actor,world,film,icon8Film:icon8?.film??null,icon9Film:icon9?.film??null,drawTextA:world.drawTextA,petPalettes:world.nativePetPalettes,spritePaletteFn,spritePaletteHandle,thumbFilms,stride,col0,row0,rowBytes,width,rows,offX,offY,uLeft,uTop,uRight,uBottom,bodyIntersectsClip,key};
 }finally{release();}
}
function captureCaseLayerCache(plan,textures,destination,s,at,clip,renderBody){
 const {actor,world,film,icon8Film,icon9Film,drawTextA,petPalettes,spritePaletteFn,spritePaletteHandle,thumbFilms,stride,col0,row0,rowBytes,width,rows,offX,offY,uLeft,uTop,uRight,uBottom,bodyIntersectsClip,key}=plan;
 const fullClip={field0:uLeft,field4:uTop,field8:uRight,fieldc:uBottom};
 let saved=null,pixels=textures.lock(destination),locked=true;
 const saveSlider=s.flag3e37===1;
 let sl0=0,sl4=0,sl8=0,slc=0;
 if(saveSlider){const slider=at(0x3ce4);sl0=slider.field0;sl4=slider.field4;sl8=slider.field8;slc=slider.fieldc;}
 try{
  saved=copySurfaceBoxRows(pixels,stride,col0,row0,rowBytes,rows);
  fillSurfaceBoxRows(pixels,stride,col0,row0,rowBytes,rows,0);
  textures.unlock(destination);locked=false;
  renderBody(fullClip);
  pixels=textures.lock(destination);locked=true;
  const pass1=copySurfaceBoxRows(pixels,stride,col0,row0,rowBytes,rows);
  if(saveSlider){const slider=at(0x3ce4);slider.field0=sl0;slider.field4=sl4;slider.field8=sl8;slider.fieldc=slc;}
  fillSurfaceBoxRows(pixels,stride,col0,row0,rowBytes,rows,255);
  textures.unlock(destination);locked=false;
  renderBody(fullClip);
  pixels=textures.lock(destination);locked=true;
  const mask=new Uint8Array(width*rows),rowFirst=new Int16Array(rows),rowLast=new Int16Array(rows),rowSolid=new Uint8Array(rows);
  let hasBlend=false;
  for(let r=0;r<rows;r++){
   let first=-1,last=-1,solid=1,gap=false;
   const rowP2=(row0+r)*stride+col0*3,rowP1=r*rowBytes,rowM=r*width;
   for(let x=0;x<width;x++){
    const p1=rowP1+x*3,p2=rowP2+x*3;
    const b1=pass1[p1],g1=pass1[p1+1],r1=pass1[p1+2];
    const b2=pixels[p2],g2=pixels[p2+1],r2=pixels[p2+2];
    if(b1===b2&&g1===g2&&r1===r2){
     mask[rowM+x]=1;
     if(first<0)first=x;
     else if(gap)solid=0;
     last=x+1;
    }else if(b1===0&&g1===0&&r1===0&&b2===255&&g2===255&&r2===255){
     if(first>=0)gap=true;
    }else{
     hasBlend=true;break;
    }
   }
   if(hasBlend)break;
   rowFirst[r]=first;rowLast[r]=last;rowSolid[r]=first>=0?solid:0;
  }
  writeSurfaceBoxRows(pixels,stride,col0,row0,rowBytes,rows,saved);
  if(hasBlend){
   caseBlendedFilms.add(film);caseLayerCache.delete(actor);
   textures.unlock(destination);locked=false;
   if(saveSlider){const slider=at(0x3ce4);slider.field0=sl0;slider.field4=sl4;slider.field8=sl8;slider.fieldc=slc;}
   renderBody(clip);
   return;
  }
  const entry={world,film,icon8Film,icon9Film,drawTextA,petPalettes,spritePaletteFn,spritePaletteHandle,thumbFilms,offX,offY,width,height:rows,key,bgr:pass1,mask,rowFirst,rowLast,rowSolid};
  caseLayerCache.set(actor,entry);
  blitCaseLayerCache(pixels,stride,col0,row0,entry,bodyIntersectsClip,clip,uLeft,uTop);
  textures.unlock(destination);locked=false;
 }catch(error){
  if(saved){
   if(!locked){pixels=textures.lock(destination);locked=true;}
   writeSurfaceBoxRows(pixels,stride,col0,row0,rowBytes,rows,saved);
  }
  if(locked){textures.unlock(destination);locked=false;}
  throw error;
 }
}

export function createNativeCaseConnectedGrid(world){
 const frames=createNativeFilmstripFrames(world),textures=createNativeTextureDrawing(world);
 function colors(film){
  const frame=frames.find(film,'ButtD');if(frame<0)return;
  const r=frames.rectangle(film,{},frame),width=r.field8-r.field0,height=r.fieldc-r.field4;
  if(width<9||height<7)return;
  const spritePaletteFn=world.getNativeTextureSpritePaletteEntries===undefined?world.getPaletteEntries:world.getNativeTextureSpritePaletteEntries;
  const spritePaletteHandle=world.nativeTextureSpritePalette===undefined?world.global6626a8:world.nativeTextureSpritePalette;
  const pitch=(width+1)*3,scratchBytes=pitch*(height+1);
  const canCache=scratchBytes<=GRID_SCRATCH_LIMIT&&world.drawNativeBitmap===undefined&&world.drawNativeBitmapSpriteClipped===undefined&&world.blitNativeBitmapSpriteFrame===undefined&&world.blitNativeBitmapDib===undefined&&typeof spritePaletteFn==='function'&&spritePaletteHandle!==undefined&&typeof spritePaletteHandle!=='boolean';
  const spriteEntry=canCache?findCaseSpriteEntry(film,frame):null,encoded=spriteEntry?.field8,descriptors=spriteEntry?.field18,paletteHash=canCache?optionalDibPaletteHash(world):-1;
  if(canCache&&spriteEntry&&encoded instanceof Uint8Array&&descriptors instanceof Uint8Array&&paletteHash>=0){
   const cached=caseButtDCache.get(film);
   if(cached&&cached.world===world&&cached.frame===frame&&cached.width===width&&cached.height===height&&cached.encoded===encoded&&cached.encodedLength===encoded.length&&cached.descriptors===descriptors&&cached.paletteHash===paletteHash&&cached.spritePaletteFn===spritePaletteFn&&cached.spritePaletteHandle===spritePaletteHandle){
    return {fill:[...cached.fill],edge:[...cached.edge],glyph:[255,255,255],shadow:[13,47,63]};
   }
  }
  const spares=casePixelSpares(world),data=takeCasePixels(spares,GRID_SCRATCH,scratchBytes),area={field0:0,field4:0,field8:width,fieldc:height};
  try{
   drawCaseScratchFrame(world,film,frame,width,height,pitch,data,area);
   const sample=(x,y)=>Array.from(data.subarray((height-y)*pitch+x*3,(height-y)*pitch+x*3+3));
   const fill=sample(4,3).reverse(),edge=sample(width>>1,0).reverse();
   if(canCache&&spriteEntry&&encoded instanceof Uint8Array&&descriptors instanceof Uint8Array&&paletteHash>=0){
    caseButtDCache.set(film,{world,frame,width,height,encoded,encodedLength:encoded.length,descriptors,paletteHash,spritePaletteFn,spritePaletteHandle,fill:[...fill],edge:[...edge]});
   }
   return {fill,edge,glyph:[255,255,255],shadow:[13,47,63]};
  }finally{releaseCasePixels(spares,GRID_SCRATCH,data);}
 }
 function draw(film,destination,clip,cells,defaults=colors(film)){
  if(!defaults)return;
  const theme=caseControlColors(world,defaults);
  paint(destination,clip,cells,[...theme.fill].reverse(),[...theme.edge].reverse());
 }
 function paint(destination,clip,cells,fill,edge){
  if(!cells.length)return;
  const origin=textures.origin(destination,{}),bounds=textures.rectangle(destination,{}),stride=textures.stride(destination);
  if(textures.bitDepth(destination)!==24)throw Error('Case connected grid requires a native 24-bit surface.');
  const width=bounds.field8-bounds.field0,height=bounds.fieldc-bounds.field4,pixels=textures.lock(destination);
  let point=origin,integerCells=false,snapshotted=false;
  const put=(x,y,color)=>{if(x<clip.field0||x>=clip.field8||y<clip.field4||y>=clip.fieldc)return;const col=x+point.field0,row=height-y-point.field4-1;if(col<0||col>=width||row<0||row>=height)return;const at=row*stride+col*3;pixels[at]=color[0];pixels[at+1]=color[1];pixels[at+2]=color[2];};
  try{
   if(Number.isFinite(stride)&&ArrayBuffer.isView(pixels)&&Object.getPrototypeOf(pixels)===Uint8Array.prototype&&!Object.hasOwn(pixels,'buffer')&&pixels.buffer instanceof ArrayBuffer&&
      gridArray(cells,cells.length)&&gridArray(fill,3)&&gridArray(edge,3)&&[fill[0],fill[1],fill[2],edge[0],edge[1],edge[2]].every(Number.isFinite)&&
      gridData(clip,gridRectFields,pixels.buffer)&&gridData(origin,gridPointFields,pixels.buffer)&&cells.every(c=>gridData(c,gridRectFields,pixels.buffer))){
    const rect=r=>({field0:r.field0,field4:r.field4,field8:r.field8,fieldc:r.fieldc});
    clip=rect(clip);point={field0:origin.field0,field4:origin.field4};const snapshots=[];
    integerCells=true;snapshotted=true;
    for(const c of cells){
     const snapshot=rect(c);snapshots.push(snapshot);
     if(!Number.isSafeInteger(snapshot.field0)||!Number.isSafeInteger(snapshot.field8))integerCells=false;
    }
    cells=snapshots;
   }
   // Remove both old edge pixels, including rounded corners and the short
   // normal frame's bottom gap. Each shared boundary is then drawn once.
   if(integerCells){
    for(const c of cells){
     const leftEnd=Math.min(c.field8,c.field0+2),rightStart=Math.max(leftEnd,c.field8-2);
     for(let y=c.field4;y<c.fieldc;y++){
      if(y<c.field4+2||y>=c.fieldc-2){for(let x=c.field0;x<c.field8;x++)put(x,y,fill);}
      else{
       for(let x=c.field0;x<leftEnd;x++)put(x,y,fill);
       for(let x=rightStart;x<c.field8;x++)put(x,y,fill);
      }
     }
    }
   }else for(const c of cells)for(let y=c.field4;y<c.fieldc;y++)for(let x=c.field0;x<c.field8;x++)if(x<c.field0+2||x>=c.field8-2||y<c.field4+2||y>=c.fieldc-2)put(x,y,fill);
   for(const c of cells){for(let x=c.field0;x<c.field8;x++)put(x,c.field4,edge);for(let y=c.field4;y<c.fieldc;y++)put(c.field0,y,edge);}
   let left,top,right,bottom;
   if(snapshotted){
    left=Infinity;top=Infinity;right=-Infinity;bottom=-Infinity;
    for(let i=0;i<cells.length;i++){
     const c=cells[i];
     if(c.field0<left)left=c.field0;if(c.field4<top)top=c.field4;
     if(c.field8>right)right=c.field8;if(c.fieldc>bottom)bottom=c.fieldc;
    }
   }else{
    left=Math.min(...cells.map(c=>c.field0));top=Math.min(...cells.map(c=>c.field4));
    right=Math.max(...cells.map(c=>c.field8));bottom=Math.max(...cells.map(c=>c.fieldc));
   }
   for(let x=left;x<right;x++)put(x,bottom-1,edge);
   for(let y=top;y<bottom;y++)put(right-1,y,edge);
  }finally{textures.unlock(destination);}
 }
 return{draw,paint,colors};
}
