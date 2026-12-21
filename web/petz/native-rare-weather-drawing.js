// Soft banks at different distances drift across the floor. The horizon
// stays at the same height when widescreen adds more foreground.
function density(x,y,wind){
 const far=(y-232-38*Math.sin((x+wind)/152)-14*Math.sin((x+wind)/67))/147;
 const near=(y-414-36*Math.cos((x+wind*1.6)/121)-19*Math.sin((x+wind*1.6)/77))/56;
 return .07+.57*Math.max(0,1-y/690)+.28/(1+far*far)+.21/(1+near*near);
}

// Shade each freshly restored rectangle before foreground actors. The
// cached backdrop stays untouched, so overlapping rectangles never compound.
export function rareWeatherShader(surface,destination,mode,night,light,wind=0,bounds=null){
 const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);
 const bitmap=surface.bitmapPixels(handle),origin=surface.bitmapOriginForSurface(destination);
 if(info.bitsPerPixel!==24)throw Error('Outdoor weather requires a 24-bit room surface.');
 const fog=mode==='fog';
 const red=fog?(night?108:210):24+light*165;
 const green=fog?(night?133:223):39+light*170;
 const blue=fog?(night?161:229):71+light*180;
 const minX=Math.max(-origin.x,bounds?.field0??-origin.x),minY=Math.max(-origin.y,bounds?.field4??-origin.y);
 const maxX=Math.min(info.width-origin.x,bounds?.field8??info.width),maxY=Math.min(info.height-origin.y,bounds?.fieldc??info.height);
 return (rect,copy=null)=>{
  // Wave interpolation uses private top-down BGR copies of the entire water strip.
  const pixels=copy??bitmap;
  const left=copy?rect.field0:Math.max(minX,rect.field0),right=copy?rect.field8:Math.min(maxX,rect.field8);
  const top=copy?rect.field4:Math.max(minY,rect.field4),bottom=copy?rect.fieldc:Math.min(maxY,rect.fieldc);
  for(let y=top;y<bottom;y++){
   const row=info.topDown?y+origin.y:info.height-1-y-origin.y;
   let i=copy?(y-top)*(right-left)*3:row*info.stride+(left+origin.x)*3;
   const storm=.14+.34*Math.max(0,1-y/780);
   // Interpolate fog opacity on a fixed grid so adjacent dirty rectangles
   // agree exactly without evaluating the waves for every pixel.
   for(let x=left;x<right;){
    const grid=x&~31,end=fog?Math.min(grid+32,right):right;
    const a=fog?Math.round(density(grid,y,wind)*256):Math.round(storm*256);
    const delta=fog?Math.round(density(grid+32,y,wind)*256)-a:0;
    for(;x<end;x++,i+=3){
     const alpha=a+((delta*(x-grid)+16)>>5),keep=256-alpha;
     pixels[i]=(pixels[i]*keep+blue*alpha+128)>>8;
     pixels[i+1]=(pixels[i+1]*keep+green*alpha+128)>>8;
     pixels[i+2]=(pixels[i+2]*keep+red*alpha+128)>>8;
    }
   }
  }
 };
}
