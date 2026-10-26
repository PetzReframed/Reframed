import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
// Goal56 mate5431b0..54321b, descriptor5be63c. The owner argument is unused.
// Selection of Plan52 is not a conception event; the plan owns that workflow.
export function createNativeGoalMate(world){
 function execute(input,goal){const status=goal.field34;goal.flag139=0;if(status===3||status===4){goal.field34=5;return;}if(status!==0)return;
  goal.flag138=0;goal.field44=52;const peer=goal.field24,manager=peer.execution.field3d50,table=manager.field0;let other;
  if(world.invokeNativeMateGoalManagerVirtual!==undefined){const callback=world.invokeNativeMateGoalManagerVirtual;if(typeof callback!=='function')throw Error('Native mate goal requires manager virtual callback.');other=callback.call(world,input,manager,table,0xc);if(other?.then)throw Error('Native mate goal requires synchronous manager virtual.');}
  else other=createNativePlanPickUpSprite(world).managerVirtual(input,manager,table,0xc);
  if(other.field4===56){const peerRole=other.field28,role=goal.field28;if(peerRole===role)goal.field28=Number(peerRole===0);}
  goal.field68=goal.field28;
 }
 return{execute};
}
