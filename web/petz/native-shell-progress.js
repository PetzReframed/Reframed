import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeApplicationScalarOptions} from './native-application-scalar-options.js';
// Complete 47acf0..47af09 and 47aca0..47ace6. Progress reloads published
// Shell/options after native callbacks; a screensaver abort throws native int 0.
export function createNativeShellProgress(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Shell progress requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Shell progress requires synchronous ${name}.`);return r;};
 const shell=()=>call('getShlGlobals'),options=()=>call('getNativeApplicationGlobals'),ssv=()=>call('getNativeShellGlobalStorage').global668a84;
 const global=name=>{if(world[name]===undefined)throw Error(`Native Shell progress requires ${name}.`);return world[name];};
 function finish(){call('nativeApplicationDiagnostic',0x641a38,shell().field3e0);createNativeApplicationScalarOptions(world).write(global('global6658d0'),'Num Inits',shell().field3e0);shell().field3d8=0;}
 function update(){let s=shell();if(s===null||s===0||s.field3d8===0)return;const heap=nativeRuntimeMemoryFor(s),bytes=call('getNativeShellProgressStackBytes',0x38);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==0x38)throw Error('Native Shell progress requires shared Shell and actual 56-byte scratch.');const stack=heap.registerStackStorage(bytes),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),at=(o,n)=>heap.bytes(stack,o,n);
  const abort=address=>{call('nativeApplicationDiagnostic',4,address);data.setInt32(0,0,true);throw Object.assign(Error('Native screensaver initialization interrupted'),{nativeCode:0});};
  try{
   const cursor=world.getCursorPos;if(typeof cursor!=='function')throw Error('Native Shell progress requires GetCursorPos.');
   const origin=global('global641488'),originBytes=heap.bytes(origin);if(originBytes.length!==8)throw Error('Native Shell progress requires original POINT storage.');const point=new DataView(originBytes.buffer,originBytes.byteOffset,8);
   if(point.getInt32(0,true)<0&&point.getInt32(4,true)<0){cursor.call(world,origin);s=shell();}
   s.field3e0=(s.field3e0+1)|0;s=shell();if(s.field3dc<=0){heap.releaseStackStorage(stack);return;}
   if(ssv().flag10){const peek=world.peekMessageA;if(typeof peek!=='function')throw Error('Native Shell progress requires PeekMessageA.');
    if(peek.call(world,at(0x1c,28),null,0x100,0x108,1)||peek.call(world,at(0x1c,28),null,0x201,0x209,1))abort(0x641a50);
    if(peek.call(world,at(0x1c,28),null,0x200,0x200,1)){cursor.call(world,at(4,8));const abs=n=>n<0?(-n)|0:n;if(abs((point.getInt32(0,true)-data.getInt32(4,true))|0)>=2||abs((point.getInt32(4,true)-data.getInt32(8,true))|0)>=2)abort(0x641a78);}
   }
   const rect=at(12,16);call('getClientRect',options().field0,rect);const left=global('global658fb8'),top=global('global658fbc'),right=global('global658fc0'),bottom=global('global658fc4');s=shell();
   const write=values=>values.forEach((value,i)=>data.setInt32(12+i*4,value,true));write([left,top,right,bottom]);const numerator=Math.imul((right-left)|0,s.field3e0),divisor=s.field3dc;if(divisor===0||(numerator===-2147483648&&divisor===-1))throw Error('Native progress signed division fault.');const next=(Math.trunc(numerator/divisor)+left)|0;
   if(next!==global('global668a50')){world.global668a50=next;world.global668a48=left;world.global668a4c=top;world.global668a54=bottom;write([(left-1)|0,top,(right+1)|0,bottom]);if(ssv().flag10){const o=options();call('offsetRect',rect,o.field4,o.field8);}call('invalidateRect',options().field0,rect,0);call('updateWindow',options().field0);}
   heap.releaseStackStorage(stack);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 return{update,finish,hostServices:{updateInitGasGuage:update,nativeApplicationInitialize47aca0:finish}};
}
