// Browser regression helper: real public adoption constructs the pet. Only the
// first adult LnZ seed is a controlled input; parsing, textures and genetics run.
import {createNativeLnzLoading} from '../../web/petz/native-lnz-loading.js';
import {getNativeBreedVtableEvidence} from '../../web/petz/native-breed-startup-values.js';
const requireValue=(ok,message)=>{if(!ok)throw Error(message);};
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
export function installSeed(R,{breed,seed}){
 requireValue(['Pig','Bunny'].includes(breed)&&Number.isInteger(seed)&&seed>0,'Valid appearance breed/seed required');
 const {world}=R.owners,normal=world.initializeNativeBreedNormal;
 requireValue(typeof normal==='function'&&!world.pigBunnyAppearanceSeed,'Uninstrumented native initializer required');
 const probe={breed,seed,observed:[],completed:false,restore(){world.initializeNativeBreedNormal=normal;}};
 world.pigBunnyAppearanceSeed=probe;
 world.initializeNativeBreedNormal=function(actor,...args){
  const name=getNativeBreedVtableEvidence(actor.execution.field0)?.name;
  if(name!==`${breed}.${breed==='Pig'?'dog':'cat'}`)return normal.call(this,actor,...args);
  const prior=world.loadPetLnzMember;let first=true;
  world.loadPetLnzMember=function(owner,lnz,path,reference,inputSeed){
   const selected=owner===actor&&first;
   if(selected)first=false;
   const used=selected?seed:inputSeed;
   const row={path:text(path),inputSeed,usedSeed:used,savedText:lnz.field8b4!==null&&lnz.field8b4!==0};
   if(prior)prior.call(this,owner,lnz,path,reference,used);
   else createNativeLnzLoading(world).load(lnz,path,reference,used);
   row.resultSeed=lnz.field8b0.field104;probe.observed.push(row);
  };
  try{const result=normal.call(this,actor,...args);requireValue(!first,'Adult LnZ load reached');probe.completed=true;return result;}
  finally{if(prior===undefined)delete world.loadPetLnzMember;else world.loadPetLnzMember=prior;probe.restore();}
 };
 return{breed,seed};
}
function appearance(lnz,heap){
 const bytes=heap.bytes(lnz),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),word=o=>d.getInt32(o,true),n=word(8),added=word(12),total=n+added;
 const words=(at,count)=>Array.from({length:count},(_,i)=>word(at+i*4));
 const textures=Array.from({length:lnz.field8cc.field4},(_,i)=>{const texture=heap.readPointer(lnz.field8cc.field0,i*4);return text(heap.bytes(texture,0x18,260)).toLowerCase();});
 const balls=Array.from({length:n},(_,i)=>[0xdfd4,0xe7d4,0x1ca70,0xefd4,0x1d270,0xf7d4].map(at=>word(at+i*4)).concat(lnz.field8dc[i].field0));
 const paint=[];
 for(let ball=0;ball<total;ball++){
  const rows=lnz.field8dc[ball].field8;
  for(let i=0;i<rows.field4;i++){
   const raw=heap.bytes(rows.field0,i*144,144),v=new DataView(raw.buffer,raw.byteOffset,raw.length);
   paint.push([ball,...[0,8,16].map(o=>v.getFloat64(o,true)),...[0x18,0x1c,0x20,0x24,0x34,0x38,0x48].map(o=>v.getInt32(o,true)),v.getUint8(0x44)]);
  }
 }
 return{moves:Array.from({length:word(0x12904)},(_,i)=>words(0x12908+i*20,5)),balls,addBalls:Array.from({length:added},(_,i)=>words(0x15110+i*56,14)),scales:words(0x118fc,2),eyelids:[word(0x35c0),word(0x35c8)],textures,paint,omissions:Array.from(bytes.subarray(0x35cc,0x35cc+total)),linez:Array.from({length:word(0x37cc)},(_,i)=>words(0x37d4+i*40,10))};
}
export function signatureForInfo(info,heap){const aggregate=info.field1414;return{adult:appearance(aggregate.field1e274,heap),young:appearance(aggregate.field3c4e8,heap)};}
export function snapshotSample(R,{slot}){
 const {world,heap}=R.owners,s=world.global66aacc.execution;
 requireValue(slot===0||slot===1,'Actual preview slot required');
 const actor=s[`field${(0x3cf0+slot*16).toString(16)}`];requireValue(actor,'Preview created');
 const info=actor.execution.field4b64,signature=signatureForInfo(info,heap),probe=world.pigBunnyAppearanceSeed;
 requireValue(probe?.completed,'Seeded real initializer completed');
 const aggregate=info.field1414,seed=aggregate.field5a75c;
 requireValue(seed===probe.seed,'Stored seed matches controlled input');
 requireValue(probe.observed.length>=2&&probe.observed.every(r=>r.resultSeed===seed&&!r.savedText),'Fresh adult and young use same seed, not saved appearance');
 const names=signature.adult.textures.map(p=>p.split('\\').at(-1));
 const group=probe.breed==='Bunny'?(names.includes('bunnybrown2.bmp')?'brown':names[0]==='cottonwhite.bmp'?'white':names[1]==='terrypink.bmp'?'pink':'albino'):({190:'large',170:'normal',140:'dark'}[signature.adult.scales[0]]??'unknown');
 return{breed:probe.breed,seed,slot,group,observed:probe.observed,signature,primaryColors:bunnyPrimaryColors(R,slot)};
}

