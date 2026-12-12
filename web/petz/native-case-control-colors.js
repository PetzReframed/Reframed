// RGB for Case UI controls. Each override is independent of the skin and the other override.
export function caseControlColors(world,defaults){
 const fill=world.nativeCaseBackgroundRgb??defaults.fill,glyph=world.nativeCaseTextRgb??defaults.glyph;
 if(!world.nativeCaseBackgroundRgb&&!world.nativeCaseTextRgb)return defaults;
 const mix=(a,b,t)=>a.map((c,i)=>Math.round(c+(b[i]-c)*t));
 return {fill,glyph,edge:world.nativeCaseBackgroundRgb?mix(fill,[255,255,255],0.4):defaults.edge,
  shadow:world.nativeCaseBackgroundRgb?mix(fill,[0,0,0],0.5):defaults.shadow,disabled:mix(fill,glyph,0.5)};
}

// Pixel-aligned control glyphs also fit the narrow buttons on an 85-pixel skin toolbar.
// Three levels of ink, sampled from the sharpened normal Default.bmp camera for the picker preview.
export const caseCameraPreview=[
 '0000000000000000000',
 '0310013310332001220',
 '0333100000000013320',
 '0012310023100321000',
 '0000101321310000000',
 '0000003310231010000',
 '0013333111112233100',
 '0132000001100002300',
 '0320000122221000330',
 '0310003321123200130',
 '0310023212212300130',
 '0310023121000300130',
 '0310023111000310130',
 '0300023300003300130',
 '0320002320023100330',
 '0132002333333102310',
 '0023333333333333000',
 '0000000000000000000',
];
const DOWN=['#######','.#####.','..###..','...#...'];
const LEFT=['....#','...##','..###','.####','#####','.####','..###','...##','....#'];
const UP=[...DOWN].reverse(),RIGHT=LEFT.map(row=>[...row].reverse().join(''));
export function caseToolbarGlyph(index,offset){
 if(index===5)return offset&2?LEFT:RIGHT;
 return offset&2?DOWN:UP;
}
// Copy the icon interiors from the two camera buttons on the skin template. A one-pixel
// sharpening filter retains the original flash, shutter and round lens at native resolution.
export function caseCameraFrames(bytes,bottomUp){
 const at=(x,y)=>54+((bottomUp?599-y:y)*800+x)*3;
 return [[690,343],[514,515]].map(([left,top])=>{
  const rgb=new Uint8Array(19*18*3);
  for(let y=0;y<18;y++)for(let x=0;x<19;x++){
   const p=at(left+x,top+y);
   for(let k=0;k<3;k++){
    const i=p+2-k,neighbors=bytes[i-3]+bytes[i+3]+bytes[i-2400]+bytes[i+2400];
    rgb[(y*19+x)*3+k]=Math.max(0,Math.min(255,Math.round(2*bytes[i]-neighbors/4)));
   }
  }
  return rgb;
 });
}
export function paintCaseCamera(textures,destination,clip,cell,source,base,colors,tinted){
 if(textures.bitDepth(destination)!==24)return;
 const origin=textures.origin(destination,{}),bounds=textures.rectangle(destination,{}),stride=textures.stride(destination);
 const width=bounds.field8-bounds.field0,height=bounds.fieldc-bounds.field4;
 const left=cell.field0+Math.floor((cell.field8-cell.field0-19)/2),top=cell.field4+Math.floor((cell.fieldc-cell.field4-18)/2);
 const weight=base.map(v=>255-v),square=weight.reduce((sum,w)=>sum+w*w,0);
 const pixels=textures.lock(destination);
 try{
  for(let y=Math.max(0,clip.field4-top,-origin.field4-top);y<Math.min(18,clip.fieldc-top,height-origin.field4-top);y++){
   for(let x=Math.max(0,clip.field0-left,-origin.field0-left);x<Math.min(19,clip.field8-left,width-origin.field0-left);x++){
    const src=(y*19+x)*3,dst=(height-1-origin.field4-top-y)*stride+(origin.field0+left+x)*3;
    let alpha=0;
    if(tinted){
     const light=(source[src]-base[0])*weight[0]+(source[src+1]-base[1])*weight[1]+(source[src+2]-base[2])*weight[2];
     alpha=square?Math.max(0,Math.min(1,light/square)):1-Math.min(source[src],source[src+1],source[src+2])/255;
    }
    for(let k=0;k<3;k++)pixels[dst+2-k]=tinted?Math.round(colors.fill[k]+(colors.glyph[k]-colors.fill[k])*alpha):source[src+k];
   }
  }
 }finally{textures.unlock(destination);}
}
export function paintCaseFace(textures,destination,clip,cell,colors,glyph,pressed,iconBackground,iconInk){
 if(textures.bitDepth(destination)!==24)return;
 const origin=textures.origin(destination,{}),bounds=textures.rectangle(destination,{}),stride=textures.stride(destination);
 const height=bounds.fieldc-bounds.field4,width=bounds.field8-bounds.field0;
 const left=cell.field0,right=cell.field8,top=cell.field4,bottom=cell.fieldc;
 const x0=Math.max(left,clip.field0,-origin.field0),x1=Math.min(right,clip.field8,width-origin.field0);
 const y0=Math.max(top,clip.field4,-origin.field4),y1=Math.min(bottom,clip.fieldc,height-origin.field4);
 if(x0>=x1||y0>=y1)return;
 // The joined grid reserves two pixels at each edge, including on a pressed arrow.
 const gx=glyph?Math.min(right-2-glyph[0].length,left+Math.floor((right-left-glyph[0].length)/2)+Number(pressed)):0;
 const gy=glyph?top+Math.floor((bottom-top-glyph.length)/2)+Number(pressed):0;
 const data=textures.lock(destination);
 try{
  for(let y=y0;y<y1;y++){
   let at=(height-origin.field4-y-1)*stride+(origin.field0+x0)*3;
   for(let x=x0;x<x1;x++,at+=3){
    if(iconBackground&&(data[at]!==iconBackground[2]||data[at+1]!==iconBackground[1]||data[at+2]!==iconBackground[0])){
     // Keep the skin's shading within the pet badge, including its dark outline.
     if(iconInk){
      const light=Math.max(data[at],data[at+1],data[at+2])/255;
      data[at]=Math.round(iconInk[2]*light);data[at+1]=Math.round(iconInk[1]*light);data[at+2]=Math.round(iconInk[0]*light);
     }
     continue;
    }
    let c=colors.fill;
    if(x===left||y===top)c=pressed?colors.shadow:colors.edge;
    else if(x===right-1||y===bottom-1)c=pressed?colors.edge:colors.shadow;
    else if(glyph?.[y-gy]?.[x-gx]==='#')c=colors.glyph;
    data[at]=c[2];data[at+1]=c[1];data[at+2]=c[0];
   }
  }
 }finally{textures.unlock(destination);}
}
