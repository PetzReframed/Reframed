import {dirtyOddballzPhysicalOwner} from './physical-owner.js';

// 1048:33af/36b4 retain the unmodified FLM bytes for +70 (3a5e).
// The decoded artwork may be shared by several worlds, while the native
// replacement buffer belongs to a single filmstrip player.
const originalStrips=new WeakMap();

function restoreFrames(player,indices){
 const current=player.strip,original=originalStrips.get(current)??current;
 const frames=current.frames.slice();
 for(const i of indices){
  if(!original.frames[i])throw Error(`Flavor frame ${i} is outside the filmstrip.`);
  frames[i]=original.frames[i];
 }
 const strip={...original,frames,named:name=>frames[original.named(name).index]};
 originalStrips.set(strip,original);player.strip=strip;
 return frames;
}

function replacePixels(frames,indices,source,destination,pattern){
 for(const i of indices){
  const frame=frames[i];
  // Geometry-only strips have no FLM backing. Their rectangles and frame
  // names still participate in the Shelf's native layout.
  if(!frame.pixels)continue;
  const pixels=new Uint8Array(frame.pixels);
  for(let y=0;y<frame.height;y++){
   const start=y*frame.stride,patternRow=pattern?(y%pattern.height)*pattern.stride:0;
   for(let x=0;x<frame.stride;x++){
    if(pixels[start+x]===source)pixels[start+x]=pattern?pattern.pixels[patternRow+x%pattern.width]:destination;
   }
  }
  frames[i]={...frame,pixels};
 }
}

function applyFlavor(player,indices,flavor,colours,checkPatternCount){
 if(indices.every(i=>player.strip.frames[i]&&!player.strip.frames[i].pixels))return;
 const frames=restoreFrames(player,indices);
 if(flavor<16){
  // The 8-bit shell sets the ramp's first index and stride to 10.
  const source=colours.index(250),destination=colours.index(10+10*flavor+2);
  replacePixels(frames,indices,source,destination,null);return;
 }
 const patterns=colours.patterns;
 if(checkPatternCount&&flavor-16>=(patterns?.length??0))return;
 if(!patterns)throw Error('A patterned flavor requires the original shell pattern table.');
 const n=flavor-16;
 // The physical tube checks +40e before reading +414. The Shelf reads
 // the selected pattern directly after the solid-color comparison.
 const pattern=patterns[n];
 if(!pattern||pattern.width<=0||pattern.height<=0||pattern.stride<pattern.width||
    !pattern.pixels||pattern.pixels.length<pattern.height*pattern.stride)
  throw Error(`Flavor ${flavor} requires its decoded pattern bitmap.`);
 replacePixels(frames,indices,colours.index(250),0,pattern);
}

// 1150:38b8, the seven frames beginning at BarsA.
export function remapOddballzFlavorFrames(player,indices,flavor,colours,checkPatternCount=false){
 applyFlavor(player,indices,flavor,colours,checkPatternCount);
}

// 1130:23c7 passes frame -1. In retail Food.flm this covers GrabbedA,
// GrabLoopA, DroppedA and PlayLoopA through PlayLoopE, including every
// unnamed continuation frame and every byte of row padding.
export function remapOddballzFoodTube(tube,flavor,colours){
 if(!tube.player)return;
 const indices=tube.player.strip.frames.map((_,i)=>i);
 applyFlavor(tube.player,indices,flavor,colours,true);
 dirtyOddballzPhysicalOwner(tube);
}
