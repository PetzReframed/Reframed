import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserCheatOptions,runBrowserCheatOperation,BROWSER_CHEAT_CONTROLS,browserCheatControlKey,BrowserCheatRefusal,browserCheatSaid,browserCheatText,browserCheatWords} from '../../web/petz/browser-cheat-options.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createUiAvailability} from '../../web/shared/ui-availability.js';
import {browserPetManagerState} from '../../web/shared/browser-application-menu-platform.js';
import {ADOPTION_NAMES} from './test-pets.js';
function fixture(){
 const calls=[],state={state:'initialized',phase:2},rows=[{id:'pet-1',name:ADOPTION_NAMES.adopted}],gates={allowed:true,busy:false};
 const inventory={snapshot:()=>({toys:{available:8,total:110}}),apply:r=>{calls.push(['inventory',r]);return 'Toys unlocked.';}},pets={snapshot:()=>rows,apply:r=>{calls.push(['pet',r]);return 'Pet updated.';}};
 const boundary={run:async operation=>{calls.push('enter');try{return await operation();}finally{calls.push('leave');}}};
 const api=createBrowserCheatOptions({runtimeSnapshot:()=>state,isBusy:()=>gates.busy,allowed:()=>gates.allowed,run:op=>boundary.run(op),inventory,pets,commit:()=>calls.push('commit')});
 return{api,state,rows,calls,gates,boundary,pets,inventory};
}
test('a single toy lock takes an explicit state and a catalog key through the inventory boundary',async()=>{
 const f=fixture(),request={action:'set-toy-lock',toyId:'catalog-entry',locked:true};
 const pending=f.api.apply(request);request.locked=false;await pending;
 assert.deepEqual(f.calls,['enter',['inventory',{...request,locked:true}],'commit','leave']);
 for(const invalid of [{toyId:''},{toyId:1},{locked:0},{locked:undefined},{petId:'p'}])assert.throws(()=>f.api.apply({...request,...invalid}),TypeError);
 assert.equal(browserCheatControlKey(request.action),'menu.options.cheat_options.unlock_toys.single');
});

test('default Toyz protection only accepts an explicit boolean and saves with inventory changes',async()=>{
 const f=fixture(),command={action:'set-default-toys',enabled:false};
 assert.equal(browserCheatControlKey(command.action),'menu.options.cheat_options.unlock_toys.defaults');
 for(const invalid of [{enabled:1},{enabled:undefined},{toyId:'entry'}])assert.throws(()=>f.api.apply({...command,...invalid}),TypeError);
 await f.api.apply(command);
 assert.deepEqual(f.calls,['enter',['inventory',command],'commit','leave']);
});

test('Always unlock all Toyz only accepts an explicit boolean and saves with inventory changes',async()=>{
 const f=fixture(),command={action:'set-unlock-all',enabled:false};
 assert.equal(browserCheatControlKey(command.action),'menu.options.cheat_options.unlock_toys.all');
 for(const invalid of [{enabled:1},{enabled:undefined},{toyId:'entry'}])assert.throws(()=>f.api.apply({...command,...invalid}),TypeError);
 await f.api.apply(command);
 assert.deepEqual(f.calls,['enter',['inventory',command],'commit','leave']);
});

test('Lock All saves once through the Toy Case action without accepting a target',async()=>{
 const f=fixture(),command={action:'lock-toys'};
 assert.equal(browserCheatControlKey(command.action),'menu.options.cheat_options.unlock_toys.lock_all');
 assert.throws(()=>f.api.apply({...command,toyId:'catalog-entry'}),TypeError);
 await f.api.apply(command);
 assert.deepEqual(f.calls,['enter',['inventory',command],'commit','leave']);
});

