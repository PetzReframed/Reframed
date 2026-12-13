// RGB for Case UI controls. Each override is independent of the skin and the other colors.
export function caseControlColors(world,defaults){
 const fill=world.nativeCaseBackgroundRgb??defaults.fill,glyph=world.nativeCaseTextRgb??defaults.glyph;
 if(!world.nativeCaseBackgroundRgb&&!world.nativeCaseTextRgb)return world.nativeCaseDividerRgb?{...defaults,edge:world.nativeCaseDividerRgb}:defaults;
 const mix=(a,b,t)=>a.map((c,i)=>Math.round(c+(b[i]-c)*t));
 return {fill,glyph,edge:world.nativeCaseDividerRgb??(world.nativeCaseBackgroundRgb?mix(fill,[255,255,255],0.4):defaults.edge),
  shadow:world.nativeCaseBackgroundRgb?mix(fill,[0,0,0],0.5):defaults.shadow,disabled:mix(fill,glyph,0.5)};
}

// The upright camera and the standalone Case controls share one cell size.
export const CASE_BUTTON_WIDTH=22,CASE_BUTTON_HEIGHT=24;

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
const DOWN=['#########','.#######.','..#####..','...###...','....#....'];
const LEFT=['....#','...##','..###','.####','#####','.####','..###','...##','....#'];
const UP=[...DOWN].reverse(),RIGHT=LEFT.map(row=>[...row].reverse().join(''));
export function caseToolbarGlyph(index,offset){
 if(index===5)return offset&2?LEFT:RIGHT;
 return offset&2?DOWN:UP;
}
// The two upright templates share an opening. Some skins include an extra
// pixel of button face or rim at its edges. Include that fringe in the panel.
export function caseToolbarOpenings(bytes,bottomUp){
 const pixel=(x,y)=>54+((bottomUp?599-y:y)*800+x)*3;
 // An edge may contain a shaded face or a blend with the surrounding skin.
 // Compare it to both neighbours so that a decorative border stays outside.
 const covered=(x,y,dx,dy)=>{
  const edge=pixel(x,y),inside=pixel(x+dx,y+dy),outside=pixel(x-dx,y-dy);
  let distance=0,projection=0;
  for(let k=0;k<3;k++){
   const contrast=bytes[inside+k]-bytes[outside+k];
   distance+=contrast*contrast;projection+=(bytes[edge+k]-bytes[outside+k])*contrast;
  }
  return distance>256&&projection>distance*0.25;
 };
 // Use the outermost face edges from both bodies so changing size never
 // shifts a divider or exposes the original button color.
 const either=(x,y,dx,dy)=>covered(26+x,324+y,dx,dy)||covered(275+x,64+y,dx,dy);
 const upright={
  left:either(20,55,1,0)?20:21,right:either(106,80,-1,0)?107:106,
  top:either(36,44,0,1)?44:45,bottom:either(60,113,0,-1)?114:113,
 };
 return [upright,upright,{left:38,top:15,right:128,bottom:38}];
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
// The next cell supplies the far divider. Only the outside edge uses a
// pixel at both ends of the cell. Keep any half-pixel remainder on one side.
export function caseContentStart(start,end,size,outer=false){
 return start+1+Math.floor((end-start-1-Number(outer)-size)/2);
}
export function paintCaseCamera(textures,destination,clip,cell,source,base,colors,folded=false){
 if(textures.bitDepth(destination)!==24)return;
 const origin=textures.origin(destination,{}),bounds=textures.rectangle(destination,{}),stride=textures.stride(destination);
 const width=bounds.field8-bounds.field0,height=bounds.fieldc-bounds.field4;
 const left=caseContentStart(cell.field0,cell.field8,19),top=caseContentStart(cell.field4,cell.fieldc,18,folded);
 const weight=base.map(v=>255-v),square=weight.reduce((sum,w)=>sum+w*w,0);
 const pixels=textures.lock(destination);
 try{
  for(let y=Math.max(0,clip.field4-top,-origin.field4-top);y<Math.min(18,clip.fieldc-top,height-origin.field4-top);y++){
   for(let x=Math.max(0,clip.field0-left,-origin.field0-left);x<Math.min(19,clip.field8-left,width-origin.field0-left);x++){
    const src=(y*19+x)*3,dst=(height-1-origin.field4-top-y)*stride+(origin.field0+left+x)*3;
    const light=(source[src]-base[0])*weight[0]+(source[src+1]-base[1])*weight[1]+(source[src+2]-base[2])*weight[2];
    const alpha=square?Math.max(0,Math.min(1,light/square)):1-Math.min(source[src],source[src+1],source[src+2])/255;
    for(let k=0;k<3;k++)pixels[dst+2-k]=Math.round(colors.fill[k]+(colors.glyph[k]-colors.fill[k])*alpha);
   }
  }
 }finally{textures.unlock(destination);}
}
// The two Case rows share the same 16 by 18 silhouettes. Keep the original
// pink and blue fills independent of text, button face and divider colors.
const DOG=[
 '.....##..#.#....',
 '.....##.#####...',
 '.....#########..',
 '.....##########.',
 '.....##########.',
 '......##########',
 '......##########',
 '.....###########',
 '##...######.####',
 '##..#######.....',
 '###.########....',
 '#############...',
 '#############...',
 '#############...',
 '.#############..',
 '..#######.####..',
 '..#####.#.####..',
 '....###.##..##..',
];
const CAT=[
 '......##....##..',
 '......##...####.',
 '......#########.',
 '.....###########',
 '.....###########',
 '.....###########',
 '.....##########.',
 '..#...########..',
 '.####..######...',
 '######..#####...',
 '######..#####...',
 '##.....######...',
 '###....#######..',
 '.###..#########.',
 '..#############.',
 '..#############.',
 '.....###########',
 '.........#.##...',
];
// ButtIconA and ButtIconB each contain normal and pressed frames for
// female cat, female dog, male cat and male dog, in that order. Identify
// each stock interior once at skin load so custom badges keep their art.
const STOCK_BADGES=[0x3dbb74e2,0x2919dc0d,0x81db7cc1,0xeeec140f,0x0db68591,0x03ff6e95,0xda7911e9,0xe2db52a9];
export function caseBadgeFrames(bytes,bottomUp,crops){
 const badges=[];
 for(const row of ['ButtIconA','ButtIconB']){
  const first=crops.findIndex(([name])=>name===row);
  for(let i=0;i<8;i++){
   const [,left,top]=crops[first+i];
   let hash=0;
   for(let y=top+1;y<=top+20;y++){
    let at=54+((bottomUp?599-y:y)*800+left+1)*3;
    for(let x=0;x<19;x++,at+=3){
     const rgb=bytes[at]|bytes[at+1]<<8|bytes[at+2]<<16;
     hash=(Math.imul(hash,31)+rgb)>>>0;
    }
   }
   if(hash===STOCK_BADGES[i])badges[first+i]={glyph:i&2?DOG:CAT,ink:i&4?[173,201,244]:[234,153,216],pressed:Boolean(i&1)};
  }
 }
 return badges;
}
// Pressed badges shade the button face down to about 60% of its normal
// brightness. Match that range along the skin's own RGB ramp.
function badgeBackground(data,at,fill,palette){
 // Pig and bunny CaseIcon films supply their own indexed ground, including
 // the pressed dither, independently of the skin (native-pig-bunny-icons.js).
 if(palette){
  for(const index of [140,224,149,147]){
   const p=index*4;
   if(data[at]===palette[p]&&data[at+1]===palette[p+1]&&data[at+2]===palette[p+2])return true;
  }
 }
 const peak=Math.max(...fill);
 if(peak===0)return (data[at]|data[at+1]|data[at+2])===0;
 const scale=Math.max(data[at],data[at+1],data[at+2])/peak;
 return scale>=0.58&&scale<=1.05&&Math.abs(data[at]-fill[2]*scale)<=6&&
  Math.abs(data[at+1]-fill[1]*scale)<=6&&Math.abs(data[at+2]-fill[0]*scale)<=6;
}
export function paintCaseFace(textures,destination,clip,cell,colors,glyph,pressed,iconBackground,iconPalette,toolbar=null){
 if(textures.bitDepth(destination)!==24)return;
 const origin=textures.origin(destination,{}),bounds=textures.rectangle(destination,{}),stride=textures.stride(destination);
 const height=bounds.fieldc-bounds.field4,width=bounds.field8-bounds.field0;
 const left=cell.field0,right=cell.field8,top=cell.field4,bottom=cell.fieldc;
 const x0=Math.max(left,clip.field0,-origin.field0),x1=Math.min(right,clip.field8,width-origin.field0);
 const y0=Math.max(top,clip.field4,-origin.field4),y1=Math.min(bottom,clip.fieldc,height-origin.field4);
 if(x0>=x1||y0>=y1)return;
 let gx,gy;
 if(glyph){
  if(toolbar){
   gx=caseContentStart(left,right,glyph[0].length,toolbar.last);
   gy=caseContentStart(top,bottom,glyph.length,toolbar.folded);
  }else{
   gx=Math.min(right-2-glyph[0].length,left+Math.floor((right-left-glyph[0].length)/2)+Number(pressed));
   gy=top+Math.floor((bottom-top-glyph.length)/2)+Number(pressed);
  }
 }
 const data=textures.lock(destination);
 try{
  for(let y=y0;y<y1;y++){
   let at=(height-origin.field4-y-1)*stride+(origin.field0+x0)*3;
   for(let x=x0;x<x1;x++,at+=3){
    // The rounded top-left bevel of the original badge extends one pixel
    // farther into the cell when a narrower sprite is centered.
    if(iconBackground&&(x>=left+3||y>=top+3)&&!badgeBackground(data,at,iconBackground,iconPalette))continue;
    let c=colors.fill;
    if(toolbar){
     if(x===left||y===top||(toolbar.last&&x===right-1)||(toolbar.folded&&y===bottom-1))c=colors.edge;
    }else if(x===left||y===top)c=pressed?colors.shadow:colors.edge;
    else if(x===right-1||y===bottom-1)c=pressed?colors.edge:colors.shadow;
    if(glyph&&glyph[y-gy]?.[x-gx]==='#')c=colors.glyph;
    data[at]=c[2];data[at+1]=c[1];data[at+2]=c[0];
   }
  }
 }finally{textures.unlock(destination);}
}
