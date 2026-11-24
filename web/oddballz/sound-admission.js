//1018:1580 and its1167/11c8/1f55 helpers. The algorithm owns admission,
//cache selection and deadlines; platform operations supply actual OS/HMI services.
const fail=message=>{throw Error(message);};
const s16=value=>value<<16>>16;
const integer=(value,name)=>Number.isInteger(value)?value:fail(`Sound admission requires integer ${name}.`);
const word=(owner,key)=>s16(integer(owner?.[key],key));
const dword=(owner,key)=>integer(owner?.[key],key)>>>0;
const text=(value,name)=>typeof value==='string'?value:fail(`Sound admission requires ${name}.`);
const flag=request=>integer(request?.filenameFlag,'filenameFlag')&255;
function filename(request){
 const value=text(request.filename,'filename'),end=value.indexOf('\0'),name=end<0?value:value.slice(0,end);
 if(!name.length||(name.charCodeAt(0)&255)!==flag(request)||[...name].some(c=>c.charCodeAt(0)>255))fail('Sound filename must agree with its first-byte flag.');
 return name;
}

const rowOwners=new WeakMap();
// The owner whose sound a cache row last started, or undefined.
export const oddballzSoundRowOwner=row=>rowOwners.get(row);
// Port addition (units.js): the file a cache row holds, kept beside the row for the rows a creature's owner loaded
// (owner.rowsByFile, cat-sound.js). The original finds a loaded row by the sound's number alone and empties every
// row's number whenever an owner takes another table (1018:07b1), so with its one Cat a number names one file among
// the creature's sounds. Several creatures out have a table each, and one number names another file in each (176 is
// HK_EGGG2 for a Honker and WA_EGGG1 for a Walret): such a row serves a creature's owner only when it holds the
// file that owner asks for. With one creature that is always so, the row's number being from its table as it is
// now; the rows of the shelf's, the toys' and the Food owners' tables are found by number as before.
const rowFiles=new WeakMap();

