import {createNativeLnzSaveReading} from './native-lnz-save-reading.js';
// Reframed correction: the original eye gene is still one color. Retain the
// already selected parent's visible asymmetric iris-outline pair in ordinary
// offspring LnZ, without another draw or a serialized gene/metadata extension.
const selections=new WeakMap();
export function beginNativeEyePairSelection(selector){const value={selector,side:null,previous:selections.get(selector)};selections.set(selector,value);return value;}
export function recordNativeEyeColorParent(selector,side){const value=selections.get(selector);if(!value)return false;value.side=side;return true;}
export function endNativeEyePairSelection(value){if(!value)return;if(value.previous)selections.set(value.selector,value.previous);else selections.delete(value.selector);}
function indices(lnz){if(!lnz)return null;const a=lnz.field8a8,b=lnz.field8ac,count=(lnz.field8+lnz.fieldc)|0;return Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a!==b&&a<count&&b<count&&a<512&&b<512?[a,b]:null;}
export function applyNativeEyePairInheritance(world,selection,aggregate,mother,father){
 if(selection?.side!==0&&selection?.side!==1)return;
 const parent=(selection.side===0?mother:father)?.execution?.field4b64?.field1414;
 if(!parent)return;
 for(const field of['field1e274','field3c4e8']){
  const source=parent[field],target=aggregate[field],from=indices(source),to=indices(target);if(!from||!to)continue;
  const left=source.fielde7d4[from[0]],right=source.fielde7d4[from[1]];
  if(!Number.isInteger(left)||!Number.isInteger(right)||left<0||right<0||left>255||right>255||left===right)continue;
  if(target.fielde7d4[to[0]]===left&&target.fielde7d4[to[1]]===right)continue;
  // SaveWriting prefers an existing text stream: retire it before changing the
  // materialized arrays, so the next ordinary save publishes the corrected pair.
  if(target.field8b4)createNativeLnzSaveReading(world).clear(target);
  target.fielde7d4[to[0]]=left;target.fielde7d4[to[1]]=right;
 }
}
