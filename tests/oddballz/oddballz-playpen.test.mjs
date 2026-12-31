// The Oddballz playpen (web/oddballz/art.js, playpen.js, bundle.js): the palette and colour look-up, the filmstrip and
// bitmap readers, the stage's drawing and the bundle loader. The first tests make their own inputs and need nothing.
// The last ones need the asset tree (resources/oddballz/) and the project's Python (to write the bundle from it): they
// are skipped, with the reason, without them.
import test from 'node:test';
import {authoredPlaypenBundle,sheetOf} from './oddballz-authored-playpen-bundle.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ODDBALLZ_SYSTEM_COLOURS,readOddballzPalette,oddballzColourKey,oddballzColourLookup,readOddballzFrameTable,oddballzSheetFrames,readOddballzFilmstrip,readOddballzBitmapFrame} from '../../web/oddballz/art.js';
import {ODDBALLZ_MIN_STAGE,ODDBALLZ_ZOOM_STAGE,ODDBALLZ_SHELF_STRIP,ODDBALLZ_SHELF_TOYS,oddballzStageLayout,createOddballzSurface,drawOddballzFrame,oddballzPattern,drawOddballzBackground,oddballzShelfPlace,oddballzShelfKeptInside,drawOddballzShelf,drawOddballzPlaypen,createOddballzPlaypen,oddballzSurfaceRgba} from '../../web/oddballz/playpen.js';
import {ODDBALLZ_BUNDLE_FORMAT,ODDBALLZ_BUNDLE_ROUTE,checkOddballzManifest,openOddballzBundle,namedResource,loadOddballzPlaypen,loadOddballzCursors} from '../../web/oddballz/bundle.js';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';
import {createBrowserPictureKeeper} from '../../web/shared/browser-picture-keep.js';
import {loadOddballzShelfWaves,bindOddballzShelfWaves} from '../../web/oddballz/shelf-sound.js';

const root=fileURLToPath(new URL('../..',import.meta.url)),sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const ascii=text=>Uint8Array.from(text,c=>c.charCodeAt(0));
// A palette text as the game's: a comment, the resource line, the header quad, 256 colours, END.
const paletteText=colour=>ascii(['// Test Palette','1 PAL BEGIN',"  '00 03 00 00'",...Array.from({length:256},(_,i)=>"  '"+colour(i).map(v=>v.toString(16).toUpperCase().padStart(2,'0')).join(' ')+" 00'"),'END;',''].join('\r\n'));
// A varied palette with repeated colours: entries 20..39 repeat 40..59, and 244 and 245 are black and white.
const varied=i=>i===244?[0,0,0]:i===245?[255,255,255]:i>=20&&i<40?varied(i+20):[(i*37)&255,(i*91+13)&255,(i*53+7)&255];

test('the palette is the text\'s 256 colours after three lines, with four system entries, black first and white last',()=>{
 const rgb=readOddballzPalette(paletteText(varied)),at=i=>[...rgb.subarray(i*3,i*3+3)];
 assert.equal(rgb.length,768);
 for(const i of [1,2,7,10,11,100,200,244,245,248,254])assert.deepEqual(at(i),varied(i),'entry '+i);
 assert.deepEqual([at(0),at(255)],[[0,0,0],[255,255,255]]);
 assert.deepEqual([at(8),at(9),at(246),at(247)],[[0xc0,0xdc,0xc0],[0xa6,0xca,0xf0],[0xff,0xfb,0xf0],[0xa0,0xa0,0xa4]]);
 assert.deepEqual(Object.keys(ODDBALLZ_SYSTEM_COLOURS),['8','9','246','247']);
 // sscanf("%x%x%x") from the line's fourth character: any spacing, either case, a longer number's low byte.
 const odd=paletteText(varied),loose=ascii(new TextDecoder().decode(odd).replace("  '25 68 3C 00'","  '25   68\t13c'"));assert.notDeepEqual(loose,odd);
 assert.deepEqual([...readOddballzPalette(loose).subarray(3,6)],[0x25,0x68,0x3c]);
 // LF alone ends a line as well; a text that ends early is refused.
 assert.deepEqual(readOddballzPalette(ascii(new TextDecoder().decode(odd).replace(/\r/g,''))),rgb);
 assert.throws(()=>readOddballzPalette(odd.subarray(0,odd.length-40)),/no colour 25[45]/);
});

test('the colour look-up: nearest of entries 1 to 254, the lowest on a tie, then the claimed entries; the index mapping',()=>{
 const rgb=readOddballzPalette(paletteText(varied)),{lookup,canon,index}=oddballzColourLookup(rgb),colour=i=>[rgb[i*3],rgb[i*3+1],rgb[i*3+2]],key=i=>oddballzColourKey(...colour(i));
 assert.equal(oddballzColourKey(0x12,0x34,0x56),0x531);
 // Written again here, plainly, from the original's loop (1040:12cb).
 const expected=new Uint8Array(4096);
 for(let u=0;u<4096;u++){let best=Infinity,entry=-1;for(let i=1;i<=254;i++){const [r,g,b]=colour(i),d=(r-(u&15)*17)**2+(g-(u>>4&15)*17)**2+(b-(u>>8)*17)**2;if(d<best){best=d;entry=i;}}expected[u]=entry;}
 for(const entry of [0,1,2,3,4,5,6,7,8,9,238,239,240,241,242,243,244,245,246,247])expected[key(entry)]=entry;
 assert.deepEqual(lookup,expected);
 for(let i=0;i<256;i++)assert.equal(canon[i],expected[key(i)]);
 // Black and white are entries 244 and 245 for the shared code's 255 and 0; 8 and 9 are 7 and 248.
 assert.deepEqual([index(255),index(0),index(8),index(9),index(100)],[canon[244],canon[245],canon[7],canon[248],canon[100]]);
 assert.equal(canon[244],244);
 // Entry 246 (the system's cream) shares white's key and is claimed after 245.
 assert.equal(key(246),key(245));assert.equal(canon[245],246);
 // A repeated colour is drawn as its first entry.
 assert.equal(canon[45],25);assert.equal(canon[25],25);
});

// A frame table and FLM of three frames: two sizes, the third sharing the first's rows.
function filmstripBytes(){
 const frames=[{rect:[10,20,15,23],name:'OneA',flags:6,offset:0,rows:[[1,2,3,4,5],[6,7,8,9,10],[11,12,13,14,15]]},{rect:[0,0,2,2],name:'',flags:0,offset:24,rows:[[21,22],[23,24]]},{rect:[30,40,35,43],name:'TwoA',flags:2,offset:0,rows:null}];
 const flh=new Uint8Array(12+40*frames.length),view=new DataView(flh.buffer);view.setUint32(0,101,true);view.setUint16(4,frames.length,true);view.setUint16(6,5,true);view.setUint16(8,3,true);
 frames.forEach((f,i)=>{const at=12+40*i;f.rect.forEach((v,k)=>view.setInt16(at+k*2,v,true));flh.set(ascii(f.name),at+16);view.setUint32(at+32,f.flags,true);view.setUint32(at+36,f.offset,true);});
 // FLM: rows bottom-up, padded to four bytes with the stray bytes an FLM may hold (here 99).
 const flm=new Uint8Array(24+8);[[...frames[0].rows].reverse(),[...frames[1].rows].reverse()].forEach((rows,k)=>rows.forEach((row,r)=>{const stride=k?4:8,at=(k?24:0)+r*stride;flm.fill(99,at,at+stride);flm.set(row,at);}));
 return{flh,flm,frames};
}
test('full-width filmstrip bands copy in one span while narrow rows omit sheet padding',()=>{
 const {flh,flm}=filmstripBytes(),sheet=sheetOf([[8,3],[4,2]],flm);
 const spans=[];
 sheet.subarray=function(start,end){
  spans.push(end-start);
  return Uint8Array.prototype.subarray.call(this,start,end);
 };
 const restored=oddballzSheetFrames(readOddballzFrameTable(flh),sheet);
 sheet.fill(0);
 assert.deepEqual(restored,flm);
 assert.deepEqual(spans,[4,4,24]);
});

test('a filmstrip: its frame table, its FLM cut back out of the sheet, frames by name',()=>{
 const {flh,flm}=filmstripBytes(),table=readOddballzFrameTable(flh);
 assert.deepEqual(table.map(f=>[f.name,f.left,f.top,f.right,f.bottom,f.width,f.height,f.stride,f.flags,f.offset]),[['OneA',10,20,15,23,5,3,8,6,0],['',0,0,2,2,2,2,4,0,24],['TwoA',30,40,35,43,5,3,8,2,0]]);
 const sheet=sheetOf([[8,3],[4,2]],flm);
 assert.deepEqual(oddballzSheetFrames(table,sheet),flm);
 const strip=readOddballzFilmstrip(flh,flm);
 assert.equal(strip.named('TwoA').index,2);assert.equal(strip.named('OneA').pixels.length,24);assert.equal(strip.frames[2].pixels.byteOffset,strip.frames[0].pixels.byteOffset,'frames may share their rows');
 assert.throws(()=>strip.named('Nope'),/no frame Nope/);
 const duplicate=flh.slice();duplicate.set(ascii('OneA'),12+2*40+16);
 const repeated=readOddballzFilmstrip(duplicate,flm);
 assert.equal(repeated.named('OneA'),repeated.frames[0]);assert.equal(repeated.named(''),repeated.frames[1]);
 // Refused: another version, a table of another length, a sheet of another size or depth, frames outside the FLM.
 const other=flh.slice();other[0]=102;assert.throws(()=>readOddballzFrameTable(other),/version 101/);
 assert.throws(()=>readOddballzFrameTable(flh.subarray(0,flh.length-1)),/another length/);
 assert.throws(()=>oddballzSheetFrames(table,sheetOf([[8,3],[4,3]],new Uint8Array(36))),/not the uncompressed 8-bit bitmap/);
 const deep=sheet.slice();deep[28]=24;assert.throws(()=>oddballzSheetFrames(table,deep),/not the uncompressed 8-bit bitmap/);
 assert.throws(()=>oddballzSheetFrames(table,sheet.subarray(0,sheet.length-1)),/cut short/);
 assert.throws(()=>readOddballzFilmstrip(flh,flm.subarray(0,20)),/outside its pixels/);
});

