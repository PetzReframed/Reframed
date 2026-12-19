// A tagged RGB value belongs only to Reframed toy options and paint settings.
// Original Petz saves use palette indices, including the painted coat and eyelids.
export const isCustomToyColor=value=>Number.isInteger(value)&&value>=0x1000000&&value<0x2000000;
export const packToyPaint=([r,g,b])=>0x1000000|(r<<16)|(g<<8)|b;

// Only entries 10..189 form complete ten-shade paint ranges. Higher entries
// include interface colors and do not have matching light and dark shades.
export const NATIVE_TOY_COLOR_COUNT=18;
export function toyPaintIndex(world,value){
 if(!isCustomToyColor(value))return 12+10*value;
 const palette=world.global662cd8,r=value>>16&255,g=value>>8&255,b=value&255;
 let best=Infinity,chosen=0;
 for(let i=10;i<10+10*NATIVE_TOY_COLOR_COUNT;i++){
  const at=i*4,dr=palette[at+2]-r,dg=palette[at+1]-g,db=palette[at]-b;
  const distance=dr*dr+dg*dg+db*db;
  if(distance<best){chosen=i;best=distance;}
 }
 return chosen;
}
export function toyPaintRgb(world,value){
 if(isCustomToyColor(value))return [value>>16&255,value>>8&255,value&255];
 return paintIndexRgb(world,toyPaintIndex(world,value));
}
export function paintIndexRgb(world,index){
 const p=world.global662cd8,at=index*4;
 return [p[at+2],p[at+1],p[at]];
}

// The game's reference shade is the third entry of each band. Keep it exact.
// Lighter and darker entries retain highlights, shadows and texture detail.
export function toyPaintRamp(value){
 const ramp=new Uint8Array(40);
 for(let i=0;i<10;i++)for(let c=0;c<3;c++){
  const channel=value>>(8*c)&255;
  ramp[i*4+c]=Math.round(i<2?channel+(255-channel)*(2-i)/6:channel*(12-i)/10);
 }
 return ramp;
}
