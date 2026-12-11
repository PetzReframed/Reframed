import {mutationRate} from './native-mutation-rates.js';
import {createNativeLnzSaveReading} from './native-lnz-save-reading.js';
import {NATIVE_GENOME_PALETTE_CANDIDATES} from './native-genome-phenotypes.js';
import {randomSample} from './goal-selection.js';
// Reframed correction: the original eye gene is still one color. Retain the
// already selected parent's visible asymmetric iris-outline pair in ordinary
// offspring LnZ. Matching-eyed offspring can acquire a rare asymmetric pair
// using the same saved appearance, without a gene or file-format extension.
const selections=new WeakMap();
export function beginNativeEyePairSelection(selector){const value={selector,side:null,previous:selections.get(selector)};selections.set(selector,value);return value;}
export function recordNativeEyeColorParent(selector,side){const value=selections.get(selector);if(!value)return false;value.side=side;return true;}
export function endNativeEyePairSelection(value){if(!value)return;if(value.previous)selections.set(value.selector,value.previous);else selections.delete(value.selector);}
function indices(lnz){if(!lnz)return null;const a=lnz.field8a8,b=lnz.field8ac,count=(lnz.field8+lnz.fieldc)|0;return Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a!==b&&a<count&&b<count&&a<512&&b<512?[a,b]:null;}
const color=v=>Number.isInteger(v)&&v>=0&&v<=255;
function writePair(world,target,to,left,right){
 if(target.fielde7d4[to[0]]===left&&target.fielde7d4[to[1]]===right)return;
 // SaveWriting prefers an existing text stream: retire it before changing the
 // materialized arrays, so the next ordinary save publishes the corrected pair.
 if(target.field8b4)createNativeLnzSaveReading(world).clear(target);
 target.fielde7d4[to[0]]=left;target.fielde7d4[to[1]]=right;
}
export function applyNativeEyePairInheritance(world,selection,aggregate,mother,father){
 if(selection?.side!==0&&selection?.side!==1)return;
 const parent=(selection.side===0?mother:father)?.execution?.field4b64?.field1414;
 if(!parent)return;
 const symmetric=[];
 for(const field of['field1e274','field3c4e8']){
  const source=parent[field],target=aggregate[field],from=indices(source),to=indices(target);if(!from||!to)continue;
  const left=source.fielde7d4[from[0]],right=source.fielde7d4[from[1]];
  if(!color(left)||!color(right))continue;
  if(left!==right){writePair(world,target,to,left,right);continue;}
  const base=target.fielde7d4[to[0]];
  if(color(base)&&base===target.fielde7d4[to[1]])symmetric.push({target,to,base});
 }
 // Port addition: one 1% roll per offspring, only when both age phases are
 // symmetric. Keep inherited odd eyes intact, including age-specific pairs.
 if(symmetric.length!==2)return;
 const draw=()=>randomSample(()=>world.nextRandom())>>2;
 if(draw()%100>=mutationRate(world,'heterochromia'))return;
 const side=draw()%2,candidates=NATIVE_GENOME_PALETTE_CANDIDATES[0].filter(v=>symmetric.every(p=>p.base!==v)),chosen=candidates[draw()%candidates.length];
 for(const {target,to,base}of symmetric)writePair(world,target,to,side===0?chosen:base,side===1?chosen:base);
}