test('stock Shelf and Walret sheet bands restore the original filmstrip hashes',{skip:!fs.existsSync(path.join(root,'resources/oddballz/index.json'))&&'requires the Oddballz asset tree'},async()=>{
 const pictures=await openStockOddballzPictures();
 // filmstrip() compares the reconstructed FLM with its original module digest.
 for(const [module,name] of [['common/base','SHLF'],['eggs/WALRET/odd','WA']]){
  const strip=pictures.filmstrip(module,name);
  assert.ok(strip.frames.some(frame=>frame.width&&frame.height));
 }
});

// An 8-bit bitmap file: rows top-down here, written bottom-up; table gives each index's colour as [red, green, blue].
function bitmapBytes(rows,table){
 const width=rows[0].length,height=rows.length,stride=width+3&~3,bmp=new Uint8Array(1078+stride*height),view=new DataView(bmp.buffer);
 bmp.set([0x42,0x4d]);view.setUint32(2,bmp.length,true);view.setUint32(10,1078,true);view.setUint32(14,40,true);view.setInt32(18,width,true);view.setInt32(22,height,true);view.setUint16(26,1,true);view.setUint16(28,8,true);
 for(let i=0;i<256;i++){const [r,g,b]=table(i);bmp.set([b,g,r,0],54+i*4);}
 rows.forEach((row,y)=>bmp.set(row,1078+(height-1-y)*stride));
 return bmp;
}
const topDown=frame=>Array.from({length:frame.height},(_,y)=>[...frame.pixels.subarray((frame.height-1-y)*frame.stride,(frame.height-1-y)*frame.stride+frame.width)]);

test('a bitmap background: an index is kept only where the bitmap\'s colour is the palette\'s, else looked up; padding and cropping',()=>{
 const rgb=readOddballzPalette(paletteText(varied)),colours=oddballzColourLookup(rgb),game=i=>[rgb[i*3],rgb[i*3+1],rgb[i*3+2]],clear=colours.index(250);
 // The bitmap's table is the palette's, but entry 60 is another colour (the palette's 70) and 61 is pure red.
 const table=i=>i===60?game(70):i===61?[255,0,0]:game(i),near=(r,g,b)=>colours.lookup[oddballzColourKey(r,g,b)];
 const rows=[[30,60,61,90,91],[0,255,100,101,102],[103,104,105,106,107]],frame=readOddballzBitmapFrame(bitmapBytes(rows,table),rgb,colours);
 assert.deepEqual([frame.left,frame.top,frame.right,frame.bottom,frame.width,frame.height,frame.stride],[0,0,5,3,5,3,8]);
 assert.deepEqual(topDown(frame),[[30,near(...game(70)),near(255,0,0),90,91],[near(0,0,0),near(255,255,255),100,101,102],[103,104,105,106,107]]);
 // 0 and 255 are always looked up, even with the palette's own colour: black is the claimed 244, white the claimed 246.
 assert.deepEqual([near(0,0,0),near(255,255,255)],[244,246]);
 // The padding is the transparent index.
 for(let y=0;y<3;y++)assert.deepEqual([...frame.pixels.subarray(y*8+5,y*8+8)],[clear,clear,clear]);
 // Whole rows and columns of the transparent index around the picture are cut off; inside it they stay.
 const c=canonOf(colours,250),bordered=[[c,c,c,c,c,c],[c,c,c,c,c,c],[c,30,c,90,c,c],[c,c,c,c,c,c],[c,100,c,101,c,c],[c,c,c,c,c,c]];
 const cut=readOddballzBitmapFrame(bitmapBytes(bordered,game),rgb,colours);
 assert.deepEqual([cut.left,cut.top,cut.right,cut.bottom,cut.width,cut.height,cut.stride],[1,2,4,5,3,3,4]);
 assert.deepEqual(topDown(cut),[[30,c,90],[c,c,c],[100,c,101]]);
 const empty=readOddballzBitmapFrame(bitmapBytes([[c,c],[c,c]],game),rgb,colours);assert.deepEqual([empty.width,empty.height],[0,0]);
 // Refused: another depth, compression, a file cut short, not a bitmap.
 const good=bitmapBytes(rows,table),bad=change=>{const copy=good.slice();change(copy,new DataView(copy.buffer));return copy;};
 assert.throws(()=>readOddballzBitmapFrame(bad((b,v)=>v.setUint16(28,24,true)),rgb,colours),/8-bit/);
 assert.throws(()=>readOddballzBitmapFrame(bad((b,v)=>v.setUint32(30,1,true)),rgb,colours),/8-bit/);
 assert.throws(()=>readOddballzBitmapFrame(good.subarray(0,good.length-1),rgb,colours),/damaged/);
 assert.throws(()=>readOddballzBitmapFrame(bad(b=>{b[0]=0;}),rgb,colours),/Not a Windows bitmap/);
});
function canonOf(colours,index){return colours.index(index);}

test('bitmap crops sharing the source stride keep private bottom-up rows and clear padding',()=>{
 const rgb=readOddballzPalette(paletteText(varied)),colours=oddballzColourLookup(rgb),c=colours.index(250);
 const table=i=>rgb.subarray(3*i,3*i+3);
 const rows=[[30,31,32,33,34,c,c],[35,36,37,38,39,c,c]];
 const bmp=bitmapBytes(rows,table),frame=readOddballzBitmapFrame(bmp,rgb,colours);
 assert.deepEqual([frame.left,frame.top,frame.right,frame.bottom,frame.stride],[0,0,5,2,8]);
 bmp.fill(0,1078);
 assert.deepEqual([...frame.pixels],[35,36,37,38,39,c,c,c,30,31,32,33,34,c,c,c]);
 const shifted=readOddballzBitmapFrame(bitmapBytes(rows.map(row=>[c,...row]),table),rgb,colours);
 assert.deepEqual([shifted.left,shifted.right,shifted.stride],[1,6,8]);
 assert.deepEqual(shifted.pixels,frame.pixels);
});

test('a background resolves each changed palette entry once across rows',()=>{
 const rgb=readOddballzPalette(paletteText(varied)),colours=oddballzColourLookup(rgb);
 const colourAt=i=>Array.from(rgb.subarray(i*3,i*3+3));
 const table=i=>colourAt(i===60?70:i===61?80:i);
 const rows=[[60,61,60,90],[90,60,61,60],[61,90,61,60]];
 const expected=rows.map(row=>row.map(i=>i===90?90:colours.lookup[oddballzColourKey(...table(i))]));
 let lookups=0;
 const frame=readOddballzBitmapFrame(bitmapBytes(rows,table),rgb,{
  index:colours.index,get lookup(){lookups++;return colours.lookup;}
 });
 assert.deepEqual(topDown(frame),expected);
 assert.equal(lookups,2);
});

test('stock PLAIN background resolves repeated palette indices once',{skip:!fs.existsSync(path.join(root,'resources/oddballz/index.json'))&&'requires the Oddballz asset tree'},async()=>{
 const pictures=await openStockOddballzPictures(),bmp=pictures.bitmap('art/playpenz/PLAIN.BMP');
 const rgb=readOddballzPalette(fs.readFileSync(path.join(root,'resources/oddballz/common/base/text/PAL.out')));
 const colours=oddballzColourLookup(rgb),view=new DataView(bmp.buffer,bmp.byteOffset,bmp.byteLength);
 const indices=bmp.subarray(view.getUint32(10,true),view.getUint32(10,true)+1024);
 const expected=Uint8Array.from(indices,index=>{
  const at=54+index*4;
  return colours.lookup[oddballzColourKey(bmp[at+2],bmp[at+1],bmp[at])];
 });
 let lookups=0;
 const frame=readOddballzBitmapFrame(bmp,rgb,{index:colours.index,get lookup(){lookups++;return colours.lookup;}});
 assert.deepEqual([frame.width,frame.height,frame.stride],[32,32,32]);
 assert.deepEqual(frame.pixels,expected);
 assert.equal(lookups,new Set(indices).size);
});

// A frame from rows written top-down.
const frameOf=(rows,left=0,top=0)=>{const width=rows[0].length,height=rows.length,stride=width+3&~3,pixels=new Uint8Array(stride*height).fill(77);rows.forEach((row,y)=>pixels.set(row,(height-1-y)*stride));return{left,top,right:left+width,bottom:top+height,width,height,stride,pixels};};
const grid=surface=>Array.from({length:surface.height},(_,y)=>[...surface.pixels.subarray(y*surface.width,(y+1)*surface.width)]);

test('filmstrip frames outside either horizontal edge skip bottom-up row setup',()=>{
 const surface=createOddballzSurface(16,40);
 let rowAddressReads=0;
 const frame={width:8,height:40,get stride(){rowAddressReads++;return 8;},pixels:new Uint8Array(320).fill(5)};
 drawOddballzFrame(surface,frame,-8,0);
 drawOddballzFrame(surface,frame,16,0);
 assert.equal(rowAddressReads,0);
 assert.ok(surface.pixels.every(index=>index===0));
 drawOddballzFrame(surface,frame,-7,0);
 for(let y=0;y<40;y++){
  assert.equal(surface.pixels[y*16],5);
  assert.equal(surface.pixels[y*16+1],0);
 }
});

test('drawing a frame: top left at the place, rows the right way up, clipped, the transparent index skipped',()=>{
 const surface=createOddballzSurface(5,4);surface.pixels.fill(9);
 drawOddballzFrame(surface,frameOf([[1,2,3],[4,5,6]]),1,1);
 assert.deepEqual(grid(surface),[[9,9,9,9,9],[9,1,2,3,9],[9,4,5,6,9],[9,9,9,9,9]]);
 drawOddballzFrame(surface,frameOf([[7,5,7],[5,8,5]]),3,2,5);
 assert.deepEqual(grid(surface),[[9,9,9,9,9],[9,1,2,3,9],[9,4,5,7,9],[9,9,9,9,8]]);
 drawOddballzFrame(surface,frameOf([[1,1],[1,2]]),-1,-1);assert.equal(surface.pixels[0],2);
 drawOddballzFrame(surface,frameOf([[3]]),9,9);drawOddballzFrame(surface,frameOf([[3]]),-5,0);
 assert.deepEqual(grid(surface)[0],[2,9,9,9,9]);
});

