// Generated presentation frames for the GPU drawing tests (browser-frame-gpu.test.mjs runs them in Node;
// check_browser_gpu_drawing.py evaluates this file's text in the page, so it imports nothing).
// gpuFixtureFrames(seed, count, width, height) returns frames {motion, poses} shaped as the frame producer
// publishes them for a width x height display: motion {patch:{x,y,width,height,owner,layers},base} or null,
// poses {frame,x,y,width,height,base,pets} or null. Two kinds alternate: frames built as the capture builds
// them (actors painted in depth order over a picture, each with its mask, colour, underlay and slide; pets
// with a published pose, an underlay and in-between poses), and frames of independent random bytes, where
// every comparison in the compositions can go either way. Patches and rectangles reach beyond the display
// and each other, depths pass 255, and some pets have no pose for a phase.
export function gpuFixtureRandom(seed){let s=seed>>>0;return n=>{s=Math.imul(s,1664525)+1013904223>>>0;return Math.floor(s/4294967296*n);};}
export function gpuFixtureFrames(seed,count,width,height){
 const next=gpuFixtureRandom(seed),frames=[];
 const fill=(array,n)=>{for(let i=0;i<array.length;i++)array[i]=next(n);return array;};
 const picture=(w,h)=>{const out=new Uint8ClampedArray(w*h*4),block=4+next(28);const colours=fill(new Uint8Array(3*64),256);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=((x/block|0)+(y/block|0)*7)%64*3,i=(y*w+x)*4;out[i]=colours[c];out[i+1]=colours[c+1];out[i+2]=colours[c+2];out[i+3]=255;}return out;};
 const blob=(w,h)=>{const mask=new Uint8Array(w*h),holes=next(4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=(x+.5)/w*2-1,v=(y+.5)/h*2-1;mask[y*w+x]=u*u+v*v<=1&&(!holes||next(8)>0)?1+next(3)*127:0;}return mask;};
 const span=(limit,least=1)=>least+next(Math.max(1,limit-least+1));
 for(let f=0;f<count;f++){
  const noise=f%3===2,frame={motion:null,poses:null};
  if(f%7!==6){
   const w=span(Math.min(width,420),8),h=span(Math.min(height,340),8),x=next(width-w+41)-20,y=next(height-h+41)-20,n=f%5===4?0:1+next(5),depth=f%4===1?250:0;
   const base=picture(w,h),owner=new Uint16Array(w*h),layers=[];let z=depth;
   if(noise)for(let i=0;i<owner.length;i++)owner[i]=depth+next(n+3);
   for(let k=0;k<n+2;k++){
    z+=1+next(2);const lw=span(Math.min(w+30,180),2),lh=span(Math.min(h+30,160),2),left=next(w+lw)-lw+1,top=next(h+lh)-lh+1,mask=blob(lw,lh),color=fill(new Uint8Array(lw*lh*3),256),under=new Uint8Array(lw*lh*3);
    const moving=k<n&&next(6)>0,dx=moving?next(97)-48:0,dy=moving?next(97)-48:0;
    if(noise)fill(under,256);
    else for(let yy=0;yy<lh;yy++)for(let xx=0;xx<lw;xx++){
     const px=left+xx,py=top+yy,j=(yy*lw+xx)*3,inside=px>=0&&py>=0&&px<w&&py<h,i=(py*w+px)*4;
     if(!inside){under[j]=next(256);under[j+1]=next(256);under[j+2]=next(256);continue;}
     under[j]=base[i+2];under[j+1]=base[i+1];under[j+2]=base[i];
     if(mask[yy*lw+xx]){base[i]=color[j+2];base[i+1]=color[j+1];base[i+2]=color[j];owner[py*w+px]=z;}
    }
    // The producer sends only sliding layers; a static one in the list must change nothing.
    if(k<n)layers.push({z,left,top,width:lw,height:lh,mask,color,under,dx,dy,moving,taken:f});
   }
   frame.motion={patch:{x,y,width:w,height:h,owner,layers},base};
  }
  if(f%3!==1){
   const w=span(Math.min(width,360),8),h=span(Math.min(height,300),8),x=next(width-w+1),y=next(height-h+1),base=picture(w,h),pets=[];
   for(let k=next(4);k>0;k--){
    const ew=span(Math.min(w+20,150),2),eh=span(Math.min(h+20,150),2),ex=x+next(w+ew)-ew+1,ey=y+next(h+eh)-eh+1,native=fill(new Uint8Array(ew*eh*3),256),under=fill(new Uint8Array(ew*eh*3),256),shape=blob(ew,eh);
    for(let yy=0;yy<eh;yy++)for(let xx=0;xx<ew;xx++){
     const px=ex+xx-x,py=ey+yy-y;if(px<0||py<0||px>=w||py>=h)continue;
     const j=(yy*ew+xx)*3,i=(py*w+px)*4,kind=noise?next(3):shape[yy*ew+xx]?next(9)?0:2:next(9)?1:2,from=kind===0?native:kind===1?under:null;
     if(from){base[i]=from[j+2];base[i+1]=from[j+1];base[i+2]=from[j];}
    }
    const poses=[];
    for(const t of f%2?[1/2]:[1/3,2/3]){if(next(7)===0)continue;const pw=span(ew+16,2),ph=span(eh+16,2);poses.push({t,x:ex+next(17)-8,y:ey+next(17)-8,width:pw,height:ph,pixels:fill(new Uint8Array(pw*ph*3),256),mask:blob(pw,ph)});}
    pets.push({erase:{x:ex,y:ey,width:ew,height:eh,under,native},poses});
   }
   frame.poses={frame:f+1,x,y,width:w,height:h,base,pets};
  }
  frame.phases=f%2?[1/2,1]:[1/3,2/3,1];frames.push(frame);
 }
 return frames;
}
// The bytes a frame hands to each backend (what the worker runtime sends to the page per update).
export function gpuFixtureBytes(frame){
 let bytes=0;const add=array=>{bytes+=array.byteLength;};
 if(frame.motion){add(frame.motion.base);add(frame.motion.patch.owner);for(const l of frame.motion.patch.layers){add(l.mask);add(l.color);add(l.under);}}
 if(frame.poses){add(frame.poses.base);for(const pet of frame.poses.pets){add(pet.erase.native);add(pet.erase.under);for(const p of pet.poses){add(p.pixels);add(p.mask);}}}
 return bytes;
}
