"""Local served-only controlled active-save seam. No production writes."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def source():
 s=(ROOT/'web/petz/browser-native-application.js').read_bytes().decode('utf8')
 marker='return Object.freeze({fail:applicationFailure,setTouchArrow,initialize,start,stop,savePet,savePets,saveOnLeave,close'
 assert s.count(marker)==1
 hook="""let nestedSaveUsed=false;
 async function saveNestedForTest(id){
  if(nestedSaveUsed)throw Error('Only one controlled nested save is allowed');
  nestedSaveUsed=true;
  return nativeTasks.runWhenIdle(()=>debugPause.run(async()=>{
   if(state!=='initialized'||!debugPause.paused||saveBoundary.saving||heap.stackDiagnostics().frames||input.buttonDown(1)||input.buttonDown(2))throw Error('Paused safe save boundary required');
   const held=world.global66a088===undefined?world.global66a094:world.global66a088.fieldc;
   if((held!==null&&held!==undefined&&held!==0)||world.global66a338.execution.field3430.field114)throw Error('Released cursor required');
   const before=inspectNestedPet(world,heap,id),tickBefore=world.getShlGlobals().field368;
   const result=await saveBoundary.run(()=>saveActiveBrowserPets(world,persistence));
   const after=inspectNestedPet(world,heap,id),tickAfter=world.getShlGlobals().field368;
   if(before.pet!==after.pet||before.host!==after.host||before.parent!==after.parent||tickBefore!==tickAfter)throw Error('Nested ownership changed during save');
   return{before,after,tickBefore,tickAfter,result};
  }));
 }
 """
 s=s.replace(marker,hook+marker.replace('saveOnLeave,close','saveOnLeave,saveNestedForTest,close'))
 return "import {inspectNestedPet} from '/__nested/probe.mjs';\n"+s
if __name__=='__main__':
 target=Path(__file__).with_name('served-browser-native-application.mjs');target.write_bytes(source().encode('utf8'));print(target)