test('wide filmstrip rows preserve transparent bytes, clipped tails and subsequent edits to the same frame',()=>{
 for(const clear of [0,1,127,253,255])for(const x of [-3,0,5]){
  const width=79,height=5,stride=83,pixels=new Uint8Array(2+height*stride).subarray(2);
  const frame={width,height,stride,pixels},surface={width:83,height:4,pixels:new Uint8Array(1+83*4).subarray(1)};
  const expected=surface.pixels.slice();surface.pixels.fill(177);expected.fill(177);
  for(let i=0;i<pixels.length;i++)pixels[i]=i%16<4?clear:i%16<8?(clear^1):(i%4===i%3?clear:i&255);
  for(let pass=0;pass<2;pass++){
   if(pass)pixels.set([clear,clear^1,clear,clear^255],stride+11);
   for(let y=0;y<4;y++)for(let sx=0;sx<surface.width;sx++){
    const fx=sx-x;if(fx<0||fx>=width)continue;
    const ink=pixels[(height-2-y)*stride+fx];if(ink!==clear)expected[y*surface.width+sx]=ink;
   }
   drawOddballzFrame(surface,frame,x,-1,clear);assert.deepEqual(surface.pixels,expected);
  }
 }
});

test('aliased filmstrip pixels retain forward byte writes and short frames keep typed array semantics',()=>{
 const bytes=Uint8Array.from({length:81},(_,i)=>i+1);
 drawOddballzFrame({width:80,height:1,pixels:bytes.subarray(1)},
  {width:80,height:1,stride:80,pixels:bytes.subarray(0,80)},0,0,253);
 assert.ok(bytes.every(ink=>ink===1),'every overlapping byte sees the previous write');
 const surface=createOddballzSurface(80,1);surface.pixels.fill(123);
 drawOddballzFrame(surface,{width:80,height:1,stride:80,pixels:Uint8Array.of(7,253,8)},0,0,253);
 assert.deepEqual([...surface.pixels.slice(0,4)],[7,123,8,0]);assert.ok(surface.pixels.slice(4).every(v=>v===0));
});

test('the background: a pattern of whole tiles a little over 256 pixels each way, repeated from the stage\'s corner',()=>{
 const tile=frameOf([[1,2,3],[4,5,6],[7,8,9],[10,11,12],[13,14,15]]),pattern=oddballzPattern(tile);
 assert.deepEqual([pattern.width,pattern.height],[(Math.trunc(256/3)+1)*3,(Math.trunc(256/5)+1)*5]);assert.deepEqual([pattern.width,pattern.height],[258,260]);
 // A tile that divides 256 still gets one more: 128 gives 384, 64 gives 320.
 assert.deepEqual([128,64,32,44].map(side=>(Math.trunc(256/side)+1)*side),[384,320,288,264]);
 const surface=createOddballzSurface(600,530);drawOddballzBackground(surface,tile);
 for(let y=0;y<surface.height;y++)for(let x=0;x<surface.width;x++)if(surface.pixels[y*surface.width+x]!==1+(y%5)*3+x%3)assert.fail(`pixel ${x},${y}`);
 assert.throws(()=>drawOddballzBackground(surface,{width:0,height:0,stride:0,pixels:new Uint8Array(0)}),/no pixels/);
 // A tile's padded bottom-up rows can also be larger than the destination.
 const padded={width:3,height:2,stride:4,pixels:[4,5,6,250,1,2,3,251]};
 const cropped=createOddballzSurface(2,5);
 drawOddballzBackground(cropped,padded);
 assert.deepEqual([...cropped.pixels],[1,2,4,5,1,2,4,5,1,2]);
 const short=createOddballzSurface(5,1);
 drawOddballzBackground(short,padded);
 assert.deepEqual([...short.pixels],[1,2,3,1,2]);
});

test('the stage: the page\'s space at one stage pixel per CSS pixel, a whole-number zoom only on a very large page, never under 375 by 300',()=>{
 assert.deepEqual([ODDBALLZ_MIN_STAGE,ODDBALLZ_ZOOM_STAGE],[{width:375,height:300},{width:1280,height:960}]);
 const layout=(w,h)=>{const l=oddballzStageLayout(w,h);return[l.stage.width,l.stage.height,l.zoom,+l.scale.toFixed(4),+l.css.width.toFixed(2),+l.css.height.toFixed(2)];};
 // A desktop window, a phone upright and sideways: the whole box, one stage pixel per CSS pixel.
 assert.deepEqual(layout(1280,756),[1280,756,1,1,1280,756]);assert.deepEqual(layout(390,788),[390,788,1,1,390,788]);assert.deepEqual(layout(844,334),[844,334,1,1,844,334]);
 // Fractions of a CSS pixel are left over, never stretched.
 assert.deepEqual(layout(1000.7,700.9),[1000,700,1,1,1000,700]);
 // Zoom 2 needs room for two stages of 1280 by 960 each way; zoom 3, three.
 assert.deepEqual(layout(2559,1920),[2559,1920,1,1,2559,1920]);assert.deepEqual(layout(2560,1919),[2560,1919,1,1,2560,1919]);
 assert.deepEqual(layout(2560,1920),[1280,960,2,2,2560,1920]);assert.deepEqual(layout(3001,2100),[1500,1050,2,2,3000,2100]);assert.deepEqual(layout(3840,2880),[1280,960,3,3,3840,2880]);
 // Smaller than the smallest stage: 375 by 300 (or the larger side kept), scaled down to fit the box.
 assert.deepEqual(layout(400,250),[400,300,1,0.8333,333.33,250]);assert.deepEqual(layout(300,600),[375,600,1,0.8,300,480]);assert.deepEqual(layout(200,100),[375,300,1,0.3333,125,100]);
 assert.deepEqual(layout(0,0).slice(0,3),[375,300,1]);
});

test('the shelf\'s place: 20 pixels from the right and 40 from the bottom, kept inside the stage',()=>{
 const frame={width:338,height:277};
 assert.deepEqual(oddballzShelfPlace({width:640,height:480},frame),{x:282,y:163});
 assert.deepEqual(oddballzShelfPlace({width:800,height:600},frame),{x:442,y:283});
 assert.deepEqual(oddballzShelfPlace({width:1280,height:756},frame),{x:922,y:439});
 // The smallest stage: inside at the top (the bottom margin cannot be kept).
 assert.deepEqual(oddballzShelfPlace({width:375,height:300},frame),{x:17,y:0});
 assert.deepEqual(oddballzShelfPlace({width:367,height:254},frame),{x:9,y:0});
 assert.deepEqual(oddballzShelfPlace({width:300,height:200},frame),{x:0,y:0});
});

test('after a new size the shelf stays where it is and only its top strip is kept inside, the right and bottom edges winning',()=>{
 const frame={width:338,height:277},kept=(w,h,x,y)=>oddballzShelfKeptInside({width:w,height:h},{x,y},frame);
 assert.equal(ODDBALLZ_SHELF_STRIP,30);
 // Inside: unchanged, wherever it is; only the top 30 rows must be inside, the rest may hang below the stage.
 assert.deepEqual(kept(1280,756,922,439),{x:922,y:439});assert.deepEqual(kept(640,480,0,450),{x:0,y:450});
 // Out on the right or the bottom: pushed back by as much.
 assert.deepEqual(kept(640,480,922,439),{x:302,y:439});assert.deepEqual(kept(640,400,282,439),{x:282,y:370});
 // Out on the left or the top: pushed back; wider than the stage, its right edge wins (the stage is never that narrow).
 assert.deepEqual(kept(640,480,-5,-7),{x:0,y:0});assert.deepEqual(kept(300,480,10,10),{x:-38,y:10});
 // The move is the strip's middle's, in halves rounded toward zero (the original's integer division): with an odd
 // width a strip that starts left of the stage can stop a pixel short. The shelf's own width, 338, is even.
 const odd=x=>oddballzShelfKeptInside({width:640,height:480},{x,y:0},{width:5,height:9});
 assert.deepEqual([odd(-2),odd(-3),odd(-4)],[{x:0,y:0},{x:-1,y:0},{x:-1,y:0}]);
 assert.deepEqual(kept(640,480,-339,0),{x:0,y:0});
 // The playpen over time: placed once for its first size, then only kept inside.
 const shelf={named:name=>({left:29,top:24,right:367,bottom:301,width:338,height:277,name})},playpen=createOddballzPlaypen({shelf},{width:1280,height:756});
 assert.deepEqual([playpen.stage,playpen.shelf],[{width:1280,height:756},{x:922,y:439,width:338,height:277}]);
 playpen.resize({width:640,height:480});assert.deepEqual(playpen.shelf,{x:302,y:439,width:338,height:277});
 playpen.resize({width:1600,height:900});assert.deepEqual([playpen.stage,playpen.shelf],[{width:1600,height:900},{x:302,y:439,width:338,height:277}],'a larger window does not bring it back to the corner');
 playpen.resize({width:375,height:300});assert.deepEqual(playpen.shelf,{x:37,y:270,width:338,height:277});
});

test('stage replay captures the supplied opening date once and keeps reading the same civil clock',()=>{
 const scene={shelf:tinyShelf()},stage={width:375,height:300};
 let now=new Date(2026,10,18,23,59,59);
 const playpen=createOddballzPlaypen(scene,stage,{readLocalTime:()=>now});
 assert.deepEqual(playpen.world.shell.openingDate,[18,11,126]);
 now=new Date(2026,10,19,0,0,1);
 assert.deepEqual(playpen.world.shell.openingDate,[18,11,126]);
 assert.equal(playpen.world.readLocalTime(),now);
 const reopened=createOddballzPlaypen(scene,stage,{readLocalTime:()=>now});
 assert.deepEqual(reopened.world.shell.openingDate,[19,11,126]);
});