test('cheat snapshots are detached and do not mutate; inventory commits inside the exclusive boundary',async()=>{
 const f=fixture(),snapshot=await f.api.snapshot();snapshot.pets[0].name=ADOPTION_NAMES.secondAdopted;assert.equal(f.rows[0].name,ADOPTION_NAMES.adopted);assert.deepEqual(f.calls,['enter','leave']);
 f.calls.length=0;const result=await f.api.apply({action:'unlock-toys'});assert.equal(result.message,'Toys unlocked.');assert.deepEqual(f.calls,['enter',['inventory',{action:'unlock-toys'}],'commit','leave']);
 f.calls.length=0;await f.api.apply({action:'heal',petId:'pet-1'});assert.deepEqual(f.calls,['enter',['pet',{action:'heal',petId:'pet-1'}],'leave']);
});
test('deployment, busy and inactive game gates prevent mutations',async()=>{
 const f=fixture();f.gates.allowed=false;await assert.rejects(f.api.apply({action:'unlock-toys'}),/disabled/);f.gates.allowed=true;f.gates.busy=true;await assert.rejects(f.api.snapshot(),/busy/);assert.deepEqual(f.calls,[]);
 f.gates.busy=false;f.state.state='closed';const status=await f.api.snapshot();assert.equal(status.ready,false);assert.deepEqual(status.pets,[]);await assert.rejects(f.api.apply({action:'heal',petId:'pet-1'}),/Start the game/);assert.ok(!f.calls.some(Array.isArray));
});
test('Pet Manager restrictions block direct pet changes without disabling other tools',async()=>{
 for(const config of [{disabled:['command.61230']},{hidden:['menu.tools.pet_manager']}]){
  const f=fixture(),policy=createUiAvailability(config),petId=f.rows[0].id;
  const api=createBrowserCheatOptions({runtimeSnapshot:()=>f.state,run:f.boundary.run,inventory:f.inventory,pets:f.pets,
   petManagerAllowed:()=>browserPetManagerState(policy).allowed,actionAllowed:action=>policy.allowed(browserCheatControlKey(action)),
   rooms:{snapshot:()=>null,apply:r=>f.calls.push(['room',r])}});
  for(const request of [{action:'heal',petId},{action:'reset-neglect',petId},{action:'retake-pictures'}])
   await assert.rejects(api.apply(request),/disabled/);
  assert.deepEqual(f.calls.filter(Array.isArray),[]);
  const other=[{action:'finish-pregnancy',petId},{action:'neglect-pet',petId},{action:'restore-pet',petId},
   {action:'unlock-toys'},{action:'call-host',roomId:'room',hostId:'host'},{action:'bring-room-item',roomId:'room',itemId:'item'}];
  for(const request of other)await api.apply(request);
  assert.deepEqual(f.calls.filter(Array.isArray).map(([,request])=>request),other);
 }
});
test('invalid or ambiguous action arguments never enter the runtime',()=>{
 const f=fixture();for(const request of[null,[],{}, {action:'execute'}, {action:'unlock-rooms'}, {action:'heal'}, {action:'heal',petId:1}, {action:'unlock-toys',petId:'pet-1'}, {action:'set-age',petId:'pet-1',value:1.5}, {action:'set-age',petId:'pet-1',value:Infinity}])assert.throws(()=>f.api.apply(request),TypeError);assert.deepEqual(f.calls,[]);
});
test('queued requests copy their target, reject overlapping actions and recheck live readiness',async()=>{
 const f=fixture();let release;f.boundary.run=op=>new Promise(resolve=>{release=()=>resolve(op());});const request={action:'set-age',petId:'pet-1',value:10},first=f.api.apply(request);request.petId='pet-2';request.value=20;
 await assert.rejects(f.api.apply({action:'unlock-toys'}),/busy/);release();await first;assert.deepEqual(f.calls,[['pet',{action:'set-age',petId:'pet-1',value:10}]]);
 const second=f.api.apply({action:'heal',petId:'pet-1'});f.state.state='closing';release();await assert.rejects(second,/Start the game/);assert.equal(f.calls.length,1);
});
test('failed mutations and failed commits release the action gate and report failure',async()=>{
 const f=fixture();f.pets.apply=()=>{throw Error('Pet is no longer available.');};await assert.rejects(f.api.apply({action:'heal',petId:'pet-1'}),/no longer available/);assert.equal((await f.api.snapshot()).ready,true);
 const api=createBrowserCheatOptions({runtimeSnapshot:()=>f.state,run:op=>op(),inventory:f.inventory,pets:f.pets,commit:()=>{throw Error('Storage full');}});await assert.rejects(api.apply({action:'unlock-toys'}),/Storage full/);assert.equal((await api.snapshot()).ready,true);
});
test('retained native failures fail the runtime before releasing the boundary; validation errors remain recoverable',async()=>{
 for(const frames of [0,2]){
  const failure=Error('cheat operation failed'),events=[];let held=true;
  try{await assert.rejects(runBrowserCheatOperation(async()=>{throw failure;},{stackDiagnostics:()=>({frames}),onFailure:error=>{assert.equal(held,true);assert.equal(error,failure);events.push('failed');}}),e=>e===failure);}
  finally{held=false;events.push('released');}
  assert.deepEqual(events,frames?['failed','released']:['released']);
 }
});
test('every cheat action has its own control key and exact arguments; a disabled key refuses inside the boundary',async()=>{
 assert.equal(browserCheatControlKey('speed-up-pregnancy'),'menu.options.cheat_options.speed_up_pregnancy');assert.equal(browserCheatControlKey('make-pregnant'),'menu.options.cheat_options.make_pregnant');
 assert.equal(new Set(Object.values(BROWSER_CHEAT_CONTROLS)).size,Object.keys(BROWSER_CHEAT_CONTROLS).length);
 const f=fixture(),denied=new Set(['love']),api=createBrowserCheatOptions({runtimeSnapshot:()=>f.state,actionAllowed:action=>!denied.has(action),run:op=>f.boundary.run(op),inventory:f.inventory,pets:f.pets});
 for(const request of [{action:'set-need',petId:'p',need:1,value:5},{action:'set-trait',petId:'p',trait:2,value:5},{action:'set-mini-game',petId:'p',game:0,wins:1,played:2},{action:'speed-up-pregnancy',petId:'p',seconds:3600},{action:'make-pregnant',petId:'p',partnerId:'q'},{action:'spay',petId:'p'},{action:'unspay',petId:'p'},{action:'award-certificate',petId:'p'},{action:'revoke-certificate',petId:'p'}])await api.apply(request);
 assert.deepEqual(f.calls.filter(Array.isArray).map(([,r])=>r.action),['set-need','set-trait','set-mini-game','speed-up-pregnancy','make-pregnant','spay','unspay','award-certificate','revoke-certificate']);
 for(const request of [{action:'set-need',petId:'p',need:1},{action:'set-need',petId:'p',need:1,value:5,trait:1},{action:'love',petId:'p'},{action:'love',petId:'p',partnerId:''},{action:'speed-up-pregnancy',petId:'p',seconds:'1'},{action:'spay',petId:'p',value:1}])assert.throws(()=>api.apply(request),TypeError);
 const before=f.calls.length;await assert.rejects(api.apply({action:'love',petId:'p',partnerId:'q'}),/disabled/);assert.equal(f.calls.filter(Array.isArray).length,9);assert.ok(f.calls.length>before,'refused inside the exclusive boundary');
});
test('Grow up has its own control key and takes exactly a whole-number growth value',async()=>{
 assert.equal(browserCheatControlKey('grow-up'),'menu.options.cheat_options.grow_up');
 const f=fixture();await f.api.apply({action:'grow-up',petId:'p',value:12});assert.deepEqual(f.calls.filter(Array.isArray).map(([,r])=>r),[{action:'grow-up',petId:'p',value:12}]);
 for(const request of [{action:'grow-up',petId:'p'},{action:'grow-up',petId:'p',value:'12'},{action:'grow-up',petId:'p',value:1.5},{action:'grow-up',petId:'p',value:12,need:1}])assert.throws(()=>f.api.apply(request),TypeError);
});
test('Retake picture takes the selected pet; Retake all pictures takes no pet; each has its own key',async()=>{
 assert.equal(browserCheatControlKey('retake-picture'),'menu.options.cheat_options.retake_picture');assert.equal(browserCheatControlKey('retake-pictures'),'menu.options.cheat_options.retake_pictures');
 const f=fixture();await f.api.apply({action:'retake-picture',petId:'p'});await f.api.apply({action:'retake-pictures'});
 assert.deepEqual(f.calls.filter(Array.isArray).map(([,r])=>r),[{action:'retake-picture',petId:'p'},{action:'retake-pictures'}]);
 for(const request of [{action:'retake-picture'},{action:'retake-pictures',petId:'p'},{action:'retake-picture',petId:'p',value:1}])assert.throws(()=>f.api.apply(request),TypeError);
});

