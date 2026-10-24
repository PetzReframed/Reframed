// The bounded C-locale format subset reached by416110 and419980. Failed decimal scans
// preserve the caller's actual output cell; arithmetic retains low32 bits.
export function createNativeApplicationSplashCrt(){
 const fail=()=>{throw Error('Native splash CRT requires recovered C-locale formats and bounded ANSI storage.');},text=b=>{if(typeof b==='string')return b.split('\0')[0];if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail();return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 function sprintf(out,format,...args){const f=text(format);if(!['%s%s','%s\\resource\\%s'].includes(f)||args.length!==2||!(out instanceof Uint8Array))fail();let i=0;const result=f.replace(/%s/g,()=>text(args[i++]));if(result.length>=out.length)fail();out.set(Uint8Array.from(result+'\0',c=>c.charCodeAt(0)));return result.length;}
 function sscanf(input,format,...outputs){const f=text(format);if(!['%d','%d %d %d %d %d %d %d %d %d %d'].includes(f)||outputs.length!==f.split(' ').length||outputs.some(out=>!(out instanceof Uint8Array)||out.length<4))fail();let s=text(input),count=0;for(const out of outputs){const match=/^[\x09-\x0d ]*([+-]?)([0-9]+)/.exec(s);if(!match)return count||(/^[\x09-\x0d ]*$/.test(s)?-1:0);let value=0;for(const c of match[2])value=(Math.imul(value,10)+c.charCodeAt(0)-48)|0;if(match[1]==='-')value=-value|0;new DataView(out.buffer,out.byteOffset,out.length).setInt32(0,value,true);count++;s=s.slice(match[0].length);}return count;}
 return{hostServices:{sprintf,sscanf}};
}