// A small stand-in for SHLF: every frame the draw names, each one pixel of its own index at its own place, so the
// stage shows what was drawn where and, where two frames meet, which came last.
function tinyShelf(extra={}){
 const names=['ShlfA','Shlf_FnlA',...ODDBALLZ_SHELF_TOYS,...[...'ABCDEFGHIJKL'].flatMap(l=>[`Egg${l}`,`Egg${l}_Shadow`])],frames=new Map();
 names.forEach((name,i)=>frames.set(name,{...frameOf([[i+1]],100+i,50),name}));
 // The shelf itself: 3 by 2 at (100, 40), its middle transparent; the funnel under its left pixel; a toy over its right one.
 frames.set('ShlfA',{...frameOf([[1,200,1],[1,1,1]],100,40),name:'ShlfA'});frames.set('Shlf_FnlA',{...frameOf([[2,2]],100,40),name:'Shlf_FnlA'});frames.set('RGunA',{...frameOf([[3]],102,41),name:'RGunA'});
 // Egg A's slot and its shadow share a place: the egg is drawn after the shadow and after every toy.
 frames.set('EggA_Shadow',{...frameOf([[90,90]],101,41),name:'EggA_Shadow'});frames.set('EggA',{...frameOf([[0]],102,41),name:'EggA'});
 for(const [name,frame] of Object.entries(extra))frames.set(name,frame);
 return{named:name=>frames.get(name)??assert.fail('no frame '+name)};
}
test('the shelf is drawn in the original\'s order: funnel, shelf, egg shadows, toys at home, eggs at their slots',()=>{
 const surface=createOddballzSurface(110,60),egg={slot:1,tray:1,filmstrip:{named:name=>name==='PutAwayA'?frameOf([[150]],999,999):assert.fail(name)}};
 const placed=drawOddballzShelf(surface,tinyShelf(),{clear:200,eggs:[egg]});
 // The shelf (3 by 2) sits 20 from the right and 40 from the bottom: (87, 18); everything moves with it by (-13, -22).
 assert.deepEqual(placed,{x:87,y:18,width:3,height:2});
 const at=(x,y)=>surface.pixels[y*110+x];
 assert.equal(at(87,18),1,'the shelf covers the funnel');assert.equal(at(88,18),2,'the funnel shows through the shelf\'s transparent pixel');
 assert.equal(at(88,19),90,'the shadow over the shelf');assert.equal(at(89,19),150,'the egg, at its slot\'s place, over its shadow and the toy');
 assert.deepEqual([at(103-13,50-22),at(114-13,50-22)],[4,15],'BallA and ViewA at their own rectangles');
 // Without eggs and with one toy away: the toy's place shows the shelf, no egg or shadow is drawn.
 const bare=createOddballzSurface(110,60);drawOddballzShelf(bare,tinyShelf(),{clear:200,toys:ODDBALLZ_SHELF_TOYS.filter(name=>name!=='RGunA')});
 assert.deepEqual([bare.pixels[19*110+88],bare.pixels[19*110+89]],[1,1]);
 assert.throws(()=>drawOddballzShelf(createOddballzSurface(110,60),tinyShelf(),{clear:200,eggs:[{...egg,slot:13}]}),/no slot 13/);
});

test('the stage as colours: each index\'s palette colour, opaque',()=>{
 const rgb=readOddballzPalette(paletteText(varied)),surface=createOddballzSurface(2,1);surface.pixels.set([10,245]);
 assert.deepEqual([...oddballzSurfaceRgba(surface,rgb)],[...varied(10),255,255,255,255,255]);
});

// A bundle in memory: fetch answers its files.
function memoryBundle(items,{eggs=[],playpens=[]}={}){
 const files={},served=new Map();
 for(const [name,{bytes,picture,frames}] of Object.entries(items)){const digest=sha(bytes);files[name]={file:digest+'.bin',size:bytes.length,sha256:digest,...(picture?{picture}:{}),...(frames?{frames}:{})};served.set(digest+'.bin',bytes);}
 const manifest={format:ODDBALLZ_BUNDLE_FORMAT,files,eggs,playpens},asked=[];
 const fetch=async(url,options)=>{asked.push([url,options?.cache??null]);const name=url.slice(ODDBALLZ_BUNDLE_ROUTE.length);if(name==='manifest.json')return{ok:true,status:200,json:async()=>structuredClone(manifest)};
  const bytes=served.get(name);return bytes?{ok:true,status:200,arrayBuffer:async()=>bytes.slice().buffer}:{ok:false,status:404};};
 return{manifest,fetch,asked,served};
}
test('authored bundle opens through the playpen loader and paints an egg from tray to floor and back',async()=>{
 const {manifest,blobs}=authoredPlaypenBundle(),requests=[];
 const bundle=await openOddballzBundle({fetch:async url=>{
  requests.push(url);
  if(url===ODDBALLZ_BUNDLE_ROUTE+'manifest.json')return Response.json(manifest);
  const bytes=blobs.get(url.slice(ODDBALLZ_BUNDLE_ROUTE.length));
  return bytes?new Response(bytes):new Response(null,{status:404});
 }});
 const scene=await loadOddballzPlaypen(bundle),game=createOddballzPlaypen(scene,{width:375,height:300},
  {readLocalTime:()=>new Date(2026,11,2,12,5)});
 const {pointer,world}=game,at=(x,y)=>game.draw().surface.pixels[375*y+x];
 // The 72x32 shelf sits 20 px from the right and 40 from the bottom.
 // Slot A is centred 19 px across and 15 down. The floor is clear.
 const home=[302,243],floor=[80,100];
 assert.deepEqual([at(...home),at(...floor)],[71,5]);
 pointer.moveTo(...home);game.update();pointer.leftDown();game.update();
 assert.deepEqual([world.egg.code,world.egg.held,at(...home)],['AA',1,93]);
 pointer.moveTo(...floor);game.update();pointer.leftUp();game.update();
 assert.deepEqual([world.egg.held,world.egg.speed,at(...home),at(...floor)],[0,0,23,93]);
 pointer.rightDown();game.update();assert.equal(world.egg.held,1);
 pointer.moveTo(...home);game.update();pointer.rightUp();game.update();
 assert.deepEqual([world.egg.holder===world.shelf,world.crate.out,at(...home),at(...floor)],[true,[],71,5]);
 assert.deepEqual(requests,[ODDBALLZ_BUNDLE_ROUTE+'manifest.json',ODDBALLZ_BUNDLE_ROUTE+manifest.packets.start.file]);
});

test('original resource verification shares a whole-file digest and checks padded or replaced input independently',async t=>{
 const bytes=Uint8Array.of(1,2,3),padded=Uint8Array.of(1,2,3,0);
 const made=memoryBundle({whole:{bytes},padded:{bytes:padded}});
 for(const [key,row] of Object.entries(made.manifest.files)){
  row.resource={size:bytes.length,sha256:sha(bytes)};
  row.source={type:'TXT',name:'TEXT',path:'text/TEXT.txt',module:'common/base'};
 }
 const bundle=await openOddballzBundle({fetch:url=>url.endsWith('manifest.json')?made.fetch(url):new Response(made.served.get(url.split('/').pop()))});
 const read=(key,from=bundle)=>namedResource(from,key,'TXT','TEXT','text/TEXT.txt');
 const subtle=globalThis.crypto.subtle,digest=subtle.digest.bind(subtle),hashed=[];
 t.mock.method(subtle,'digest',(algorithm,buffer)=>{hashed.push(buffer.byteLength);return digest(algorithm,buffer);});
 assert.deepEqual(await read('whole'),bytes);
 assert.deepEqual(hashed.splice(0),[3]);
 assert.deepEqual(await read('padded'),bytes);
 assert.deepEqual(hashed.splice(0),[4,3]);
 const changed={...bundle,file:async()=>Uint8Array.of(1,2,4)};
 await assert.rejects(read('whole',changed),/not the resource/);
 assert.deepEqual(hashed.splice(0),[3]);
 bundle.manifest.files.whole.resource.sha256='0'.repeat(64);
 await assert.rejects(read('whole'),/not the resource/);
 assert.deepEqual(hashed,[3]);
});

test('a resource provider retaining a mutable body cannot reuse an earlier hash for changed bytes',async t=>{
 const body=Uint8Array.of(9,8,7);
 const made=memoryBundle({script:{bytes:body}});
 Object.assign(made.manifest.files.script,{
  resource:{size:3,sha256:sha(body)},source:{type:'TXT',name:'SCRIPT',path:'text/script.txt',module:'common/base'}
 });
 const bundle=await openOddballzBundle({fetch:url=>url.endsWith('manifest.json')?made.fetch(url):
  {ok:true,arrayBuffer:async()=>body.buffer}});
 const subtle=globalThis.crypto.subtle,digest=subtle.digest.bind(subtle);
 let changed=false;
 t.mock.method(subtle,'digest',(algorithm,bytes)=>{
  const pending=digest(algorithm,bytes);
  if(!changed){body[0]++;changed=true;}
  return pending;
 });
 await assert.rejects(namedResource(bundle,'script','TXT','SCRIPT','text/script.txt'),/not the resource/);
});

test('the hand cursor catalogue keeps distinct IDs and checks a bounded batch before gameplay',async t=>{
 const ids=[1000,1001,1003,1008,1057,1061,1285],frames=ids.map((_,i)=>Uint8Array.of(i,i+1,i+2));
 frames[3]=frames[1].slice(); // distinct resource IDs may display the same hand
 const made=memoryBundle({cursors:{bytes:Uint8Array.from(frames.flatMap(bytes=>[...bytes]))}});
 made.manifest.cursors=ids;
 made.manifest.files.cursors.parts=frames.map(bytes=>({size:bytes.length,sha256:sha(bytes)}));
 const subtle=globalThis.crypto.subtle,digest=subtle.digest.bind(subtle);
 let active=0,peak=0;
 t.mock.method(subtle,'digest',async(algorithm,bytes)=>{
  if(bytes.length!==3)return digest(algorithm,bytes);
  active++;peak=Math.max(peak,active);
  try{await new Promise(resolve=>setImmediate(resolve));return await digest(algorithm,bytes);}
  finally{active--;}
 });
 const bundle=await openOddballzBundle({fetch:made.fetch}),cursors=await loadOddballzCursors(bundle);
 assert.deepEqual([...cursors.keys()],ids);
 for(const [i,id] of ids.entries())assert.deepEqual(cursors.get(id),frames[i]);
 assert.ok(peak>1&&peak<=4,'simultaneous per-cursor checks: '+peak);
 bundle.manifest.files.cursors.parts[5].sha256='0'.repeat(64);
 await assert.rejects(loadOddballzCursors(bundle),/cursor 1061/);
 const legacy=memoryBundle({});legacy.manifest.cursors=ids;
 assert.equal((await loadOddballzCursors(await openOddballzBundle({fetch:legacy.fetch}))).size,0);
 for(const list of [ids.slice(1),[...ids,1299],[1000,...ids.slice(0,-1)]]){
  assert.throws(()=>checkOddballzManifest({...made.manifest,cursors:list}),/manifest is not valid/);
 }
});