export function admitOddballzSound(owner,shared,request,shell,platform,readTicks){
 const call=(name,...args)=>{
  const fn=platform?.[name];if(typeof fn!=='function')fail(`Sound admission requires ${name}.`);
  const result=fn.apply(platform,args);if(result?.then)fail(`Sound admission requires synchronous ${name}.`);return result;
 };
 const ticks=()=>{if(typeof readTicks!=='function')fail('Sound admission requires readTicks.');const value=readTicks();if(value?.then)fail('Sound admission requires synchronous readTicks.');return integer(value,'readTicks')>>>0;};
 const mode=()=>s16(integer(call('readMode'),'readMode'));
 const hardware=key=>word(shared,key);
 const diagnostic=(address,...args)=>{if(platform?.diagnostic!==undefined)call('diagnostic',address,...args);};
 const now=ticks();
 if(owner.table===null)return 4;
 if(word(shell,'field214')===0||word(shell,'field216')!==0)return 4;
 if(word(shell,'field432')===0&&mode()===0){diagnostic(0x1377);return 4;}
 if(word(shell,'field2da')===0&&mode()!==0){diagnostic(0x13a4);return 4;}
 if(mode()!==0&&word(shell,'field2d8')===1){diagnostic(0x13cd);return 4;}
 let key;
 if(flag(request)!==0){
  const name=filename(request);key=name.slice(name.lastIndexOf('\\')+1);
 }else if(word(request,'id')<0||word(request,'id')>=word(owner,'nameCount')){
  diagnostic(0x13ed,word(request,'id'),word(owner,'nameCount'));return 4;
 }
 //1167: retry native HMI initialization only at this conditional call site.
 if(mode()===0&&word(shell,'field444')!==0&&hardware('field0d92')===0&&s16(integer(call('hmiDriverReady'),'hmiDriverReady'))===0){
  shared.field0d94=s16(hardware('field0d94')+1);
  const current=call('readShell'),status=s16(integer(call('hmiInitialize',1,-1,word(current,'field870'),0),'hmiInitialize'));
  if(status===0)shared.field6a74=1;
  else{
   if((integer(call('hmiLastError'),'hmiLastError')>>>0)!==0x320004)shared.field0d92=1;
   if(hardware('field0d94')>20)shared.field0d92=1;
  }
 }
 let path;
 if(flag(request)!==0)path=text(shell.field54e,'shell path54e')+filename(request);
 else{const name=owner.table?.names[word(request,'id')];path=text(owner.root,'sound root')+text(name,'sound table name');}
 if(path.length<2||path.length>=256)fail('Unsupported native sound path bounds.');
 let voice=path[path.length-2]==='v'||path[path.length-2]==='V';
 if(flag(request)!==0)voice=false;
 owner.expire();
 if(voice&&owner.primaryId>=0){diagnostic(0x1424);return 6;}
 const hmi=hardware('field0d92')===0&&s16(integer(call('hmiDriverReady'),'hmiDriverReady'))!==0;
 if(!hmi||hardware('field6a74')===0||mode()!==0){
  diagnostic(0x1449,path);
  const open=(name,loadMode)=>{const size={};const handle=s16(integer(call('openFile',name,loadMode,size),'openFile'));return {handle,size:handle===-1?undefined:integer(size.value,'opened file size')>>>0};};
  const channelIndex=()=>{const i=word(shared,'field6a72');if(i<0||i>=3)fail('Unsupported sound channel index.');return i;};
  const current=call('readShell'),file=open(path,word(current,'field982'));
  if(file.handle!==-1){
   if(shared.channels[channelIndex()]!==null){
    call('unlockGlobal',call('globalHandle',shared.channels[channelIndex()]));
    call('freeGlobal',call('globalHandle',shared.channels[channelIndex()]));
    shared.channels[channelIndex()]=null;
   }
   const allocation=call('allocateGlobal',2,file.size),locked=call('lockGlobal',allocation),pointer=locked===0?null:locked;
   if(pointer===undefined)fail('Sound lockGlobal requires an explicit pointer or null.');
   shared.channels[channelIndex()]=pointer;
   if(pointer!==null){
    call('readFile',file.handle,shared.channels[channelIndex()],file.size);
    call('closeFile',file.handle);
    call('playWave',shared.channels[channelIndex()],7);
    shared.field6a72=s16(word(shared,'field6a72')+1);if(word(shared,'field6a72')>=3)shared.field6a72=0;
   }
  }
  if(voice)owner.primaryId=word(request,'id');else owner.secondaryId=word(request,'id');
  const start=ticks(),durationShell=call('readShell'),durationFile=open(path,word(durationShell,'field982'));
  let duration=0;
  if(durationFile.handle!==-1){call('closeFile',durationFile.handle);duration=(Math.floor(durationFile.size/22)-250)>>>0;if(duration<57)duration=57;}
  if(voice)owner.primaryDeadline=(start+duration)>>>0;else owner.secondaryDeadline=(start+duration)>>>0;
  return 0;
 }
 // The HMI sample cache stores the basename in the row at +18. The 16-bit
 // program only meets 8.3 names there. A Pop Box song added in the browser
 // can have a longer name; its whole basename is the row's key.
 //1972: retirement observes the initial captured clock but live callback counts.
 for(let i=0;i<40;i++){
  const row=shared.cache[i];
  if(word(row,'field0')!==-1&&s16(integer(call('getCallbackCount',i),'getCallbackCount'))===0){
   if(word(row,'field2')===0){row.field2=1;row.field4=(now+2000)>>>0;}
   else if(dword(row,'field4')<now){row.field0=-1;row.fieldc=dword(shared,'field6a5e');shared.field6a5e=(dword(shared,'field6a5e')+1)>>>0;shared.field6a5c=s16(word(shared,'field6a5c')-1);}
  }
 }
 if((integer(call('samplesPlaying',call('hmiDriverHandle')),'samplesPlaying')>>>0)>6){diagnostic(0x1474);return 5;}
 if(word(shared,'field6a5c')>25){diagnostic(0x149b);return 5;}
 let selected=-1;
 for(let i=0;i<40;i++){
  const row=shared.cache[i];
  if(row.sample!==null&&word(row,'field0')===-1){
   if(flag(request)===0?word(request,'id')===word(row,'id')&&(!owner.rowsByFile||!rowFiles.has(row)||rowFiles.get(row)===path):(key===undefined?fail('Sound filename key was not initialized.'):key===(row.field18===0?'':text(row.filename,'cached filename')))){selected=i;break;}
  }
 }
 if(selected<0){
  let oldest=0xffffffff;
  for(let i=0;i<40;i++){const row=shared.cache[i];if(word(row,'field0')===-1&&dword(row,'fieldc')<oldest){oldest=dword(row,'fieldc');selected=i;}}
  if(selected<0){diagnostic(0x14c2);return 5;}
  const row=shared.cache[selected];
  if(row.sample!==null){call('freeSample',row.sample);row.sample=null;row.id=-1;row.field18=0;}
  const loadMode=flag(request)!==0?1:word(shell,'field982');
  const status=s16(integer(call('loadSample',path,row,loadMode),'loadSample'));
  if(status!==0){row.sample=null;diagnostic(0x14e5);return status;}
  if(row.sample===null){diagnostic(0x1501);return 4;}
  if(row.sample===undefined)fail('Sound loadSample requires an explicit sample or null.');
  row.field12=integer(call('sampleMemorySize',word(row.sample,'fieldfc')),'sampleMemorySize')>>>0;
  if(flag(request)!==0){if(key===undefined)fail('Sound filename key was not initialized.');row.filename=key;row.field18=key.length?key.charCodeAt(0):0;}
  else row.id=word(request,'id');
  if(owner.rowsByFile)rowFiles.set(row,path);else rowFiles.delete(row);
 }
 const row=shared.cache[selected];row.fieldc=dword(shared,'field6a5e');shared.field6a5e=(dword(shared,'field6a5e')+1)>>>0;
 const playing=row.sample;
 playing.field48=0x8000;playing.field30=0x7fff;
 if(word(request,'loop')>100){diagnostic(0x1520);request.loop=100;}
 playing.field34=word(request,'loop');playing.field40=1;
 if(typeof platform?.sampleCallback!=='function')fail('Sound admission requires sampleCallback.');
 playing.callback=platform.sampleCallback;playing.field20=selected;
 if(voice)owner.primaryId=word(request,'id');else owner.secondaryId=word(request,'id');
 if(word(row,'field0')===-1)shared.field6a5c=s16(word(shared,'field6a5c')+1);
 call('incrementCallbackCount',selected);row.field2=0;
 const driver=call('hmiDriverHandle');call('startSample',row,row.sample,driver);
 // Port addition: whose sound the row plays is remembered beside the row, for a stop that silences one owner's
 // sounds (sound-queue.js). The row itself keeps the original's fields only.
 rowOwners.set(row,owner);
 if(word(row,'field0')===-1){
  call('decrementCallbackCount',selected);
  //1ded incorrectly uses exhausted SI=40 on a new load. Keep the chosen row,
  //as the surrounding start/callback operations do, rather than writing past it.
  row.field2=1;return 5;
 }
 diagnostic(0x155c,path,s16(word(row,'field0')+1),word(shared,'field6a5c'));
 const rate=Math.floor(dword(playing,'field38')/1000);if(rate===0)fail('Native sound duration division by zero.');
 let duration=Math.floor(dword(playing,'field10')/rate);if(duration<57)duration=57;
 const retained=Math.imul(s16(word(request,'loop')+1),(Math.floor(duration/10)+duration)>>>0);
 row.field4=(retained+ticks()+2000)>>>0;
 const active=Math.imul(s16(word(request,'loop')+1),duration),deadline=(active+ticks()-57)>>>0;
 if(voice)owner.primaryDeadline=deadline;else owner.secondaryDeadline=deadline;
 return 0;
}
