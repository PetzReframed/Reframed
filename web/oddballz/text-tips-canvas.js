import {WINDOWS_SYSTEM_COLORS} from '../shared/browser-palette-platform.js';
import {oddballzColourKey} from './art.js';

// 1010:4521 indexes DS:0d62 before GetSysColor and the 12-bit RGB lookup.
const systemSlots=new Map([[0,10],[1,2],[8,9],[15,4],[16,7],[19,6]]);
const font=(height,face)=>Math.abs(height)+'px "'+face+'"';
const decoder=new TextDecoder('windows-1252');

export function createOddballzTextCanvas(doc,scene){
 const canvas=doc.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
 const {rgb,colours:{lookup}}=scene;
 let cached=null,measurement=null,trayInk=null,warned=false;
 function systemColorIndex(slot){
  const id=systemSlots.get(slot);
  if(id===undefined)throw Error('Unknown TextTips system color '+slot+'.');
  const color=WINDOWS_SYSTEM_COLORS[id];
  return lookup[oddballzColourKey(color,color>>8,color>>16)];
 }
 function metrics(text,css){
  if(measurement?.css===css&&measurement.text===text)return measurement;
  ctx.font=css;
  const value=ctx.measureText(text);let ascent=value.fontBoundingBoxAscent??value.actualBoundingBoxAscent;
  let descent=value.fontBoundingBoxDescent??value.actualBoundingBoxDescent,width=value.width;
  // A browser that gives no usable metrics (none has been seen) gets the usual proportions of the font's pixel size
  // instead of a playpen that cannot start: the hint strip's height and a line's place may then be a pixel or two off.
  const size=Number.parseFloat(css)||10;
  if(!Number.isFinite(ascent)||!Number.isFinite(descent)||ascent+descent<=0){
   if(!warned){warned=true;globalThis.console?.warn('This browser gives no text metrics for '+css+'; Oddballz uses approximate ones.');}
   ascent=Math.round(size*.9);descent=Math.round(size*.25);
  }
  if(!Number.isFinite(width))width=text.length*size*.5;
  return measurement={text,css,ascent,height:Math.ceil(ascent+descent),width:Math.ceil(width)};
 }
 const cssColour=i=>'rgb('+rgb[i*3]+','+rgb[i*3+1]+','+rgb[i*3+2]+')';
 // 1010:3f45 size/style 0 selects the 10-pixel MS Sans Serif cell.
 function drawEggTrayNumber(surface,tray,left,top){
  const size=40;
  if(left>=surface.width||top>=surface.height||left+size<=0||top+size<=0)return;
  if(trayInk?.tray!==tray){
   // Resizing clears the scratch bitmap, including any opaque TextTips raster.
   canvas.width=size;canvas.height=size;
   ctx.font='10px "MS Sans Serif", "Microsoft Sans Serif", Arial, sans-serif';
   ctx.textAlign='left';ctx.textBaseline='alphabetic';
   const text=String(tray),ascent=ctx.measureText(text).fontBoundingBoxAscent;
   if(!Number.isFinite(ascent))ctx.textBaseline='top';
   ctx.fillStyle='#fff';ctx.fillText(text,0,Number.isFinite(ascent)?ascent:0);
   const rgba=ctx.getImageData(0,0,size,size).data,ink=[];
   // The indexed destination uses one foreground colour and a transparent background.
   for(let i=0;i<size*size;i++)if(rgba[i*4+3]>=128)ink.push(i);
   trayInk={tray,ink};
  }
  for(const i of trayInk.ink){
   const x=left+i%size,y=top+Math.floor(i/size);
   if(x>=0&&x<surface.width&&y>=0&&y<surface.height)surface.pixels[y*surface.width+x]=244;
  }
 }
 function raster(text,width,height,style){
  const css=font(style.height,style.face);
  if(cached&&cached.text===text&&cached.width===width&&cached.height===height&&cached.css===css
   &&cached.foreground===style.foreground&&cached.background===style.background)return cached.pixels;
  canvas.width=width;canvas.height=height;
  const sample=metrics('foo',css);
  ctx.font=css;ctx.textAlign='center';ctx.textBaseline='alphabetic';
  ctx.fillStyle=cssColour(style.background);ctx.fillRect(0,0,width,height);
  ctx.fillStyle=cssColour(style.foreground);
  let baseline=sample.ascent;
  // DrawText with DT_CENTER does not shrink a long line to fit the strip.
  // Explicit newlines advance by a font line; the scratch bitmap clips both axes.
  for(const line of text.split(/\r\n|\r|\n/)){
   ctx.fillText(line,width/2,baseline);baseline+=sample.height;
  }
  const rgba=ctx.getImageData(0,0,width,height).data,pixels=new Uint8Array(width*height);
  for(let i=0;i<pixels.length;i++)pixels[i]=lookup[oddballzColourKey(rgba[i*4],rgba[i*4+1],rgba[i*4+2])];
  cached={text,width,height,css,foreground:style.foreground,background:style.background,pixels};
  return pixels;
 }
 return {systemColorIndex,drawEggTrayNumber,measureTextHeight:(text,height,face)=>metrics(text,font(height,face)).height,
  measurePopupText:text=>metrics(text,font(-10,'MS Sans Serif')),
  drawText(surface,bytes,rect,style){
   const width=rect.right-rect.left,height=rect.bottom-rect.top;
   const left=Math.max(0,rect.left),right=Math.min(surface.width,rect.right);
   const top=Math.max(0,rect.top),bottom=Math.min(surface.height,rect.bottom);
   if(!bytes.length||left>=right||top>=bottom)return;
   const pixels=raster(typeof bytes==='string'?bytes:decoder.decode(bytes),width,height,style);
   for(let y=top;y<bottom;y++){
    const start=(y-rect.top)*width+left-rect.left;
    surface.pixels.set(pixels.subarray(start,start+right-left),y*surface.width+left);
   }
  }};
}