test('overlapping bundle consumers share a read and receive independent checked bytes',async()=>{
 const encoded=ascii('encoded'),original=ascii('original');
 const made=memoryBundle({'filmstrips/F.flm':{bytes:encoded,picture:{size:original.length,sha256:sha(original)}}});
 let decodes=0,damaged=false;
 const bundle=await openOddballzBundle({fetch:made.fetch,unpack:async()=>{
  decodes++;const result=Buffer.from(original);if(damaged)result[0]^=1;return result;
 }});
 const key='filmstrips/F.flm',reads=()=>made.asked.filter(([url])=>url.endsWith('.bin')).length;
 const first=bundle.file(key).then(bytes=>{bytes.fill(0);return bytes;});
 const [changed,second,third]=await Promise.all([first,bundle.file(key),bundle.file(key)]);
 assert.deepEqual(second,original);assert.deepEqual(third,original);
 assert.notEqual(changed.buffer,second.buffer);assert.notEqual(second.buffer,third.buffer);
 assert.equal(reads(),1);assert.equal(decodes,1);
 damaged=true;
 const failed=await Promise.allSettled([bundle.file(key),bundle.file(key)]);
 for(const result of failed){assert.equal(result.status,'rejected');assert.match(result.reason.message,/rebuilt/);}
 damaged=false;assert.deepEqual([...await bundle.file(key)],[...original]);
 assert.equal(reads(),3);assert.equal(decodes,3);
});
test('picture downloads wait for verification slots and release them after a failed rebuild',async()=>{
 const items={};
 for(let i=0;i<12;i++){
  const bytes=Uint8Array.of(i+1);
  items['image'+i]={bytes,picture:{size:1,sha256:sha(bytes)}};
 }
 items.alias=items.image11;
 const made=memoryBundle(items);
 let release,ready,entered=0,failFirst=true;
 const gate=new Promise(resolve=>{release=resolve;}),started=new Promise(resolve=>{ready=resolve;});
 const bundle=await openOddballzBundle({fetch:made.fetch,unpack:async bytes=>{
  if(++entered===6)ready();
  await gate;
  if(bytes[0]===1&&failFirst){failFirst=false;throw Error('invalid picture');}
  return bytes;
 }});
 const all=Promise.allSettled(Object.keys(items).map(name=>bundle.file(name)));
 await started;
 const initiallyRequested=made.asked.length-1;
 release();
 const results=await all;
 assert.equal(initiallyRequested,6);
 assert.match(results[0].reason.message,/invalid picture/);
 assert.deepEqual(results.slice(1).map(row=>row.value[0]),[2,3,4,5,6,7,8,9,10,11,12,12]);
 assert.notEqual(results[11].value.buffer,results[12].value.buffer);
 assert.equal(made.asked.length-1,12);
 assert.deepEqual(await bundle.file('image0'),Uint8Array.of(1));
});

test('a stopped playpen drops queued bundle reads and cancels active picture rebuilds',async()=>{
 const items={};
 for(let i=0;i<8;i++){
  const bytes=Uint8Array.of(i);
  items['pic'+i]={bytes,picture:{size:1,sha256:sha(bytes)}};
 }
 const made=memoryBundle(items),owner=new AbortController(),reason=Error('playpen stopped');
 let entered=0,start,finish;
 const started=new Promise(resolve=>{start=resolve;}),hold=new Promise(resolve=>{finish=resolve;});
 const requests=[],rebuilds=[];
 const bundle=await openOddballzBundle({signal:owner.signal,fetch:(url,options)=>{
  requests.push(options?.signal);return made.fetch(url,options);
 },unpack:async(bytes,options)=>{
  rebuilds.push(options?.signal);if(++entered===6)start();await hold;return bytes;
 }});
 const reads=Object.keys(items).map(key=>bundle.file(key)),results=Promise.allSettled(reads);
 await started;owner.abort(reason);
 try{
  const queued=await Promise.allSettled(reads.slice(6));
  assert.ok(queued.every(r=>r.status==='rejected'&&r.reason===reason));
 }finally{finish();}
 const settled=await results;
 assert.equal(requests.length,7,'only the manifest and six admitted files were fetched');
 assert.equal(rebuilds.length,6);
 assert.ok([...requests,...rebuilds].every(signal=>signal===owner.signal));
 assert.ok(settled.every(r=>r.status==='rejected'&&r.reason===reason));
 await assert.rejects(bundle.file('pic0'),error=>error===reason);
 assert.equal(requests.length,7);
});

test('concurrent aliases of a playpen resource share the transfer and preserve each caller’s bytes and validation',async()=>{
 const bytes=ascii('same stored bytes'),picture=ascii('restored image'),descriptor={size:picture.length,sha256:sha(picture)};
 const made=memoryBundle({first:{bytes},second:{bytes},image:{bytes,picture:descriptor},
  'image-copy':{bytes,picture:descriptor},damaged:{bytes,picture:{...descriptor,sha256:'0'.repeat(64)}},short:{bytes}});
 made.manifest.files.short.size--;
 let decodes=0;
 const bundle=await openOddballzBundle({fetch:made.fetch,unpack:async()=>{decodes++;return picture.slice();}});
 const same=async(a,b,expected)=>{
  const before=made.asked.length;
  const first=bundle.file(a).then(result=>{result.fill(0);return result;});
  const [mutated,copy]=await Promise.all([first,bundle.file(b)]);
  assert.deepEqual(copy,expected);assert.notEqual(copy.buffer,mutated.buffer);
  assert.equal(made.asked.length-before,1);
 };
 await same('first','second',bytes);await same('image','image-copy',picture);assert.equal(decodes,1);
 const results=await Promise.allSettled(['first','image','damaged','short'].map(name=>bundle.file(name)));
 assert.deepEqual(results[0].value,bytes);assert.deepEqual(results[1].value,picture);
 assert.match(results[2].reason.message,/damaged \(rebuilt\)/);assert.match(results[3].reason.message,/short/);
});
test('the bundle: every file is checked against its manifest row, a picture is rebuilt and checked, frames are cut and checked',async()=>{
 const {flh,flm}=filmstripBytes(),sheet=sheetOf([[8,3],[4,2]],flm),packed=ascii('PACKED:sheet'),record=bytes=>({size:bytes.length,sha256:sha(bytes)});
 const made=memoryBundle({'palette':{bytes:paletteText(varied)},'filmstrips/T.flh':{bytes:flh},'filmstrips/T.flm':{bytes:packed,picture:record(sheet),frames:record(flm)}});
 const unpack=async bytes=>{assert.deepEqual(bytes,packed);return sheet;};
 const bundle=await openOddballzBundle({fetch:made.fetch,unpack});
 assert.deepEqual(made.asked[0],['/api/oddballz/bundle/manifest.json','no-cache']);
 assert.deepEqual(await bundle.file('palette'),paletteText(varied));
 // Each complete FLH parse starts with its version DWORD. Count this table
 // without counting header reads on the packed bitmap.
 const read=DataView.prototype.getUint32;let parses=0,strip;
 try{
  DataView.prototype.getUint32=function(...args){
   const value=read.apply(this,args);
   if(this.byteLength===flh.length&&args[0]===0&&value===101)parses++;
   return value;
  };
  strip=await bundle.filmstrip('filmstrips/T');
 }finally{DataView.prototype.getUint32=read;}
 assert.deepEqual(strip.frames.map(f=>f.name),['OneA','','TwoA']);assert.deepEqual(strip.frames[1].pixels.subarray(0,2),Uint8Array.of(23,24));
 assert.equal(strip.named('TwoA'),strip.frames[2]);assert.equal(parses,1,'one FLH parse per verified filmstrip');
 await assert.rejects(bundle.file('nothing'),/has no nothing/);
 // A file that is not its row's bytes, a rebuilt picture that is not the recorded bitmap, frames that are not the tree's.
 const swapped=memoryBundle({'palette':{bytes:paletteText(varied)}});swapped.served.set(swapped.manifest.files.palette.file,ascii('other'));
 await assert.rejects(async()=>(await openOddballzBundle({fetch:swapped.fetch})).file('palette'),/not the file its manifest names/);
 await assert.rejects(async()=>(await openOddballzBundle({fetch:made.fetch,unpack:async()=>sheet.slice(0,-1)})).filmstrip('filmstrips/T'),/rebuilt.* is not the file/);
 const wrong=memoryBundle({'filmstrips/T.flh':{bytes:flh},'filmstrips/T.flm':{bytes:packed,picture:record(sheet),frames:record(flm.slice().fill(1))}});
 await assert.rejects(async()=>(await openOddballzBundle({fetch:wrong.fetch,unpack})).filmstrip('filmstrips/T'),/frames.* is not the file/);
 // A server without the bundle: the error says so; another failure does not.
 await assert.rejects(openOddballzBundle({fetch:async()=>({ok:false,status:404})}),error=>error.missing===true);
 await assert.rejects(openOddballzBundle({fetch:async()=>({ok:false,status:500})}),error=>error.missing===undefined&&/Cannot load/.test(error.message));
});

test('opening a modern bundle accepts authored hyphenated resource groups and fetches only digest URLs',async()=>{
 const names=['egg-info/strings/441','egg-info/entries/WA/tag','cat-sounds/WA','cat-waves/GZ/GZ_EGOT1','egg-tips/HK'];
 const items=Object.fromEntries(names.map((name,i)=>[name,{bytes:Uint8Array.of(i+1)}]));
 const made=memoryBundle(items),bundle=await openOddballzBundle({fetch:made.fetch});
 for(const name of names)assert.deepEqual(await bundle.file(name),items[name].bytes);
 assert.deepEqual(made.asked.map(([url])=>url),['manifest.json',...names.map(name=>made.manifest.files[name].file)].map(file=>ODDBALLZ_BUNDLE_ROUTE+file));
 for(const key of ['egg-info/../WA','egg-info//WA','egg-info/.WA','egg-info/%2fWA','egg-info/WA?file','egg-info/WA\\tag','cat-/WA']){
  const bad=memoryBundle({[key]:{bytes:Uint8Array.of(1)}});
  await assert.rejects(openOddballzBundle({fetch:bad.fetch}),/manifest is not valid/);
  assert.equal(bad.asked.length,1);
 }
});

