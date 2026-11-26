// Automatic .pet headshots are opaque 24-bit DIBs. CreateHeadShot fills
// their backdrop with game palette entry 4 (RGB 0,0,128). Follow that ink
// from the border so an enclosed detail of the same colour stays visible.
export function clearPetPortraitBackdrop({width,height,data:pixels}){
 const pending=new Uint32Array(width*height);
 let queued=0;
 function visit(index){
  const p=index*4;
  if(pixels[p]===0&&pixels[p+1]===0&&pixels[p+2]===128&&pixels[p+3]===255){
   pixels[p+3]=0;
   pending[queued++]=index;
  }
 }
 for(let x=0;x<width;x++){visit(x);visit((height-1)*width+x);}
 for(let y=1;y<height-1;y++){visit(y*width);visit((y+1)*width-1);}
 for(let next=0;next<queued;next++){
  const i=pending[next],x=i%width;
  if(x>0)visit(i-1);
  if(x+1<width)visit(i+1);
  if(i>=width)visit(i-width);
  if(i+width<pending.length)visit(i+width);
 }
}

// Picker thumbnails share the readback with plain bitmap rows.
export function transparentPetPortrait({width,height,data}){
 const picture={width,height,data:new Uint8ClampedArray(data)};
 clearPetPortraitBackdrop(picture);
 return picture;
}
