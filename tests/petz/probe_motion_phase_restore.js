async frames=>{
 const {composeBrowserFrameMotion}=await import('/web/petz/browser-frame-motion.js');
 const nativeSet=Uint8ClampedArray.prototype.set;
 function makeFrame(f,seed,desktop){
  const [x,y,r,b]=f.patch,width=r-x,height=b-y,owner=new Uint16Array(width*height);
  const base=new Uint8ClampedArray(4*width*height);
  for(let i=0;i<owner.length;i++){
   // Transparent black, translucent primaries, opaque native backdrop.
   if(i%17===0)continue;
   const at=4*i,translucent=i%19===0;
   base[at]=translucent?255:seed;base[at+1]=translucent?0:19;
   base[at+2]=translucent?255:53;base[at+3]=translucent?85:255;
  }
  const layers=f.layers.map(([[a,c,d,e],z,dx,dy],index)=>{
   const left=a-x,top=c-y,w=d-a,h=e-c,n=w*h;
   const mask=new Uint8Array(n),color=new Uint8Array(3*n),under=new Uint8Array(3*n);
   for(let row=0,i=0;row<h;row++)for(let col=0;col<w;col++,i++){
    const px=left+col,py=top+row,inside=px>=0&&py>=0&&px<width&&py<height;
    const pos=py*width+px,at=4*pos;
    if(inside){
     if(desktop&&base[at+3]===0)under.set([3,254,1],3*i);
     else under.set([base[at+2],base[at+1],base[at]],3*i);
    }
    mask[i]=w===1||((i+seed+index)%7<3)?1:0;
    const keyed=(i+index)%23===0;
    color.set(keyed?[3,254,1]:[i&255,(seed+index)&255,83],3*i);
    if(mask[i]&&inside){
     owner[pos]=z;
     base.set(desktop&&keyed?[0,0,0,0]:[color[3*i+2],color[3*i+1],color[3*i],255],at);
    }
   }
   return{left,top,width:w,height:h,z,dx,dy,moving:true,mask,under,color};
  });
  return{patch:{x,y,width,height,owner,layers},base};
 }
 // Restore the entire source and translated rectangles touched by the previous
 // phase. Repeated writes in overlap are identical reads of the immutable base.
 function restore(patch,base,scratch,previous){
  const {width,height,layers}=patch;
  const src=new Uint32Array(base.buffer,base.byteOffset,base.length/4);
  const dst=new Uint32Array(scratch.buffer,scratch.byteOffset,scratch.length/4);
  let copied=0;
  function rect(x,y,w,h){
   const left=Math.max(0,x),right=Math.min(width,x+w),top=Math.max(0,y),bottom=Math.min(height,y+h);
   if(left>=right||top>=bottom)return;
   copied+=(right-left)*(bottom-top);
   for(let row=top;row<bottom;row++){
    const at=row*width+left,end=at+right-left;
    if(right-left<=8){for(let i=at;i<end;i++)dst[i]=src[i];}
    else dst.set(src.subarray(at,end),at);
   }
  }
  for(const l of layers){
   if(!l.moving)continue;
   const dx=Math.round(l.dx*(1-previous)),dy=Math.round(l.dy*(1-previous));
   rect(l.left,l.top,l.width,l.height);
   if(dx||dy)rect(l.left+dx,l.top+dy,l.width,l.height);
  }
  return copied*4;
 }
 function identical(a,b,label){
  if(a.length!==b.length)throw Error(label+' length');
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])throw Error(label+' byte '+i);
 }
 const samples=[];
 for(let n=-2;n<frames.length;n++){
  const f=frames[Math.max(n,0)],desktop=n%2===0;
  const {patch,base}=makeFrame(f,n+5,desktop),original=base.slice(),{width,height}=patch;
  for(const fps of [40,60]){
   const phases=fps===60?[1/3,2/3,1]:[1/2,1];
   // Compare every phase to a fresh full composition, independently of the
   // shared scratch and of whether the reference or candidate lane runs first.
   const expected=phases.map(t=>t===1?original:composeBrowserFrameMotion(patch,original,t,undefined,desktop));
   for(const mode of (n%2===0?['full','rectangles']:['rectangles','full'])){
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');let image=null;
    for(const [k,phase] of phases.entries()){
     const second=phase===2/3;
     let copied=0,restoreMs=0,calls=0;
     const scratch=second?image.data:undefined;
     // Test seam at the compositor's single scratch.set(base) call. All actual
     // erase, paint, clipping, Z-order and desktop-key raster code stays stock.
     if(second)scratch.set=source=>{
      if(source!==base||++calls!==1)throw Error('Unexpected scratch initializer');
      const start=performance.now();
      if(mode==='rectangles')copied=restore(patch,base,scratch,phases[k-1]);
      else{nativeSet.call(scratch,base);copied=base.byteLength;}
      restoreMs=performance.now()-start;
     };
     const start=performance.now();
     const pixels=phase===1?base:composeBrowserFrameMotion(patch,base,phase,scratch,desktop);
     if(!second)image=new ImageData(pixels,width,height);
     const composeMs=performance.now()-start;
     const upload=performance.now();ctx.putImageData(image,0,0);const putMs=performance.now()-upload;
     if(second){delete scratch.set;if(calls!==1)throw Error('Missing scratch initializer');}
     identical(image.data,expected[k],'CPU RGBA');
     // Translucent synthetic endpoints use exactly representable colors.
     identical(ctx.getImageData(0,0,width,height).data,expected[k],'canvas RGBA');
     if(n>=0)samples.push({frame:n,fps,mode,phase,desktop,restoreBytes:copied,restoreMs,composeMs,putMs});
    }
    identical(base,original,'native endpoint after phases');
   }
  }
 }
 const summary={};
 const stats=values=>{
  values.sort((a,b)=>a-b);
  return{p50:values[Math.ceil(values.length*.5)-1],p95:values[Math.ceil(values.length*.95)-1]};
 };
 for(const fps of [40,60]){
  const groups=fps===60?['publication','secondIntermediate']:['publication'];
  for(const group of groups){
   const row=summary[fps+'fps-'+group]={};
   for(const metric of ['restoreBytes','restoreMs','composeMs','putMs']){
    const values=mode=>frames.map((_,frame)=>samples.filter(s=>s.fps===fps&&s.mode===mode&&s.frame===frame&&
     (group==='publication'||s.phase===2/3)).reduce((a,s)=>a+s[metric],0));
    const full=values('full'),rectangles=values('rectangles'),delta=rectangles.map((v,i)=>v-full[i]);
    row[metric]={full:stats(full),rectangles:stats(rectangles),pairedDelta:stats(delta)};
   }
  }
 }
 return{frames:frames.length,samples,summary};
}
