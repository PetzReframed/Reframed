// Synthetic files for the Local Files tests (tests/browser-local-files*.test.mjs, tests/petz/check_browser_local_files.py):
// nothing here is taken from the game or from a player.
import {deflateSync,crc32} from 'node:zlib';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
// A Case skin as the loader accepts it: 800 x 600, 24-bit, bottom-up, a colour of its own.
export function skinBmp(colour=[40,90,200],{width=800,height=600,bits=24,trailing=0}={}){
 const stride=(width*bits/8+3)&~3,out=new Uint8Array(54+stride*height+trailing),d=new DataView(out.buffer);
 d.setUint16(0,0x4d42,true);d.setUint32(2,out.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,bits,true);d.setUint32(34,stride*height,true);
 if(bits===24)for(let y=0;y<height;y++)for(let x=0;x<width;x++){const at=54+y*stride+x*3;out[at]=colour[2];out[at+1]=colour[1];out[at+2]=(colour[0]+(x>>3)+(y>>3))&255;}
 return out;
}
// An 8-bit RGB PNG of one colour.
export function png(width,height,colour=[200,60,60]){
 const raw=new Uint8Array(height*(1+width*3));for(let y=0;y<height;y++)for(let x=0;x<width;x++)raw.set(colour,y*(1+width*3)+1+x*3);
 const chunk=(type,data)=>{const out=new Uint8Array(12+data.length),d=new DataView(out.buffer);d.setUint32(0,data.length);out.set([...type].map(c=>c.charCodeAt(0)),4);out.set(data,8);d.setUint32(8+data.length,crc32(out.subarray(4,8+data.length)));return out;};
 const head=new Uint8Array(13),h=new DataView(head.buffer);h.setUint32(0,width);h.setUint32(4,height);head[8]=8;head[9]=2;
 const parts=[Uint8Array.of(137,80,78,71,13,10,26,10),chunk('IHDR',head),chunk('IDAT',new Uint8Array(deflateSync(raw))),chunk('IEND',new Uint8Array(0))],out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
 let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;
}
// A PCM tone. extra: chunks placed before fmt (a LIST chunk, as editors write); tag: the format tag; claim: the data
// chunk's stated size when it should differ from the bytes present.
export function wav({rate=22050,channels=1,bits=8,seconds=0.5,hertz=440,tag=1,extra=false,claim=null,oddTail=0}={}){
 const align=channels*bits/8,frames=Math.round(rate*seconds),data=new Uint8Array(frames*align+oddTail),v=new DataView(data.buffer);
 for(let i=0;i<frames;i++){const s=Math.sin(2*Math.PI*hertz*i/rate)*0.4;for(let c=0;c<channels;c++){if(bits===8)data[i*align+c]=Math.round(128+s*127);else if(bits===16)v.setInt16(i*align+c*2,Math.round(s*32767),true);}}
 const list=extra?Uint8Array.from([...'LIST',10,0,0,0,...'INFOISFT',0,0].map(x=>typeof x==='string'?x.charCodeAt(0):x)):new Uint8Array(0);
 const out=new Uint8Array(12+list.length+24+8+data.length),d=new DataView(out.buffer);let at=12;
 const text=(offset,value)=>{for(let i=0;i<4;i++)out[offset+i]=value.charCodeAt(i);};
 text(0,'RIFF');d.setUint32(4,out.length-8,true);text(8,'WAVE');out.set(list,at);at+=list.length;
 text(at,'fmt ');d.setUint32(at+4,16,true);d.setUint16(at+8,tag,true);d.setUint16(at+10,channels,true);d.setUint32(at+12,rate,true);d.setUint32(at+16,rate*align,true);d.setUint16(at+20,align,true);d.setUint16(at+22,bits,true);at+=24;
 text(at,'data');d.setUint32(at+4,claim??data.length,true);out.set(data,at+8);return out;
}
const bytesOf=(text,length=text.length)=>{const out=new Uint8Array(length);for(let i=0;i<text.length;i++)out[i]=text.charCodeAt(i);return out;};
// Files the window must refuse, by what they claim to be.
export const refused=()=>({
 'Mystery.cat':bytesOf('MZ\x90\0\x03',512),'Ball.toy':bytesOf('MZ\x90\0\x03',512),'Hat.clo':bytesOf('MZ\x90\0\x03',512),'Garden.env':bytesOf('MZ\x90\0\x03',512),'tool.exe':bytesOf('MZ\x90\0\x03',512),
 'Mine.env':(()=>{const sig='Playscene Editor (c) 2002 Ubi Soft Inc.',out=new Uint8Array(64);new DataView(out.buffer).setUint32(0,0x05000000,true);new DataView(out.buffer).setInt32(4,sig.length,true);out.set(bytesOf(sig),8);return out;})(),
 'Friend.pet':(()=>{const out=new Uint8Array(0x400);new DataView(out.buffer).setUint32(0x318,0x0acb0003,true);return out;})(),
 'pack.zip':bytesOf('PK\x03\x04',64),'pack.petzmod':bytesOf('PK\x03\x04',64),'song.mp3':bytesOf('ID3\x03',64),'notes.txt':bytesOf('hello'),
});
// Called as a script: writes the files the browser check uploads into the given folder.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const out=process.argv[2];mkdirSync(out,{recursive:true});
 const files={'Sunset.bmp':skinBmp([220,120,40]),'Meadow.png':png(800,600,[60,170,80]),'Rain Song.wav':wav({hertz:330,seconds:1.5,extra:true}),'Stereo Tune.wav':wav({rate:44100,channels:2,bits:16,hertz:523,seconds:1.5}),'LoveLocal.wav':wav({bits:16,hertz:392,seconds:1.5}),
  'Blinky.wav':wav({bits:16,hertz:660,seconds:1.2}),'Default.bmp':skinBmp([10,160,160]),'Small.bmp':skinBmp([1,2,3],{width:64,height:64}),'Float.wav':wav({tag:3,bits:16}),'Fast.wav':wav({rate:96000,bits:16}),'Broken.wav':bytesOf('RIFF\x10\0\0\0WAVEfmt ',40),...refused()};
 for(const [name,bytes]of Object.entries(files))writeFileSync(join(out,name),bytes);
 // More than the per-file bound: a valid skin header followed by padding (refused by size before it is read).
 const big=new Uint8Array(33*1024*1024);big.set(skinBmp().subarray(0,54));writeFileSync(join(out,'Huge.bmp'),big);
 // A long song for the export/import size check: about 20 MiB of 16-bit stereo.
 writeFileSync(join(out,'Long Song.wav'),wav({rate:44100,channels:2,bits:16,seconds:119,hertz:220}));
 console.log(JSON.stringify(Object.keys(files).concat('Huge.bmp','Long Song.wav')));
}
