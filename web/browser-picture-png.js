import {unzlibSync} from './vendor/fflate.js';
// PNG pictures for the game's two picture readers (port addition): the Family Room picture frame's
// Select a Picture (browser-picture-picker.js) and Postcards' Browse For Picture (OpenDIB 43c990,
// browser-open-file-picker.js). A PNG the player chooses becomes, before the game sees it, the BMP
// file the game itself writes for a photo: a 14-byte file header, a 40-byte BITMAPINFOHEADER, 24 bits,
// bottom-up rows of B, G, R padded with zeros to four bytes, no palette, biSizeImage = stride * height.
// From there each reader treats it exactly as that BMP. The decoder is the PNG standard's for one still,
// non-interlaced image: every colour type and bit depth, PLTE and tRNS; 16-bit samples keep their high
// byte and ancillary chunks (gamma, colour profiles, text) are ignored, as the game has no colour
// management. The original has no transparency: a pixel with alpha a is composited on white,
// round((c * a + 255 * (255 - a)) / 255), as the picture frame already fills its bitmaps white.
// Refused (Error.reason): not a PNG, a damaged or truncated file ('corrupt', every chunk CRC is checked
// and the image data must inflate to exactly its size), more than 16 MB ('size'), a side over 4096
// pixels or more than 4,194,304 pixels ('dimensions', the frame's BMP bounds), interlacing
// ('interlaced') and an animated PNG (acTL, 'animated').
export const BROWSER_PICTURE_PNG_MAX_BYTES=16*1024*1024;
const SIGNATURE=[137,80,78,71,13,10,26,10],DEPTHS={0:[1,2,4,8,16],2:[8,16],3:[1,2,4,8],4:[8,16],6:[8,16]},CHANNELS={0:1,2:3,3:1,4:2,6:4};
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
const refuse=reason=>{throw Object.assign(Error(`Unusable PNG picture (${reason}).`),{reason});};
// 'bmp', 'png' or null, from the file's first bytes.
export function browserPictureKind(bytes){
 if(bytes?.length>=2&&bytes[0]===0x42&&bytes[1]===0x4d)return'bmp';
 if(bytes?.length>=8&&SIGNATURE.every((x,i)=>bytes[i]===x))return'png';return null;
}
export function browserPngToBmp(bytes){
 if(!(bytes instanceof Uint8Array)||browserPictureKind(bytes)!=='png')refuse('corrupt');if(bytes.length>BROWSER_PICTURE_PNG_MAX_BYTES)refuse('size');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),parts=[];let at=8,head=null,palette=null,trns=null,ended=false;
 while(!ended){
  if(at+12>bytes.length)refuse('corrupt');const size=v.getUint32(at),type=String.fromCharCode(...bytes.subarray(at+4,at+8));if(size>bytes.length-at-12)refuse('corrupt');
  let crc=0xffffffff;for(let i=at+4;i<at+8+size;i++)crc=crcTable[(crc^bytes[i])&255]^(crc>>>8);if(((crc^0xffffffff)>>>0)!==v.getUint32(at+8+size))refuse('corrupt');
  const data=bytes.subarray(at+8,at+8+size);
  if(!head){if(type!=='IHDR'||size!==13)refuse('corrupt');head={width:v.getUint32(at+8),height:v.getUint32(at+12),depth:data[8],color:data[9]};
   if(!DEPTHS[head.color]?.includes(head.depth)||data[10]||data[11]||data[12]>1||!head.width||!head.height)refuse('corrupt');if(data[12])refuse('interlaced');
   if(head.width>4096||head.height>4096||head.width*head.height>4194304)refuse('dimensions');}
  else if(type==='acTL')refuse('animated');
  else if(type==='PLTE'){if(!size||size%3||size>768)refuse('corrupt');palette=data;}
  else if(type==='tRNS')trns=data;
  else if(type==='IDAT')parts.push(data);
  else if(type==='IEND')ended=true;
  else if(type.charCodeAt(0)<97)refuse('corrupt'); //an unknown critical chunk
  at+=size+12;
 }
 const {width,height,depth,color}=head,channels=CHANNELS[color];if(!parts.length||color===3&&!palette)refuse('corrupt');
 const row=Math.ceil(width*channels*depth/8),step=Math.max(1,channels*depth/8),expected=height*(row+1),packed=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));{let n=0;for(const p of parts){packed.set(p,n);n+=p.length;}}
 let raw;try{raw=unzlibSync(packed,{out:new Uint8Array(expected+1)});}catch{refuse('corrupt');}if(raw.length!==expected)refuse('corrupt');
 // Unfilter in place (None, Sub, Up, Average, Paeth), each row against the previous unfiltered row.
 for(let y=0;y<height;y++){const f=raw[y*(row+1)],s=y*(row+1)+1,p=s-row-1;if(f>4)refuse('corrupt');
  for(let i=0;i<row;i++){const a=i>=step?raw[s+i-step]:0,b=y?raw[p+i]:0,c=y&&i>=step?raw[p+i-step]:0;
   raw[s+i]=(raw[s+i]+(f===1?a:f===2?b:f===3?(a+b)>>1:f===4?(()=>{const q=a+b-c,qa=Math.abs(q-a),qb=Math.abs(q-b),qc=Math.abs(q-c);return qa<=qb&&qa<=qc?a:qb<=qc?b:c;})():0))&255;}}
 const sample=(s,i)=>depth===16?raw[s+i*2]<<8|raw[s+i*2+1]:depth===8?raw[s+i]:(raw[s+((i*depth)>>3)]>>(8-depth-((i*depth)&7)))&((1<<depth)-1);
 const wide=depth===16?(x=>x>>8):depth===8?(x=>x):(x=>Math.round(x*255/((1<<depth)-1))),key=k=>trns&&trns.length>=2*(k+1)?trns[k*2]<<8|trns[k*2+1]:-1;
 const stride=(width*3+3)&~3,out=new Uint8Array(54+stride*height),d=new DataView(out.buffer);
 d.setUint16(0,0x4d42,true);d.setUint32(2,out.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*height,true);
 const blend=(c,a)=>Math.round((c*a+255*(255-a))/255);
 for(let y=0;y<height;y++){const s=y*(row+1)+1,o=54+(height-1-y)*stride;
  for(let x=0;x<width;x++){let r,g,b,a=255;
   if(color===3){const k=sample(s,x);if(k*3+2>=palette.length)refuse('corrupt');r=palette[k*3];g=palette[k*3+1];b=palette[k*3+2];if(trns&&k<trns.length)a=trns[k];}
   else if(color===0||color===4){const k=sample(s,x*channels);r=g=b=wide(k);if(color===4)a=wide(sample(s,x*2+1));else if(k===key(0))a=0;}
   else{const kr=sample(s,x*channels),kg=sample(s,x*channels+1),kb=sample(s,x*channels+2);r=wide(kr);g=wide(kg);b=wide(kb);if(color===6)a=wide(sample(s,x*4+3));else if(trns&&trns.length>=6&&kr===key(0)&&kg===key(1)&&kb===key(2))a=0;}
   out[o+x*3]=blend(b,a);out[o+x*3+1]=blend(g,a);out[o+x*3+2]=blend(r,a);}}
 return out;
}