test('a manifest is checked before anything is fetched from it',()=>{
 const row={file:'a'.repeat(64)+'.bin',size:5,sha256:'a'.repeat(64)},good={format:ODDBALLZ_BUNDLE_FORMAT,files:{'filmstrips/PLAY.flh':row,'filmstrips/PLAY.flm':{...row,picture:{size:9,sha256:'b'.repeat(64)},frames:{size:7,sha256:'c'.repeat(64)}}},eggs:[{code:'HK',name:'Honker',tray:1,slot:1}],playpens:['ODD_MOON']};
 assert.equal(checkOddballzManifest(good),good);
 const bad=change=>{const copy=structuredClone(good);change(copy);assert.throws(()=>checkOddballzManifest(copy),/manifest is not valid/);};
 bad(m=>{m.format='oddballz-bundle-v2';});bad(m=>{m.files=[];});bad(m=>{delete m.eggs;});bad(m=>{m.playpens='x';});
 bad(m=>{m.files['../x']=row;});bad(m=>{m.files['filmstrips/PLAY.flh'].file='../'+row.file;});bad(m=>{m.files.x={...row,file:'b'.repeat(64)+'.bin'};});bad(m=>{m.files.x={...row,size:0};});bad(m=>{m.files.x={...row,size:1e9};});bad(m=>{m.files.x={...row,sha256:'A'.repeat(64),file:'A'.repeat(64)+'.bin'};});
 bad(m=>{m.files.x={...row,picture:{size:1}};});bad(m=>{m.files.x={...row,frames:{size:7,sha256:'c'.repeat(64)}};});
 bad(m=>{m.eggs[0].slot=13;});bad(m=>{m.eggs[0].tray=0;});bad(m=>{m.eggs[0].code='../x';});bad(m=>{m.playpens=['a/b'];});
 assert.throws(()=>checkOddballzManifest(null),/not valid/);
});

