export function installGeneralHandleObserver(world){
 const original=world.getDlgItem;if(typeof original!=='function')throw Error('Expected original getDlgItem');
 let active=false,handle=null,calls=0,restored=false;
 function wrapped(...args){const result=Reflect.apply(original,this,args);if(active){handle=args[0];calls++;}return result;}
 world.getDlgItem=wrapped;
 return{
  begin(){if(restored)throw Error('Observer restored');active=true;handle=null;calls=0;},
  end(){active=false;return{calls,captured:handle!==null};},
  read(ids=[1,2,9]){if(active||handle===null)throw Error('Completed public General initialization required');return ids.map(id=>{const out=new Uint8Array(64),length=world.getDlgItemTextA(handle,id,out,out.length);return{id,length,bytes:Array.from(out.subarray(0,length+1))};});},
  setCheckboxText(text){if(active||handle===null||restored)throw Error('Completed public General initialization required');return world.setDlgItemTextA(handle,1019,text);},
  restore(){if(restored)return;if(world.getDlgItem!==wrapped)throw Error('Observer ownership changed');world.getDlgItem=original;active=false;handle=null;restored=true;}
 };
}
