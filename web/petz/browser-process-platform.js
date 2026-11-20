// Process metadata for a contained browser runtime. Paths identify mounted data;
// this adapter never opens or executes an operating-system module.
export function createBrowserProcessPlatform({modules,mainModule,workArea,lastError={value:0}}){
 if(!Array.isArray(modules)||typeof workArea!=='function')throw new TypeError('Browser process requires explicit modules and live work area.');
 const paths=new Map();
 for(const {module,path}of modules){if(!module||paths.has(module)||typeof path!=='string'||!path||path.includes('\0')||[...path].some(c=>c.charCodeAt(0)>255))throw new TypeError('Browser process requires unique module identities and ANSI paths.');paths.set(module,path);}
 if(!paths.has(mainModule))throw new TypeError('Browser process requires registered main module.');
 function getModuleFileNameA(module,output,size){
  if(!(output instanceof Uint8Array)||!Number.isInteger(size)||size<0||size>output.length)throw new TypeError('Browser process requires bounded filename output.');
  const path=paths.get(module===null||module===0?mainModule:module);if(path===undefined){lastError.value=126;return 0;}if(size===0){lastError.value=122;return 0;}
  const count=Math.min(path.length,size-1);for(let i=0;i<count;i++)output[i]=path.charCodeAt(i);output[count]=0;
  if(path.length>=size){lastError.value=122;return size;}return count;
 }
 function systemParametersInfoA(action,parameter,output,flags){
  if(action!==48||parameter!==0||flags!==0)throw Error('Browser process supports only SPI_GETWORKAREA.');
  if(!(output instanceof Uint8Array)||output.length<16)throw TypeError('Browser process requires RECT output.');
  const value=workArea();if(value?.then)throw TypeError('Browser process requires synchronous work area.');
  const values=['left','top','right','bottom'].map(k=>value?.[k]);if(values.some(v=>!Number.isInteger(v)||v<-2147483648||v>2147483647)||values[2]<=values[0]||values[3]<=values[1])throw TypeError('Browser process requires positive signed work area.');
  const view=new DataView(output.buffer,output.byteOffset,output.length);values.forEach((v,i)=>view.setInt32(i*4,v,true));return 1;
 }
 return {hostServices:{getModuleFileNameA,systemParametersInfoA,getLastError:()=>lastError.value}};
}