// ---- With the asset tree: the bundle written by the project's tool, read by the page's code. ----
// ODDBALLZ_TEST_PYTHON names a Python with the project's packages where there is no .venv (the Oddballz playpen
// workflow's playpen job, tests/oddballz/oddballz-playpen-ci.sh), as tests/oddballz/oddballz-creature.test.mjs takes it.
const tree=path.join(root,'resources/oddballz'),python=process.env.ODDBALLZ_TEST_PYTHON||path.join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
const reason=!fs.existsSync(path.join(tree,'index.json'))?'no resources/oddballz/ tree':!fs.existsSync(python)?'no project Python (.venv) to write the bundle':false;
let cached=null;
function treeBundle(){
 if(cached)return cached;
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'oddballz-bundle-')),run=spawnSync(python,['-m','tools.oddballz.assets','bundle','--out',out],{cwd:root,encoding:'utf8',env:{...process.env,PYTHONPATH:root}});
 assert.equal(run.status,0,run.stdout+run.stderr);
 return cached=readTreeBundle(out);
}
function readTreeBundle(out){
 const keeper=createBrowserPictureKeeper({Worker:null}),asked=[];
 const fetch=async url=>{const name=url.slice(ODDBALLZ_BUNDLE_ROUTE.length);asked.push(name);assert.match(name,/^(?:manifest\.json|[a-f0-9]{64}\.bin)$/);const bytes=fs.readFileSync(path.join(out,name));return{ok:true,status:200,json:async()=>JSON.parse(bytes.toString('utf8')),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
 return {out,asked,keeper,open:()=>openOddballzBundle({fetch,unpack:packed=>keeper.unpack(packed)})};
}
test.after(()=>{if(cached){cached.keeper.close?.();fs.rmSync(cached.out,{recursive:true,force:true});}});
const record=name=>{const [folder,file]=name;return JSON.parse(fs.readFileSync(path.join(tree,folder,'module.json'),'utf8')).entries.find(entry=>entry.file===file);};

test('the tree\'s bundle: the palette the game reads, and its transparent indices',{skip:reason},async()=>{
 const bundle=await treeBundle().open(),text=await bundle.file('palette');
 assert.deepEqual(text,new Uint8Array(fs.readFileSync(path.join(tree,'common/base/text/PAL.out'))));
 const rgb=readOddballzPalette(text),colours=oddballzColourLookup(rgb),hex=i=>[...rgb.subarray(i*3,i*3+3)].map(v=>v.toString(16).padStart(2,'0')).join('');
 // Read a second way, as the listing's quoted lines of four hex bytes: a header quad, then one line per entry. Every
 // entry the program does not replace is the listing's; the four it takes from the system are black in the listing.
 const quads=new TextDecoder().decode(text).split('\r\n').filter(line=>/^ {2}'[0-9A-F]{2}( [0-9A-F]{2}){3}'$/.test(line)).map(line=>line.slice(3,-1).split(' ').map(v=>parseInt(v,16)));
 assert.equal(quads.length,257);assert.deepEqual(quads[0],[0,3,0,0]);
 for(let i=0;i<256;i++)if(![8,9,246,247].includes(i))assert.deepEqual([...rgb.subarray(i*3,i*3+3)],quads[i+1].slice(0,3),'entry '+i);
 assert.deepEqual([0,8,9,246,247,255].map(i=>quads[i+1].slice(0,3).join()),[...Array(5).fill('0,0,0'),'255,255,255']);
 // The static colours of a 256-colour Windows display at both ends, white at 10 as in every Petz palette, black and
 // white again at 244 and 245.
 assert.deepEqual([0,1,2,3,4,5,6,7,8,9].map(hex),['000000','800000','008000','808000','000080','800080','008080','c0c0c0','c0dcc0','a6caf0']);
 assert.deepEqual([246,247,248,249,250,251,252,253,254,255].map(hex),['fffbf0','a0a0a4','808080','ff0000','00ff00','ffff00','0000ff','ff00ff','00ffff','ffffff']);
 assert.deepEqual([10,11,244,245].map(hex),['ffffff','f9f8f8','000000','ffffff']);
 // It is not the program's PALT 10256 (which the tree's filmstrip sheets are coloured with).
 const palt=JSON.parse(fs.readFileSync(path.join(tree,'program/palettes/10256.json'),'utf8')).colours;assert.notEqual(palt[11],'#'+hex(11));
 // Filmstrips are drawn skipping "253" and backgrounds are read with "250": the first entries of magenta and of green.
 assert.deepEqual([colours.index(253),hex(225),colours.index(250),hex(172)],[225,'ff00ff',172,'00ff00']);
 assert.deepEqual([colours.index(255),colours.index(0)],[244,246]);
});

test('the tree\'s bundle: filmstrips rebuild to the FLM bytes the tree records, from JPEG XL alone',{skip:reason},async()=>{
 const made=treeBundle(),bundle=await made.open(),{manifest}=bundle;
 // How many files the bundle has follows the tree and the writer (the sounds, songs, tips, little ones and strings
 // added after milestone 6 among them): each is checked below, and the folder written holds exactly the manifest's.
 assert.equal(manifest.format,'oddballz-bundle-v1');
 // Milestone 6: the open funnel's filmstrip, the creatures that can hatch (their LNZ, scripts and textures), the cursors.
 assert.deepEqual(manifest.hatchable.map(h=>[h.code,h.name,h.textures.join(' ')]),[['HK','Honker','PLUSH HAIR10'],['QP','Quadrapus','BLUPURP'],['AN','Zott','TERRY_CL ANT6 ANT7 ANT4'],['WA','Walret','HAIR10'],['DI','Dynaroo','SUEDE10 POLKA12 POLKA15 PURP'],['AE','Modvark','TERRY_CL ELFANT10 LEOPARD'],['LP','Lips','HAIR10 TERRY_CL BLUPURP']]);
 for(const h of manifest.hatchable)assert.deepEqual([manifest.files[`creatures/${h.code}/lnz`].size%512,manifest.files[`creatures/${h.code}/scripts`].resource.size],[0,manifest.files[`creatures/${h.code}/scripts`].size],h.code);
 assert.equal(manifest.files['creatures/WA/lnz'].sha256,manifest.files['creature/lnz'].sha256);
 assert.deepEqual([manifest.cursors.length,manifest.cursors[0],manifest.cursors.at(-1),manifest.files.cursors.parts.length,manifest.files.cursors.size],[70,1000,1285,70,70*326]);
 // The creature of milestones 4 and 5: two LNZ at their padded length (the row's resource is the tree's record of the
 // true bytes), the animations' header and its script library as they are, every animation of the set one after
 // another (a part each), its texture as a picture.
 assert.deepEqual(manifest.creature,{code:'WA',name:'Walret',animation:1,frame:0,textures:['HAIR10']});
 assert.deepEqual(['creature/lnz','creature/master','creature/header','creature/scripts'].map(name=>[manifest.files[name].size,manifest.files[name].resource.size]),[[27648,27574],[3072,2564],[48462,48462],[63364,63364]]);
 const creatureAnimations=manifest.files['creature/animations'];
 assert.deepEqual([creatureAnimations.animations.size,(await bundle.file('creature/animations')).length,creatureAnimations.parts.length,creatureAnimations.parts[1].size],[4845140,4845140,340,10451]);
 assert.equal(manifest.files['textures/HAIR10.bmp'].picture.sha256,'0ecf2fdddffa0a12ef25a45db2e433b77b92d57f45e20d3e81a07292ed8ff256');
 assert.deepEqual(manifest.eggs.map(egg=>[egg.code,egg.name,egg.tray,egg.slot]).sort(),[['AE','Modvark',1,9],['AN','Zott',1,4],['DI','Dynaroo',1,8],['HK','Honker',1,1],['LP','Lips',1,10],['QP','Quadrapus',1,2],['WA','Walret',1,7]]);
 // This bundle (no --include-food, the earlier milestones') keeps the retail crate; the six added eggs' filmstrips are
 // in it unlisted. The playpen that is served (--include-food) lists all thirteen. No catalog of eggs to install is left.
 assert.equal(Object.hasOwn(manifest,'downloads'),false);
 // Every playpen picture the tree's index records.
 assert.equal(manifest.playpens.length,JSON.parse(fs.readFileSync(path.join(tree,'index.json'),'utf8')).files.filter(row=>row.tree?.startsWith('playpens/')&&'picture' in row).length);
 // No file of the bundle is a bitmap or FLM: pictures are packages (PZJX), the rest frame tables and the palette's text.
 // The command line writes the start's items in packets (bundle.py _pack): a packet is a file of the bundle too, a
 // form ('PZJF') when it holds a package; a packed item is read out of it by the page's reader, is the bytes its row
 // names, and a packed picture's bitmap lies nowhere in its packet's file.
 const packetFiles=new Map(Object.entries(manifest.packets).map(([name,row])=>{
  const bytes=fs.readFileSync(path.join(made.out,row.file));assert.deepEqual([bytes.length,sha(bytes)],[row.size,row.sha256],name);
  assert.equal(bytes.subarray(0,4).toString('latin1')==='PZJF',row.bytes!==undefined,name);assert.notEqual(bytes.subarray(0,2).toString('latin1'),'BM',name);
  return[name,bytes];
 }));
 assert.deepEqual([...packetFiles.keys()].sort(),[...manifest.eggs.map(egg=>'eggs/'+egg.code),'start'].sort());
 let packed=0;
 for(const [name,row] of Object.entries(manifest.files)){
  if(row.packet!==undefined){
   const bytes=Buffer.from(await bundle.file(name));packed++;
   assert.deepEqual([bytes.length,sha(bytes)],[row.size,row.sha256],name);assert.equal(row.file,undefined,name);
   if(row.picture){assert.deepEqual(row.picture,{size:row.size,sha256:row.sha256},name);assert.equal(packetFiles.get(row.packet).includes(bytes),false,name);}
   continue;
  }
  const bytes=fs.readFileSync(path.join(made.out,row.file));assert.equal(sha(bytes),row.sha256,name);
  assert.equal(bytes.subarray(0,4).toString('latin1')==='PZJX',Boolean(row.picture),name);
  assert.equal(bytes.subarray(0,4).toString('latin1')==='PZJF',Boolean(row.animations),name);
  assert.notEqual(bytes.subarray(0,2).toString('latin1'),'BM',name);
 }
 assert.ok(packed>0&&manifest.files.palette.packet==='start'&&manifest.files['eggs/WA.flm'].packet==='eggs/WA'&&manifest.files.cursors.file,'the start\'s items are packed, the cursors are not');
 assert.deepEqual(fs.readdirSync(made.out).sort(),[...new Set([...Object.values(manifest.files),...Object.values(manifest.packets)].filter(row=>row.file).map(row=>row.file)),'manifest.json'].sort());
 // Reconstructed frame bytes must match the original FLM records in the asset tree.
 for(const [name,folder,stem,count] of [
  ['filmstrips/SHLF','common/base','SHLF',84],['filmstrips/PLAY','common/base','PLAY',2],['filmstrips/FUNL','common/base','FUNL',1],
  ['filmstrips/RGUN','common/base','RGUN',17],['filmstrips/VIEW','common/base','VIEW',11],['filmstrips/MOLE','common/base','MOLE',33],
  ['filmstrips/BALL','common/retail','BALL',54],
  ['eggs/HK','eggs/HONKER/odd','HK',30]
 ]){
  const strip=await bundle.filmstrip(name),tableRecord=record([folder,`filmstrips/${stem}.json`]),flmRecord=record([folder,`filmstrips/${stem}.jxl`]);
  assert.equal(strip.frames.length,count);assert.equal(flmRecord.type,'FLM');
  assert.deepEqual(manifest.files[name+'.flm'].frames,{size:flmRecord.size,sha256:flmRecord.sha256});assert.equal(manifest.files[name+'.flh'].sha256,tableRecord.sha256);
  const flm=new Uint8Array(flmRecord.size);for(const frame of strip.frames)flm.set(frame.pixels,frame.offset);assert.equal(sha(flm),flmRecord.sha256,name+': every byte of the FLM belongs to a frame and is the original\'s');
 }
 const shelf=await bundle.filmstrip('filmstrips/SHLF');
 // The art's transparent pixels are index 225, the look-up's entry for the "253" the draw asks for: the shelf's frames
 // hold 32,624 of them and none of 253, and so does every egg's filmstrip (counted inside the frames, not their padding).
 const count=(strip,index)=>{let n=0;const seen=new Set();for(const f of strip.frames){if(seen.has(f.offset))continue;seen.add(f.offset);for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++)n+=f.pixels[y*f.stride+x]===index;}return n;};
 assert.deepEqual([count(shelf,225),count(shelf,253)],[32624,0]);
 for(const code of [...manifest.eggs.map(egg=>egg.code),'DA','GZ','JE','NV','PF','SM']){const strip=await bundle.filmstrip('eggs/'+code);assert.deepEqual([count(strip,225)>10000,count(strip,253)],[true,0],code);}
 assert.deepEqual(['ShlfA','ShlfB','ShlfC','Shlf_FnlA','EggA','EggL_Shadow','ViewA'].map(name=>{const f=shelf.named(name);return[f.left,f.top,f.width,f.height];}),[[29,24,338,277],[171,24,196,277],[174,24,193,94],[46,24,118,14],[46,110,28,37],[137,201,29,40],[210,236,53,23]]);
});

test('the tree\'s bundle: the optional Logo background reproduces its original tile, and every bitmap background reads as the program reads it',{skip:reason},async()=>{
 const bundle=await treeBundle().open(),scene=await loadOddballzPlaypen(bundle,{background:'Logo'}),{rgb,colours,tile}=scene;
 assert.equal(scene.background,'Logo');assert.deepEqual([tile.name,tile.width,tile.height,tile.left,tile.top],['default',128,128,0,0]);
 // The tile has no pixel of either transparent index, so whether its copies are keyed cannot change the picture.
 const used=new Set();for(let y=0;y<128;y++)for(let x=0;x<128;x++)used.add(tile.pixels[y*tile.stride+x]);assert.equal(used.has(225)||used.has(172),false);
 // A stage of background alone: every pixel is the tile's pixel at (x mod 128, y mod 128), rows the right way up, and its colour the palette's.
 const surface=createOddballzSurface(640,480);drawOddballzBackground(surface,tile);
 for(let y=0;y<surface.height;y++)for(let x=0;x<surface.width;x++)if(surface.pixels[y*surface.width+x]!==tile.pixels[(127-y%128)*tile.stride+x%128])assert.fail(`background pixel ${x},${y}`);
 const rgba=oddballzSurfaceRgba(surface,rgb);for(let i=0;i<surface.pixels.length;i+=997){const p=surface.pixels[i];assert.deepEqual([...rgba.subarray(i*4,i*4+4)],[rgb[p*3],rgb[p*3+1],rgb[p*3+2],255]);}
 assert.equal(sha(surface.pixels),'afce671c9c6f56f0b49c033ad764a11b4e194c603fba814d7f1ff3b69c172151');
 // The 33 bitmap backgrounds, each against the rule written out again here from the original (1048:3075).
 const sizes={},extras={};
 for(const name of bundle.manifest.playpens){
  const bmp=await bundle.file(`playpens/${name}.bmp`),file=JSON.parse(fs.readFileSync(path.join(tree,'index.json'),'utf8')).files.find(row=>row.tree===`playpens/${name}.jxl`);
  assert.equal(sha(bmp),file.sha256,name+': the rebuilt bitmap is the original file');
  const frame=readOddballzBitmapFrame(bmp,rgb,colours),view=new DataView(bmp.buffer,bmp.byteOffset),width=view.getInt32(18,true),height=view.getInt32(22,true),data=view.getUint32(10,true);
  assert.deepEqual([frame.left,frame.top,frame.width,frame.height],[0,0,width,height],name+': nothing is cropped');assert.equal(width%4,0);
  let kept=0,changed=0,transparent=0;
  for(let i=0;i<width*height;i++){const p=bmp[data+i],b=bmp[54+p*4],g=bmp[55+p*4],r=bmp[56+p*4],same=p!==0&&p!==255&&r===rgb[p*3]&&g===rgb[p*3+1]&&b===rgb[p*3+2],want=same?p:colours.lookup[(b&0xf0)<<4|g&0xf0|(r&0xf0)>>4];if(frame.pixels[i]!==want)assert.fail(`${name} pixel ${i}`);same?kept++:changed++;if(frame.pixels[i]===172)transparent++;}
  assert.equal(transparent,name==='NIGHTSKY'?30:0,name);
  if(file.source.rerelease){
   extras[name]=[width,height,changed];
   if(transparent){
    // Backgrounds copy every colour, including the index keyed out of sprites.
    const sky=createOddballzSurface(width,height);
    drawOddballzBackground(sky,frame);
    assert.equal(sky.pixels.filter(p=>p===172).length,transparent);
   }
  }else sizes[name]=[width,height,changed];
 }
 assert.deepEqual(extras,{
  BIOLAB:[216,216,45436],BULLSEYE:[1008,1008,997627],DARKRAIN:[216,216,46656],
  DOTS:[800,600,480000],FLOWER:[144,144,20728],LAVALAMP:[288,288,82832],
  LIGHTS:[216,216,19959],NIGHTSKY:[1024,766,783747],SQUARES:[144,144,19700],
 });
 assert.deepEqual(Object.values(sizes).map(([w,h])=>w+'x'+h).sort().filter((v,i,a)=>a.indexOf(v)===i),['128x128','32x32','44x44','64x64']);
 // Of the original 24, 19 keep every index. Four are partly remapped through the lookup, and PLAIN wholly.
 assert.deepEqual(Object.entries(sizes).filter(([,[,,changed]])=>changed).map(([name,[w,h,changed]])=>`${name} ${changed}/${w*h}`),['AGAR 545/16384','ODDBALL5 41/4096','OIC 1928/16384','PLAIN 1024/1024','PLANET_Z 560/16384']);
 const chosen=await loadOddballzPlaypen(bundle,{background:'ODD_MOON'});assert.equal(chosen.background,'ODD_MOON');assert.equal((await loadOddballzPlaypen(bundle,{background:'NOPE'})).background,'PLAIN');
});

// A stage built here the other way round: for each pixel, the last thing the shelf's draw puts there that is not the
// transparent 225, else background(x, y). The shelf's "ShlfA" frame (left 29, top 24) at place; 640 by 480 with the
// shelf at (282, 163) unless said. Also the eggs of the crate as "<name> <slot letter>". toys: the strip the shelf's
// toys are drawn from (drawOddballzShelf: its buttons' strip, where a world's start has given the Dropper's and the
// Flavorizer's pictures the current paint, refreshOddballzShelfPaint), else the shelf's own.
function composed(scene,background,{width=640,height=480,place={x:282,y:163},toys=scene.shelf}={}){
 const strip=scene.shelf,dx=place.x-29,dy=place.y-24,eggs=scene.eggs.filter(egg=>egg.tray===1).sort((a,b)=>a.slot-b.slot),letter=egg=>'ABCDEFGHIJKL'[egg.slot-1];
 const layers=[[strip.named('Shlf_FnlA')],[strip.named('ShlfA')],...eggs.map(egg=>[strip.named(`Egg${letter(egg)}_Shadow`)]),...ODDBALLZ_SHELF_TOYS.map(name=>[toys.named(name)]),...eggs.map(egg=>[egg.filmstrip.named('PutAwayA'),strip.named(`Egg${letter(egg)}`)])];
 const placed=layers.map(([frame,at=frame])=>({frame,x:at.left+dx,y:at.top+dy})).reverse(),pixels=new Uint8Array(width*height);
 let fromShelf=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  let want=background(x,y);
  for(const {frame,x:fx,y:fy} of placed){if(x<fx||y<fy||x>=fx+frame.width||y>=fy+frame.height)continue;const p=frame.pixels[(frame.height-1-(y-fy))*frame.stride+x-fx];if(p!==225){want=p;fromShelf++;break;}}
  pixels[y*width+x]=want;
 }
 return{pixels,fromShelf,eggs:eggs.map(egg=>egg.name+' '+letter(egg))};
}
const samePixels=(surface,expected,what)=>{assert.equal(surface.pixels.length,expected.length,what);for(let i=0;i<expected.length;i++)if(surface.pixels[i]!==expected[i])assert.fail(`${what}: stage pixel ${i%surface.width},${Math.trunc(i/surface.width)}`);};

