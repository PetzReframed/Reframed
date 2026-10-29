// The bounded C-locale %s/%d/%% subset reached by splash, initialization and
// runaway415900/4157b0. Argument text is never parsed as another format.
// Failed decimal scans preserve the caller's actual output cell.
export function createNativeApplicationSplashCrt(){
 const fail=()=>{throw Error('Native splash CRT requires recovered C-locale formats and bounded ANSI storage.');},text=b=>{if(typeof b==='string')return b.split('\0')[0];if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail();return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 function sprintf(out,format,...args){
  if(!(out instanceof Uint8Array))fail();const f=text(format);let result='',arg=0;
  for(let i=0;i<f.length;i++){
   if(f[i]!=='%'){result+=f[i];continue;}const code=f[++i];
   if(code==='%')result+='%';
   else if(code==='s')result+=text(args[arg++]);
   else if(code==='d'){const value=args[arg++];if(!Number.isInteger(value)||value< -0x80000000||value>0xffffffff)fail();result+=String(value|0);}
   else fail();
  }
  if(result.length>=out.length||[...result].some(c=>c.charCodeAt(0)>255))fail();
  out.set(Uint8Array.from(result+'\0',c=>c.charCodeAt(0)));return result.length;
 }
 function sscanf(input,format,...outputs){const f=text(format);if(!['%d','%d %d %d %d %d %d %d %d %d %d'].includes(f)||outputs.length!==f.split(' ').length||outputs.some(out=>!(out instanceof Uint8Array)||out.length<4))fail();let s=text(input),count=0;for(const out of outputs){const match=/^[\x09-\x0d ]*([+-]?)([0-9]+)/.exec(s);if(!match)return count||(/^[\x09-\x0d ]*$/.test(s)?-1:0);let value=0;for(const c of match[2])value=(Math.imul(value,10)+c.charCodeAt(0)-48)|0;if(match[1]==='-')value=-value|0;new DataView(out.buffer,out.byteOffset,out.length).setInt32(0,value,true);count++;s=s.slice(match[0].length);}return count;}
 return{hostServices:{sprintf,sscanf}};
}
