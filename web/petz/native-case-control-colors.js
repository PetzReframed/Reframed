import {
  CASE_BUTTON_HEIGHT,
  CASE_BUTTON_WIDTH,
  caseBadgeFrames,
  caseCameraFrames,
  caseCameraPreview,
  caseContentStart,
  caseControlColors,
  caseToolbarGlyph,
  caseToolbarOpenings,
} from '../shared/browser-case-colors.js';

export {
  CASE_BUTTON_HEIGHT,
  CASE_BUTTON_WIDTH,
  caseBadgeFrames,
  caseCameraFrames,
  caseCameraPreview,
  caseContentStart,
  caseControlColors,
  caseToolbarGlyph,
  caseToolbarOpenings,
};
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
// ButtIconA and ButtIconB stock detection lives in ../shared/browser-case-colors.js.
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
