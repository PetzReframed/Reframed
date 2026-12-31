// Tools > Breed (port addition): what the window (browser-breed-panel.js) and the tool (browser-breed-tool.js)
// share, and the window's service.
export const BROWSER_BREED_LIMITS=Object.freeze({count:Object.freeze([1,10]),age:Object.freeze([12,100]),generations:Object.freeze([0,20])});
export const BROWSER_BREED_SEXES=Object.freeze(['male','female','half']);
// The litters of one press: fours, then the rest (a litter of the original is 1 to 4).
export const browserBreedLitters=count=>Array.from({length:Math.ceil(count/4)},(_,i)=>Math.min(4,count-i*4));
// Multiple fathers for one female: kids split evenly in order across the chosen male parents.
export const browserBreedFatherShares=(count,fatherIds)=>{const base=Math.floor(count/fatherIds.length),extra=count%fatherIds.length;return fatherIds.map((fatherId,i)=>({fatherId,count:base+(i<extra?1:0)}));};
// Each kid's sex byte, or null for the game's own draw. Half and half: female and male in turn; with an odd
// number the last kid is the game's draw.
export const browserBreedSexes=(count,choice)=>Array.from({length:count},(_,i)=>choice==='male'?0:choice==='female'?1:choice==='half'?(count%2===1&&i===count-1?null:Number(i%2===0)):null);
// The mother of a pair: the female when exactly one of the two is female, otherwise the first chosen. She carries the
// litter, so kids of two kinds are of her kind.
export const browserBreedMother=(first,second)=>first.female!==second.female&&second.female?second:first;
// A pet's kind in the window ('cat', 'dog', 'pig', 'bunny') as Behavior Options names it (its tab), in the window's
// order of kinds.
export const BROWSER_BREED_KINDS=Object.freeze({cat:'catz',dog:'dogz',pig:'pigz',bunny:'bunnyz'});

// The service, as Cheat Options' (browser-cheat-options.js): each call runs at the Application's exclusive
// boundary. The game runs in a worker, where an error keeps only its message, so what the window must say in the
// player's language travels as data: {busy} while another operation runs, {refused: {code, args}} for a refusal.
// tool: {snapshot(), breed(request)} (browser-breed-tool.js).
export function createBrowserBreedOptions({runtimeSnapshot,isBusy=()=>false,allowed=()=>true,run,tool}={}){
 for(const [name,value]of Object.entries({runtimeSnapshot,isBusy,allowed,run}))if(typeof value!=='function')throw TypeError(`The Breed tool requires ${name}.`);
 if(typeof tool?.snapshot!=='function'||typeof tool?.breed!=='function')throw TypeError('The Breed tool requires its controls.');
 const {count,age,generations}=BROWSER_BREED_LIMITS,within=(value,[low,high])=>Number.isInteger(value)&&value>=low&&value<=high;let pending=false;
 const ready=()=>{const s=runtimeSnapshot();return s?.state==='initialized'&&s.phase===2;};
 const empty={pets:[],room:{most:0,free:0}};
 const current=extra=>JSON.parse(JSON.stringify({ready:ready(),...(ready()?tool.snapshot():empty),...extra}));
 async function perform(operation){
  if(!allowed())throw Error('The Breed tool is disabled for this game.');
  if(pending||isBusy())return{ready:false,busy:true,...empty};
  pending=true;
  try{return await run(()=>{if(!allowed())throw Error('The Breed tool is disabled for this game.');return operation();});}
  finally{pending=false;}
 }
 function validate(request){
  if(!request||typeof request!=='object'||Array.isArray(request))throw TypeError('Choose two parents.');
  const {firstId,secondId,fatherIds,count:wanted,age:chosenAge=null,sex=null,tree=null,destination='case'}=request;
  if(Object.keys(request).some(key=>!['firstId','secondId','fatherIds','count','age','sex','tree','destination'].includes(key)))throw TypeError('Unsupported Breed argument.');
  if(typeof firstId!=='string'||!firstId)throw TypeError('Choose two parents.');
  if(fatherIds!==undefined){
   if(secondId!==undefined)throw TypeError('Choose either a second parent or multiple male parents.');
   if(!Array.isArray(fatherIds)||fatherIds.length<2||fatherIds.length>count[1]||fatherIds.some(id=>typeof id!=='string'||!id))throw TypeError('Choose at least two male parents.');
  }else if(typeof secondId!=='string'||!secondId)throw TypeError('Choose two parents.');
  if(!within(wanted,count))throw TypeError(`Choose ${count[0]} to ${count[1]} kids.`);
  if(fatherIds!==undefined&&wanted<fatherIds.length)throw TypeError(`Choose at least ${fatherIds.length} kids.`);
  if(chosenAge!==null&&!within(chosenAge,age))throw TypeError(`Choose an age from ${age[0]} to ${age[1]}.`);
  if(sex!==null&&!BROWSER_BREED_SEXES.includes(sex))throw TypeError('Choose male, female or half and half.');
  if(tree!==null&&tree!=='none'&&!within(tree,generations))throw TypeError(`Keep ${generations[0]} to ${generations[1]} generations, or none.`);
  if(!['case','room'].includes(destination))throw TypeError('Choose where the kids go.');
  // Copied before queuing, so a change of the caller's form cannot change a waiting request.
  return fatherIds!==undefined?{firstId,fatherIds:[...fatherIds],count:wanted,age:chosenAge,sex,tree,destination}:{firstId,secondId,count:wanted,age:chosenAge,sex,tree,destination};
 }
 return Object.freeze({
  snapshot:()=>perform(()=>current()),
  apply(request){const command=validate(request);return perform(async()=>{
   if(!ready())return current({refused:{code:'start',args:{}}});
   try{return current({result:await tool.breed(command)});}
   catch(error){if(typeof error?.breedCode!=='string')throw error;return current({refused:{code:error.breedCode,args:error.breedArgs}});}
  });},
 });
}
