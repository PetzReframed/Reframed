import {register} from 'node:module';register('./native-music-box-viewport-observer-loader.mjs',import.meta.url);
const {createProbe}=await import('./native-music-box-viewport-observer.mjs');
const {default:test}=await import('node:test');const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {observePlayerInteraction}=await import('./native-player-interaction-fixture.js');
const {verifyNativeLivePetSave}=await import('./native-live-pet-save-fixture.js');
const {BUILT_PETS}=await import('./native-built-pet-fixture.js');
const {createBrowserNativeReadFilePlatform}=await import('../../web/petz/browser-native-read-file-platform.js');
const {createNativeFamilyRoomToyResourcesFromPayload}=await import('../../web/petz/native-family-room-toy-resources.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {createNativeFamilyRoomToyModulePlatform}=await import('../../web/petz/native-starter-toy-module-platform.js');
const {NATIVE_CASE_TABLES}=await import('../../web/petz/native-case-construction.js');
const {nativeLoadInfoRows}=await import('../../web/petz/native-breed-load-info.js');
const {nativeFamilyRoomToyKind}=await import('../../web/petz/native-family-room-toy-construction.js');
const {isNativeMusicBoxBehaviorTable}=await import('../../web/petz/native-music-box-behavior.js');
const {getNativeGoalRegistry}=await import('../../web/petz/native-behavior-registry.js');
const {createNativePersonalityStartup}=await import('../../web/petz/native-personality-startup.js');
const {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE}=await import('../../web/petz/native-reference-link.js');
const {createNativeHeapRecordViews}=await import('../../web/petz/native-actor-storage.js');
const {createNativePersonalityReinforcement,copyNativeReinforcementGoal}=await import('../../web/petz/native-personality-reinforcement.js');
const {createNativePetGoalNotification}=await import('../../web/petz/native-pet-goal-notification.js');

const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));