test('the tree\'s bundle: the playpen of a first start, pixel for pixel in the order the original draws',{skip:reason},async()=>{
 const bundle=await treeBundle().open(),scene=await loadOddballzPlaypen(bundle,{background:'Logo'}),{surface,shelf}=drawOddballzPlaypen({...scene,stage:{width:640,height:480}}),strip=scene.shelf,tile=scene.tile;
 assert.deepEqual([surface.width,surface.height],[640,480]);assert.deepEqual(shelf,{x:282,y:163,width:338,height:277});
 const expected=composed(scene,(x,y)=>tile.pixels[(127-y%128)*tile.stride+x%128]);
 assert.deepEqual(expected.eggs,['Honker A','Quadrapus B','Zott D','Walret G','Dynaroo H','Modvark I','Lips J']);
 samePixels(surface,expected.pixels,'Logo');assert.ok(expected.fromShelf>40000,String(expected.fromShelf));
 // Outside the shelf's rectangle the stage is background; the funnel's top row lies at the shelf's top.
 assert.equal(surface.pixels[0],tile.pixels[127*tile.stride]);assert.equal(strip.named('Shlf_FnlA').top,strip.named('ShlfA').top);
 // Every egg's own frame is as wide as its slot (28 pixels).
 for(const egg of scene.eggs)assert.equal(egg.filmstrip.named('PutAwayA').width,strip.named(`Egg${'ABCDEFGHIJKL'[egg.slot-1]}`).width,egg.name);
 assert.equal(sha(surface.pixels),'faf92d61d5593acc34178c75393333ce9afae317fbf89fc1de418d957efba69b');
 // The canvas's bytes for a 640 by 480 stage.
 assert.equal(sha(oddballzSurfaceRgba(surface,scene.rgb)),'dc4cf38896019dab495665dfcb26725bed89587ec4df9e0d64131f8751e6c653');
});

test('the tree\'s bundle: the playpen at the sizes a page gives it, and after the window changes size',{skip:reason},async()=>{
 const bundle=await treeBundle().open(),scene=await loadOddballzPlaypen(bundle,{background:'Logo'}),tile=scene.tile,logo=(x,y)=>tile.pixels[(127-y%128)*tile.stride+x%128];
 // A desktop window, the smallest stage, a phone upright and sideways: the background fills the stage from its corner
 // and the shelf sits 20 from the right and 40 from the bottom (at the top when the stage is too low for that).
 for(const [width,height,x,y] of [[1280,756,922,439],[375,300,17,0],[390,788,32,471],[844,334,486,17]]){
  const {surface,shelf}=drawOddballzPlaypen({...scene,stage:{width,height}});
  assert.deepEqual(shelf,{x,y,width:338,height:277},`${width}x${height}`);
  samePixels(surface,composed(scene,logo,{width,height,place:{x,y}}).pixels,`${width}x${height}`);
 }
 // Made at 1280 by 756, then made smaller: the shelf is pushed in by its top strip, never placed again; made larger,
 // it stays. Each stage is the same picture as one drawn afresh with the shelf where it is.
 const playpen=createOddballzPlaypen(scene,{width:1280,height:756}),places=[];
 for(const [width,height] of [[640,400],[1600,900],[375,300]]){
  playpen.resize({width,height});const {surface,shelf}=playpen.draw();places.push([width,height,shelf.x,shelf.y]);
  samePixels(surface,composed(scene,logo,{width,height,place:shelf}).pixels,`resized to ${width}x${height}`);
 }
 assert.deepEqual(places,[[640,400,302,370],[1600,900,302,370],[375,300,37,270]]);
});

test('the tree\'s bundle: a chosen bitmap background under the shelf, pixel for pixel from the bitmap file\'s own bytes',{skip:reason},async()=>{
 // ODD_MOON keeps every index (the page check draws it), OIC is partly and PLAIN wholly redrawn through the look-up.
 const pins={ODD_MOON:['141762b3ea904a6eee529675982686bfdaae84475bdca2f3e482644caca900d7','256935842ece6b17e048e0a79ec053c11d28ba960a416df4885f145c255abd8e',0],OIC:['7173e2181496e167c557139c78f4dc96b3f07f971a128719caaeadf753b2b8c1',null,1928],PLAIN:['52040709d177d702f1d27d00b2310814744488e105d421db411fd8b64a10fa58',null,1024]};
 const bundle=await treeBundle().open();
 for(const [name,[stage,canvas,remapped]] of Object.entries(pins)){
  const scene=await loadOddballzPlaypen(bundle,name==='PLAIN'?{}:{background:name}),{surface}=drawOddballzPlaypen({...scene,stage:{width:640,height:480}}),{rgb,colours}=scene;
  assert.equal(scene.background,name);
  // Stage pixel (x, y) is the original file's pixel (x mod width, y mod height), rows bottom-up and not padded, kept
  // when it is not 0 or 255 and the file's colour for it is the palette's, else the look-up's entry for that colour.
  const bmp=await bundle.file(`playpens/${name}.bmp`),view=new DataView(bmp.buffer,bmp.byteOffset),width=view.getInt32(18,true),height=view.getInt32(22,true),data=view.getUint32(10,true);
  assert.equal(width%4,0,name);let changed=0;
  const kept=p=>p!==0&&p!==255&&bmp[56+p*4]===rgb[p*3]&&bmp[55+p*4]===rgb[p*3+1]&&bmp[54+p*4]===rgb[p*3+2];
  for(let i=0;i<width*height;i++)changed+=!kept(bmp[data+i]);assert.equal(changed,remapped,name);
  const expected=composed(scene,(x,y)=>{const p=bmp[data+(height-1-y%height)*width+x%width];return kept(p)?p:colours.lookup[(bmp[54+p*4]&0xf0)<<4|bmp[55+p*4]&0xf0|(bmp[56+p*4]&0xf0)>>4];});
  samePixels(surface,expected.pixels,name);
  assert.equal(sha(surface.pixels),stage,name);
  if(canvas)assert.equal(sha(oddballzSurfaceRgba(surface,rgb)),canvas,name+': the canvas the page check pins');
 }
});

// ---- Milestone 6: the playpen of a first start, as the program starts (world.js): no creature out. ----
// An existing bundle can exercise startup without regenerating its assets.
const firstStartBundle=process.env.ODDBALLZ_TEST_FIRST_START_BUNDLE;
test('the tree\'s bundle: a first start shows the eggs in their crate and no creature, at every size and after resizes',{skip:firstStartBundle?false:reason},async t=>{
 const {loadOddballzHatching}=await import('../../web/oddballz/bundle.js');
 const fixture=firstStartBundle?readTreeBundle(firstStartBundle):treeBundle();
 if(firstStartBundle)t.after(()=>fixture.keeper.close?.());
 const bundle=await fixture.open(),scene=await loadOddballzPlaypen(bundle,{background:'Logo'});Object.assign(scene,await loadOddballzHatching(bundle,scene));
 // As the page binds them (app.js): the shelf's waves, which the creature's sounds are made with, on an output that
 // plays nothing.
 bindOddballzShelfWaves(scene,await loadOddballzShelfWaves(bundle),()=>({running:false,playWave(){}}));
 const tile=scene.tile,logo=(x,y)=>tile.pixels[(127-y%128)*tile.stride+x%128];
 assert.deepEqual([...scene.creatures.keys()],firstStartBundle?bundle.manifest.hatchable.map(h=>h.code):['HK','QP','AN','WA','DI','AE','LP']);assert.equal(scene.standFrame,scene.header.animations[1].first);
 // The creature is in its egg (hidden), the egg in the shelf: the stage is the milestone 3 composition, pixel for pixel,
 // with the shelf's toys from the strip the world's shelf draws them with: its start gives the Dropper's and the
 // Flavorizer's pictures the current paint (refreshOddballzShelfPaint, 1150:353d).
 const toyStrip=world=>(world.shelf.player??world.shelf.staticButtons)?.strip??scene.shelf;
 const desktop=createOddballzPlaypen(scene,{width:1280,height:757});
 assert.equal(desktop.creature,null,'the creature is hidden before hatching');
 assert.ok(desktop.being,'common animation resources initialize the hidden body');
 assert.ok(desktop.world.egg.holder===desktop.world.shelf,'the shelf owns the unhatched egg');
 assert.deepEqual([desktop.world.cat.gs.state,desktop.world.cat.sm.state,desktop.cursor],[0x1c,0x54,1000]);
 for(const [width,height] of [[1280,757],[900,557],[1500,907],[420,300]]){
  if(width!==1280)desktop.resize({width,height});
  const {surface,shelf}=desktop.draw();samePixels(surface,composed(scene,logo,{width,height,place:shelf,toys:toyStrip(desktop.world)}).pixels,`${width}x${height}`);
 }
 const phone=createOddballzPlaypen(scene,{width:390,height:781}),{surface,shelf}=phone.draw();
 samePixels(surface,composed(scene,logo,{width:390,height:781,place:shelf,toys:toyStrip(phone.world)}).pixels,'phone');
 // Updates with no pointer on the playpen change nothing visible.
 for(let i=0;i<40;i++)phone.update();
 samePixels(phone.draw().surface,composed(scene,logo,{width:390,height:781,place:shelf,toys:toyStrip(phone.world)}).pixels,'phone after 40 updates');
});
