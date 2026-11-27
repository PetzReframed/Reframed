// Browser presentation of the Adoption pledge dialog's custom GDI layer: the
// 40e6f0 font set (DEFAULT_GUI_FONT re-created at -20/-11 pixels, weight 600,
// Arial when installed), its text extents, 41a0a0 bitmap placement and 419f30
// text placement inside hidden static controls. The converted GDI font packet
// does not contain these fonts, so text uses Canvas measurement and drawing;
// glyph metrics are not Windows-verified. Bitmaps use the owned surface DCs.
import {nativeAnsiDisplay} from './native-ansi-text.js';
export function createBrowserAdoptionDialogGdi(world,{surface,document}){
 const fail=n=>{throw Error(`Browser Adoption dialog GDI requires ${n}.`);};
 if(typeof surface?.textTarget!=='function'||!document)fail('owned surface platform and document');
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const scratch=document.createElement('canvas'),measure=scratch.getContext('2d'),pendingPortraits=new Map();
 const DIALOG_FONT=Object.freeze({css:'400 11px "MS Sans Serif", Arial, sans-serif'});
 const css=font=>(font??DIALOG_FONT).css??fail('presentation font');
 function createFonts(){return {field0:Object.freeze({css:'600 20px Arial, sans-serif'}),field4:Object.freeze({css:'600 11px Arial, sans-serif'}),flag8:0,flag9:0};}
 function destroyFonts(){return true;}
 function textWidth(_hwnd,font,text){measure.font=css(font);return Math.round(measure.measureText(nativeAnsiDisplay(text)).width)|0;}
 function controlRect(hwnd,id){
  const heap=call('getNativeRuntimeMemory'),raw=heap.registerStackStorage(new Uint8Array(16));
  try{call('getWindowRect',call('getDlgItem',hwnd,id),raw);const d=new DataView(raw.buffer,raw.byteOffset,16),a={x:d.getInt32(0,true),y:d.getInt32(4,true)},b={x:d.getInt32(8,true),y:d.getInt32(12,true)};call('screenToClient',hwnd,raw);call('screenToClient',hwnd,heap.bytes(raw,8,8));return{left:d.getInt32(0,true),top:d.getInt32(4,true),right:d.getInt32(8,true),bottom:d.getInt32(12,true),width:b.x-a.x,height:b.y-a.y};}
  finally{heap.releaseStackStorage(raw);}
 }
 // 41a0a0 without fill, modes 0/1: the control's rectangle inflated by -2 takes the
 // bitmap centred, and a larger bitmap is cropped about its centre. Its BitBlt
 // keeps the rectangle's full width or height; the copy is clipped to the bitmap.
 function drawBitmap(bitmap,hwnd,dc,id,fill=0,mode=0,petPortrait=false){
  if(bitmap===null||bitmap===0)return 0;
  if(fill||(mode!==0&&mode!==1))fail('41a0a0 fill or unsupported stretch mode');
  const r=controlRect(hwnd,id);
  if(petPortrait){
   surface.drawPetPortrait(dc,bitmap,r.left+2,r.top+2,r.width-4,r.height-4,petPortrait==='over');
   const pending=world.pendingPetPortraitCoverage?.(bitmap);
   if(pending&&pendingPortraits.get(hwnd)!==pending){
    pendingPortraits.set(hwnd,pending);
    pending.then(mask=>{
     if(pendingPortraits.get(hwnd)!==pending)return;
     pendingPortraits.delete(hwnd);
     if(mask&&world.isWindow(hwnd))world.invalidateRect(hwnd,null,1);
    });
   }
   return 1;
  }
  const heap=call('getNativeRuntimeMemory'),info=heap.registerStackStorage(new Uint8Array(24)),source=call('createCompatibleDC',dc);
  try{
   call('getObjectA',bitmap,24,info);const d=new DataView(info.buffer,info.byteOffset,24),w=d.getInt16(4,true),h=d.getInt16(8,true);
   let left=r.left+2,right=r.right-2,top=r.top+2,bottom=r.bottom-2,sx=0,sy=0;
   if(mode===0){
   if(w<right-left){const shift=Math.trunc((right-left-w)/2);left+=shift;right+=shift;}
   if(right-left<w)sx=Math.trunc((left-right+w)/2);
   if(h<bottom-top){const shift=Math.trunc((bottom-top-h)/2);top+=shift;bottom+=shift;}
   if(bottom-top<h)sy=Math.trunc((top-bottom+h)/2);
   }
   const previous=call('selectObject',source,bitmap);
   if(mode===0)call('bitBlt',dc,left,top,right-left,bottom-top,source,sx,sy,0xcc0020);
   else call('stretchBlt',dc,left,top,right-left,bottom-top,source,0,0,w,h,0xcc0020);
   call('selectObject',source,previous);
  }
  finally{call('deleteDC',source);heap.releaseStackStorage(info);}
  return 1;
 }
 function drawText(font,text,hwnd,dc,id,center){return drawBirthText(font,text,hwnd,dc,id,center?1:0);}
 function drawBirthText(font,text,hwnd,dc,id,flags){
  if(![0,1,9,10,17].includes(flags))fail('recovered DrawTextA flags');text=nativeAnsiDisplay(text);
  const r=controlRect(hwnd,id),width=Math.max(1,r.width),height=Math.max(1,r.height);
  // Accents on a first line can extend four rows above the control after word wrapping.
  const target=surface.textTarget(dc,{field0:r.left,field4:r.top-4,field8:r.left+width,fieldc:r.top+height},true);
  scratch.width=width;scratch.height=height;const ctx=scratch.getContext('2d');ctx.clearRect(0,0,width,height);ctx.font=css(font);ctx.textBaseline='top';ctx.fillStyle='#000';
  const lines=[];
  for(const paragraph of text.split(/\r?\n/)){
   if(!(flags&16)){lines.push(paragraph);continue;}
   let line='';for(const word of paragraph.split(' ')){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>width){lines.push(line);line=word;}else line=next;}lines.push(line);
  }
  const rise=/[^\x00-\x7f]/.test(lines[0])?4:0;if(rise){scratch.height=height+rise;ctx.font=css(font);ctx.textBaseline='top';ctx.fillStyle='#000';} //GDI's cell holds the accents of capital letters, Canvas's em box does not: a first line with a non-ASCII character keeps the rows above the rectangle
  const metrics=ctx.measureText('Mg'),lineHeight=Math.ceil(metrics.fontBoundingBoxAscent+metrics.fontBoundingBoxDescent);
  // DT_BOTTOM applies only with DT_SINGLELINE, absent from every reached call.
  for(let i=0;i<lines.length;i++){const line=lines[i],extent=ctx.measureText(line).width,x=flags&2?width-extent:flags&1?Math.round((width-extent)/2):0;ctx.fillText(line,x,rise+i*lineHeight);}
  const textTop=r.top-rise;
  let left=0,top=0,right=width,bottom=height+rise;
  if(target.fixedExtent){
   left=Math.max(0,-r.left);top=Math.max(0,-textTop);
   right=Math.min(width,target.width-r.left);bottom=Math.min(height+rise,target.height-textTop);
   if(left>=right||top>=bottom){ctx.getImageData(0,0,1,1);target.commit();return 1;}
  }
  const readWidth=right-left,pixels=ctx.getImageData(left,top,readWidth,bottom-top).data,raw=target.raw;
  for(let y=top;y<bottom;y++)for(let px=left;px<right;px++){
   const a=pixels[((y-top)*readWidth+px-left)*4+3];if(!a)continue;
   const tx=r.left+px,ty=r.top+y-rise;if(tx<0||ty<0||tx>=target.width||ty>=target.height)continue;
   const weight=255-a;
   if(raw){
    const at=raw.at(tx,ty),p=raw.bytes;
    p[at+raw.r]=Math.round(p[at+raw.r]*weight/255);
    p[at+raw.g]=Math.round(p[at+raw.g]*weight/255);
    p[at+raw.b]=Math.round(p[at+raw.b]*weight/255);
    if(raw.alpha)p[at+3]=255;
   }else{
    const under=target.read(tx,ty);target.write(tx,ty,under.map(v=>Math.round(v*weight/255)));
   }
  }
  target.commit();return 1;
 }
 // DrawTextA(DT_CALCRECT|DT_WORDBREAK) height for a width: words wrap at spaces,
 // CR/LF break lines; the line height is the font's ascent plus descent.
 function textHeight(_hwnd,font,text,width){
  text=nativeAnsiDisplay(text);measure.font=css(font);const m=measure.measureText('Mg'),line=Math.ceil(m.fontBoundingBoxAscent+m.fontBoundingBoxDescent);let lines=0;
  for(const paragraph of text.split(/\r?\n/)){let current='';for(const word of paragraph.split(' ')){const next=current?current+' '+word:word;if(current&&measure.measureText(next).width>width){lines++;current=word;}else current=next;}lines++;}
  return Math.imul(lines,line);
 }
 return{createFonts,destroyFonts,textWidth,textHeight,drawBitmap,drawText,drawBirthText};
}
