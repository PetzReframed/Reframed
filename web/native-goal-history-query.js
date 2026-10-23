import {nativeGoalHistoryArray} from './native-goal-history.js';

//51c1f0..51c258. The first time(NULL) call is observable but its value is
// discarded. A match captures its timestamp before a second call through the
// same imported time function. Only the first matching goal is considered.
//594300 imports CRT_ftol: FISTP qword, with the caller comparing signed EAX.
// A difference outside int32 therefore retains its low32 bits (not saturation).
export function createNativeGoalHistoryQuery(world){
 function recent(manager,id,duration){
  const clock=world.nextUnixTime;if(typeof clock!=='function')throw Error('Native goal history query requires nextUnixTime.');
  const sample=()=>{const value=clock.call(world,null);if(value?.then)throw Error('Native goal history query requires synchronous nextUnixTime.');return value;};
  sample();const count=manager.field16c;if(count<=0)return 0;
  const rows=nativeGoalHistoryArray(manager.field168);
  for(let i=0;i<count;i++)if(rows[i].field4===id){const stamp=rows[i].field8,now=sample();return ((Math.trunc(now-stamp))|0)<duration?1:0;}
  return 0;
 }
 return{recent};
}
