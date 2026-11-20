import {createNativeSpriteHole,isNativeHoleTable} from '../../web/petz/native-sprite-hole.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
const rect=a=>{const s=a.execution;return[s.field140,s.field144,s.field148,s.field14c];};
const live=R=>R.owners.manager.actors.slice(0,R.owners.manager.actorCount).filter(Boolean);
function snapshot(R,a){const{heap:h,world:w}=R.owners,s=a.execution;return{token:h.token(a),id:s.field3694&65535,table:s.field0.address??s.field0.rva,module:s.field0.module?.container??null,rect:rect(a),inArea:s.field3b64===w.global66a820,held:s.field3c38===w.global66a338,holder:s.field3c4c.fieldc?h.token(s.field3c4c.fieldc):0,state:a===globalThis.__carpetHoleProof?.carpet?s.field3c6c:null};}
export function prepare(R){
 if(!R.debugOptions.status().paused||globalThis.__carpetHoleProof)throw Error('Requires one public paused setup');
 const{world:w}=R.owners,area=w.global66a820,name=String.fromCharCode(...area.field32a).split('\0')[0];
 if(name!=='Back Yard'||live(R).some(a=>isNativeHoleTable(a.execution.field0)))throw Error('Requires Back Yard with no existing Hole');
 const point={field0:550,field4:500},floor=createNativePetRestoredAdmission(w).floor(area,area.field0,point),surface=createNativeAlpoEventSound(w).areaVirtual(area,area.field0,0xb4,point);
 if(floor>point.field4||![1,2,11].includes(surface))throw Error('Controlled point is not valid native ground');
 const hole=createNativeSpriteHole(w).makeHoleHere(area,point);if(!hole||!isNativeHoleTable(hole.execution.field0)||hole.execution.field3b64!==area)throw Error('Factory did not register canonical Hole in Area');
 globalThis.__carpetHoleProof={world:w,hole,carpet:null,rows:[],active:null,overflow:false,observerError:null,snapshot:a=>snapshot(R,a)};
 return{point:[550,500],floor,surface,hole:snapshot(R,hole)};
}
export function state(R){const p=globalThis.__carpetHoleProof;return{tick:R.owners.world.getShlGlobals().field368,hole:p?snapshot(R,p.hole):null,carpets:live(R).filter(a=>a.execution.field0.module?.container==='Toyz/Blue Carpet.toy'&&(a.execution.field3b64===R.owners.world.global66a820||a.execution.field3c38===R.owners.world.global66a338)).map(a=>snapshot(R,a)),rows:p?.rows??[],overflow:p?.overflow??false,observerError:p?.observerError??null};}
export function arm(R){const p=globalThis.__carpetHoleProof,c=live(R).filter(a=>a.execution.field0.module?.container==='Toyz/Blue Carpet.toy'&&a.execution.field3c38===R.owners.world.global66a338);if(!p||p.carpet||c.length!==1)throw Error('Requires exactly one publicly held Carpet');p.carpet=c[0];return state(R);}
export function placement(R){const p=globalThis.__carpetHoleProof,a=p.carpet,s=a.execution,f=createNativeFilmstripFrames(R.owners.world),film=s.field3c24,first=f.find(film,'Unroll'),count=f.count(film,first);if(first<0||count<1)throw Error('Missing original Unroll frames');const current=f.rectangle(film,{},(film.field112<<16)>>16),last=f.rectangle(film,{},first+count-1),r=rect(a),dx=r[0]-current.field0,dy=r[1]-current.field4,expanded=[last.field0+dx,last.field4+dy,last.field8+dx,last.fieldc+dy],hole=rect(p.hole),sh=R.owners.world.getShlGlobals();return{expanded,hole,cursor:[sh.field2f8,sh.field2fc],destination:[sh.field2f8+(hole[0]+hole[2]-expanded[0]-expanded[2])/2,sh.field2fc+(hole[1]+hole[3]-expanded[1]-expanded[3])/2]};}
export function remove(){const p=globalThis.__carpetHoleProof;if(p?.active)throw Error('Cannot remove active observer');delete globalThis.__carpetHoleProof;}