test('Stop pregnancy and Swap sex take only a selected pet and enforce independent deployment gates',async()=>{
 const f=fixture(),denied=new Set(),api=createBrowserCheatOptions({runtimeSnapshot:()=>f.state,actionAllowed:action=>!denied.has(action),run:op=>f.boundary.run(op),inventory:f.inventory,pets:f.pets});
 for(const [action,key]of [['stop-pregnancy','stop_pregnancy'],['swap-sex','swap_sex']]){
  assert.equal(browserCheatControlKey(action),'menu.options.cheat_options.'+key);
  for(const request of [{action},{action,petId:''},{action,petId:'p',value:1},{action,petId:'p',partnerId:'q'}])assert.throws(()=>api.apply(request),TypeError);
  await api.apply({action,petId:'p'});assert.deepEqual(f.calls.filter(Array.isArray).at(-1),['pet',{action,petId:'p'}]);
  const count=f.calls.filter(Array.isArray).length;denied.add(action);
  await assert.rejects(api.apply({action,petId:'p'}),/disabled/);assert.equal(f.calls.filter(Array.isArray).length,count);
 }
});

test('optional litter size is bounded and copied before a queued conception',async()=>{
 const f=fixture();for(const litterSize of[null,1,2,3,4])await f.api.apply({action:'make-pregnant',petId:'p',partnerId:'q',litterSize});
 for(const litterSize of[0,5,'2',1.5,{},NaN])assert.throws(()=>f.api.apply({action:'make-pregnant',petId:'p',partnerId:'q',litterSize}),/litter size/i);
 assert.throws(()=>f.api.apply({action:'love',petId:'p',partnerId:'q',litterSize:2}),/Unsupported/);
 let release;f.boundary.run=op=>new Promise(resolve=>{release=()=>resolve(op());});const request={action:'make-pregnant',petId:'p',partnerId:'q',litterSize:2},pending=f.api.apply(request);request.litterSize=4;release();await pending;
 assert.equal(f.calls.filter(Array.isArray).at(-1)[1].litterSize,2);
});


