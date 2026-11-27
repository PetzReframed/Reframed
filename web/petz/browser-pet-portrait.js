// Original 24-bit portraits store palette entry 4 as opaque RGB (0, 0, 128).
// Without captured coverage, use that exact colour anywhere in the display copy.
export function clearPetPortraitBackdrop({data}){
 let changed=false;
 for(let p=0;p<data.length;p+=4){
  if(data[p]===0&&data[p+1]===0&&data[p+2]===128&&data[p+3]!==0){
   data[p+3]=0;
   changed=true;
  }
 }
 return changed;
}

// Picker thumbnails share the readback with plain bitmap rows.
export function transparentPetPortrait({width,height,data},coverage){
 const picture={width,height,data:new Uint8ClampedArray(data)};
 if(!applyPetPortraitCoverage(picture,coverage))clearPetPortraitBackdrop(picture);
 return picture;
}

/** Apply the capture's packed, top-down coverage to the RGBA display copy. */
export function applyPetPortraitCoverage(image,coverage){
 const {width,height,data}=image;
 const pixels=width*height;
 if(!(coverage instanceof Uint8Array)||coverage.length!==Math.ceil(pixels/8)||data.length!==pixels*4)return false;
 for(let i=0;i<pixels;i++)data[4*i+3]=(coverage[i>>3]&(1<<(i&7)))?255:0;
 return true;
}
