"""Read-only first-rejection observer for native scene-order purity guards."""
def observe_scene_order(source):
    assert '__sceneOrderReject' not in source
    def replace(old,new):
        nonlocal source
        assert source.count(old)==1,old
        source=source.replace(old,new)
    needle='  function pureOrder(vector, force) {'
    observer=r'''
    let inspected=null;
    const reject=(reason,error=null)=>{
      const trace=globalThis.__sceneOrderReject??={count:0,counts:{},first:{}};
      trace.count++;trace.counts[reason]=(trace.counts[reason]??0)+1;
      if(!Object.hasOwn(trace.first,reason)){
        const actor=inspected,s=actor&&Object.getOwnPropertyDescriptor(actor,'execution')?.value;
        const text=b=>b instanceof Uint8Array?String.fromCharCode(...b.subarray(0,Math.max(0,b.indexOf(0)))):null;
        const table=s?.field0,direct=s?Object.fromEntries(['field0','field140','field144','field148','field14c','field3b6c','flag3b78','field3c10'].map(k=>[k,nativeHeapRecordHasDirectFields(s,[k],k!=='field0')])):null;
        trace.first[reason]={tick:world.getShlGlobals?.()?.field368??null,id:s? s.field3694&65535:null,name:text(s?.field3696),module:table?.module?.container??null,address:table?.address??null,rva:table?.rva??null,canonicalExecution:actor?nativeActorStorageExecution(actor)===s:false,direct,tableFrozen:table?Object.isFrozen(table):null,tableAccessors:table?Object.values(Object.getOwnPropertyDescriptors(table)).some(d=>d.get||d.set):null,rectangleTable:table?!!isNativeFrameRectangleTable(table):null,mode:s?.field3c10??null,areaModule:world.global66a820?.field0?.module?.container??null,error:error===null?null:String(error?.stack??error)};
      }
      return false;
    };
'''
    replace(needle,needle+observer)
    replace("if (count < 2 || !['number','boolean'].includes(typeof force) || world.invokeNativeWorldSceneOrderVirtual !== undefined) return false;", "if (count < 2 || !['number','boolean'].includes(typeof force) || world.invokeNativeWorldSceneOrderVirtual !== undefined) return reject(count<2?'small-vector':'force-or-custom-virtual');")
    replace('const actor = at(entries, i), row = dormancy?.row(actor);','const actor = at(entries, i), row = dormancy?.row(actor);inspected=actor;')
    replace("!nativeHeapRecordHasDirectFields(s, ['field140','field144','field148','field14c','field3b6c','flag3b78','field3c10'], true)) return false;", "!nativeHeapRecordHasDirectFields(s, ['field140','field144','field148','field14c','field3b6c','flag3b78','field3c10'], true)) return reject('execution-or-fields');")
    replace('if (!Object.isFrozen(table) || !accessorFreeFrozen(table) || !isNativeFrameRectangleTable(table)) return false;', "if (!Object.isFrozen(table) || !accessorFreeFrozen(table) || !isNativeFrameRectangleTable(table)) return reject('table');")
    replace('if (!groundKnown) return false;', "if (!groundKnown) return reject('area-ground');")
    replace('} catch { return false; } //diagnostics occur at their original live access', "} catch (error) { return reject('exception',error); } //diagnostics occur at their original live access")
    return source
