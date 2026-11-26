import {createHash} from 'node:crypto';
import {addAuthoredHatching} from './oddballz-authored-creature-resources.mjs';
import {ODDBALLZ_BUNDLE_FORMAT} from '../../web/oddballz/bundle.js';

// The sheet the asset tree keeps (tools/petz/assets/kinds/filmstrips.py sheet()): an 8-bit bitmap as wide as the widest
// padded row, the distinct frames stacked from the top in the order of their offsets, each band's rows the FLM's.
export function sheetOf(blocks,flm,filler=253){
 const width=Math.max(...blocks.map(b=>b[0])),height=blocks.reduce((sum,b)=>sum+b[1],0),bmp=new Uint8Array(14+40+1024+width*height),view=new DataView(bmp.buffer);
 bmp.set([0x42,0x4d]);view.setUint32(2,bmp.length,true);view.setUint32(10,1078,true);view.setUint32(14,40,true);view.setInt32(18,width,true);view.setInt32(22,height,true);view.setUint16(26,1,true);view.setUint16(28,8,true);
 const bands=[];let at=0;for(const [stride,rows] of blocks){const band=new Uint8Array(width*rows).fill(filler);for(let r=0;r<rows;r++)band.set(flm.subarray(at+r*stride,at+(r+1)*stride),r*width);bands.push(band);at+=stride*rows;}
 let to=1078;for(const band of bands.reverse()){bmp.set(band,to);to+=band.length;}
 return bmp;
}

const record=bytes=>({size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});

// Each source frame is a solid rectangle, specified as name, left, top, width,
// height and palette index. FLH coordinates and FLM rows are packaged separately.
function addStrip(add,key,frames){
 const header=new Uint8Array(12+40*frames.length),table=new DataView(header.buffer),bands=[],parts=[];
 table.setUint32(0,101,true);table.setUint16(4,frames.length,true);
 table.setUint16(6,Math.max(...frames.map(f=>f[3])),true);table.setUint16(8,Math.max(...frames.map(f=>f[4])),true);
 let offset=0;
 for(const [i,[name,x,y,width,height,colour]] of frames.entries()){
  const at=12+40*i,stride=(width+3)&~3;
  for(const [j,value] of [x,y,x+width,y+height].entries())table.setInt16(at+2*j,value,true);
  header.set(new TextEncoder().encode(name),at+16);
  table.setUint32(at+32,4,true);table.setUint32(at+36,offset,true);
  const rows=new Uint8Array(stride*height);
  for(let row=0;row<height;row++)rows.fill(colour,row*stride,row*stride+width);
  parts.push(rows);bands.push([stride,height]);offset+=rows.length;
 }
 const flm=Buffer.concat(parts),sheet=sheetOf(bands,flm);
 add(key+'.flh',header);add(key+'.flm',sheet,{picture:record(sheet),frames:record(flm)});
}

// Bytes to serve under ODDBALLZ_BUNDLE_ROUTE. All entries are ordinary literals
// in one supported raw packet, including the indexed BMP sheets for each strip.
export function authoredPlaypenBundle({shelfWidth=72,secondEgg=false,ageModels=false}={}){
 const parts=[],files={};let offset=0;
 function add(key,bytes,metadata={}){
  files[key]={packet:'start',offset,...record(bytes),...metadata};
  parts.push(bytes);offset+=bytes.length;
 }
 const palette=['// Authored palette','1 PAL BEGIN',"  '00 03 00 00'",
  ...Array.from({length:256},(_,i)=>"  '"+[i,i,i,0].map(n=>n.toString(16).padStart(2,'0')).join(' ')+"'"),'END;'];
 add('palette',new TextEncoder().encode(palette.join('\r\n')));
 addStrip(add,'filmstrips/PLAY',[['Tile',0,0,2,2,5]]);
 const toys=['RGunA','BallA','MagnA','MoleA','JackA','WindA','FireA','BarsA','LPopA','GJarA','SwchA','DropA','ViewA'];
 const shelf=[['ShlfA',0,0,shelfWidth,32,23],['Shlf_FnlA',0,0,4,2,25],
  // The original DropA is below the Shelf's 30-pixel drag strip.
  ...toys.map((name,i)=>[name,2+i*3,name==='DropA'?30:3,2,2,30+i])];
 for(const [i,letter] of [...'ABCDEFGHIJKL'].entries()){
  const x=16+(i%6)*8,y=12+Math.floor(i/6)*8;
  shelf.push(['Egg'+letter,x,y,6,6,23],['Egg'+letter+'_Shadow',x,y,6,6,57]);
 }
 addStrip(add,'filmstrips/SHLF',shelf);
 const eggFrames=[['PutAwayA',0,0,6,6,71],['GrabbedA',0,0,6,6,93],['WobblesA',0,0,6,6,93],
  ['DroppedA',0,0,6,6,68],['IntoEggA',0,0,6,6,81]];
 const eggs=[{code:'AA',name:'Alder',tray:1,slot:1}];
 addStrip(add,'eggs/AA',eggFrames);
 if(secondEgg){
  addStrip(add,'eggs/BB',eggFrames.map(([name,x,y,width,height,colour])=>[name,x,y,width,height,colour+1]));
  eggs.push({code:'BB',name:'Birch',tray:1,slot:2});
 }
 const hatching=addAuthoredHatching(add,record,ageModels);
 const bytes=Buffer.concat(parts),packet=record(bytes),file=packet.sha256+'.bin';
 return {manifest:{format:ODDBALLZ_BUNDLE_FORMAT,playpens:[],eggs,
  ...hatching,files,packets:{start:{...packet,file}}},blobs:new Map([[file,bytes]])};
}

