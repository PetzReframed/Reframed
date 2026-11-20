// The x87 results the original's floating point gives, for the code that keeps them (Editor.env UpdateBMPSprite
// 100069c0). The game runs with control word 0x27f: _controlfp(_PC_53, _MCW_PC) (59461c) leaves round to nearest and
// 53-bit precision, so FADD/FMUL/FIADD/FSQRT round as JavaScript doubles do. FPATAN, FSIN and FCOS are not affected by
// precision control: they return a 64-bit significand, which the code either stores (FSTP qword: a second rounding to
// 53 bits) or multiplies directly (FMUL st(1): one rounding of the exact product to 53 bits).
// The 64-bit results are modelled as correctly rounded (nearest even): FPATAN of the exact quotient, FSIN/FCOS of the
// argument reduced to [-pi/4, pi/4] about the nearest multiple of pi/2 with the FPU's 66-bit pi 0xC90FDAA22168C234C*2^-66
// (so sin(pi as a double) is 1.2246063538223773e-16 and cos(pi/2 as a double) 6.123031769111886e-17, as the FPU gives).
// The hardware itself is only within about 0.08 (FPATAN) and 0.03 (FSIN/FCOS) of a 64-bit unit of that value (measured on
// an AMD Ryzen 5 2600; Intel parts differ in the same last bit), see local/editor-media2/x87.
const K=192n,ONE=1n<<K;
// pi: 0x3.243F6A8885A308D3...; the hex digits of the fraction are the Blowfish P-array constants.
const PI=BigInt('0x3243F6A8885A308D313198A2E03707344A4093822299F31D0082EFA98EC4E6C89452821E638D01377BE5466CF34E90C6CC0AC29B7C97C50DD3F84D5B5B5470917')>>(4n*128n-K);
const PI66=0xC90FDAA22168C234Cn<<(K-66n),QUARTER66=PI66>>2n,HALF_PI=PI>>1n;
const bits=v=>v.toString(2).length;
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt((bits(n)>>1)+1);for(;;){const y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
// atan(t) for 0 <= t <= 1 (fixed point): three halvings t/(1+sqrt(1+t^2)), then the series.
function atanFixed(t){for(let i=0;i<3;i++)t=(t<<K)/(ONE+isqrt(ONE*ONE+t*t));const t2=(t*t)>>K;let sum=0n,term=t,n=1n,neg=false;while(term!==0n){sum+=neg?-(term/n):term/n;term=(term*t2)>>K;n+=2n;neg=!neg;}return sum<<3n;}
// sin and cos of |r| <= pi/4 (fixed point).
function sinCosFixed(r){const r2=(r*r)>>K;let s=0n,t=r,n=1n;while(t!==0n){s+=t;t=-((t*r2)>>K)/((n+1n)*(n+2n));n+=2n;}let c=0n;t=ONE;n=0n;while(t!==0n){c+=t;t=-((t*r2)>>K)/((n+1n)*(n+2n));n+=2n;}return[s,c];}
// A fixed-point value rounded to a 64-bit significand: {m (signed BigInt, |m| in [2^63, 2^64)), e} with value m*2^e.
function round64(v){if(v===0n)return{m:0n,e:0};const neg=v<0n,a=neg?-v:v,sh=BigInt(bits(a)-64);if(sh<=0n)return{m:neg?-(a<<-sh):a<<-sh,e:Number(sh-K)};
 let q=a>>sh;const r=a&((1n<<sh)-1n),half=1n<<(sh-1n);if(r>half||(r===half&&(q&1n)))q+=1n;let e=sh-K;if(bits(q)>64){q>>=1n;e+=1n;}return{m:neg?-q:q,e:Number(e)};}
const scratch=new DataView(new ArrayBuffer(8));
// A finite double as {m (signed BigInt), e} with value m*2^e.
function decompose(d){scratch.setFloat64(0,d);const hi=scratch.getUint32(0),lo=scratch.getUint32(4),ex=(hi>>>20)&0x7ff;let m=(BigInt(hi&0xfffff)<<32n)|BigInt(lo);if(ex===0x7ff)throw Error('x87 model requires a finite double');let e;if(ex===0)e=-1074;else{m|=1n<<52n;e=ex-1075;}return{m:hi>>>31?-m:m,e};}
// The value m*2^e rounded to 53 bits (nearest even) as a double.
function toDouble(m,e){if(m===0n)return 0;const neg=m<0n,a=neg?-m:m,sh=bits(a)-53;let q,x;if(sh<=0){q=a;x=e;}else{const s=BigInt(sh);q=a>>s;const r=a&((1n<<s)-1n),half=1n<<(s-1n);if(r>half||(r===half&&(q&1n)))q+=1n;x=e+sh;}const v=Number(q)*2**x;return neg?-v:v;}
const toFixed=d=>{const{m,e}=decompose(d),s=BigInt(e)+K;return s>=0n?m<<s:m>>-s;};
const atanCache=new Map(),sinCosCache=new Map();
function remember(cache,key,value){if(cache.size>=4096)cache.clear();cache.set(key,value);return value;}
// FILD y; FILD x; FPATAN: the 64-bit result (atan2 of two int32 values).
export function x87Atan2(y,x){y|=0;x|=0;const key=y*4294967296+x,hit=atanCache.get(key);if(hit!==undefined)return hit;
 let th=0n;if(y!==0||x!==0){const ay=BigInt(Math.abs(y)),ax=BigInt(Math.abs(x));th=ay<=ax?atanFixed((ay<<K)/ax):HALF_PI-atanFixed((ax<<K)/ay);if(x<0)th=PI-th;if(y<0)th=-th;}
 return remember(atanCache,key,round64(th));}
// FLD qword; FSIN / FCOS: the 64-bit results for a double argument (|a| < 2^63 is the FPU's own range).
export function x87SinCos(a){const hit=sinCosCache.get(a);if(hit!==undefined)return hit;
 const xf=toFixed(a),ax=xf<0n?-xf:xf;let k=ax/QUARTER66;k+=k&1n;const r=ax-k*QUARTER66,[s,c]=sinCosFixed(r),q=Number((k>>1n)&3n);
 let sin=[s,c,-s,-c][q],cos=[c,-s,-c,s][q];if(xf<0n)sin=-sin;
 return remember(sinCosCache,a,{sin:round64(sin),cos:round64(cos)});}
// FSTP qword of a 64-bit result.
export const x87Store=x=>toDouble(x.m,x.e);
// FMUL st(1) of a 64-bit result by a double under 53-bit precision control: the exact product rounded once.
export function x87Multiply(x,d){if(x.m===0n||d===0)return 0; //a signed zero, which the following FIADD makes the integer
 const b=decompose(d);return toDouble(x.m*b.m,x.e+b.e);}
// _ftol (MSVCRT): FISTP qword with chop, returning the low 32 bits; out of range and NaN give the indefinite 0x8000000000000000.
export const x87Ftol=v=>Math.abs(v)<2**63?Math.trunc(v)|0:0;
