async R=>{const{world,heap}=R.owners;const {createNativeHostToyInitialization}=await import('/petz/native-host-toy-initialization.js');
const {createNativeToyUpdateVirtuals}=await import('/petz/native-toy-update-virtuals.js');
const {createNativeHostObjectSaving}=await import('/petz/native-host-object-saving.js');
const {createNativeHostSavedObjects}=await import('/petz/native-host-saved-objects.js');
const {createNativeOptionWriting}=await import('/petz/native-option-writing.js');
const {nativeActorPointers}=await import('/petz/native-actor-storage.js');
const target=world.global66a820,trace=[],read=world.regQueryValueExA;world.regQueryValueExA=function(...args){if(trace.length>=256)throw Error('bounded read trace');const record={kind:'registry-read',key:String(args[1])};trace.push(record);const status=Reflect.apply(read,this,args);record.status=status;if(record.key.endsWith("'s Paint Color")&&status===0)record.bytes=Array.from(args[4].slice(0,4));return status};try{ const can=createNativeHostToyInitialization(world).initialize(target,new TextEncoder().encode('Paint Can\0'),0,{field0:320,field4:400});
 const str=x=>String.fromCharCode(...x).split('\0')[0],kids=a=>{const h=a.execution.field3430;return Array.from({length:h.field114},(_,i)=>heap.readPointer(h.field110,i*4)).filter(Boolean)};
 const naturalBrushCount=kids(can).length;if(naturalBrushCount!==1)throw Error('one natural brush required');const brush=kids(can)[0],invoke=createNativeToyUpdateVirtuals(world);
 invoke(can,can.execution.field0,0x190,26,31);invoke(brush,brush.execution.field0,0x190,26,42);
 invoke(can,can.execution.field0,0x2f0,3);invoke(brush,brush.execution.field0,0x2ec,11);
 const writer=createNativeOptionWriting(world),save=createNativeHostObjectSaving(world),word=n=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,n,true);return b};
 const canRow=save.snapshot(new Uint8Array(0x2b4),can),brushRow=save.snapshot(new Uint8Array(0x2b4),brush),oldId=can.execution.field3694,oldName=str(can.execution.field3430.field9);
 const write=(k,b)=>writer.write(world.global6658d0,k,b,b.length,3);
 write("Host "+str(target.field9)+"'s ListSize",word(1));write("Host "+str(target.field9)+"'s AlpoInfo",canRow);
 write("Host "+oldName+"'s ListSize",word(1));write("Host "+oldName+"'s AlpoInfo",brushRow);write("Host "+oldName+"'s OnceOnly",word(0));
 write(str(can.execution.field3696)+' '+can.execution.field3694+"'s Paint Color",word(3));
 write(str(brush.execution.field3696)+' '+brush.execution.field3694+"'s Paint Color",word(11));

 const tok=x=>x?heap.token(x):0;
 const row=a=>{const x=a.execution;return{token:tok(a),id:x.field3694,selector:x.field399c,module:x.field0.module.container,name:str(x.field3696),properties:Array.from({length:37},(_,i)=>x['field'+(0x3ac4+i*4).toString(16)]),color:x.field399c===0?x.field3c7c:x.field3c6c,parent:tok(x.field3b64),attachment:tok(x.field3b58.fieldc),host:tok(x.field3430),hostName:str(x.field3430.field9)}};
 const snapshot=a=>({...row(a),children:kids(a).map(row)});
 const expected=snapshot(can),loadTraceStart=trace.length;createNativeHostSavedObjects(world).load(target);
 const all=Array.from({length:target.field114},(_,i)=>heap.readPointer(target.field110,i*4)).filter(Boolean),restored=all.filter(a=>a!==can&&a.execution.field0?.module?.container==='Toyz/Paint Can.toy'&&a.execution.field399c===0);if(restored.length!==1)throw Error('exactly one restored can required');
 const actual=snapshot(restored[0]),registry=world.getAlpoInitializationRegistry(),actors=Array.from({length:registry.count},(_,i)=>nativeActorPointers(registry.actors)[i]),pair=[can,brush,restored[0],...kids(restored[0])];
 return{naturalBrushCount,oldId,expected,originalAfter:snapshot(can),actual,trace:trace.slice(loadTraceStart),registered:pair.map(a=>actors.filter(x=>tok(x)===tok(a)).length),allLiveIds:actors.map(a=>a.execution.field3694),target:tok(target),stage:'actual-load-completed'};
}finally{world.regQueryValueExA=read}}
