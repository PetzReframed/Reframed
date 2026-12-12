import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';

// CreateFont43fd00, fit43fdc0, DrawText440040 and bounds4405d0.
// GDI font selection, measurement and pixel drawing remain actual platform calls.
export function createNativeSurfaceText(world){
 const fail=name=>{throw Error(`Native surface text requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 const capture=name=>{const fn=world[name];if(typeof fn!=='function')fail(name);return(...args)=>{const result=fn.call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};};
 const global=name=>{if(world[name]===undefined)fail(name);return world[name];};
 const nil=value=>value===null||value===0;
 const bytes=value=>nativeRuntimeMemoryFor(value)?.bytes(value)??(value instanceof Uint8Array?value:fail('ANSI/palette byte storage'));
 const length=text=>{const size=bytes(text).indexOf(0);if(size<0)fail('terminated ANSI text');return size;};
 const surface=value=>{const heap=nativeRuntimeMemoryFor(value);if(!heap)fail('owned surface');const views=createNativeHeapRecordViews(heap,value);views.pointers.add(0x9c);return views.record(0,0xa4);};
 const shift=(rect,x,y)=>{rect.field0=(rect.field0+x)|0;rect.field8=(rect.field8+x)|0;rect.field4=(rect.field4+y)|0;rect.fieldc=(rect.fieldc+y)|0;};
 function automatic(owner,size,work){
  const heap=nativeRuntimeMemoryFor(owner);if(!heap)fail('owned surface');
  const input=call('getNativeSurfaceTextStackBytes',size);if(!(input instanceof Uint8Array)||input.length!==size)fail(`actual${size}-byte scratch`);
  const raw=heap.registerStackStorage(input),views=createNativeHeapRecordViews(heap,raw);
  try{const result=work(views,raw);heap.releaseStackStorage(raw);return result;}
  catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function createFont(style,size){
  let index=size,height;
  if(size<0){height=(-size)|0;index=height<=16?1:3;}
  else{if(!Number.isInteger(index)||index<0||index>3)fail('original font size selector');height=[12,10,15,28][index];}
  return call('createFontA',height,0,0,0,(style&1)?700:400,style&2,0,0,0,0,0,0,0,['SmallFonts','MS Sans Serif','MS Sans Serif','Times New Roman'][index]);
 }
 function checkedFont(style,size,line){
  const font=createFont(style,size);if(!nil(font))return font;
  const state=call('getRawMemoryErrorState');state.parameter='CreateFont';state.code=2;
  call('reportRawMemoryDiagnostic',0x63ac58,0x63e49c,line,2);
  const live=call('getRawMemoryErrorState');throw Object.assign(Error('Native CreateFont failure'),{nativeCode:live.code,parameter:live.parameter});
 }
 function measure(owner,output,text,style,size){return automatic(owner,16,views=>{
  const extent=views.record(0,8),unused=views.record(8,8);unused.field0=0;unused.field4=0;
  const font=checkedFont(style,size,0x6b2),dc=surface(owner).flag4?'global6626b0':'global6626b8';
  const select=capture('selectObject'),old=select(global(dc),font);
  call('getTextExtentPoint32A',global(dc),text,length(text),extent);
  select(global(dc),old);
  const width=extent.field0,height=extent.field4;call('deleteObject',font);
  output.field0=0;output.field4=0;output.field8=width;output.fieldc=height;return output;
 });}
 function fit(owner,dc,fontCell,style,text,width){return automatic(owner,8,views=>{
  const extent=views.record(0,8),previous=call('setMapMode',dc,1),getExtent=capture('getTextExtentPoint32A');
  getExtent(dc,text,length(text),extent);
  if(extent.field0<=width){call('setMapMode',dc,previous);return 0;}
  const font=checkedFont(style,0,0x61a);call('selectObject',dc,font);call('deleteObject',fontCell.value);fontCell.value=font;
  getExtent(dc,text,length(text),extent);
  if(extent.field0>width){
   getExtent(dc,Uint8Array.of(77,77,46,46,0),4,extent);const first=extent.field0;
   getExtent(dc,Uint8Array.of(77,77,0),2,extent);const dots=(first-extent.field0)|0,limit=(width-dots)|0;
   let count=length(text)-1;const target=bytes(text);
   while(count>0){call('getTextExtentPoint32A',dc,text,count,extent);if(extent.field0<=limit){target[count]=0;break;}count--;}
   const end=length(text);if(end+3>target.length)fail('native ellipsis write within caller storage');target.set([46,46,0],end);
  }
  call('setMapMode',dc,previous);return 2;
 });}
 // clip (port addition, optional): the part of the surface this draw may store, in the coordinates of bounds.
 // It is applied only where the platform offers setTextClip (browser-font-platform.js).
 function draw(owner,text,bounds,foreground,background,style,size,width,clip,roomTip=false){return automatic(owner,48,views=>{
  const rgb=index=>{const palette=bytes(global('global662cd8')),at=Math.imul(index,4);if(at<0||at+3>palette.length)fail('palette color index');const green=palette[at+1],red=palette[at+2],blue=palette[at];return [red,green,blue];};
  const fg=Array.isArray(foreground)?foreground:rgb(foreground),bg=background<0?[0,0,0]:rgb(background),rect=views.record(0x20,16),s=surface(owner);
  rect.field0=bounds.field0;rect.field4=bounds.field4;rect.fieldc=bounds.fieldc;rect.field8=bounds.field8;
  const y=s.field10,x=s.fieldc;shift(rect,x,y);
  const font={value:checkedFont(style,size,0x65a)},flags=((style&8)?1:0)|((style&16)?2:0),screen=s.flag4!==0,dc=screen?'global6626b0':'global6626b8';
  const select=screen?(...args)=>call('selectObject',...args):capture('selectObject');
  let oldBitmap;if(!screen){const bitmap=s.field9c;oldBitmap=select(global(dc),bitmap);}
  const oldFont=select(global(dc),font.value);
  const color=values=>{const flag=call('getShlGlobals').field298<=8?0x2000000:0;return (flag|values[0]|(values[1]<<8)|(values[2]<<16))>>>0;};
  const foregroundColor=color(fg),textColor=capture('setTextColor');textColor(global(dc),foregroundColor);let oldMode;
  if(background>=0){const backgroundColor=color(bg);call('setBkColor',global(dc),backgroundColor);}
  else{oldMode=call('getBkMode',global(dc));call('setBkMode',global(dc),1);}
  if(width!==0)shift(rect,0,fit(owner,global(dc),font,style,text,width));
  const clipped=clip&&typeof world.setTextClip==='function';
  if(clipped)world.setTextClip({field0:(clip.field0+x)|0,field4:(clip.field4+y)|0,field8:(clip.field8+x)|0,fieldc:(clip.fieldc+y)|0});
  try{call('drawTextA',global(dc),text,-1,rect,flags,...(roomTip?[true]:[]));}finally{if(clipped)world.setTextClip(null);}
  if(background<0)call('setBkMode',global(dc),oldMode);
  const resetForeground=call('getShlGlobals').field298<=8?0x2ffffff:0xffffff;textColor(global(dc),resetForeground);
  const resetBackground=call('getShlGlobals').field298<=8?0x2000000:0;call('setBkColor',global(dc),resetBackground);
  select(global(dc),oldFont);if(!screen)select(global(dc),oldBitmap);
  call('deleteObject',font.value);
 });}
 return{createFont,measure,fit,draw,hostServices:{measureNativeAdoptionText4405d0:measure,drawNativeAdoptionText440040:draw}};
}
