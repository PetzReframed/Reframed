import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
//405d90..405e7e. This reads lpCmdLine, not the executable-name prefix.
export function createNativeApplicationCommandLine(world){
 const fail=n=>{throw Error(`Native application command line requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const screensaver=()=>call('getNativeShellGlobalStorage').global668a84;
 function parse(_application,input){const bytes=nativeRuntimeMemoryFor(input)?.bytes(input)??input;if(!(bytes instanceof Uint8Array)||bytes.indexOf(0)<0)fail('terminated ANSI command bytes');const length=()=>bytes.indexOf(0);length();
  if(bytes[0]!==47&&bytes[0]!==45)return 0;const byte=bytes[1],signed=byte&128?byte-256:byte;let letter;if(world.tolower!==undefined)letter=call('tolower',signed);else{if(signed<0&&signed!==-1)fail('CRT locale for non-ASCII switch');letter=byte>=65&&byte<=90?byte+32:signed;}
  if(letter===115){if(length()<=3||bytes.subarray(0,length()).includes(32))return 0;screensaver().field10=1;const preview=Number(bytes[0]===47&&bytes[1]===115&&bytes[2]===112);screensaver().fielda=preview;let parent;
   if(world.atol!==undefined)parent=call('atol',bytes.subarray(3));else{let i=3;while(bytes[i]===32||bytes[i]>=9&&bytes[i]<=13)i++;const negative=bytes[i]===45;if(negative||bytes[i]===43)i++;let value=0n;while(bytes[i]>=48&&bytes[i]<=57){value=value*10n+BigInt(bytes[i]-48);i++;}if(negative)value=-value;parent=Number(value<-2147483648n?-2147483648n:value>2147483647n?2147483647n:value);}
   screensaver().fieldc=parent;return 1;
  }
  if(letter===107){const shell=call('getShlGlobals');if(shell!==null&&shell!==0)call('getShlGlobals').flag2f=1;return 0;}
  return letter===102||letter===97?2:0;
 }
 return{parse};
}
