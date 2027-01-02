import {createNativeFudgerControls} from './native-fudger-controls.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {randomSample} from './goal-selection.js';

// Equine gait distance/energy thresholds for Horsez (.horse).
export const HORSE_GAIT_THRESHOLDS = Object.freeze({
 walkMax: 160,
 trotMax: 320,
 canterMax: 520,
 gallopEnergyMin: 30,
});
export function horseGaitForDistance(distance, energy = 50) {
 if (distance > HORSE_GAIT_THRESHOLDS.canterMax && energy >= HORSE_GAIT_THRESHOLDS.gallopEnergyMin) return 'gallop';
 if (distance > HORSE_GAIT_THRESHOLDS.trotMax) return 'canter';
 if (distance > HORSE_GAIT_THRESHOLDS.walkMax) return 'trot';
 return 'walk';
}

// State4 ordinary action choice525f50..52665f. These are the caller's live
// automatic bytes, including the target pointer, distance and selection flags.
export function createNativePetLocomotionChoice(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native locomotion choice requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native locomotion choice requires synchronous ${name}.`);return r;};
 function choose(actor,raw,views,oldAction,near,invoke){
  const s=actor.execution,v=(slot,...args)=>invoke(actor,slot,...args),nil=x=>x===null||x===0;
  const random=()=>((randomSample(()=>call('nextRandom'))>>2)%100);
  const area=()=>!nil(call('getShell').field30),viewport=()=>views.record(0x2c,4).field0;
  const rate=n=>createNativeFudgerControls(actor,world).setAimRate(0x1e0,n);
  const action=(id,aim,flag=false)=>{if(aim!==undefined)rate(aim);s.field3dc0=id;if(flag)raw[3]=1;};
  const trait=index=>{const t=nativePetzInfoTraits(s.field4b64.field9b0.field0)[index],table=t.field0;return table?.address===0x5a95bc?t.field4:call('invokeNativePetLocomotionTrait',t,table,0xc);};
  const walking=()=>[5,8,9,10].some(id=>oldAction===v(0x8b4,id));
  function fast(){rate(800);const energy=v(0x72c,actor,8);s.field3dc0=energy>30&&raw[2]===0?19:20;}
  if(s.flag3d73!==0&&invoke(views.record(12,4).field0,0x27c)>=5){fast();return;}
  if(viewport()===3&&raw[9]===0&&raw[10]===0&&s.flag3d72===0&&s.flag3d73===0&&s.field3d84!==8){action(12,600,true);return;}
  if(!nil(s.field3ef4)&&(s.field4900&65535)===65535){
   const m=s.field3d50,current=m.field0?.address===0x5bf1ec?m.field14[0]:call('callNativePetManagerVirtual',m,0xc);
   if(current.field4!==25){action(6,100,true);return;}
  }
  const mode=s.field3d84;
  if(mode===5||mode===6){action(6,100,true);return;}
  if(mode===4){action(8,100);return;}
  if(mode===7){action(31,100);return;}
  if(mode===8){action(21,800);return;}
  if(mode===3){action(12,600);return;}
  if((nil(v(0x908))||v(0x908).flag17===0)&&trait(5)>=50&&area()){
   const chance=Math.trunc(((v(0x72c,actor,5)-50)|0)/2);
   if(random()<chance&&walking()&&v(0x2e8,6)<=50&&viewport()===1&&nil(s.field3ef4)){
    v(0x610,0);action(407);return;
   }
  }
  if(trait(3)>=50&&area()){
   const ball=s.field3310;
   if(ball!==v(0xe8,3)){
    const chance=Math.trunc(((v(0x72c,actor,3)-50)|0)/2);
    if(random()<chance&&walking()&&v(0x2e8,6)<=50&&viewport()===1&&nil(s.field3ef4)){
     v(0x610,0);action(408);return;
    }
   }
  }
  if((v(0x72c,actor,1)>98||v(0x72c,actor,2)>95)&&random()<3&&area()&&viewport()===1){action(512);return;}
  let distance=new DataView(raw.buffer,raw.byteOffset,raw.byteLength).getInt32(4,true);
  if((distance>300||(s.flag3d73!==0&&distance>250))&&raw[11]===0){
   const value=v(0x72c,actor,0),mapped=v(0x410,0,40,20);
   if(value>mapped&&v(0x72c,actor,2)<90){
    rate(800);const energy=v(0x72c,actor,8);s.field3dc0=energy>=30&&raw[2]===0?19:20;return;
   }
   distance=new DataView(raw.buffer,raw.byteOffset,raw.byteLength).getInt32(4,true);
  }
  if(area()&&random()<10&&v(0x2e8,6)>50&&walking()&&viewport()===1){action(476);return;}
  if(area()&&v(0x2e8,6)<=50&&(v(0x72c,actor,0)<10||(distance<250&&v(0x72c,actor,0)<30)||near)){
   if(v(0x72c,actor,8)<30&&random()<10&&area()){action(11,undefined,true);return;}
   action(4,100,true);
   if(near){v(0x3c4);v(0x568);if(v(0x94,1)===0)v(0x8c8,114,1,1);}
   return;
  }
  if(area()&&(v(0x72c,actor,2)>90||!nil(s.field4b64.field5bb90))){
   if(distance<250)action(9,100);else action(15,600);return;
  }
  if(v(0x72c,actor,8)<30&&random()<10&&area()){action(17,undefined,true);return;}
  action(12,600,true);
 }
 return{choose};
}