test('room cheats require exact room arguments, route without pet identity, and obey queued policy gates',async()=>{
 const f=fixture(),calls=[],rooms={snapshot:()=>({id:'arabia'}),apply:r=>{calls.push(r);return 'Updated';}};let operation,enabled=true;
 const api=createBrowserCheatOptions({runtimeSnapshot:()=>f.state,isBusy:()=>f.gates.busy,actionAllowed:()=>enabled,run:op=>new Promise((resolve,reject)=>{operation=()=>Promise.resolve().then(op).then(resolve,reject);}),inventory:f.inventory,pets:f.pets,rooms});
 for(const request of [{action:'set-room-time',mode:'day'},{action:'set-room-weather',roomId:'arabia',mode:'rain',petId:'pet-1'}])assert.throws(()=>api.apply(request),TypeError);
 const request={action:'set-room-time',roomId:'arabia',mode:'day'},pending=api.apply(request);request.mode='night';await assert.rejects(api.apply({action:'set-room-time',roomId:'arabia',mode:'night'}),/busy/);await operation();assert.equal((await pending).room.id,'arabia');assert.deepEqual(calls,[{action:'set-room-time',roomId:'arabia',mode:'day'}]);assert.deepEqual(f.calls,[]);
 const denied=api.apply({action:'set-room-weather',roomId:'arabia',mode:'rain'});enabled=false;await operation();await assert.rejects(denied,/disabled/);assert.equal(calls.length,1);
});

