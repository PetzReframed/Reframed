import {zlibSync,unzlibSync} from '../vendor/fflate.js';
import {BrowserRefusal} from './browser-refusal.js';
const MAX_BYTES=64*1024*1024;
const join=(parts,maxBytes=MAX_BYTES)=>{const n=parts.reduce((n,p)=>n+p.length,0);if(n>maxBytes)throw Error('Photo exceeds 64 MiB.');const out=new Uint8Array(n);let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
const ascii=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
export function readPhotoDib(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<40||bytes.length>MAX_BYTES)throw Error('Unsupported photo DIB.');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),header=v.getUint32(0,true),width=v.getInt32(4,true),signedHeight=v.getInt32(8,true),height=Math.abs(signedHeight),bits=v.getUint16(14,true);
 if(header!==40||width<=0||height<=0||v.getUint16(12,true)!==1||bits!==24||v.getUint32(16,true)!==0||v.getUint32(32,true)!==0||width*height>MAX_BYTES/3)throw Error('Photo requires bounded uncompressed24-bit RGB DIB.');
 const stride=Math.ceil(width*3/4)*4;if(header+stride*height>bytes.length)throw Error('Truncated photo DIB.');
 const rgb=new Uint8Array(width*height*3);for(let y=0;y<height;y++){const source=header+(signedHeight>0?height-1-y:y)*stride;for(let x=0;x<width;x++){const p=source+x*3,q=(y*width+x)*3;rgb[q]=bytes[p+2];rgb[q+1]=bytes[p+1];rgb[q+2]=bytes[p];}}
 return{width,height,rgb};
}
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function chunk(name,data){const type=ascii(name),out=new Uint8Array(data.length+12),v=new DataView(out.buffer);v.setUint32(0,data.length);out.set(type,4);out.set(data,8);let crc=0xffffffff;for(let i=4;i<out.length-4;i++)crc=crcTable[(crc^out[i])&255]^(crc>>>8);v.setUint32(out.length-4,(crc^0xffffffff)>>>0);return out;}
// mask (port addition, the Petz Photo dialog's Transparent box): {width, height, clear}, clear holding 1 for each pixel
// nothing was drawn on, rows from the top. The PNG is then RGBA (colour type 6): such a pixel keeps its colour (the
// photo's fill) with alpha 0, every other has alpha 255, so dropping the alpha channel gives the photo without the box.
export function encodePhotoPng(dib,mask=null){return encodePhotoRgbPng(readPhotoDib(dib),mask);}
function pngFromScanlines(width,height,alpha,scan,maxBytes=MAX_BYTES){
 const header=new Uint8Array(13),v=new DataView(header.buffer);
 v.setUint32(0,width);v.setUint32(4,height);header[8]=8;header[9]=alpha?6:2;
 return join([Uint8Array.of(137,80,78,71,13,10,26,10),chunk('IHDR',header),chunk('IDAT',zlibSync(scan)),chunk('IEND',new Uint8Array())],maxBytes);
}
export function encodePhotoRgbPng({width,height,rgb},mask=null){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>MAX_BYTES/3||!(rgb instanceof Uint8Array)||rgb.length!==width*height*3)throw Error('Photo requires bounded top-down RGB pixels.');
 if(mask!==null&&(mask.width!==width||mask.height!==height||!(mask.clear instanceof Uint8Array)||mask.clear.length!==width*height))throw Error('Photo mask does not match the photo.');const n=mask?4:3;if(height*(width*n+1)>MAX_BYTES)throw Error('PNG scanlines exceed64MiB.');const scan=new Uint8Array(height*(width*n+1));if(mask)for(let y=0,p=0,o=0;y<height;y++){o++;for(let x=0;x<width;x++,p++,o+=4){scan[o]=rgb[p*3];scan[o+1]=rgb[p*3+1];scan[o+2]=rgb[p*3+2];scan[o+3]=mask.clear[p]?0:255;}}else for(let y=0;y<height;y++)scan.set(rgb.subarray(y*width*3,(y+1)*width*3),y*(width*3+1)+1);return pngFromScanlines(width,height,Boolean(mask),scan);}
