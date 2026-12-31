// Oddballz art as the original program reads it (ODDBALLZ.WAD, 16-bit; addresses are Ghidra selector:offset): its
// palette, its colour look-up, filmstrip frames and bitmap backgrounds. Pictures here are 8-bit: a frame is
// {left, top, right, bottom, width, height, stride, pixels}, its rows bottom-up and stride bytes apart, as FLM holds them.
const text=bytes=>{let out='';for(const byte of bytes)out+=String.fromCharCode(byte);return out;};
const refuse=message=>{throw Error(message);};
// The palette (XPLAT\WDRAW.CPP 1010:098d): the text resource PAL (type OUT, "\art\pal.out") is read line by line; three
// lines are skipped and each of the next 256 gives red, green and blue by sscanf(line + 3, "%x%x%x"). Entries 8, 9, 246
// and 247 are then taken from the system palette, entry 0 is black and entry 255 white. The system's four are those
// of the standard 256-colour display (ODDBALLZ_SYSTEM_COLOURS); the entries a deeper display takes from the
// player's Windows colours (GetSysColor) are not applied. Answers 256 x (red, green, blue).
export const ODDBALLZ_SYSTEM_COLOURS=Object.freeze({8:0xc0dcc0,9:0xa6caf0,246:0xfffbf0,247:0xa0a0a4});
export function readOddballzPalette(bytes){
 const lines=text(bytes).replace(/\r/g,'').split('\n'),rgb=new Uint8Array(768);
 for(let i=0;i<256;i++){
  const match=/^\s*([0-9a-f]+)\s+([0-9a-f]+)\s+([0-9a-f]+)/i.exec((lines[i+3]??'').slice(3));if(!match)refuse(`The Oddballz palette has no colour ${i}.`);
  for(let c=0;c<3;c++)rgb[i*3+c]=parseInt(match[c+1],16)&255;
 }
 return fixed(rgb);
}
// The six entries 1010:098d sets after it has read the 256: the system's four, black and white.
function fixed(rgb){
 for(const [index,colour] of Object.entries(ODDBALLZ_SYSTEM_COLOURS))rgb.set([colour>>16,colour>>8&255,colour&255],index*3);
 rgb.fill(0,0,3);rgb.fill(255,765);
 return rgb;
}
// A player's palette as the colours the playpen is shown in (port addition; Local Files > Palettes,
// local-files-runtime.js): the 256 entries of a bitmap's colour table (blue, green, red, 0 each), with the same six
// entries set as for the game's own. Only the colours shown change: the look-up and every index stay the game's.
export function oddballzShownPalette(table){
 if(!(table instanceof Uint8Array)||table.length!==1024)refuse('A shown palette needs a 256-colour table.');
 const rgb=new Uint8Array(768);
 for(let i=0;i<256;i++){rgb[i*3]=table[i*4+2];rgb[i*3+1]=table[i*4+1];rgb[i*3+2]=table[i*4];}
 return fixed(rgb);
}
// The colour look-up (XPLAT\XDRAW.CPP 1040:12cb). lookup: for each colour of 4 bits a channel (key: blue's high bits,
// green's, red's) the nearest of entries 1..254 to its nibbles repeated, by squared distance, the lowest entry on a
// tie; then entries 0..9 and 238..247, in that order, each claim their own colour's key. canon[i] is the entry drawn
// for entry i's colour. index (1040:0043) turns an index as the shared code names it into the index drawn: 255 is
// 244 (black), 0 is 245 (white), 8 is 7, 9 is 248, then canon.
const CLAIMED=[0,1,2,3,4,5,6,7,8,9,238,239,240,241,242,243,244,245,246,247];
// 1030:9c8b rounds the capture RECT's right edge before filling the working DIB.
export function createOddballzBallzCaptureSurface(width,height,background){
 width=Math.ceil(width/4)*4;
 return {width,height,pixels:new Uint8Array(width*height).fill(background)};
}
export const oddballzColourKey=(red,green,blue)=>(blue&0xf0)<<4|green&0xf0|(red&0xf0)>>4;
export function oddballzColourLookup(rgb){
 const lookup=new Uint8Array(4096),key=i=>oddballzColourKey(rgb[i*3],rgb[i*3+1],rgb[i*3+2]);
 for(let u=0;u<4096;u++){
  const red=(u&15)*17,green=(u>>4&15)*17,blue=(u>>8&15)*17;let best=0x30000,entry=0;
  for(let i=1;i<255;i++){const r=rgb[i*3]-red,g=rgb[i*3+1]-green,b=rgb[i*3+2]-blue,distance=r*r+g*g+b*b;if(distance<best){best=distance;entry=i;}}
  lookup[u]=entry;
 }
 for(const entry of CLAIMED)lookup[key(entry)]=entry;
 const canon=Uint8Array.from({length:256},(_,i)=>lookup[key(i)]);
 return{lookup,canon,index:i=>canon[i===255?244:i===0?245:i===8?7:i===9?248:i]};
}
// A filmstrip's frame table (FLH, version 101, as server/petz/legacy_filmstrip.py reads it): 12 bytes, then 40 per frame:
// its rectangle (four signed words, in the filmstrip's shared coordinates), 8 bytes not used here, a 16-byte name
// (the first frame of a sequence has one), flags and the offset of its rows in the FLM.
export function encodeOddballzFrameTable(doc){
 if(!doc||doc.format!=='reframed-flh-v1'||doc.version!==101||!Array.isArray(doc.frames)||!doc.frames.length)refuse('Not a reframed-flh-v1 filmstrip frame table.');
 const count=doc.frames.length,out=new Uint8Array(12+40*count),view=new DataView(out.buffer),hw=Array.isArray(doc.headerWords)?doc.headerWords:[0,0,0];
 view.setUint32(0,101,true);view.setUint16(4,count,true);
 view.setUint16(6,hw[0]??0,true);view.setUint16(8,hw[1]??0,true);view.setUint16(10,hw[2]??0,true);
 doc.frames.forEach((f,i)=>{
  const at=12+40*i,[left,top,right,bottom]=f.bounds;
  if(right<left||bottom<top)refuse(`Filmstrip frame ${i} has a negative size.`);
  view.setInt16(at,left,true);view.setInt16(at+2,top,true);view.setInt16(at+4,right,true);view.setInt16(at+6,bottom,true);
  if(Array.isArray(f.origin))for(let k=0;k<4;k++)view.setInt16(at+8+2*k,f.origin[k]??0,true);
  const name=String(f.name??'');for(let k=0;k<Math.min(16,name.length);k++)out[at+16+k]=name.charCodeAt(k)&255;
  view.setUint32(at+32,f.flags??0,true);view.setUint32(at+36,f.offset,true);
 });
 return out;
}
export function readOddballzFrameTable(bytes){
 if(bytes.length>0&&bytes[0]===0x7b){
  let doc;try{doc=JSON.parse(new TextDecoder().decode(bytes));}catch{doc=null;}
  if(!doc||doc.format!=='reframed-flh-v1'||doc.version!==101||!Array.isArray(doc.frames)||!doc.frames.length)refuse('Not a version 101 filmstrip frame table.');
  return doc.frames.map((f,i)=>{
   const [left,top,right,bottom]=Array.isArray(f.bounds)?f.bounds:[0,-1,0,0];
   if(right<left||bottom<top)refuse(`Filmstrip frame ${i} has a negative size.`);
   return{index:i,name:String(f.name??''),left,top,right,bottom,width:right-left,height:bottom-top,stride:right-left+3&~3,flags:(f.flags??0)>>>0,offset:f.offset>>>0};
  });
 }
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length<12||view.getUint32(0,true)!==101)refuse('Not a version 101 filmstrip frame table.');
 const count=view.getUint16(4,true);if(!count||bytes.length!==12+40*count)refuse('The filmstrip frame table has another length than its frame count.');
 return Array.from({length:count},(_,i)=>{
  const at=12+40*i,left=view.getInt16(at,true),top=view.getInt16(at+2,true),right=view.getInt16(at+4,true),bottom=view.getInt16(at+6,true);
  if(right<left||bottom<top)refuse(`Filmstrip frame ${i} has a negative size.`);
  const name=text(bytes.subarray(at+16,at+32)).split('\0')[0];
  return{index:i,name,left,top,right,bottom,width:right-left,height:bottom-top,stride:right-left+3&~3,flags:view.getUint32(at+32,true),offset:view.getUint32(at+36,true)};
 });
}
// The FLM bytes of a filmstrip from its sheet, the 8-bit bitmap the asset tree keeps it as (tools/petz/assets/kinds/
// filmstrips.py frames(), the exact inverse of its sheet()): the distinct frames, in the order of their offsets, are
// stacked from the sheet's top, each band as wide as its frame's padded rows.
export function oddballzSheetFrames(table,bmp){
 const view=new DataView(bmp.buffer,bmp.byteOffset,bmp.byteLength),blocks=new Map();
 for(const frame of table)if(frame.width&&frame.height&&!blocks.has(frame.offset))blocks.set(frame.offset,frame);
 const order=[...blocks.keys()].sort((a,b)=>a-b).map(offset=>blocks.get(offset));let size=0;
 for(const frame of order){if(frame.offset!==size)refuse('The filmstrip frames have gaps or overlap.');size+=frame.stride*frame.height;}
 if(!order.length)refuse('The filmstrip has no frame with pixels.');
 const width=Math.max(...order.map(frame=>frame.stride)),height=order.reduce((sum,frame)=>sum+frame.height,0);
 if(bmp.length<54||bmp[0]!==0x42||bmp[1]!==0x4d||view.getUint32(14,true)!==40||view.getInt32(18,true)!==width||view.getInt32(22,true)!==height||view.getUint16(28,true)!==8||view.getUint32(30,true)!==0)refuse('The sheet is not the uncompressed 8-bit bitmap its frame table needs.');
 const data=view.getUint32(10,true);if(bmp.length<data+width*height)refuse('The sheet is cut short.');
 // The sheet's rows run bottom-up, so the last band comes first in the file; inside a band the rows are the FLM's.
 const out=new Uint8Array(size);
 let source=data;
 for(let i=order.length-1;i>=0;i--){
  const frame=order[i],end=source+frame.height*width;
  if(frame.stride===width){
   out.set(bmp.subarray(source,end),frame.offset);
  }else{
   let target=frame.offset;
   for(let line=source;line<end;line+=width){
    out.set(bmp.subarray(line,line+frame.stride),target);
    target+=frame.stride;
   }
  }
  source=end;
 }
 return out;
}
// The size of a filmstrip's sheet by its frame table: as wide as the widest padded frame, as high as the distinct
// frames together (oddballzSheetFrames).
export function oddballzSheetSize(table){
 const seen=new Set();let width=0,height=0;
 for(const frame of table)if(frame.width&&frame.height&&!seen.has(frame.offset)){seen.add(frame.offset);width=Math.max(width,frame.stride);height+=frame.height;}
 return{width,height};
}
// A player's picture for a filmstrip (port addition; Local Files > Skinz and Toyz, local-files-runtime.js) as that
// filmstrip's FLM bytes: an uncompressed 8-bit bitmap with 256 colours, of the size of the filmstrip's own sheet, its
// frames where the sheet has them. The frame table stays the game's. A pixel keeps its index when the bitmap's own
// colour for it is the palette's; otherwise it becomes the look-up's entry for the bitmap's colour, as the program
// maps a playpen background (readOddballzBitmapFrame). So the game's own sheet, saved with the game's colours as its
// colour table (oddballzSheetWithColours), gives the game's own FLM bytes.
export function oddballzPlayerSheetFrames(table,bmp,rgb,colours){
 const view=new DataView(bmp.buffer,bmp.byteOffset,bmp.byteLength),{width,height}=oddballzSheetSize(table);
 if(bmp.length<54+1024||bmp[0]!==0x42||bmp[1]!==0x4d||view.getUint32(14,true)!==40||view.getUint16(26,true)!==1||view.getUint16(28,true)!==8||view.getUint32(30,true)!==0||view.getUint32(46,true)%256)refuse('The picture is not an uncompressed 8-bit bitmap with 256 colours.');
 if(view.getInt32(18,true)!==width||view.getInt32(22,true)!==height)refuse(`The picture is not ${width} by ${height}, the size of the filmstrip's sheet.`);
 const data=view.getUint32(10,true);if(data<54+1024||bmp.length<data+width*height)refuse('The picture is cut short.');
 const remap=new Uint8Array(256);
 for(let i=0;i<256;i++){
  const blue=bmp[54+i*4],green=bmp[55+i*4],red=bmp[56+i*4];
  remap[i]=red===rgb[i*3]&&green===rgb[i*3+1]&&blue===rgb[i*3+2]?i:colours.lookup[oddballzColourKey(red,green,blue)];
 }
 const mapped=bmp.slice(0,data+width*height);
 for(let i=data;i<mapped.length;i++)mapped[i]=remap[mapped[i]];
 return oddballzSheetFrames(table,mapped);
}
// A filmstrip's sheet with the colours given (256 x red, green, blue) as its colour table: the file a player starts
// a picture of their own from. The pixels are the sheet's.
export function oddballzSheetWithColours(sheet,rgb){
 const view=new DataView(sheet.buffer,sheet.byteOffset,sheet.byteLength);
 if(sheet.length<54+1024||sheet[0]!==0x42||sheet[1]!==0x4d||view.getUint32(14,true)!==40||view.getUint16(28,true)!==8||view.getUint32(10,true)<54+1024)refuse('The sheet is not an 8-bit bitmap with 256 colours.');
 const out=sheet.slice();
 for(let i=0;i<256;i++)out.set([rgb[i*3+2],rgb[i*3+1],rgb[i*3],0],54+i*4);
 return out;
}
// A filmstrip: its frames with their pixels (views into the FLM), by number and by sequence name.
export function readOddballzFilmstrip(flh,flm){
 return filmstripFromTable(readOddballzFrameTable(flh),flm);
}
export async function readOddballzSheetFilmstrip(flh,sheet,verifyFrames){
 const table=readOddballzFrameTable(flh),flm=oddballzSheetFrames(table,sheet);
 await verifyFrames(flm);
 return filmstripFromTable(table,flm);
}
function filmstripFromTable(table,flm){
 const frames=table.map(frame=>{if(frame.offset+frame.stride*frame.height>flm.length)refuse(`Filmstrip frame ${frame.index} lies outside its pixels.`);return{...frame,pixels:flm.subarray(frame.offset,frame.offset+frame.stride*frame.height)};});
 // The original +0x94 (1048:0c99) returns the first match, including the first unnamed frame.
 const firstByName=new Map();
 for(const frame of frames)if(!firstByName.has(frame.name))firstByName.set(frame.name,frame.index);
 return{frames,named:name=>frames[firstByName.get(name)]??refuse(`The filmstrip has no frame ${name}.`)};
}
// A playpen background from its bitmap file, as the one-frame filmstrip the program makes of it (XPLAT\XFLMSTRP.CPP
// 1048:23b4 with 1048:3075). 8-bit bitmaps only. A pixel keeps its index when it is not 0 or 255 and the bitmap's own
// colour for it is the palette's; otherwise it becomes the look-up's entry for the bitmap's colour. Row padding is
// filled with the transparent index (colours.index(transparent); the background loader passes 250), and the frame is
// cropped to what is left when whole bottom and top rows, then left and right columns, of that index are taken off.
export function readOddballzBitmapFrame(bmp,rgb,colours,transparent=250){
 const view=new DataView(bmp.buffer,bmp.byteOffset,bmp.byteLength);
 if(bmp.length<54||bmp[0]!==0x42||bmp[1]!==0x4d||view.getUint32(14,true)!==40)refuse('Not a Windows bitmap file.');
 const width=view.getInt32(18,true),height=view.getInt32(22,true),table=14+40,data=view.getUint32(10,true),stride=width+3&~3;
 if(view.getUint16(26,true)!==1||view.getUint16(28,true)!==8||view.getUint32(30,true)!==0)refuse('A playpen background must be an uncompressed 8-bit bitmap.');
 if(width<1||height<1||width>4096||height>4096||data<table||bmp.length<data+stride*height)refuse('The playpen background bitmap is damaged.');
 const clear=colours.index(transparent),mapped=new Uint8Array(stride*height);
 const remap=new Int16Array(256).fill(-1);
 if(width!==stride)mapped.fill(clear);
 for(let row=0;row<mapped.length;row+=stride){
  const end=row+width;
  for(let i=row;i<end;i++){
   const index=bmp[data+i];
   let colour=remap[index];
   if(colour===-1){
    const at=table+index*4,blue=bmp[at],green=bmp[at+1],red=bmp[at+2];
    const keep=index!==0&&index!==255&&red===rgb[index*3]&&green===rgb[index*3+1]&&blue===rgb[index*3+2];
    colour=keep?index:colours.lookup[oddballzColourKey(red,green,blue)];
    remap[index]=colour;
   }
   mapped[i]=colour;
  }
 }
 let lead=0;while(lead<mapped.length&&mapped[lead]===clear)lead++;
 if(lead===mapped.length)return{left:0,top:0,right:0,bottom:0,width:0,height:0,stride:0,pixels:new Uint8Array(0)};
 let trail=0;while(mapped[mapped.length-1-trail]===clear)trail++;
 // Rows are bottom-up: the leading bytes are the picture's bottom rows.
 const bottom=height-Math.trunc(lead/stride),top=Math.trunc(trail/stride),column=x=>{for(let y=top;y<bottom;y++)if(mapped[(height-1-y)*stride+x]!==clear)return true;return false;};
 let left=0;while(!column(left))left++;let right=stride;while(!column(right-1))right--;
 const out={left,top,right,bottom,width:right-left,height:bottom-top,stride:right-left+3&~3};
 // Full-height rows starting at zero already have clear padding and bottom-up order.
 if(left===0&&top===0&&bottom===height&&out.stride===stride){out.pixels=mapped;return out;}
 out.pixels=new Uint8Array(out.stride*out.height).fill(clear);
 for(let y=0;y<out.height;y++)out.pixels.set(mapped.subarray((height-bottom+y)*stride+left,(height-bottom+y)*stride+right),y*out.stride);
 return out;
}