// What a cheat says is a sentence of the catalog (cheats.result.*, cheats.refusal.*): its record beside the English
// sentence, which a log keeps; the window says the record in its own words.
test('a result, a reason and a refusal carry the record of their catalog sentence beside the English one',async()=>{
 const f=fixture(),name=ADOPTION_NAMES.adopted+' <b>{name}</b>';
 f.pets.apply=r=>{f.calls.push(['pet',r]);return browserCheatSaid('message','cheats.result.healed',{name});};
 const result=await f.api.apply({action:'heal',petId:'pet-1'});
 assert.equal(result.message,`${name}'s sickness has been cleared.`);assert.deepEqual(result.said,{message:{key:'cheats.result.healed',values:{name}}});
 f.gates.busy=true;
 await assert.rejects(f.api.snapshot(),error=>{assert.ok(error instanceof BrowserCheatRefusal);assert.equal(error.message,'The game is busy. Try again when the current operation finishes.');assert.deepEqual(error.said,{message:{key:'cheats.refusal.busy',values:{}}});return true;});
 f.gates.busy=false;f.state.state='closed';
 const idle=await f.api.snapshot();assert.equal(idle.reason,'Start the game before using cheats.');assert.deepEqual(idle.said,{reason:{key:'cheats.refusal.start',values:{}}});assert.equal(idle.message,undefined);
 await assert.rejects(f.api.apply({action:'heal',petId:'pet-1'}),error=>error.message==='Start the game before using cheats.'&&error.said.message.key==='cheats.refusal.start');
 // A service's sentence without a record reaches the window as it is.
 f.state.state='initialized';f.pets.apply=()=>'Pet updated.';const plain=await f.api.apply({action:'heal',petId:'pet-1'});assert.equal(plain.message,'Pet updated.');assert.equal(plain.said,undefined);
});

test('a record is said in the words of the catalog given: English by default, injected text, English for an entry it leaves out, values as given',()=>{
 const name=ADOPTION_NAMES.adopted+' <i>{value}</i>',english=createBrowserI18n(),injected=createBrowserI18n({messages:{'cheats.result.healed':'Cured: {name}.','list.separator':' / '}});
 const kept={key:'cheats.result.keep',values:{result:{key:'cheats.result.healed',values:{name}}}};
 assert.equal(browserCheatText(kept,english),`${name}'s sickness has been cleared. Use File > Save Petz to keep the change.`);
 assert.equal(browserCheatText(kept,injected),`Cured: ${name}. Use File > Save Petz to keep the change.`,'the Save Petz sentence it leaves out stays English');
 // A count is a record of its own; a list of names is joined as list.separator joins them.
 assert.equal(browserCheatText({key:'cheats.result.retook',values:{count:2,pets:{key:'count.pet',values:{count:1}}}},english),'Retook 2 pictures and saved 1 pet. Pets in the Case get a new picture when they are next taken out and put away.');
 const {secondAdopted:first,thirdAdopted:second,fourthAdopted:mother}=ADOPTION_NAMES,litter={key:'cheats.result.littermates',values:{result:{key:'cheats.result.independentLater',values:{name,value:12,mother}},names:[first,second]}};
 assert.equal(browserCheatText(litter,english),`${name} is now old enough to be independent (growth 12). The game makes it independent when ${mother}'s family next comes out: use File > Save Petz, reload the page and take ${mother} out of the Case if she is not already out; the Growing Up message then appears. The rest of its litter grew with it, as a litter grows up together: ${first}, ${second}.`);
 assert.ok(browserCheatText(litter,injected).includes(`grows up together: ${first} / ${second}.`));
 // The window's words: a record in the catalog's, a sentence without one as it is.
 assert.equal(browserCheatWords(new BrowserCheatRefusal('cheats.refusal.notOut'),'message',createBrowserI18n({messages:{'cheats.refusal.notOut':'Not out now.'}})),'Not out now.');
 assert.equal(browserCheatWords({message:'native <b>{name}</b>'},'message',injected),'native <b>{name}</b>');assert.equal(browserCheatWords(undefined,'reason',injected),undefined);
});

