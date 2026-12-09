import {fillNativePaletteSpan,copyNativeTextureSpan} from './native-palette-spans.js';

// The pixel stage of the surface line routine 4684a0's row loop. The Ballz
// drawing kernel (native-ballz-draw-kernel.js, surface) collects a line's rows
// into a job and calls this to write them. A job holds:
// - rows: four Int32 values a row (first and last column, the pixel offset of
//   its column 0, the texture offset of its column 0), count rows long;
// - pixels, palette and texture (or null): byte arrays the kernel checked to be
//   plain, unshared and in other buffers than the pixels, every row lying wholly
//   inside the pixels and its texels inside the texture, the palette whole;
// - mode, fill, left and right: the pen's +38 mode and its three colours.
// The rows are written as the per-row loop writes them: in row order, each
// row's left border, middle and right border in turn. This reads only the job
// and writes only the pixels inside its rows; it makes no other call (the span
// functions keep only their own view memos), so it can run wherever its inputs are.
export function drawNativeLineRows(job,selective,shift){
 const {rows,pixels,palette,texture,mode,fill,left,right}=job;
 // A solid row in the fill colour on both borders is one fill: 4684a0 writes
 // its border pixels in that same colour.
 const bordered=mode===0&&!(texture===null&&left===fill&&right===fill);
 for(let r=0,e=job.count*4;r<e;r+=4){
  const start=rows[r],end=rows[r+1],at=rows[r+2],source=rows[r+3];
  let first=start,last=end;
  if(bordered){
   // A row of one or two pixels is all left border.
   if(((end-start+1)|0)<=2){fillNativePaletteSpan(pixels,palette,at+start*3,end-start+1,left);continue;}
   fillNativePaletteSpan(pixels,palette,at+start*3,1,left);first=start+1;last=end-1;
  }
  if(texture!==null)copyNativeTextureSpan(pixels,palette,at+first*3,texture,source+first,last-first+1,selective,shift);
  else fillNativePaletteSpan(pixels,palette,at+first*3,last-first+1,fill);
  if(bordered)fillNativePaletteSpan(pixels,palette,at+end*3,1,right);
 }
}