function bunnyPrimaryColors(R,slot){const a=R.owners.world.global66aacc.execution[`field${(0x3cf0+slot*16).toString(16)}`],all=a.execution.field4b64.field1414;return Object.fromEntries([['adult',all.field1e274],['young',all.field3c4e8]].map(([name,l])=>[name,Array.from(l.fieldd7d4).slice(0,l.field8)]));}

export function expectedBunnyPalette({group,profile,authored,palette,lookup}) {
 const lines=profile.split(/\r?\n/),start=lines.findIndex(s=>s.trim()==='[Ballz Info]');if(start<0)throw Error('Original Ballz Info absent');const rows=[];
 for(const line of lines.slice(start+1)){if(!line.trim()||line.trimStart().startsWith('['))break;if(/^\s*(;|\/\/)/.test(line))continue;rows.push((line.split(/;|\/\//)[0].match(/-?\d+(?:\.\d+)?/g)??[]).map(Number));}
 if(rows.some(row=>row.length<2||row.some(n=>!Number.isFinite(n))))throw Error('Invalid original numeric Ballz row');
 if(rows.length!==67)throw Error('Expected original67 Bunny base balls');
 const definition=n=>({0:244,8:248,9:7,255:245}[n]??n);
 const map=n=>{if(group==='white'||n<0||[0,8,9,255].includes(n))return definition(n);const o=n*4;if([0,1,2].every(c=>authored[o+c]===palette[o+c]))return n;return lookup[((authored[o]&240)<<4)|(authored[o+1]&240)|(authored[o+2]>>>4)];};
 return {primary:rows.map(r=>r[7]>=0&&r[0]>=10&&r[0]<150?r[0]:map(r[0])),outline:rows.map(r=>map(r[1])),authoredHead:rows[24][0]};
}

export function assertBunnyPalette(expected,primary,signature) {
 for(const age of ['adult','young']) {
  if(JSON.stringify(primary[age])!==JSON.stringify(expected.primary))throw Error(`${age} original-palette primary colors differ`);
  for(let i=0;i<67;i++)if(signature[age].balls[i][1]!==expected.outline[i])throw Error(`${age} outline${i} differs`);
 }
}
export function verifyPalette(R,{slot,group,profiles,authored}) {
 const {world}=R.owners,palette=world.getNativeBitmapDibPalette(),lookup=world.getNativeBitmapPaletteLookup();
 const profile=profiles[({white:'BN',pink:'BUNNYPINK',brown:'BUNNYBROWN',albino:'BUNNYALBINO'})[group]];
 const expected=expectedBunnyPalette({group,profile,authored,palette,lookup}),actual=bunnyPrimaryColors(R,slot),sample=snapshotSample(R,{slot});
 assertBunnyPalette(expected,actual,sample.signature);
 const index=expected.primary[24];
 return {group,expectedPrimary:expected.primary,actualPrimary:actual,head24:{authoredIndex:expected.authoredHead,gameIndex:index,rgb:Array.from(palette.slice(index*4,index*4+3)).reverse()},scope:'original profile primary and outline colors, adult and young; controlled original LnZ seed'};
}
