// Portable truecolor palette boundary. Reserved RGB entries reproduce the
// actual Windows GetSystemPaletteEntries output on a truecolor display; the
// return is zero despite the complete output write. System colors are supplied
// explicitly, or read from the browser's own CSS system colors below.
const low=[[0,0,0],[128,0,0],[0,128,0],[128,128,0],[0,0,128],[128,0,128],[0,128,128],[192,192,192],[192,220,192],[166,202,240]];
const high=[[255,251,240],[160,160,164],[128,128,128],[255,0,0],[0,255,0],[255,255,0],[0,0,255],[255,0,255],[0,255,255],[255,255,255]];
export function browserTruecolorSystemPalette(){const bytes=new Uint8Array(1024);for(let i=0;i<10;i++){bytes.set(low[i],i*4);bytes.set(high[i],(246+i)*4);}return bytes;}
// GetSysColor(0..19) as Windows returns them: measured on Windows 11 with its
// default colors (the scheme kept since Windows XP; COLOR_BACKGROUND 0,78,152).
// CreatePetzPalette 450320 writes them into palette entries 8, 9, 229-243, 246,
// 247 and 255, which the original art draws (index 9 on 37 sprites). The page
// cannot read them: Chromium maps the deprecated CSS system colors to modern
// values (Background, Scrollbar, ActiveCaption, Menu... to white).
export const WINDOWS_SYSTEM_COLORS=Object.freeze([0xc8c8c8,0x984e00,0xd1b499,0xdbcdbf,0xf0f0f0,0xffffff,0x646464,0,0,0,0xb4b4b4,0xfcf7f4,0xababab,0xd77800,0xffffff,0xf0f0f0,0xa0a0a0,0x6d6d6d,0,0]);
export const BROWSER_SYSTEM_COLOR_NAMES=Object.freeze(['Scrollbar','Background','ActiveCaption','InactiveCaption','Menu','Window','WindowFrame','MenuText','WindowText','CaptionText','ActiveBorder','InactiveBorder','AppWorkspace','Highlight','HighlightText','ButtonFace','ButtonShadow','GrayText','ButtonText','InactiveCaptionText']);
export function readBrowserSystemColors(document){
 if(!document?.body||typeof document.defaultView?.getComputedStyle!=='function')throw new TypeError('Browser palette needs an attached document.');
 const node=document.createElement('span');node.style.display='none';document.body.append(node);
 try{return BROWSER_SYSTEM_COLOR_NAMES.map(name=>{node.style.color='';node.style.color=name;if(!node.style.color)throw Error(`Browser does not resolve system color ${name}.`);const value=document.defaultView.getComputedStyle(node).color,match=/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*1)?\s*\)$/.exec(value);if(!match)throw Error(`Browser system color ${name} is not opaque RGB.`);const [r,g,b]=match.slice(1).map(Number);if([r,g,b].some(x=>x>255))throw Error('Invalid browser system color.');return r|(g<<8)|(b<<16);});}finally{node.remove();}
}
// 4358f5 discards the GetPaletteEntries output. Only this platform's exact
// implementation can receive the marker; other GDI adapters own their output.
const paletteReaders=new WeakSet(),discardedSpriteEntries=Symbol();
export function readDiscardedSpritePalette(reader,receiver,handle){
 return reader.call(receiver,handle,0,256,paletteReaders.has(reader)?discardedSpriteEntries:new Uint8Array(1024));
}
export function createBrowserPalettePlatform({surface,systemColors,systemPaletteUsage=0,lastError={value:0}}={}){
 if(typeof surface?.hostServices?.getDeviceCaps!=='function'||!Array.isArray(systemColors)||systemColors.length!==20||systemColors.some(c=>!Number.isInteger(c)||c<0||c>0xffffff)||![0,1,2].includes(systemPaletteUsage))throw new TypeError('Browser palette requires a surface platform, twenty explicit COLORREFs and palette usage.');
 const colors=systemColors.slice(),system=browserTruecolorSystemPalette(),palettes=new WeakMap(),diagnostics=[];
 const selections=new WeakMap(),stockPalette=Object.freeze({kind:'browser-default-logical-palette'});
 palettes.set(stockPalette,{entries:Uint8Array.from([...low,...high].flatMap(rgb=>[...rgb,0])),deleted:false,stock:true});
 const validateDC=dc=>surface.hostServices.getDeviceCaps(dc,12),owned=handle=>{const entry=handle&&typeof handle==='object'?palettes.get(handle):null;if(!entry||entry.deleted)throw Error('Browser palette requires a live owned logical palette.');return entry;};
 function getSystemPaletteEntries(dc,first,count,output){validateDC(dc);if(!Number.isInteger(first)||!Number.isInteger(count)||first<0||count<0||first+count>256||!(output instanceof Uint8Array)||output.length<count*4)throw new RangeError('Invalid system palette output span.');output.set(system.subarray(first*4,(first+count)*4));return systemPaletteUsage===0?0:count;}
 function createPalette(log){if(!(log instanceof Uint8Array)||log.length<4)throw new TypeError('Logical palette requires LOGPALETTE bytes.');const d=new DataView(log.buffer,log.byteOffset,log.length),count=d.getUint16(2,true);if(d.getUint16(0,true)!==0x300||count<1||log.length!==4+count*4){lastError.value=87;return null;}const handle=Object.freeze({kind:'browser-logical-palette'});palettes.set(handle,{entries:log.slice(4),deleted:false});return handle;}
 function getPaletteEntries(handle,first,count,output){
  const p=handle&&typeof handle==='object'?palettes.get(handle):null;
  if(!p||p.deleted){lastError.value=6;return 0;}
  if(output===discardedSpriteEntries){
   // An overridden LOGPALETTE slice can supply its own entries and subarray.
   if(ArrayBuffer.isView(p.entries)&&Object.getPrototypeOf(p.entries)===Uint8Array.prototype&&
      !Object.hasOwn(p.entries,'length')&&!Object.hasOwn(p.entries,'constructor')&&!Object.hasOwn(p.entries,'subarray'))return Math.min(count,p.entries.length/4);
   output=new Uint8Array(1024);
  }
  if(!Number.isInteger(first)||!Number.isInteger(count)||first<0||count<0||!(output instanceof Uint8Array)||output.length<count*4)throw new RangeError('Invalid logical palette output span.');
  const n=Math.max(0,Math.min(count,p.entries.length/4-first));output.set(p.entries.subarray(first*4,(first+n)*4));return n;
 }
 paletteReaders.add(getPaletteEntries);
 function deletePalette(handle){const p=owned(handle);if(p.stock)return true;p.deleted=true;p.entries=null;return true;}
 const hostServices={
  selectPalette(dc,handle,_background){validateDC(dc);if(handle===null||handle===0){lastError.value=87;return null;}owned(handle);const previous=selections.get(dc)??stockPalette;selections.set(dc,handle);return previous;},
  realizePalette(dc){validateDC(dc);owned(selections.get(dc)??stockPalette);return 0;},
  getSystemPaletteEntries,getSystemPaletteUse(dc){validateDC(dc);return systemPaletteUsage;},getSysColor(index){if(!Number.isInteger(index)||index<0||index>=20)throw new RangeError('Unconfigured browser system color.');return colors[index];},createPalette,getPaletteEntries,getNativePaletteSystemEntriesScratch:size=>new Uint8Array(size),reportNativePaletteDiagnostic(...args){diagnostics.push(args.slice());}};
 return {stockPalette,hostServices,diagnostics:()=>diagnostics.map(row=>row.slice()),createPalette,getPaletteEntries,deletePalette,owns:handle=>!!handle&&typeof handle==='object'&&palettes.has(handle),getLastError:()=>lastError.value};
}
export function installBrowserPalettePlatform(world,platform){const prior=world.deleteObject,stock=world.getStockObject;Object.assign(world,platform.hostServices);world.getStockObject=function(index){if(index===15)return platform.stockPalette;if(typeof stock!=='function')throw Error('No stock object provider.');return stock.call(this,index);};world.deleteObject=function(handle){if(platform.owns(handle))return platform.deletePalette(handle);if(typeof prior!=='function')throw Error('No bitmap/object deletion provider.');return prior.call(this,handle);};return platform;}

