// MSVCIRT x86 ostream insertions: int7c70,long7e90,text76b0,double72c0,
// byte7220,endl4040. Fresh owning ostrstream ios5960 has flags0,width0,
// precision6. Native double builds %.6g; legacy CRT uses three exponent digits.
// Only that original freshly-constructed stream format is required here.
const ansi=text=>Uint8Array.from(text,c=>c.charCodeAt(0)&255);
function general6(value){
 const bytes=new ArrayBuffer(8),d=new DataView(bytes);d.setFloat64(0,value,true);const bits=d.getBigUint64(0,true),negative=(bits>>63n)!==0n,sign=negative?'-':'',exponent=Number((bits>>52n)&2047n),fraction=bits&0xfffffffffffffn;
 if(exponent===2047)return sign+(fraction===0n?'1.#INF':bits===0xfff8000000000000n?'1.#IND':(fraction&(1n<<51n))===0n?'1.#SNAN':'1.#QNAN');
 if(exponent===0&&fraction===0n)return sign+'0';
 const binary=exponent===0?-1074:exponent-1075;let numerator=exponent===0?fraction:fraction+(1n<<52n),denominator=1n;if(binary>=0)numerator<<=BigInt(binary);else denominator<<=BigInt(-binary);
 const power=n=>10n**BigInt(n),compare=e=>e>=0?numerator-denominator*power(e):numerator*power(-e)-denominator;
 let e=Math.floor(Math.log10(Math.abs(value)));while(compare(e)<0)e--;while(compare(e+1)>=0)e++;
 // Legacy _fltout conversion first produces17 significant decimal digits;
 // rounding its digit string to the requested precision is a second step.
 const shift=16-e,n=shift>=0?numerator*power(shift):numerator,q=shift>=0?denominator:denominator*power(-shift);let decimal=n/q;if((n%q)*2n>=q)decimal++;if(decimal>=100000000000000000n){decimal/=10n;e++;}const cut=100000000000n;let rounded=decimal/cut;if((decimal%cut)*2n>=cut)rounded++;if(rounded>=1000000n){rounded/=10n;e++;}
 let digits=rounded.toString().padStart(6,'0').replace(/0+$/,'');if(e<-4||e>=6)return sign+digits[0]+(digits.length>1?'.'+digits.slice(1):'')+'e'+(e<0?'-':'+')+String(Math.abs(e)).padStart(3,'0');
 const point=e+1;return sign+(point<=0?'0.'+'0'.repeat(-point)+digits:point>=digits.length?digits+'0'.repeat(point-digits.length):digits.slice(0,point)+'.'+digits.slice(point));
}
export function createNativeLnzTextOutput(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native LnZ text output requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native LnZ text output requires synchronous ${name}.`);return value;};
 const write=(stream,bytes,count=bytes.length)=>{call('writeNativeLnzOutputStream',stream,bytes,count);return stream;};
 const defaults={text(stream,value){const bytes=typeof value==='string'?ansi(value):value;if(!(bytes instanceof Uint8Array))throw Error('Native LnZ text insertion requires ANSI bytes.');const end=bytes.indexOf(0);if(end<0&&typeof value!=='string')throw Error('Native LnZ text insertion requires NUL terminator.');return write(stream,bytes,end<0?bytes.length:end);},int32:(stream,value)=>write(stream,ansi(String(value|0))),long:(stream,value)=>write(stream,ansi(String(value|0))),double:(stream,value)=>write(stream,ansi(general6(value))),byte:(stream,value)=>write(stream,Uint8Array.of(value&255)),endl(stream){defaults.byte(stream,10);call('flushNativeLnzOutputStream',stream);return stream;}};
 const names={text:'writeNativeLnzText',int32:'writeNativeLnzInt32',long:'writeNativeLnzLong',double:'writeNativeLnzDouble',byte:'writeNativeLnzByte',endl:'endNativeLnzLine'},api={};
 for(const [kind,name]of Object.entries(names))Object.defineProperty(api,kind,{enumerable:true,get(){const fn=world[name];if(fn===undefined)return defaults[kind];if(typeof fn!=='function')throw Error(`Native LnZ text output requires ${name}.`);return(...args)=>{const result=fn.call(world,...args);if(result?.then)throw Error(`Native LnZ text output requires synchronous ${name}.`);return result;};}});
 return api;
}
