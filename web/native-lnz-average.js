import { createNativeLnzCopy } from "./native-lnz-copy.js";
import { normalizedDirection } from "./native-lnz-lines-paint.js";

// Linez::Average473500..47390c and reached numeric helpers473910,473ba0,
//473d90,473f50,42ad80. The adult copy473100 runs first, including its actual
// owned resource replacement. No parsed/render-model representation is used.
// Numeric arrays retain the constructor/parser field layouts; paint vectors
// are field8dc[ball].field8, with actual0x90-byte rows. Adjustment storage is
// the original0x1b0-byte backing. No backing is fabricated or enlarged here.
//
// Native signed differences/products wrap BEFORE division by100. Floating
// interpolation rounds each operation to53 bits but retains x87 exponent
// range until the final qword store. Warnings are reached synchronous calls:
// reportNativeLnzAverageWarning(flags,messageAddress,...nativeArguments).
// copyNativeLnz(destination,source,flag) optionally overrides the owned copier.
// Errors preserve every preceding copy, store and warning.
const fail = name => { throw new Error(`Native LnZ average requires ${name}.`); };
const key = offset => `field${offset.toString(16)}`;
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const nil = value => value === null || value === 0;
function byte(owner, field, value) {
  if (value === undefined) {
    const result = owner[field] instanceof Uint8Array ? owner[field][0] : owner[field];
    if (!Number.isInteger(result) || result < 0 || result > 255) fail(`${field} byte`);
    return result;
  }
  if (owner[field] instanceof Uint8Array) {
    if (!owner[field].length) fail(`${field} byte backing`);
    owner[field][0] = value;
  } else owner[field] = value;
}
function slot(values, index) {
  if (!(values instanceof Int32Array) && !Array.isArray(values)) fail("native DWORD array");
  if (!Number.isInteger(index) || index < 0 || index >= values.length) fail("allocated native DWORD slot");
  return index;
}
const get = (values, index) => signed(values[slot(values, index)]);
const put = (values, index, value) => { values[slot(values, index)] = value; };
const blend = (adult, juvenile, weight) => (adult + Math.trunc(Math.imul((juvenile-adult)|0, weight)/100))|0;
function raw(allocation, size) {
  const bytes = allocation instanceof Uint8Array ? allocation : allocation?.backing;
  if (!(bytes instanceof Uint8Array) || bytes.length < size) fail("actual record byte backing");
  return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
}
function paint(vector, index) {
  if (!Number.isInteger(index) || index < 0) fail("paint index");
  const pointer = vector.field0;
  if (pointer instanceof Uint8Array || pointer?.backing instanceof Uint8Array) {
    const view=raw(pointer,(index+1)*0x90);
    return new DataView(view.buffer,view.byteOffset+index*0x90,0x90);
  }
  if (!Array.isArray(pointer) || index >= pointer.length) fail("allocated paint row");
  return raw(pointer[index],0x90);
}

// Exact dyadic arithmetic for the four x87 interpolation operations. It avoids
// premature binary64 underflow/overflow without changing53-bit precision.
function roundShift(value, shift) {
  if (shift <= 0) return value << BigInt(-shift);
  const bits=BigInt(shift), quotient=value>>bits, rest=value-(quotient<<bits), half=1n<<(bits-1n);
  return quotient+BigInt(rest>half || (rest===half && (quotient&1n)!==0n));
}
function rounded(n,e) {
  const negative=n<0n, magnitude=negative?-n:n, shift=Math.max(0,magnitude.toString(2).length-53);
  let result=roundShift(magnitude,shift), exponent=e+shift;
  // Rounding an all-ones significand can carry into bit53. Normalize that
  // carry before a later qword store: 2^53 * 2^-1075 is minimum-normal,
  // but evaluating the unnormalized scale alone would underflow to zero.
  if(result===(1n<<53n)){result>>=1n;exponent++;}
  return {n:negative?-result:result,e:exponent};
}
function dyadic(value) {
  if (value===0) return {n:0n,e:0};
  const bits=new DataView(new ArrayBuffer(8));bits.setFloat64(0,value,true);
  const word=bits.getBigUint64(0,true), exponent=Number((word>>52n)&2047n);
  let n=(word&((1n<<52n)-1n)) | (exponent?1n<<52n:0n);
  if(word>>63n)n=-n;
  return {n,e:exponent?exponent-1075:-1074};
}
function add(a,b) {
  const exponent=Math.min(a.e,b.e);
  return rounded((a.n<<BigInt(a.e-exponent))+(b.n<<BigInt(b.e-exponent)),exponent);
}
const multiply=(a,b)=>rounded(a.n*b.n,a.e+b.e);
function store(value, zero) {
  if(value.n===0n)return Object.is(zero,-0)?-0:0;
  const negative=value.n<0n, magnitude=negative?-value.n:value.n;
  const top=magnitude.toString(2).length-1+value.e;
  if(top>1023)return negative?-Infinity:Infinity;
  if(top>=-1022) return Number(value.n)*2**value.e;
  const subnormal=roundShift(magnitude,-1074-value.e);
  const result=Number(subnormal)*Number.MIN_VALUE;
  return negative?-result:result;
}
function floating(adult, juvenile, weight) {
  const fallback=adult+((juvenile-adult)*weight)*0.01;
  if(!Number.isFinite(adult)||!Number.isFinite(juvenile))return fallback;
  const first=dyadic(adult), second=dyadic(juvenile);
  const difference=add(second,{n:-first.n,e:first.e});
  return store(add(multiply(multiply(difference,dyadic(weight)),dyadic(0.01)),first),fallback);
}

