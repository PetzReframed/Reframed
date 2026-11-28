// 11b8:6651 draws the selected DIB into control 10061. The dialog requests a
// white fill and a centred, unscaled BitBlt inside the two-pixel inset.
function preview(canvas,{tile,bitmap},rgb){
 const ctx=canvas.getContext('2d'),w=canvas.width-4,h=canvas.height-4;
 const image=ctx.createImageData(w,h);image.data.fill(255);
 const view=bitmap&&new DataView(bitmap.buffer,bitmap.byteOffset,bitmap.byteLength);
 const width=view?view.getInt32(18,true):tile.width,height=view?view.getInt32(22,true):tile.height;
 const stride=view?(width+3)&~3:tile.stride,offset=view?view.getUint32(10,true):0;
 const sx=Math.max(0,Math.trunc((width-w)/2)),sy=Math.max(0,Math.trunc((height-h)/2));
 const dx=Math.max(0,Math.trunc((w-width)/2)),dy=Math.max(0,Math.trunc((h-height)/2));
 for(let y=0;y<Math.min(h,height);y++){
  for(let x=0;x<Math.min(w,width);x++){
   const from=offset+(height-1-sy-y)*stride+sx+x,to=((dy+y)*w+dx+x)*4;
   if(bitmap){
    const p=54+bitmap[from]*4;
    image.data[to]=bitmap[p+2];image.data[to+1]=bitmap[p+1];image.data[to+2]=bitmap[p];
   }else{
    const p=tile.pixels[from]*3;
    image.data[to]=rgb[p];image.data[to+1]=rgb[p+1];image.data[to+2]=rgb[p+2];
   }
  }
 }
 ctx.putImageData(image,2,2);
}

// 11a0 reads the profile's background filename. The prepared page also
// supports an explicit URL selection for a single visit.
export async function restoreOddballzBackground(scene,requested,onUnavailable){
 if(!scene.backgroundNames?.length||requested!==null)return;
 const saved=scene.creatureProfiles?.toyOptions?.get(46);
 const stem=scene.backgroundNames.find(name=>(name==='Logo'?'':name+'.BMP')===saved);
 if(!stem||stem===scene.background)return;
 try{
  scene.tile=(await scene.loadBackground(stem)).tile;
  scene.background=stem;
  scene.unavailableBackground=null;
 }catch(error){
  scene.unavailableBackground=stem;
  onUnavailable?.(stem,error);
 }
}

// General Options' Playpen Background slider (dialog 613: app.js bindOddballzGeneralOptions). The window has no OK
// (port addition): a background the player moves the slider to is shown in the playpen as soon as its picture has
// loaded, and chosen() is told, which saves its row (46) through accept. Opening the window only shows the current
// one, and a picture still loading when the window closes is not shown. revert (Cancel) puts back the background the
// window opened with, and its row when it changed.
export function bindOddballzBackgroundOptions(doc,dialog,scene,redraw,chosen=()=>{}){
 const control=doc.getElementById('odd-background-range');if(!control)return;
 const canvas=doc.getElementById('odd-background-preview'),name=doc.getElementById('odd-background-name'),names=scene.backgroundNames;
 doc.getElementById('odd-general-background').hidden=false;
 control.max=String(names.length-1);
 let serial=0,selected,asset,opening=null;
 dialog.addEventListener?.('close',()=>{
  if(!dialog.open){serial++;asset=null;}
 });
 async function select(index,moved=false){
  const generation=++serial;selected=names[index];asset=null;control.value=String(index);
  const label=selected[0]+selected.slice(1).toLowerCase();
  name.textContent=label;control.setAttribute('aria-valuetext',label);
  try{
   const loaded=await scene.loadBackground(selected);
   if(generation!==serial||!dialog.open)return;
   preview(canvas,loaded,scene.rgb);asset=loaded;if(moved)chosen();
  }catch(error){
   if(generation===serial&&dialog.open){canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);name.textContent=error.message;}
  }
 }
 control.addEventListener('input',()=>select(Number(control.value),true));
 control.addEventListener('keydown',event=>{
  const deltas={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1,PageUp:-5,PageDown:5};
  if(event.key==='Home'||event.key==='End'){event.preventDefault();return;}
  if(!Object.hasOwn(deltas,event.key))return;
  event.preventDefault();select(Math.max(0,Math.min(names.length-1,Number(control.value)+deltas[event.key])),true);
 });
 const notice=()=>doc.getElementById('oddballz-background-status');
 return {control,open(){
  opening={tile:scene.tile,background:scene.background,unavailable:scene.unavailableBackground,notice:notice()?.hidden};
  select(names.indexOf(scene.unavailableBackground??scene.background));
 },
 // The loaded choice into the playpen and its row into changes; false while there is none or it is the one shown.
 accept(changes){
  if(!asset||selected===scene.background&&!scene.unavailableBackground)return false;
  scene.tile=asset.tile;
  scene.background=selected;
  scene.unavailableBackground=null;
  if(notice())notice().hidden=true;
  changes.set(46,selected==='Logo'?'':selected+'.BMP');redraw?.();return true;
 },
 revert(changes){
  serial++;asset=null;
  if(!opening||scene.tile===opening.tile&&scene.background===opening.background&&scene.unavailableBackground===opening.unavailable)return;
  scene.tile=opening.tile;scene.background=opening.background;scene.unavailableBackground=opening.unavailable;
  if(notice()&&opening.notice!==undefined)notice().hidden=opening.notice;
  const stem=opening.unavailable??opening.background;changes.set(46,stem==='Logo'?'':stem+'.BMP');redraw?.();
 }};
}
