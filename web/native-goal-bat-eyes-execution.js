import {isNativeBreedVtable} from './native-breed-startup-values.js';
// Goal4 BattEyes537150..5371db; descriptor5be3f8. No automatic owners.
export function createNativeGoalBatEyesExecution(world){
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native BattEyes goal requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native BattEyes goal requires synchronous ${name}.`);return result;};
 function execute(input,token){
  if(!known(input?.execution?.field0))call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);
  const status=token.field34;token.flag139=1;
  if(status!==0){if(status>2&&status<=4)token.field34=5;return;}
  token.field44=4;
  const target=token.field24,manager=(target.execution??target).field3d50,table=manager.field0;
  const current=world.invokeNativeBatEyesGoalManager!==undefined?call('invokeNativeBatEyesGoalManager',manager,table,0xc):table?.address===0x5bf1ec?manager.field14[0]:call('invokeNativeBatEyesGoalManager',manager,table,0xc);
  if(current.field4===4){const other=current.field2c,own=token.field2c;if(other===own)token.field2c=Number(other===0);}
  const first=token.field28,second=token.field2c,third=token.field30;
  token.field68=first;token.field6c=second;token.field70=third;
 }
 return{execute};
}
