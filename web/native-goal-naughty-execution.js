import {randomSample} from './goal-selection.js';
// Goal61 Naughty543e50..543eca, chooser490a60..490a95. No owner calls,
// RTTI, automatic objects or EH. Each rand import is read independently.
export function createNativeGoalNaughtyExecution(world){
 const sample=()=>randomSample(()=>{if(typeof world.nextRandom!=='function')throw Error('Native naughty goal requires nextRandom.');return world.nextRandom();})>>2;
 function execute(_owner,token){
  const status=token.field34;token.flag139=1;
  if(status!==0){if(status>2&&status<=4)token.field34=5;return;}
  token.flag138=1;
  if(sample()%100<80){token.field44=57;token.field68=[575,576,577,578][sample()%4];}
  else token.field44=58;
 }
 return{execute};
}
