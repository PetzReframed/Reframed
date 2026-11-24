// A ball's texture as the original program keeps it (ODDBALLZ.WAD, XPLAT\XTEXTURE.CPP, segment 10a0; addresses are
// Ghidra selector:offset). Each ball whose [Ballz Info] names an entry of [Texture List] gets its own texture object
// (1030:1dd2), loaded from that entry's bitmap (10a0:10ca, 10a0:15b1) into a shared 128 by 64 picture; when a ball is
// drawn (1030:81fe) the texture is made ready for the ball's colour (10a0:080f, its virtual +200) and the drawing adds a
// colour step to every pixel (10a0:20e5, +0xcc).
import {readOddballzBitmapFrame} from './art.js';
import {ODDBALLZ_RAMPS} from './raster.js';
const fail=message=>{throw Error(message);};
// 10a0:10ca: whatever size the ball's setup asks for, the texture is 128 by 64 (its rectangle 0, 0, 128, 64; rows of
// 128 bytes).
export const ODDBALLZ_TEXTURE=Object.freeze({width:128,height:64});

// Shell +414 owns an XTexture loaded by 11a0:026a. Setup 10a0:10ca
// fixes its picture at 128 by 64 even for the shell's 128/128 arguments.
// With the original mode WORD still -1, +4 (10a0:0c1c) locks the raw
// top-down picture. Filmstrip +6c consumes it row by row, without shading.
export function createOddballzPaintPreview(pixels){
 const {width,height}=ODDBALLZ_TEXTURE;
 if(!(pixels instanceof Uint8Array)||pixels.length!==width*height)fail('A paint preview requires 128 by 64 indexed texture pixels.');
 return {width,height,stride:width,pixels};
}
// 10a0:15b1: the bitmap is read as the program reads a filmstrip's bitmap (Filmstrip virtual +0x20, 1048:23b4; art.js
// readOddballzBitmapFrame, transparent index 250) and its frame laid over the 128 by 64 picture from the frame's corner
// in steps of its size, skipping the transparent index. Only a frame that covers the picture exactly, with no
// transparent pixel, is taken here: the picture's other bytes would be what the memory held.
export function readOddballzTexture(bmp,rgb,colours){
 const frame=readOddballzBitmapFrame(bmp,rgb,colours,250),{width,height}=ODDBALLZ_TEXTURE,clear=colours.index(250);
 if(frame.left!==0||frame.top!==0||frame.width!==width||frame.height!==height)fail(`A texture of ${frame.width} by ${frame.height} is not ported (only ${width} by ${height}).`);
 const pixels=new Uint8Array(width*height);
 // A frame's rows are stored bottom-up; the picture's rows run top-down, as the surface the program draws on.
 for(let y=0;y<height;y++)pixels.set(frame.pixels.subarray((height-1-y)*frame.stride,(height-1-y)*frame.stride+width),y*width);
 if(pixels.includes(clear))fail('A texture with transparent pixels is not ported.');
 return pixels;
}
// The re-shading of a texture's pixels (10a0:1afd copies them from DS:234e and DS:23b2): row = the shade inside the
// ball's ramp (0 to 9), column = the pixel's place inside its own ramp; the answer is a place in a ramp.
export const ODDBALLZ_TEXTURE_SHADES=Object.freeze({
 single:Uint8Array.of(0,1,1,2,2,3,3,4,4,5, 0,1,1,2,3,3,4,5,5,6, 0,1,2,2,3,4,5,6,6,7, 0,1,2,3,4,5,5,6,7,8, 0,1,2,3,4,5,6,7,8,9,
  1,2,3,4,5,5,6,7,8,9, 2,3,4,4,5,6,7,7,8,9, 3,4,4,5,6,6,7,8,8,9, 4,5,5,6,6,7,7,8,8,9, 5,5,6,6,7,7,8,8,9,9),
 multi:Uint8Array.of(0,0,0,1,1,1,2,2,2,2, 1,1,1,1,2,2,3,3,4,4, 2,2,2,2,2,3,4,4,5,6, 3,3,3,3,4,5,5,6,7,8, 4,4,4,4,4,5,6,7,8,9,
  5,6,6,7,7,8,8,8,9,9, 5,5,6,6,7,7,8,8,9,9, 6,6,6,7,7,7,8,8,9,9, 6,5,5,6,6,7,7,8,8,9, 7,7,7,8,8,8,8,9,9,9)});
// 10a0:080f with 10a0:1bc6 and 10a0:20e5: the texture ready for colour (in 10..170) in mode 0 (a single-colour texture:
// [Texture List]'s flag 1) or 1 (multi-colour): shade = (colour - 10) % 10; each pixel p becomes
//  mode 0: table single[shade][(p - 10) % 10] + 10, and the drawing adds (colour - 10) / 10 * 10 (the ball's ramp);
//  mode 1: (p - 10) / 10 * 10 + 10 + table multi[shade][(p - 10) % 10], and the drawing adds 0.
// Pixels are bytes; p - 10 below 0 reads before a table's row (not taken here). Answers what raster.js draws from.
const READY=new WeakMap();
export function oddballzTextureFor(pixels,mode,colour){
 const {first,length,textureLast}=ODDBALLZ_RAMPS;
 if(colour<first||colour>textureLast)fail(`The colour ${colour} takes no texture.`);
 if(mode!==0&&mode!==1)fail(`Texture mode ${mode}.`);
 const shade=(colour-first)%length,table=mode===0?ODDBALLZ_TEXTURE_SHADES.single:ODDBALLZ_TEXTURE_SHADES.multi;
 // The ready pixels depend only on the texture's bytes, the mode and the shade, and every textured ball and line asks
 // for them at every drawing: they are made once for each of the twenty (mode, shade) pairs of a texture and kept
 // with it. A texture's bytes are never written after it is read (a new texture is a new array), and what is kept is
 // only read by the drawing.
 let ready=READY.get(pixels);if(!ready)READY.set(pixels,ready=new Array(2*length));
 let out=ready[mode*length+shade];
 if(!out){
  out=new Uint8Array(pixels.length);
  for(let i=0;i<pixels.length;i++){
   const p=pixels[i]-first;if(p<0)fail('A texture pixel below the first ramp is not ported.');
   out[i]=(mode===0?0:Math.trunc(p/length)*length)+first+table[shade*10+p%length];
  }
  ready[mode*length+shade]=out;
 }
 const {width,height}=ODDBALLZ_TEXTURE;
 return{pixels:out,stride:width,left:0,top:0,right:width,bottom:height,add:mode===0?Math.trunc((colour-first)/length)*length:0};
}
