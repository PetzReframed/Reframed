// GoalManager+8 51bbb0..51bc6a searches all ten fixed token slots.
// +c51bc70..51bc74 returns the first slot. Queries borrow their result.
export function createNativeGoalManagerQueries(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native goal manager queries requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native goal manager queries requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function find(manager,id,first,second,minimum){
  if(id===-1&&minimum===0&&(nil(first)||first===empty())&&(nil(second)||second===empty()))return null;
  for(let i=0;i<10;i++){
   if(manager.field14[i].field8.fieldc!==first&&!nil(first)&&first!==empty())continue;
   if(manager.field14[i].field18.fieldc!==second&&!nil(second)&&second!==empty())continue;
   const row=manager.field14[i];if(row.field4!==id&&id!==-1)continue;
   if(row.field38>=minimum)return manager.field14[i];
  }
  return null;
 }
 function invoke(manager,table,slot,...args){if(table?.address===0x5bf1ec){if(slot===0xc)return manager.field14[0];if(slot===8)return find(manager,...args);}return call('invokeUnknownNativeGoalManagerQuery',manager,table,slot,...args);}
 return{invoke,find};
}