test('the two Pet Manager relationship actions accept only an explicit partner, value and direction',async()=>{
 const f=fixture(),api=createBrowserCheatOptions({runtimeSnapshot:()=>f.state,run:op=>f.boundary.run(op),inventory:f.inventory,pets:f.pets});
 for(const action of ['set-affinity','set-relationship']){
  const command={action,petId:'p',partnerId:'q',value:1,mutual:true};
  for(const patch of [{partnerId:''},{value:1.5},{mutual:1},{mutual:'false'}])assert.throws(()=>api.apply({...command,...patch}),TypeError);
  await api.apply(command);assert.deepEqual(f.calls.filter(Array.isArray).at(-1)[1],command);
 }
});
// Every sentence of the Cheat Options service is an entry of the catalog and every entry is said. The English left in
// its modules is what the window never shows: a request it checks before it asks, a guard of the deployment's keys
// that also hide or disable the control, Love and Make pregnant (no control since Tools > Breed), a fault of the port.
test('every cheat sentence names an entry of the catalog, and the English left in the modules is what the window never shows',()=>{
 const source=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8'),catalog=JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'));
 const modules=['browser-cheat-options.js','browser-cheat-pets.js','browser-cheat-neglect.js','browser-cheat-inventory.js','browser-cheat-rooms.js','browser-cheat-room-time.js','browser-cheat-room-weather.js'];
 const named=modules.flatMap(name=>[...source(name).matchAll(/'(cheats\.(?:refusal|result)\.[A-Za-z.-]*[A-Za-z])'/g)].map(m=>m[1]));
 // The keys a module completes as it runs: a need (as the window names it), a stage of growth, a weather, a sex.
 const needs=JSON.parse(source('browser-cheat-pets.js').match(/NEED_KEYS=Object\.freeze\((\[[^\]]*\])\)/)[1].replaceAll("'",'"'));
 assert.ok(source('browser-cheat-panel.js').includes('const NEEDS='+JSON.stringify(needs).replaceAll('"',"'")+';'),'the window\'s needs');
 const completed=[...needs.map(need=>'cheats.result.need.'+need),...['infant','juvenile','puppy','kitten','piglet','baby-bunny','foal','adult'].map(stage=>'cheats.result.grown.'+stage),
  ...['natural','clear','rain','snow','sandstorm','thunderstorm','fog'].map(mode=>'cheats.result.weather.'+mode),...['nowFemale','nowMale','nowFemaleStopped','nowMaleStopped'].map(key=>'cheats.result.'+key)];
 assert.ok(named.length>70,'the sentences were found');
 for(const key of [...named,...completed])assert.equal(typeof(catalog[key]?.other??catalog[key]),'string',key);
 const said=new Set([...named,...completed]);
 for(const key of Object.keys(catalog).filter(key=>/^cheats\.(?:refusal|result)\./.test(key)))assert.ok(said.has(key),key+' is said by a cheat');
 const english=name=>[...source(name).matchAll(/(?:Type)?Error\((['`])((?:\\.|(?!\1)[^\\])*)\1/g)].map(m=>m[2]);
 assert.deepEqual(english('browser-cheat-options.js'),['Cheat options requires ${name}.','Cheat options requires ${name} controls.','Cheat Options is disabled for this game.','Cheat Options is disabled for this game.',
  'Choose a cheat action.','Unknown cheat action.','Choose a host of the current room.','Unsupported cheat argument.','Select a pet first.','Enter a whole-number age / growth value.','Choose a litter size from 1 to 4, or natural.',
  'This cheat is disabled for this game.','Room controls are unavailable.']);
 assert.deepEqual(english('browser-cheat-pets.js'),['A newborn has no registry row.','${label} must be a whole number from ${min} to ${max}.',
  'Choose a partner that is currently out in the game.','Choose two different pets.','${x.row.name} is not an adult (age / growth 30 or more).','${purpose} needs a female and a male.','${x.row.name} is spayed or neutered.',
  '${mother.row.name} is already pregnant.','${mother.row.name} is still raising a litter.',"A pregnancy needs the game\\'s pet storage, which is not available.",
  'Choose a litter size from 1 to 4, or natural.','Age / growth must be a whole number from 6 to 100.','Pregnancy requires the native signed game clock.','Choose how far to advance the pregnancy.','Unknown pet cheat action.']);
 assert.deepEqual(english('browser-cheat-neglect.js'),['Neglect cheats require ${n}.']);
 assert.deepEqual(english('browser-cheat-inventory.js'),['Cheat inventory requires terminated native names.','Unknown inventory cheat action.']);
 assert.deepEqual(english('browser-cheat-rooms.js'),['Unknown room cheat action.']);
 assert.deepEqual(english('browser-cheat-room-time.js'),['Choose a supported room lighting mode.']);
 assert.deepEqual(english('browser-cheat-room-weather.js'),[]);
 // What the pet cheats return in English is Love's and Make pregnant's alone.
 assert.equal([...source('browser-cheat-pets.js').matchAll(/return `/g)].length,2);
});
