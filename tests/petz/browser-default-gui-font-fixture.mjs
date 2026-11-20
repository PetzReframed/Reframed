import {createNativeRuntimeMemory} from '../../web/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/browser-surface-platform.js';
import {createBrowserFontPlatform,installBrowserFontPlatform} from '../../web/browser-font-platform.js';
export function renderDefaultGui(packet,options){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),surface=createBrowserSurfacePlatform(heap),world={...surface.hostServices};const platform=createBrowserFontPlatform({surface,payload:packet});installBrowserFontPlatform(world,platform);
 const header=heap.registerStaticStorage(new Uint8Array(40)),d=new DataView(header.buffer,header.byteOffset,40);d.setUint32(0,40,true);d.setInt32(4,160,true);d.setInt32(8,-48,true);d.setUint16(12,1,true);d.setUint16(14,24,true);const out=heap.registerStaticStorage(new Uint8Array(4)),bitmap=world.createDIBSection(null,header,0,out,null,0),dc=world.createCompatibleDC(null),oldBitmap=world.selectObject(dc,bitmap);surface.bitmapPixels(bitmap).fill(255);
 let restore;if(options.dialogFont)restore=platform.selectDialogFont(dc,options.dialogFont);else{const stock=world.getStockObject(17),oldFont=world.selectObject(dc,stock);restore=()=>world.selectObject(dc,oldFont);}const text=Uint8Array.from(options.text),extent={};world.getTextExtentPoint32A(dc,text,text.length,extent);world.setBkMode(dc,1);world.setTextColor(dc,0x2468ac);const r={field0:3,field4:2,field8:147,fieldc:45},result=world.drawTextA(dc,text,text.length,r,options.flags),pixels=Array.from(surface.bitmapPixels(bitmap));
 restore();world.selectObject(dc,oldBitmap);world.deleteObject(bitmap);world.deleteDC(dc);return{extent:[extent.field0,extent.field4],rect:[r.field0,r.field4,r.field8,r.fieldc],result,pixels,owned:surface.diagnostics()};
}
