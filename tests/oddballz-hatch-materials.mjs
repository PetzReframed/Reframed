// The oracle draws each control at the same pose, with the same RNG state.
export function measureHatchMaterials(materials,stems,changedPixels){
 const texturePixels=changedPixels(materials.map(()=>null));
 const materialPixels={};
 for(const stem of stems){
  const masked=materials.map(owner=>{
   if(!owner)return null;
   const filename=owner.name.split('\\').pop();
   return filename.replace(/\.[^.]*$/,'').toUpperCase()===stem?null:owner;
  });
  materialPixels[stem]=changedPixels(masked);
 }
 return{texturePixels,materialPixels};
}

export async function hatchBaseFrameRecord(creature,animations){
 const frame=creature.state[0],source=creature.frames.frame(frame);
 const bank=creature.frames.loaded.findIndex(clip=>clip?.includes(source));
 if(bank<0)throw Error('Hatch base frame is missing from its loaded animation bank');
 const loaded=creature.frames.loaded[bank],local=loaded.indexOf(source),bytes=animations(bank);
 const offset=creature.header.offsets[frame],end=local+1<loaded.length?creature.header.offsets[frame+1]:bytes.length;
 const digest=await crypto.subtle.digest('SHA-256',bytes.subarray(offset,end));
 const frameSha256=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 return{bank,local,offset,size:end-offset,frameSha256};
}

export async function captureHatchMoment(canvas,keepPixels){
 const {creature:rect,updates,frame}=canvas.dataset;
 const bounds=rect.split(',').map(Number);
 const [left,top,right,bottom]=bounds;
 const x=Math.max(0,left),y=Math.max(0,top);
 const w=Math.min(canvas.width,right)-x,h=Math.min(canvas.height,bottom)-y;
 if(bounds.length!==4||!bounds.every(Number.isInteger)||w<=0||h<=0)throw Error('Invalid public creature bounds');
 const rgba=canvas.getContext('2d').getImageData(x,y,w,h).data;
 const moment={update:Number(updates),frame:Number(frame),rect,crop:[x,y,w,h],stage:[canvas.width,canvas.height]};
 const digest=await crypto.subtle.digest('SHA-256',rgba);
 moment.hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 if(keepPixels){
  const parts=[];
  for(let i=0;i<rgba.length;i+=8192)parts.push(String.fromCharCode(...rgba.subarray(i,i+8192)));
  moment.rgba=btoa(parts.join(''));
 }
 return moment;
}