// The gallery decoder already supplies top-down RGBA. Its Transparent photo
// mask treats only zero alpha as clear and preserves the colour underneath.
// Animation sheets need the full alpha range for edges and shadows.
export function encodePhotoRgbaPng(width,height,rgba,{preserveAlpha=false,maxBytes=MAX_BYTES}={}){
 const byteLimit=Number.isSafeInteger(maxBytes)&&maxBytes>0?maxBytes:MAX_BYTES;
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||
    !(rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||rgba.length!==width*height*4)throw Error('Unsupported photo DIB.');
 const row=width*4+1;
 if(row*height>byteLimit)throw Error('PNG scanlines exceed64MiB.');
 const scan=new Uint8Array(row*height);
 if(preserveAlpha){
  for(let y=0;y<height;y++)scan.set(rgba.subarray(y*width*4,(y+1)*width*4),y*row+1);
 }else for(let y=0,p=0;y<height;y++){
  let at=y*row+1;
  for(let x=0;x<width;x++,p+=4,at+=4){
   scan[at]=rgba[p];scan[at+1]=rgba[p+1];scan[at+2]=rgba[p+2];scan[at+3]=rgba[p+3]===0?0:255;
  }
 }
 return pngFromScanlines(width,height,true,scan,byteLimit);
}
// Preserve every RGB value when a picture fits a GIF palette. Wider-colour
// pictures use deterministic weighted median cuts; no transparent index exists.
function indexed(rgb){
 const exact=new Map();for(let p=0;p<rgb.length;p+=3){const key=rgb[p]*65536+rgb[p+1]*256+rgb[p+2];if(!exact.has(key))exact.set(key,exact.size);if(exact.size>256)break;}
 if(exact.size<=256){const colors=[...exact.keys()].map(k=>[k>>>16,(k>>>8)&255,k&255]),indices=new Uint8Array(rgb.length/3);for(let p=0;p<rgb.length;p+=3)indices[p/3]=exact.get(rgb[p]*65536+rgb[p+1]*256+rgb[p+2]);return{colors,indices};}
 const bins=new Map();for(let p=0;p<rgb.length;p+=3){const key=((rgb[p]>>>3)<<10)|((rgb[p+1]>>>3)<<5)|(rgb[p+2]>>>3);let b=bins.get(key);if(!b){b={key,n:0,sum:[0,0,0]};bins.set(key,b);}b.n++;for(let c=0;c<3;c++)b.sum[c]+=rgb[p+c];}
 const box=items=>{const min=[255,255,255],max=[0,0,0];let count=0;for(const b of items){count+=b.n;b.rgb=b.sum.map(x=>x/b.n);for(let c=0;c<3;c++){min[c]=Math.min(min[c],b.rgb[c]);max[c]=Math.max(max[c],b.rgb[c]);}}const range=max.map((v,c)=>v-min[c]),channel=range.indexOf(Math.max(...range));return{items,count,channel,score:items.length>1?range[channel]*count:0};};
 const boxes=[box([...bins.values()])];while(boxes.length<256){let best=0;for(let i=1;i<boxes.length;i++)if(boxes[i].score>boxes[best].score)best=i;const current=boxes[best];if(!current.score)break;current.items.sort((a,b)=>a.rgb[current.channel]-b.rgb[current.channel]||a.key-b.key);let split=0,count=0;while(split<current.items.length-1&&count<current.count/2)count+=current.items[split++].n;boxes.splice(best,1,box(current.items.slice(0,split)),box(current.items.slice(split)));}
 const colors=boxes.map(b=>[0,1,2].map(c=>Math.round(b.items.reduce((n,x)=>n+x.sum[c],0)/b.count))),lookup=new Map();
 for(const b of bins.values()){let best=0,error=Infinity;for(let i=0;i<colors.length;i++){const e=colors[i].reduce((n,v,c)=>n+(v-b.rgb[c])**2,0);if(e<error){error=e;best=i;}}lookup.set(b.key,best);}
 const indices=new Uint8Array(rgb.length/3);for(let p=0;p<rgb.length;p+=3)indices[p/3]=lookup.get(((rgb[p]>>>3)<<10)|((rgb[p+1]>>>3)<<5)|(rgb[p+2]>>>3));return{colors,indices};
}
export function encodePhotoGif(dib){const{width,height,rgb}=readPhotoDib(dib);if(width>65535||height>65535)throw Error('GIF dimensions exceed16-bit limits.');const{colors,indices}=indexed(rgb);
 const power=Math.max(1,Math.ceil(Math.log2(colors.length))),size=1<<power,palette=new Uint8Array(size*3);colors.forEach((c,i)=>palette.set(c,i*3));const head=new Uint8Array(13);head.set(ascii('GIF89a'));const view=new DataView(head.buffer);view.setUint16(6,width,true);view.setUint16(8,height,true);head[10]=0x80|0x70|(power-1);
 // Clear between short literal groups keeps the code width constant and avoids
 // dictionary aliasing. This is a valid bounded single-frame LZW stream.
 const minimum=Math.max(2,power),clear=1<<minimum,end=clear+1,codeWidth=minimum+1,limit=clear-2,packed=[];let word=0,count=0;
 const emit=code=>{word|=code<<count;count+=codeWidth;while(count>=8){packed.push(word&255);word>>>=8;count-=8;}};
 for(let at=0;at<indices.length;){emit(clear);for(let n=0;n<limit&&at<indices.length;n++)emit(indices[at++]);}emit(end);if(count)packed.push(word&255);
 const image=new Uint8Array(10);image[0]=0x2c;new DataView(image.buffer).setUint16(5,width,true);new DataView(image.buffer).setUint16(7,height,true);const blocks=[];for(let at=0;at<packed.length;at+=255){const p=Uint8Array.from(packed.slice(at,at+255));blocks.push(Uint8Array.of(p.length),p);}return join([head,palette,image,Uint8Array.of(minimum),...blocks,Uint8Array.of(0,0x3b)]);
}
export function encodePhoto(dib,format,mask=null){if(format==='png')return encodePhotoPng(dib,mask);if(format==='gif')return encodePhotoGif(dib);throw Error('BMP uses the unchanged native writer.');}

