import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {BROWSER_NAME_TAG_LOOK} from '../shared/browser-name-tags.js';
import {decodeNativeBase64} from './native-base64.js';

// Installed Windows GDI fonts converted by native_font_resources.py. Both glyph
// coverage and the device's color-dependent smoothing transfer are owned data;
// no Canvas font substitution, guessed advances or linear-alpha approximation.
export function createBrowserFontPlatform({surface,payload}={}){
 const fail=name=>{throw Error(`Browser font platform requires ${name}.`);};
 const decode=text=>{const bytes=decodeNativeBase64(text);if(typeof bytes==='string')fail('canonical base64 font data');return bytes;};
 if(payload?.format!=='petz-gdi-font-v1'||typeof surface?.textTarget!=='function'||!Array.isArray(payload.fonts)||!Array.isArray(payload.coverageLevels))fail('converted GDI font packet and owned surface platform');
 const complex=new Set(payload.complexBytes??[]);
 const levels=payload.coverageLevels.slice(),transfer=decode(payload.channelTransfer),levelIndex=new Map(levels.map((v,i)=>[v,i]));
 if(transfer.length!==levels.length*65536||levels.some(v=>!Number.isInteger(v)||v<0||v>255)||levelIndex.size!==levels.length)fail('complete channel transfer');
 const fonts=payload.fonts.map(f=>{if(!Array.isArray(f.glyphs)||f.glyphs.length!==256||!Number.isInteger(f.height)||f.height<1)fail('256 measured ANSI glyphs');return {...f,...(f.dialogFont?{dialogFont:{...f.dialogFont}}:{}),glyphs:f.glyphs.map(g=>{const mask=decode(g.mask);if(![g.advance,g.x,g.y,g.width,g.height].every(Number.isInteger)||g.width<0||g.height<0||mask.length!==g.width*g.height*3||mask.some(v=>!levelIndex.has(v)))fail('validated glyph coverage');return {...g,mask};})};});
 const handles=new WeakMap(),states=new WeakMap(),stock=Object.freeze({kind:'browser-stock-font'});handles.set(stock,{stock:true,selected:new Set()});
 // SYSTEM_FONT (stock 13), a DC's default font, when the packet converted it (GetStockObject(SYSTEM_FONT)).
 const systemData=fonts.find(f=>f.stock===13),system=systemData?Object.freeze({kind:'browser-system-font'}):null;if(system)handles.set(system,{stock:true,data:systemData,selected:new Set()});
 const defaultGuiData=fonts.find(f=>f.stock===17),defaultGui=defaultGuiData?Object.freeze({kind:'browser-default-gui-font'}):null;if(defaultGui)handles.set(defaultGui,{stock:true,data:defaultGuiData,selected:new Set()});
 function state(dc){surface.validateTextContext(dc);let s=states.get(dc);if(!s){s={font:system??stock,color:0,background:0xffffff,mode:2,map:1};states.set(dc,s);}return s;}
 function font(dc){const f=handles.get(state(dc).font);if(!f?.data)fail('selected converted font');return f.data;}
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??(p instanceof Uint8Array?p:fail('ANSI byte storage'));
 function text(p,count){const b=bytes(p);if(count===-1){count=b.indexOf(0);if(count<0)fail('terminated ANSI text');}if(!Number.isInteger(count)||count<0||count>b.length)fail('bounded ANSI count');return b.subarray(0,count);}
 // Each glyph's coverage as transfer-table row offsets (level index * 65536), made on first draw.
 const levelRows=new WeakMap();
 function glyphLevels(g){let l=levelRows.get(g);if(!l){l=new Int32Array(g.mask.length);for(let i=0;i<l.length;i++)l[i]=levelIndex.get(g.mask[i])*65536;levelRows.set(g,l);}return l;}
 const extent=(f,t)=>t.length?t.reduce((n,c)=>n+f.glyphs[c].advance,0):0;
 function createFontA(height,width,angle,orientation,weight,italic,underline,strike,charset,out,clip,quality,pitch,face){
  if(width!==0||angle!==0||orientation!==0||![400,700].includes(weight)||underline||strike||charset||out||clip||quality||pitch)fail('recovered CreateFont selectors');
  const style=(weight===700?1:0)|(italic?2:0),data=fonts.find(f=>{const index=f.size<0?(-f.size<=16?1:3):f.size,requested=f.size<0?-f.size:[12,10,15,28][index];return !f.splash&&!f.stock&&!f.dialogFont&&requested===height&&f.requestedFace===face&&f.style===style;});
  if(!data)fail(`converted font ${face}/${height}/style${style}`);const handle=Object.freeze({kind:'browser-gdi-font'});handles.set(handle,{data,selected:new Set(),deleted:false});return handle;
 }
 function createFontIndirectA(raw){
  const b=bytes(raw);if(b.length<60)fail('complete LOGFONTA');const d=new DataView(b.buffer,b.byteOffset,b.length),height=d.getInt32(0,true),face=String.fromCharCode(...text(b.subarray(28,60),-1));
  if([4,8,12].some(o=>d.getInt32(o,true)!==0)||d.getInt32(16,true)!==400||b.subarray(20,27).some(n=>n!==0)||b[27]!==32)fail('original splash LOGFONT selectors');
  const data=fonts.find(f=>f.splash&&f.requestedHeight===height&&f.requestedPitch===32&&f.requestedFace===face&&f.style===0);if(!data)fail(`converted splash font ${face}/${height}`);
  const handle=Object.freeze({kind:'browser-gdi-font'});handles.set(handle,{data,selected:new Set(),deleted:false});return handle;
 }
 function selectDialogFont(dc,request){
  const keys=['size','weight','italic','charset','face'],data=fonts.find(f=>f.dialogFont&&request&&keys.every(k=>f.dialogFont[k]===request[k]));
  if(!data)fail('converted dialog font for exact template selectors');
  const handle=Object.freeze({kind:'browser-dialog-font'});handles.set(handle,{data,selected:new Set(),deleted:false});const old=selectObject(dc,handle);let released=false;
  return()=>{if(released)return;selectObject(dc,old);deleteObject(handle);released=true;};
 }
 function selectObject(dc,h){const s=state(dc),entry=handles.get(h);if(!entry||entry.deleted)return null;const old=s.font;const previous=handles.get(old);previous?.selected.delete(dc);if(previous?.pendingDelete&&!previous.selected.size)previous.deleted=true;entry.selected.add(dc);s.font=h;return old;}
 function deleteObject(h){const f=handles.get(h);if(!f||f.deleted)return false;if(f.stock)return true;if(f.selected.size){if(f.pendingDelete)return false;f.pendingDelete=true;return true;}f.deleted=true;return true;}
 function getTextExtentPoint32A(dc,p,count,out){const f=font(dc),t=text(p,count);if(t.length>1&&t.some(c=>complex.has(c)))fail('native bidi/shaping for this ANSI run');out.field0=extent(f,t);out.field4=t.length?f.height:0;return true;}
 // Port addition: the rectangle, in the coordinates DrawTextA takes, outside which the next draws store nothing.
 // null clears it. The original draws a sprite's whole text for every changed rectangle that meets it. Its text is
 // not anti-aliased, so drawing it again stores the same pixels. This font blends with what is there, so a repeat
 // would darken the edges, and the pixels outside the changed rectangle still hold the text drawn earlier.
 let textClip=null;
 function setTextClip(clip){textClip=clip?{field0:clip.field0,field4:clip.field4,field8:clip.field8,fieldc:clip.fieldc}:null;}
 // Cache the round stroke from the converted glyph's coverage. Both passes use
 // the original advances, so the outline cannot change wrapping or centering.
 const tipEdges=new WeakMap(),radius=BROWSER_NAME_TAG_LOOK.outline;
 function tipEdge(g){
  let edge=tipEdges.get(g);if(edge)return edge;
  const width=g.width+2*radius,height=g.height+2*radius,mask=new Uint8Array(width*height*3);
  for(let y=0;y<g.height;y++)for(let x=0;x<g.width;x++){
   const src=(y*g.width+x)*3,coverage=Math.max(g.mask[src],g.mask[src+1],g.mask[src+2]);
   if(!coverage)continue;
   for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
    if(dx*dx+dy*dy>radius*radius)continue;
    const at=((y+radius+dy)*width+x+radius+dx)*3;
    if(mask[at]<coverage)mask[at]=mask[at+1]=mask[at+2]=coverage;
   }
  }
  edge={...g,x:g.x-radius,y:g.y-radius,width,height,mask};tipEdges.set(g,edge);return edge;
 }
 function cssChannels(hex){
  const digits=hex.slice(1);
  const full=digits.length===3?[...digits].map(d=>d+d).join(''):digits;
  return [0,2,4].map(start=>parseInt(full.slice(start,start+2),16));
 }
 const tipFill=cssChannels(BROWSER_NAME_TAG_LOOK.fill),tipStroke=cssChannels(BROWSER_NAME_TAG_LOOK.edge);
 function drawTextA(dc,p,count,rect,flags,roomTip=false){
  if(![0,1,2,3,0x24,0x25,0x420,0x425,0x401].includes(flags))fail('recovered DrawText alignment flags');const s=state(dc),f=font(dc),input=text(p,count);if(f.stock===17&&!(flags&1024))fail('DEFAULT_GUI_FONT17 measurement-only; overlapping glyph run rasterization is not recovered');if(rect instanceof Uint8Array){const d=new DataView(rect.buffer,rect.byteOffset,rect.length),view={};for(const [i,key]of['field0','field4','field8','fieldc'].entries())Object.defineProperty(view,key,{get:()=>d.getInt32(i*4,true),set:n=>d.setInt32(i*4,n,true)});rect=view;}if(!input.length)return 0;if(input.some(c=>complex.has(c)))fail('native bidi/shaping for this ANSI run');if(input.includes(9))fail('native tab layout');
  const lines=[[]];for(let i=0;i<input.length;i++){const c=input[i];if(c===13){if(input[i+1]===10)i++;lines.push([]);}else if(c===10)lines.push([]);else if(c===38){if(input[i+1]===38){lines.at(-1).push(38);i++;}else fail('converted mnemonic underline rendering');}else lines.at(-1).push(c);}
  if(flags&32&&lines.length!==1)fail('single-line splash without embedded line breaks');
  // DT_CALCRECT: the widest line and every line's height.
  if(flags&1024){rect.field8=rect.field0+Math.max(...lines.map(l=>extent(f,l)));rect.fieldc=rect.field4+lines.length*f.height;return lines.length*f.height;}
  const o=surface.windowOrigin?.(dc);if(o){const r=rect;rect={field0:r.field0-o.x,field4:r.field4-o.y,field8:r.field8-o.x,fieldc:r.fieldc-o.y};} //logical to device coordinates (SetWindowOrgEx)
  const paintBounds=roomTip?{field0:rect.field0-radius,field4:rect.field4-radius,field8:rect.field8+radius,fieldc:rect.fieldc+radius}:rect;
  const target=surface.textTarget(dc,paintBounds,!!o),raw=target.raw??null,ordinaryFill=[s.color&255,(s.color>>>8)&255,(s.color>>>16)&255],bg=[s.background&255,(s.background>>>8)&255,(s.background>>>16)&255];
  let left=paintBounds.field0,clipTop=paintBounds.field4,right=paintBounds.field8,bottom=paintBounds.fieldc;
  // Port addition: a caller's clip (setTextClip) narrows the pixels this draw stores. The text is still laid out in rect.
  if(textClip){const dx=o?o.x:0,dy=o?o.y:0;left=Math.max(left,textClip.field0-dx);clipTop=Math.max(clipTop,textClip.field4-dy);right=Math.min(right,textClip.field8-dx);bottom=Math.min(bottom,textClip.fieldc-dy);}
  const inside=(x,y)=>x>=0&&y>=0&&x<target.width&&y<target.height&&x>=left&&x<right&&y>=clipTop&&y<bottom;
  function paint(stroke,fg){
  for(let line=0;line<lines.length;line++){
   const chars=lines[line],width=extent(f,chars),top=rect.field4+line*f.height+((flags&4)?Math.trunc((rect.fieldc-rect.field4-f.height)/2):0);let x=(flags&2)?rect.field8-width-f.overhang:(flags&1)?rect.field0+Math.trunc((rect.field8-rect.field0-width-f.overhang)/2):rect.field0;
   if(raw){
    // Owned pixel bytes: the same reads, transfer lookups and stores as read/write below.
    const p=raw.bytes,R=raw.r,G=raw.g,B=raw.b,alpha=raw.alpha;
    const f0=fg[0]*256,f1=fg[1]*256,f2=fg[2]*256;
    // raw.row(y) and raw.step give raw.at(x,y) as row(y)+x*step, so a row's offset is computed once.
    const rowAt=raw.row,step=raw.step;
    if(Number.isInteger(top)&&Number.isInteger(x)&&typeof rowAt==='function'&&Number.isInteger(step)){
     // The pixels inside() accepts are those of the rectangle x0..x1 by y0..y1, so the loops visit only them.
     // A clipped draw (the banner is drawn once for every changed rectangle it meets) then costs what it stores.
     const x0=Math.max(0,Math.ceil(left)),x1=Math.min(target.width,Math.ceil(right)),y0=Math.max(0,Math.ceil(clipTop)),y1=Math.min(target.height,Math.ceil(bottom));
     if(s.mode===2)for(let yy=Math.max(top,y0),ye=Math.min(top+f.height,y1);yy<ye;yy++)for(let xx=Math.max(x,x0),xe=Math.min(x+width,x1);xx<xe;xx++){const o=raw.at(xx,yy);p[o+R]=bg[0];p[o+G]=bg[1];p[o+B]=bg[2];if(alpha)p[o+3]=255;}
     for(const c of chars){const g=stroke?tipEdge(f.glyphs[c]):f.glyphs[c],l=glyphLevels(g),gx=x+g.x,gy=top+g.y;
      const c0=Math.max(0,x0-gx),c1=Math.min(g.width,x1-gx);
      if(c0<c1)for(let row=Math.max(0,y0-gy),re=Math.min(g.height,y1-gy);row<re;row++){
       let o=rowAt(gy+row)+(gx+c0)*step,at=(row*g.width+c0)*3;
       for(let col=c0;col<c1;col++,o+=step,at+=3){
        const r=transfer[l[at]+f0+p[o+R]],gr=transfer[l[at+1]+f1+p[o+G]],b=transfer[l[at+2]+f2+p[o+B]];p[o+R]=r;p[o+G]=gr;p[o+B]=b;if(alpha)p[o+3]=255;
       }
      }x+=g.advance;}
     continue;
    }
    if(s.mode===2)for(let yy=top;yy<top+f.height;yy++)for(let xx=x;xx<x+width;xx++)if(inside(xx,yy)){const o=raw.at(xx,yy);p[o+R]=bg[0];p[o+G]=bg[1];p[o+B]=bg[2];if(alpha)p[o+3]=255;}
    for(const c of chars){const g=stroke?tipEdge(f.glyphs[c]):f.glyphs[c],l=glyphLevels(g);for(let row=0;row<g.height;row++)for(let col=0;col<g.width;col++){
     const xx=x+g.x+col,yy=top+g.y+row;if(!inside(xx,yy))continue;const o=raw.at(xx,yy),at=(row*g.width+col)*3;
     const r=transfer[l[at]+f0+p[o+R]],gr=transfer[l[at+1]+f1+p[o+G]],b=transfer[l[at+2]+f2+p[o+B]];p[o+R]=r;p[o+G]=gr;p[o+B]=b;if(alpha)p[o+3]=255;
    }x+=g.advance;}
    continue;
   }
   if(s.mode===2)for(let yy=top;yy<top+f.height;yy++)for(let xx=x;xx<x+width;xx++)if(inside(xx,yy))target.write(xx,yy,bg);
   for(const c of chars){const g=stroke?tipEdge(f.glyphs[c]):f.glyphs[c];for(let row=0;row<g.height;row++)for(let col=0;col<g.width;col++){
    const xx=x+g.x+col,yy=top+g.y+row;if(!inside(xx,yy))continue;const old=target.read(xx,yy),at=(row*g.width+col)*3,rgb=old.map((v,channel)=>transfer[levelIndex.get(g.mask[at+channel])*65536+fg[channel]*256+v]);target.write(xx,yy,rgb);
   }x+=g.advance;}
  }
  }
  if(roomTip)paint(true,tipStroke);
  paint(false,roomTip?tipFill:ordinaryFill);
  target.commit();return lines.length*f.height+((flags&4)?Math.trunc((rect.fieldc-rect.field4-f.height)/2):0); //DrawText DT_VCENTER returns the offset from rect.top to the drawn text bottom.
 }
 const swap=(dc,key,value)=>{const s=state(dc),old=s[key];s[key]=value;return old;};
 const hostServices={createFontIndirectA,createFontA,getTextExtentPoint32A,drawTextA,setTextClip,setTextColor:(dc,v)=>swap(dc,'color',v>>>0),setBkColor:(dc,v)=>swap(dc,'background',v>>>0),getBkMode:dc=>state(dc).mode,setBkMode(dc,v){if(v!==1&&v!==2)fail('TRANSPARENT or OPAQUE background mode');return swap(dc,'mode',v);},setMapMode(dc,v){if(v!==1)fail('MM_TEXT mapping');return swap(dc,'map',v);}};
 function releaseContext(dc){const s=states.get(dc),f=s&&handles.get(s.font);f?.selected.delete(dc);if(f?.pendingDelete&&!f.selected.size)f.deleted=true;states.delete(dc);}
 return {hostServices,selectDialogFont,selectObject,deleteObject,releaseContext,isContextActive:dc=>surface.isTextContextActive(dc),owns:h=>!!h&&typeof h==='object'&&handles.has(h),stockFont:stock,systemFont:system,defaultGuiFont:defaultGui};
}
export function installBrowserFontPlatform(world,platform){const select=world.selectObject,remove=world.deleteObject,deleteDC=world.deleteDC,releaseDC=world.releaseDC;Object.assign(world,platform.hostServices);const stock=world.getStockObject;world.getStockObject=function(index){if(index===13)return platform.systemFont??platform.stockFont;if(index===17)return platform.defaultGuiFont??platform.stockFont;if(typeof stock!=='function')throw Error('No stock object provider.');return stock.call(this,index);};world.selectObject=function(dc,h){return platform.owns(h)?platform.selectObject(dc,h):select.call(this,dc,h);};world.deleteObject=function(h){return platform.owns(h)?platform.deleteObject(h):remove.call(this,h);};world.deleteDC=function(dc){const result=deleteDC.call(this,dc);if(result)platform.releaseContext(dc);return result;};world.releaseDC=function(hwnd,dc){const result=releaseDC.call(this,hwnd,dc);if(result&&!platform.isContextActive(dc))platform.releaseContext(dc);return result;};return platform;}
