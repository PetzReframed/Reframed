import {Unzlib} from '../vendor/fflate.js';
// PNG pictures for the game's two picture readers (port addition): the Family Room picture frame's
// Select a Picture (browser-picture-picker.js) and Postcards' Browse For Picture (OpenDIB 43c990,
// browser-open-file-picker.js). A PNG the player chooses becomes, before the game sees it, the BMP
// file the game itself writes for a photo: a 14-byte file header, a 40-byte BITMAPINFOHEADER, 24 bits,
// bottom-up rows of B, G, R padded with zeros to four bytes, no palette, biSizeImage = stride * height.
// From there each reader treats it exactly as that BMP. The decoder is the PNG standard's for one still
// image, interlaced (Adam7) or not: every colour type and bit depth, PLTE and tRNS; 16-bit samples keep
// their high byte and ancillary chunks (gamma, colour profiles, text) are ignored, as the game has no colour
// management. The original has no transparency: a pixel with alpha a is composited on white,
// round((c * a + 255 * (255 - a)) / 255), as the picture frame already fills its bitmaps white.
// It is the port's own reader and not the browser's image decoder (which applies colour profiles and gamma,
// and whose canvas premultiplies alpha), so a picture becomes the same bytes in every browser and in the
// Node tests, in one synchronous call without a document; the only code it borrows is the bundled inflater.
// Refused (Error.reason): not a PNG, a damaged or truncated file ('corrupt', every chunk CRC is checked
// and the image data must inflate to exactly its size; it is inflated a piece at a time and stopped at the
// first byte past that size, so data made to inflate far beyond its picture is refused at once), more than
// 16 MB ('size'), a side over 4096
// pixels or more than 4,194,304 pixels ('dimensions', the frame's BMP bounds) and an animated PNG
// (acTL, 'animated').
export const BROWSER_PICTURE_PNG_MAX_BYTES=16*1024*1024;
// Adam7's seven passes: the first column and row of each, and its column and row steps.
const ADAM7=[[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]];
const SIGNATURE=[137,80,78,71,13,10,26,10],DEPTHS={0:[1,2,4,8,16],2:[8,16],3:[1,2,4,8],4:[8,16],6:[8,16]},CHANNELS={0:1,2:3,3:1,4:2,6:4};
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
const refuse=reason=>{throw Object.assign(Error(`Unusable PNG picture (${reason}).`),{reason});};
// 'bmp', 'png', 'jxl' (a JPEG XL codestream, or the JPEG XL container) or null, from the file's first bytes.
const JXL_CONTAINER=[0,0,0,12,0x4a,0x58,0x4c,0x20,13,10,0x87,10];
export function browserPictureKind(bytes){
 if(bytes?.length>=2&&bytes[0]===0x42&&bytes[1]===0x4d)return'bmp';
 if(bytes?.length>=8&&SIGNATURE.every((x,i)=>bytes[i]===x))return'png';
 if(bytes?.length>=2&&bytes[0]===0xff&&bytes[1]===0x0a||bytes?.length>=12&&JXL_CONTAINER.every((x,i)=>bytes[i]===x))return'jxl';return null;
}
// The same BMP made from 8-bit RGBA samples, alpha not premultiplied, composited on white as above: a JPEG XL picture
// the player chose, as the picture codec decodes it (browser-picture-picker.js browserPictureFromJxl).
export function browserPictureRgbaBmp(width,height,rgba){
 const stride=(width*3+3)&~3,out=new Uint8Array(54+stride*height),d=new DataView(out.buffer),blend=(c,a)=>Math.round((c*a+255*(255-a))/255);
 d.setUint16(0,0x4d42,true);d.setUint32(2,out.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*height,true);
 for(let y=0;y<height;y++)for(let x=0,s=y*width*4,o=54+(height-1-y)*stride;x<width;x++,s+=4,o+=3){const a=rgba[s+3];out[o]=blend(rgba[s+2],a);out[o+1]=blend(rgba[s+1],a);out[o+2]=blend(rgba[s],a);}
 return out;
}
// The two synchronous PNG readers can inflate one complete ordinary IDAT
// directly. Shared or delegated views still supply an independent snapshot.
export function browserPngImageData(parts,total){
 if(parts.length===1){
  const p=parts[0];
  if(ArrayBuffer.isView(p)&&Object.getPrototypeOf(p)===Uint8Array.prototype&&
     !Object.hasOwn(p,'length')&&!Object.hasOwn(p,'buffer')&&!Object.hasOwn(p,'subarray')&&!Object.hasOwn(p,'constructor')&&
     p.length===total&&p.buffer instanceof ArrayBuffer&&!p.buffer.resizable)return p;
 }
 const packed=new Uint8Array(total);let at=0;
 for(const part of parts){packed.set(part,at);at+=part.length;}
 return packed;
}
function inflate(packed,size){
 const out=new Uint8Array(size);let at=0;
 try{const stream=new Unzlib(piece=>{if(at+piece.length>size)refuse('corrupt');out.set(piece,at);at+=piece.length;});for(let i=0;i<packed.length;i+=16384)stream.push(packed.subarray(i,i+16384),i+16384>=packed.length);}catch{refuse('corrupt');}
 if(at!==size)refuse('corrupt');return out;
}
export function browserPngToBmp(bytes){return decodePng(bytes,4096,false);}
// Textures need unblended samples and their original alpha. Check the
// caller's smaller limit at the header, before inflating any scanlines.
export function browserPngToRgba(bytes,maxSide=4096){
 if(!Number.isInteger(maxSide)||maxSide<1||maxSide>4096)refuse('dimensions');
 return decodePng(bytes,maxSide,true);
}
function decodePng(bytes,maxSide,rgba){
 if(!(bytes instanceof Uint8Array)||browserPictureKind(bytes)!=='png')refuse('corrupt');if(bytes.length>BROWSER_PICTURE_PNG_MAX_BYTES)refuse('size');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),parts=[];let at=8,head=null,palette=null,trns=null,ended=false;
 while(!ended){
  if(at+12>bytes.length)refuse('corrupt');const size=v.getUint32(at),type=String.fromCharCode(...bytes.subarray(at+4,at+8));if(size>bytes.length-at-12)refuse('corrupt');
  let crc=0xffffffff;for(let i=at+4;i<at+8+size;i++)crc=crcTable[(crc^bytes[i])&255]^(crc>>>8);if(((crc^0xffffffff)>>>0)!==v.getUint32(at+8+size))refuse('corrupt');
  const data=bytes.subarray(at+8,at+8+size);
  if(!head){if(type!=='IHDR'||size!==13)refuse('corrupt');head={width:v.getUint32(at+8),height:v.getUint32(at+12),depth:data[8],color:data[9],interlace:data[12]};
   if(!DEPTHS[head.color]?.includes(head.depth)||data[10]||data[11]||data[12]>1||!head.width||!head.height)refuse('corrupt');
   if(head.width>maxSide||head.height>maxSide||head.width*head.height>4194304)refuse('dimensions');}
  else if(type==='acTL')refuse('animated');
  else if(type==='PLTE'){if(!size||size%3||size>768)refuse('corrupt');palette=data;}
  else if(type==='tRNS')trns=data;
  else if(type==='IDAT')parts.push(data);
  else if(type==='IEND')ended=true;
  else if(type.charCodeAt(0)<97)refuse('corrupt'); //an unknown critical chunk
  at+=size+12;
 }
 const {width,height,depth,color,interlace}=head,channels=CHANNELS[color];if(!parts.length||color===3&&!palette)refuse('corrupt');
 // The image data is one filtered image or, interlaced, the seven passes one after another, each a smaller image of
 // its own: [width, height, first column, first row, column step, row step]. A pass without pixels has no data.
 const bits=channels*depth,line=w=>Math.ceil(w*bits/8),row=line(width),step=Math.max(1,bits/8);
 const passes=interlace?ADAM7.map(([x,y,dx,dy])=>[Math.ceil((width-x)/dx),Math.ceil((height-y)/dy),x,y,dx,dy]).filter(([w,h])=>w>0&&h>0):[[width,height,0,0,1,1]];
 const expected=passes.reduce((n,[w,h])=>n+h*(line(w)+1),0),packed=browserPngImageData(parts,parts.reduce((n,p)=>n+p.length,0));
 let raw=inflate(packed,expected);
 // Unfilter in place (None, Sub, Up, Average, Paeth), each row against the previous unfiltered row of its pass.
 let from=0;
 for(const [w,h]of passes){const span=line(w);
  for(let y=0;y<h;y++){const f=raw[from+y*(span+1)],s=from+y*(span+1)+1,p=s-span-1;if(f>4)refuse('corrupt');
   for(let i=0;i<span;i++){const a=i>=step?raw[s+i-step]:0,b=y?raw[p+i]:0,c=y&&i>=step?raw[p+i-step]:0;
    raw[s+i]=(raw[s+i]+(f===1?a:f===2?b:f===3?(a+b)>>1:f===4?(()=>{const q=a+b-c,qa=Math.abs(q-a),qb=Math.abs(q-b),qc=Math.abs(q-c);return qa<=qb&&qa<=qc?a:qb<=qc?b:c;})():0))&255;}}
  from+=h*(span+1);}
 // Interlaced: every pass's pixels go to their places in one image laid out as a non-interlaced one is (a filter
 // byte, unused from here on, before each row), which the conversion below then reads either way.
 if(interlace){const whole=new Uint8Array(height*(row+1));from=0;
  for(const [w,h,x0,y0,dx,dy]of passes){const span=line(w);
   for(let y=0;y<h;y++){const s=from+y*(span+1)+1,o=(y0+y*dy)*(row+1)+1;
    for(let i=0;i<w;i++){const x=x0+i*dx;
     if(bits<8)whole[o+((x*bits)>>3)]|=((raw[s+((i*bits)>>3)]>>(8-bits-((i*bits)&7)))&((1<<bits)-1))<<(8-bits-((x*bits)&7));
     else for(let k=0;k<step;k++)whole[o+x*step+k]=raw[s+i*step+k];}}
   from+=h*(span+1);}
  raw=whole;}
 const sample=(s,i)=>depth===16?raw[s+i*2]<<8|raw[s+i*2+1]:depth===8?raw[s+i]:(raw[s+((i*depth)>>3)]>>(8-depth-((i*depth)&7)))&((1<<depth)-1);
 const wide=depth===16?(x=>x>>8):depth===8?(x=>x):(x=>Math.round(x*255/((1<<depth)-1))),key=k=>trns&&trns.length>=2*(k+1)?trns[k*2]<<8|trns[k*2+1]:-1;
 const stride=(width*3+3)&~3,out=new Uint8Array(rgba?width*height*4:54+stride*height);
 if(!rgba){
  const d=new DataView(out.buffer);
  d.setUint16(0,0x4d42,true);d.setUint32(2,out.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*height,true);
 }
 const blend=(c,a)=>Math.round((c*a+255*(255-a))/255);
 for(let y=0;y<height;y++){const s=y*(row+1)+1,o=54+(height-1-y)*stride;
  for(let x=0;x<width;x++){let r,g,b,a=255;
   if(color===3){const k=sample(s,x);if(k*3+2>=palette.length)refuse('corrupt');r=palette[k*3];g=palette[k*3+1];b=palette[k*3+2];if(trns&&k<trns.length)a=trns[k];}
   else if(color===0||color===4){const k=sample(s,x*channels);r=g=b=wide(k);if(color===4)a=wide(sample(s,x*2+1));else if(k===key(0))a=0;}
   else{const kr=sample(s,x*channels),kg=sample(s,x*channels+1),kb=sample(s,x*channels+2);r=wide(kr);g=wide(kg);b=wide(kb);if(color===6)a=wide(sample(s,x*4+3));else if(trns&&trns.length>=6&&kr===key(0)&&kg===key(1)&&kb===key(2))a=0;}
   if(rgba){const i=(y*width+x)*4;out[i]=r;out[i+1]=g;out[i+2]=b;out[i+3]=a;}
   else{out[o+x*3]=blend(b,a);out[o+x*3+1]=blend(g,a);out[o+x*3+2]=blend(r,a);}
  }
 }
 return rgba?{width,height,rgba:out}:out;
}