export function createNativeLnzAverage(world) {
  const invoke=(name,...args)=>{
    if(typeof world?.[name]!=="function")fail(name);
    const result=world[name].call(world,...args);
    if(result&&typeof result.then==="function")fail(`synchronous ${name}`);
    return result;
  };
  const warning=(message,...args)=>invoke("reportNativeLnzAverageWarning",0x40,message,...args);
  function averagePaint(destination, adult, juvenile, weight) {
    for(let ball=511;ball>=0;ball--) {
      const to=destination.field8dc?.[ball]?.field8, a=adult[ball]?.field8, b=juvenile[ball]?.field8;
      if(!to||!a||!b)fail("512 live ball paint vectors");
      if(signed(a.field4)!==signed(b.field4)){warning(0x64114c,ball);continue;}
      for(let index=(signed(to.field4)-1)|0;index>=0;index--) {
        const out=paint(to,index), left=paint(a,index), right=paint(b,index);
        for(const offset of [0x18,0x58])out.setInt32(offset,blend(left.getInt32(offset,true),right.getInt32(offset,true),weight),true);
        const direction=[0,8,16].map(offset=>floating(left.getFloat64(offset,true),right.getFloat64(offset,true),weight));
        for(let axis=0;axis<3;axis++)out.setFloat64(axis*8,direction[axis],true);
        out.setInt32(0x1c,-1,true);
        const normalized=normalizedDirection(...direction);
        for(let axis=0;axis<3;axis++)out.setFloat64(axis*8,normalized[axis],true);
      }
    }
  }
  function averageMoves(destination, adult, adultCount, juvenile, juvenileCount, weight) {
    destination.field12904=0;
    const output=destination.field12908;
    for(let i=0;i<512*5;i++)put(output,i,0);
    const matches=(a,i,b,j)=>get(a,i*5)===get(b,j*5)&&get(a,i*5+4)===get(b,j*5+4);
    function copy(source,index,publishFirst) {
      const count=signed(destination.field12904);
      if(publishFirst)destination.field12904=(count+1)|0;
      for(let word=0;word<5;word++)put(output,count*5+word,get(source,index*5+word));
      return count;
    }
    for(let i=0;i<adultCount;i++) {
      let j=0;while(j<juvenileCount&&!matches(adult,i,juvenile,j))j++;
      if(j>=juvenileCount){copy(adult,i,true);continue;}
      const out=copy(adult,i,false), values=[];
      for(let word=1;word<=3;word++)values.push(blend(get(adult,i*5+word),get(juvenile,j*5+word),weight));
      for(let axis=0;axis<3;axis++)put(output,out*5+axis+1,values[axis]);
      destination.field12904=(signed(destination.field12904)+1)|0;
    }
    for(let j=0;j<juvenileCount;j++) {
      let i=0;while(i<adultCount&&!matches(adult,i,juvenile,j))i++;
      if(i>=adultCount)copy(juvenile,j,true);
    }
  }
  function averageAdded(destination, adult, juvenile, weight) {
    byte(destination,"field15108",byte(adult,"field15108"));
    destination.field1510c=signed(adult.field1510c);
    destination.fieldc=signed(adult.fieldc);destination.field10=signed(adult.field10);
    for(let row=0,count=signed(adult.fieldc);row<count;row++)
      for(let word=0;word<14;word++)put(destination.field15110,row*14+word,get(adult.field15110,row*14+word));
    if(signed(adult.fieldc)!==signed(juvenile.fieldc)||signed(adult.field10)!==signed(juvenile.field10)) {
      warning(0x641180,adult.field8b0,juvenile.field8b0);return;
    }
    for(let row=0;row<signed(destination.fieldc);row++) {
      const out=destination.field15110, other=juvenile.field15110, at=row*14;
      const values=[1,2,3].map(word=>blend(get(out,at+word),get(other,at+word),weight));
      for(let axis=0;axis<3;axis++)put(out,at+axis+1,values[axis]);
      for(const word of [6,9])put(out,at+word,blend(get(out,at+word),get(other,at+word),weight));
    }
  }
  function averageProjects(destination, adult, adultCount, juvenile, juvenileCount, weight) {
    byte(destination,"field1b268",0);
    const count=Math.max(adultCount,juvenileCount), output=destination.field1b270;
    let written=0;
    for(let index=0;index<count;index++) {
      const source=index<adultCount?adult:juvenile, at=index*3, target=written*3;
      for(let word=0;word<3;word++)put(output,target+word,get(source,at+word));
      let amount, stored=false;
      if(index>=adultCount)amount=blend(100,get(juvenile,at+2),weight);
      else if(index>=juvenileCount)amount=blend(get(adult,at+2),100,weight);
      else if(get(adult,at)===get(juvenile,at)&&get(adult,at+1)===get(juvenile,at+1))
        amount=blend(get(adult,at+2),get(juvenile,at+2),weight);
      else {
        amount=blend(get(adult,at+2),100,weight);put(output,target+2,amount);stored=true;
        warning(0x641210,index,get(adult,at),get(adult,at+1),get(juvenile,at),get(juvenile,at+1));
      }
      if(!stored)put(output,target+2,amount);
      const base=signed(destination.field8), total=(base+signed(destination.fieldc))|0;
      if(get(output,target)>=total||get(output,target+1)>=total){warning(0x6411c4,index);continue;}
      if(get(output,target)>=base||get(output,target+1)>=base)byte(destination,"field1b268",1);
      written++;
    }
    destination.field1b26c=written;
  }
  function averageAdjustments(destination, adult, juvenile, weight) {
    const output=raw(destination,0x1b0);
    for(let index=0;index<18;index++) {
      const offset=index*24;
      if(output.getUint8(offset)===0)continue;
      const left=raw(adult,offset+24),right=raw(juvenile,offset+24);
      const values=[4,8,12].map(field=>blend(left.getInt32(offset+field,true),right.getInt32(offset+field,true),weight));
      for(let axis=0;axis<3;axis++)output.setInt32(offset+4+axis*4,values[axis],true);
      output.setFloat64(offset+16,floating(left.getFloat64(offset+16,true),right.getFloat64(offset+16,true),weight),true);
    }
  }
  function average(destination, adult, juvenile, weight) {
    if(world?.copyNativeLnz!==undefined)invoke("copyNativeLnz",destination,adult,0);
    else createNativeLnzCopy(world).copy(destination,adult,0);
    weight=signed(weight);
    for(const offset of [0x118d8,0x118dc,0x118e0,0x118e4,0x118e8,0x118ec,0x118f4,0x118fc,0x11900,0x118f0,0x118f8])
      destination[key(offset)]=blend(signed(adult[key(offset)]),signed(juvenile[key(offset)]),weight);
    averagePaint(destination,adult.field8dc,juvenile.field8dc,weight);
    for(let index=511;index>=0;index--)for(const field of ["field11904","field12104"])
      put(destination[field],index,blend(get(adult[field],index),get(juvenile[field],index),weight));
    averageMoves(destination,adult.field12908,signed(adult.field12904),juvenile.field12908,signed(juvenile.field12904),weight);
    averageAdded(destination,adult,juvenile,weight);
    averageProjects(destination,adult.field1b270,signed(adult.field1b26c),juvenile.field1b270,signed(juvenile.field1b26c),weight);
    for(let index=0;index<512;index++)for(const field of ["field1ca70","field1d270","field1da70"])
      put(destination[field],index,blend(get(adult[field],index),get(juvenile[field],index),weight));
    if(!nil(destination.field3210))averageAdjustments(destination.field3210,adult.field3210,juvenile.field3210,weight);
  }
  return { average, averagePaint, averageMoves, averageAdded, averageProjects, averageAdjustments };
}