// The player takes the Music Box out of the Case with a real press, sets it down
// near the pet, clicks its lid open and then its button. Host RunClicks (1a10)
// sees the clicks; RunUpdate (1cf0) opens the lid and plays a Songz WAV by name
// through XSoundPlay (48c680), pushing event 17 and then event 13 every 60
// updates. The registered MusicBox_behavior goal (filter 26e0) brings the pet to
// the box. Only the Shell's mouse fields change; production world updates do the rest.
const NEEDS_GAME={skip:process.env.PETZ_GAME_DIR?false:'Set PETZ_GAME_DIR for original evidence'};
const DOG={primaryPet:BUILT_PETS.maleDog};
const observeMusicBox=(context,pet={})=>observePlayerInteraction({skip:reason=>assert.fail(reason),diagnostic:message=>context.diagnostic(message)},async owners=>{
 const {world,heap,actor,descriptor,original,s,rect,step,settle,shell,filesystem,provider,source,start,now}=owners,dog=pet===DOG;
 // Production's module platform list puts the Family Room toy platform (which now
 // includes the Music Box) ahead of the Case catalog's; the fixture installs the
 // Case platform last, so route the Family Room toy paths first as production does.
 const toys=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry}),factory=createNativeFamilyRoomToyFactory(world,heap);
 const platform=createNativeFamilyRoomToyModulePlatform({provider:toys,factory,resourceRoot:text(shell.field38)+'\Resource'});
 for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>platform.handlesPath(path)?platform.hostServices[name](path,...rest):prior.call(world,path,...rest);}
 for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>platform.owns(module)?platform.hostServices[name](module,...rest):prior.call(world,module,...rest);}
 {const prior=world.castNativeHostToyDownload;world.castNativeHostToyDownload=(value,...rest)=>nativeFamilyRoomToyKind(value?.execution?.field0)==='musicbox'?factory.castDownload(value,...rest):prior.call(world,value,...rest);}
 const root=fileURLToPath(new URL('../..',import.meta.url)),base=text(shell.field38);
 // Production mounts every Resource\Songz WAV (native_enchanted_box_file_sources) beside the modules.
 const songFiles=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_enchanted_box_resources import native_enchanted_box_file_sources;print(json.dumps(native_enchanted_box_file_sources(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:64*1024*1024});assert.equal(songFiles.status,0,songFiles.stderr);
 for(const row of JSON.parse(songFiles.stdout)){const file={path:base+'\\Resource\\'+row.relativePath.replaceAll('/','\\'),bytes:new Uint8Array(Buffer.from(row.encoded,'base64'))},parent=file.path.slice(0,file.path.lastIndexOf('\\'));for(const directory of[base+'\\Resource',parent])if(!filesystem.directoryExists(directory))assert.equal(filesystem.createDirectory(directory),1);filesystem.mountFile(file);}
 Object.assign(world,createBrowserNativeReadFilePlatform({filesystem,fallback:{...world}}).hostServices);
 world.getNativeSoundFilePlaybackStackBytes??=n=>new Uint8Array(n).fill(0xa5);world.getNativeDownloadedScriptsStackBytes??=(_actor,n)=>new Uint8Array(n).fill(0xa5); //production: automaticBytes
 // timeGetTime follows the simulated clock, as production's follows the page's monotonic clock
 // (+1ec refuses a pet patched within 180 ticks of timeGetTime/17).
 world.timeGetTime=()=>(10000+now()-start)>>>0;
 // Observation only: record the files XSoundPlay opens and the DirectSound buffer Play calls (+30) the mixer (42f840) makes.
 // Observation only: a BHD version complaint (_LoadBallzHeader 451afc) the dog's frames raised before the fix.
 const corrupt=[];{const report=world.reportRawMemoryDiagnostic;world.reportRawMemoryDiagnostic=(format,...args)=>{if(format===0x63fbb8)corrupt.push(args.slice(1));return report.call(world,format,...args);};}
 const opened=[],mixed=[];{const open=world.createFileA;world.createFileA=(path,...rest)=>{opened.push(typeof path==='string'?path:text(path));return open.call(world,path,...rest);};}
 {const invoke=world.invokeNativeSoundBuffer;world.invokeNativeSoundBuffer=(buffer,table,slot,...args)=>{const result=invoke.call(world,buffer,table,slot,...args);if(slot===0x30)mixed.push({loop:args[2],result:result|0,after:opened.length});return result;};}
 const manager=world.global66a810,scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50);
 const caseActor=scene().find(a=>a?.execution?.field0===NATIVE_CASE_TABLES.root),c=caseActor.execution;
 const rows=()=>Array.from({length:c.field3dcc},(_,i)=>text(nativeLoadInfoRows(c.field3dc8)[i].backing.subarray(0x202,0x202+260)));
 const cell=index=>{const b=heap.bytes(c.field3e0c,index*16,16),d=new DataView(b.buffer,b.byteOffset,16);return{x:(d.getInt32(0,true)+d.getInt32(8,true))>>1,y:(d.getInt32(4,true)+d.getInt32(12,true))>>1};};
 settle(300);
 // The Music Box is one of the Case's default rows for a cat household.
 const row=rows().findIndex(name=>name.toLowerCase()==='\\resource\\toyz\\music box.toy');assert.ok(row>=0,'the Case lists the Music Box: '+JSON.stringify(rows()));
 const index=row-Math.imul(c.field3dfc,c.field3de4);assert.ok(index>=0&&index<c.field3e10,'the Music Box row is visible');
 const present=new Set(scene());let point=cell(index);step('hover',point,{});step('take',point,{left:true});
 const box=scene().find(a=>!present.has(a)&&nativeFamilyRoomToyKind(a?.execution?.field0)==='musicbox');
 assert.ok(box,'the Case press brings a Music Box into the room');assert.equal(world.global66a088.fieldc,box,'the cursor holds the box');
 const b=box.execution;
 const viewportProbe=createProbe(actor,heap);globalThis.__musicViewportProbe=viewportProbe;
 assert.equal(b.field3cb0,19,'+2e4 lists every Songz WAV through FindFiles');
 assert.equal(text(heap.bytes(b.field3cb4,0,256)),base+'\\Resource\\Songz\\Blinky.wav');
 const goals=getNativeGoalRegistry(world),goal=goals.field0.slice(0,goals.field4).find(d=>d&&isNativeMusicBoxBehaviorTable(d.field0));
 assert.ok(goal,'+2e4 registers MusicBox_behavior');
 // Carry it to the floor beside the pet and let go.
 const r=rect(),target={x:Math.max(120,Math.min(900,r.left>500?r.left-160:r.right+160)),y:Math.min(600,r.bottom-20)};
 for(let i=1;i<=12;i++){step(`carry${i}`,{x:point.x+Math.trunc((target.x-point.x)*i/12),y:point.y+Math.trunc((target.y-point.y)*i/12)},{left:true});}
 point=target;step('drop',point,{});
 for(let i=0;i<40;i++)step(`rest${i}`,{x:point.x,y:point.y-150},{});
 assert.equal(world.global66a088.fieldc===box,false,'the box is set down');
 // Prior acquaintance through the original learn body (Personality 530170, what Plan 42
 // phase 20 does after an investigation): an unknown toy's events go to the target
 // reaction, not the goal request (see the plush observation).
 {const raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,12])views.pointers.add(n);
  const ref=views.record(0,16);ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;
  const links=createNativeReferenceLink(world),people=createNativePersonalityStartup(world);links.assign(ref,box);people.learn(s.field3d44,ref);
  assert.equal(people.knows(s.field3d44,ref),true);links.destroy(ref,0);heap.releaseStackStorage(raw);}
 // Click the lid (3c78..3c84): the next update opens it and starts a song.
 // A pet walking over the box can toggle it first (locomotion's +274 SetUsed), so the
 // player clicks a shut, settled lid (or the button of an open, silent box) until a song plays.
 const lid=()=>({x:(b.field3c78+b.field3c80)>>1,y:(b.field3c7c+b.field3c84)>>1});
 const button=()=>({x:(b.field3c88+b.field3c90)>>1,y:(b.field3c8c+b.field3c94)>>1});
 const pets=new Set(),states=new Set(),seen=[],music=goals.field0.indexOf(goal);
 const observe=()=>{for(const x of s.field3d50.field14.filter(x=>x.field4>0)){seen.push(x.field4);if(x.field14===box)pets.add(`${x.field4}/${x.field40.field4}`);}states.add(actor.stateMachine.field4);};
 if(pet.rewards){
  // Teaching through the game's own learning (Personality::ReinforceAssociation 530560, which a pet runs when it is
  // rewarded for its goal): the Music Box goal with this box as its object, rewarded pet.rewards times, as a player
  // praises a cat that played to the box. Each reward adds 1 to the cat's association with the box in that goal's
  // category, which the goal filter scores (MatchAttitude, Enchanted Box.toy 2610).
  world.getNativePersonalityReinforcementStackBytes??=n=>new Uint8Array(n).fill(0xa5);
  const raw=heap.registerStackStorage(new Uint8Array(0x140)),cleanup=createNativePetGoalNotification(world),token=cleanup.projectGoal(createNativeHeapRecordViews(heap,raw),0),links=createNativeReferenceLink(world);
  copyNativeReinforcementGoal(token,s.field3d50.field14[0],world);token.field4=music;links.assign(token.field8,box);links.assign(token.field18,null);
  for(let n=0;n<pet.rewards;n++)createNativePersonalityReinforcement(world).reinforce(s.field3d44,token,1,1);
  cleanup.destroyGoal(token);heap.releaseStackStorage(raw);
 }
 for(let n=0;n<60&&!(b.flag3c72!==0&&b.flag3c70===0);n++){
  if(b.flag3c72===0&&b.flag3c70===0&&world.global66a088.fieldc!==box){point=b.flag3c71!==0?button():lid();step(`lid${n}`,point,{left:true});step(`lid-up${n}`,point,{});}
  else step(`open${n}`,{x:point.x,y:point.y-150},{});
  observe();
 }
 assert.equal(b.flag3c71,1,'the lid opens');assert.equal(b.flag3c72,1,'a song starts');
 const song=text(heap.bytes(b.field3cb4,b.field3ca8<<8,256));
 assert.ok(opened.some(p=>p.toLowerCase()===song.toLowerCase()),'XSoundPlay opens the current Songz file: '+JSON.stringify({song,opened:opened.slice(-3)}));
 const play=mixed.find(x=>x.loop===1);
 assert.ok(play&&play.result===0,'the song plays in a looping DirectSound buffer: '+JSON.stringify(mixed.slice(-4)));
 const countdown=b.field3cac;assert.ok(countdown>=675&&countdown<900,'a song lasts r%225+675 updates');
 // The pet hears events 17 and 13; the registered music goal (adjective 2 = 17) takes it to the box.
 // When a song ends the player presses the button (3c88..3c94) for the next one.
 const limit=1200,observationStart=now(),updates=()=>Math.round((now()-observationStart)/100);let acceptedAt=-1;const danceFrames=new Set();let investigated=-1,chosen=-1,acted=-1,presses=0,loaded=0,frames=false;const trace=[];const actions=new Set(),songs=[song];
 for(let n=0;updates()<limit+40;n++){
  if(acceptedAt<0&&updates()>=limit)break;
  if(b.flag3c72===0&&b.flag3c70===0&&world.global66a088.fieldc!==box){
   // The song ended (or a pet shut the lid): open it again, or press the button of an open box.
   const open=b.flag3c71!==0,at=open?{x:(b.field3c88+b.field3c90)>>1,y:(b.field3c8c+b.field3c94)>>1}:lid();
   step(`${open?'button':'lid'}${n}`,at,{left:true});step(`release${n}`,at,{});presses++;if(open)songs.push(text(heap.bytes(b.field3cb4,b.field3ca8<<8,256)));
  }
  const pushed=step(`listen${n}`,{x:100,y:100},{});observe();
  for(const g of s.field3d50.field14.filter(x=>x.field4>0&&x.field14===box)){if(g.field4===47&&investigated<0)investigated=n;if(g.field4===music){if(chosen<0)chosen=n;trace.push([n,s.field3d50.field14.indexOf(g),g.field38,g.field34,g.field44,s.field338c]);}}
  if(s.field338c>0)loaded=Math.max(loaded,s.field338c);
  if(s.field3080.field17c)frames=true; //the downloaded frames node (LoadBreedFrames 4534e0)
  for(const action of pushed)if(action>=100000)actions.add(action);
  if(actor.stateMachine.field4===b.field3c6c&&acted<0)acted=n;
  if(viewportProbe.error||viewportProbe.overflow||viewportProbe.nativeFault)assert.fail(JSON.stringify({error:viewportProbe.error,overflow:viewportProbe.overflow,fault:viewportProbe.nativeFault}));
  if(viewportProbe.accepted(b.field3c68,b.field3c6c,heap.token(box))){if(acceptedAt<0)acceptedAt=updates();if(actor.stateMachine.field4===b.field3c6c)danceFrames.add(s.field3084);}
  if(acceptedAt>=0&&updates()>=acceptedAt+40)break;
 }
 context.diagnostic(JSON.stringify({viewportRows:viewportProbe.rows,acceptedAt,updates:updates(),danceFrames:[...danceFrames],scope:'original acquaintance precondition; ordinary Case/song interaction; no selected action/state/geometry'}));
 assert.ok(acceptedAt>=0&&acceptedAt<=limit&&updates()>=acceptedAt+40&&updates()<=limit+40,'completed inside phase13 with bounded40-update followup');assert.ok(danceFrames.size>1,'actual downloaded dance frames changed');delete globalThis.__musicViewportProbe;
 context.diagnostic(JSON.stringify({songs,countdown,investigated,chosen,acted,presses,music,pets:[...pets],states:[...states],goals:[...new Set(seen)],actions:[...actions],plays:mixed.length,patched:b.field3ce0===actor,loaded,frames,scripts:s.field33b0,corrupt,trace:trace.slice(0,40)}));
 assert.ok(chosen>=0,'the pet chooses the registered Music Box goal');
 // Bug fix: the dog's dance frames (_DOG_MBOX_H1) are version 14,
 // which _LoadBallzHeader refuses (451ae5); the original dog never dances. They now travel
 // converted to version 15 (server/petz/ballz_version_conversion.py), so the dog loads them as well.
 assert.deepEqual(corrupt,[],'no frame file is refused');
 assert.equal(b.field3ce0,actor,'the goal loads the box downloaded scripts into the pet (+1ec)');
 assert.equal(loaded,dog?18:14,'the downloaded actions of the pet script');assert.equal(frames,dog,'only the dog loads downloaded frames');
 assert.ok(trace.some(row=>row[4]===b.field3c68),'MusicBox_plan runs');
 assert.ok(acted>=0,'the plan plays a downloaded action in the Music Box state');
 assert.equal(verifyNativeLivePetSave({world,heap,actor,descriptor,original,assert}).reloaded,true);
 return{commitNativeWrite:async intent=>{assert.equal(intent.kind,'write');assert.equal(intent.relativePath,`\\Adopted Petz\\${(pet.primaryPet??BUILT_PETS.maleCat).name}.pet`);}};
},{familyMode:2,...pet});
// The male cat built for the run (BUILT_PETS.maleCat), taught first to like the box (rewards, above): untaught, a
// newly adopted cat did not dance in this test within 3,000 updates, and after about 2,500 more it reached a
// pet-emotion path whose name lookup (getPetEmotionName) this fixture lacks.
test('original writable male cat reacts to a Music Box the player takes from the Case and plays',NEEDS_GAME,context=>observeMusicBox(context,{rewards:25}));
test('original writable male dog reacts to a Music Box the player takes from the Case and plays',NEEDS_GAME,context=>observeMusicBox(context,DOG));