// Storage accepts only the two still-picture profiles emitted here (a PNG as RGB, or as RGBA: a Transparent photo). Native BMP
// validation stays in its existing path for compatibility with prior saves. A photo refused is the photo store's refusal
// of the catalog (browser-refusal.js: store.photos.malformed).
export function validateEncodedPhoto(bytes,format){
 const fail=()=>{throw new BrowserRefusal('store.photos.malformed',{format});};if(!(bytes instanceof Uint8Array)||bytes.length>MAX_BYTES)fail();const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 if(format==='png'){
  if(bytes.length<57||![137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x))fail();let at=8,width=0,height=0,channels=3,ended=false;const compressed=[];let count=0;
  while(at<bytes.length){if(at+12>bytes.length)fail();const size=v.getUint32(at);if(size>bytes.length-at-12)fail();const type=String.fromCharCode(...bytes.subarray(at+4,at+8)),data=bytes.subarray(at+8,at+8+size);let crc=0xffffffff;for(let i=at+4;i<at+8+size;i++)crc=crcTable[(crc^bytes[i])&255]^(crc>>>8);if(((crc^0xffffffff)>>>0)!==v.getUint32(at+8+size))fail();
   if(count++===0){if(type!=='IHDR'||size!==13)fail();width=v.getUint32(at+8);height=v.getUint32(at+12);if(!width||!height||data[8]!==8||data[9]!==2&&data[9]!==6||data[10]||data[11]||data[12])fail();channels=data[9]===6?4:3;if(height*(width*channels+1)>MAX_BYTES)fail();}
   else if(type==='IDAT'){if(ended)fail();compressed.push(data);}
   else if(type==='IEND'){if(size||!compressed.length||at+12!==bytes.length)fail();ended=true;}
   else fail();at+=size+12;
  }
  if(!ended)fail();const expected=height*(width*channels+1),packed=join(compressed),raw=unzlibSync(packed,{out:new Uint8Array(expected+1)});if(raw.length!==expected||packed.length<6)fail();let a=1,b=0;for(const value of raw){a=(a+value)%65521;b=(b+a)%65521;}if((((b<<16)|a)>>>0)!==new DataView(packed.buffer,packed.byteOffset,packed.length).getUint32(packed.length-4))fail();for(let y=0;y<height;y++)if(raw[y*(width*channels+1)]!==0)fail();return;
 }
 if(format==='gif'){
  if(bytes.length<26||String.fromCharCode(...bytes.subarray(0,6))!=='GIF89a')fail();const width=v.getUint16(6,true),height=v.getUint16(8,true),size=2<<(bytes[10]&7);if(!width||!height||width*height>MAX_BYTES/3||!(bytes[10]&128))fail();let at=13+size*3;if(at+11>bytes.length||bytes[at++]!==0x2c)fail();if(v.getUint16(at,true)||v.getUint16(at+2,true)||v.getUint16(at+4,true)!==width||v.getUint16(at+6,true)!==height||bytes[at+8])fail();at+=9;const minimum=bytes[at++];if(minimum<2||minimum>8)fail();const blocks=[];for(;;){if(at>=bytes.length)fail();const n=bytes[at++];if(!n)break;if(at+n>bytes.length)fail();blocks.push(bytes.subarray(at,at+n));at+=n;}if(at+1!==bytes.length||bytes[at]!==0x3b)fail();const data=join(blocks),clear=1<<minimum,end=clear+1,lengths=new Uint32Array(4096);for(let i=0;i<clear;i++)lengths[i]=1;
  let bit=0,bits=minimum+1,next=end+1,previous=-1,total=0,started=false,done=false;
  while(bit+bits<=data.length*8){let code=0;for(let n=0;n<bits;n++,bit++)code|=((data[bit>>>3]>>>(bit&7))&1)<<n;
   if(code===clear){bits=minimum+1;next=end+1;previous=-1;started=true;continue;}if(!started)fail();if(code===end){done=true;break;}
   let length;if(code<clear){if(code>=size)fail();length=1;}else if(code<next)length=lengths[code];else if(code===next&&previous>=0)length=lengths[previous]+1;else fail();if(!length)fail();total+=length;if(total>width*height)fail();
   if(previous>=0&&next<4096){lengths[next++]=lengths[previous]+1;if(next===(1<<bits)&&bits<12)bits++;}previous=code;
  }if(!done||total!==width*height)fail();return;
 }
 fail();
}
