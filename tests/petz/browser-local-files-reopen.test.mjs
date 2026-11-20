import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserNativeSaveBoundary} from '../../web/petz/browser-native-save-boundary.js';

// Local Files after its Reload game (native-application-page.js reopenLocalFiles): the window opens again once the
// game is ready, which the page reads in both runtimes from two things: the game tick has moved since the start
// (an update has run) and the game area is not inert (the save boundary makes it inert while a task of the game's
// runs, as a start's first update is). The page's own code is run here over a frame queue and a clock of the test's.
const source=readFileSync(new URL('../../web/petz/native-application-page.js',import.meta.url),'utf8');
const begin=source.indexOf(' const LOCAL_FILES_REOPEN_WAIT_MS='),end=source.indexOf(' function openLocalFiles(place=null){',begin);
function fixture({tick=0}={}){
 const frames=[],opened=[],state={tick,now:5000,modules:0},workspace={inert:false};
 const view={requestAnimationFrame:fn=>frames.push(fn)},application={currentTick:()=>state.tick,snapshot(){assert.fail('Local Files polled full runtime diagnostics');}};
 const page=Function('view','workspace','application','openLocalFiles','localFilesModule','Date',`let phase='playing';${source.slice(begin,end)};return{reopen:reopenLocalFiles,phase:value=>{phase=value;},wait:LOCAL_FILES_REOPEN_WAIT_MS};`)(view,workspace,application,place=>opened.push(place),()=>{state.modules++;return Promise.reject(Error('offline'));},{now:()=>state.now});
 // One animation frame: the watch runs once, and has asked for at most one more.
 const frame=()=>{assert.equal(frames.length,1,'the watch waits for one frame');frames.shift()();};
 return{...page,state,frames,opened,frame,workspace};
}
test('the start hands the place Reload game left to the wait, and nothing else opens the window at a start',()=>{
 assert.ok(begin>=0&&end>begin);
 assert.ok(source.includes("if(localFilesReopen){const place=localFilesReopen;localFilesReopen=null;reopenLocalFiles(place);}"));
 assert.equal(source.split('reopenLocalFiles(').length-1,2,'its definition and the start');assert.ok(!source.includes('localFilesReopen=null;openLocalFiles('));
 assert.ok(source.includes("const localFilesModule=()=>localFilesLoading??=import('./browser-local-files-panel.js')")&&source.includes('localFilesPanel??=localFilesModule().then(')&&source.split("import('./browser-local-files-panel.js')").length===2,'the wait and the window share one load of the module');
});
test('the window opens once, with its place, on the first frame that finds an update run and the game area answering',()=>{
 const f=fixture(),place={folder:'songz',chosen:'own:songz/Rain Song.wav'};
 f.reopen(place);assert.deepEqual(f.opened,[],'not at the start');assert.equal(f.state.modules,1,'the modules of the window are asked for at once; a failure there is left to the opening');
 // The first update builds the scene as a task: the tick stands and the game area is inert.
 f.workspace.inert=true;for(let i=0;i<200;i++){f.state.now+=16;f.frame();}assert.deepEqual(f.opened,[]);
 // The task has ended, the first ordinary update has not run yet.
 f.workspace.inert=false;f.frame();assert.deepEqual(f.opened,[],'the game area answers but no update has run');
 f.state.tick=1;f.frame();assert.deepEqual(f.opened,[place]);assert.equal(f.opened[0],place);assert.equal(f.state.modules,1);
 assert.equal(f.frames.length,0,'the watch has ended');
});
test('an update that ran while the game area is still inert does not open the window; the end of that does',()=>{
 const f=fixture();f.reopen({});f.workspace.inert=true;f.state.tick=3;
 for(let i=0;i<50;i++)f.frame();assert.deepEqual(f.opened,[]);
 f.workspace.inert=false;f.frame();assert.equal(f.opened.length,1);assert.equal(f.frames.length,0);
});
test('the game area the save boundary makes inert for a task is the one the wait reads',async()=>{
 const f=fixture(),free=()=>()=>{};let finish;
 const boundary=createBrowserNativeSaveBoundary({container:f.workspace,messages:{suspend:free},input:{suspend:free},isRunning:()=>false,start(){},stop(){}});
 f.reopen({});const task=boundary.run(()=>new Promise(resolve=>{finish=resolve;}),{keepTimer:true});
 assert.equal(f.workspace.inert,true);f.state.tick=1;for(let i=0;i<10;i++)f.frame();assert.deepEqual(f.opened,[],'while the task runs');
 finish();await task;assert.equal(f.workspace.inert,false);f.frame();assert.equal(f.opened.length,1,'on the first frame after it');
});
test('room progress and the first-update notice poll only the runtime tick',()=>{
 const get=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 const timers=[],frames=[],shown=[],app={tick:null,currentTick(){return this.tick;},snapshot(){assert.fail('a frame poll collected diagnostics');}};
 const view={setTimeout:fn=>timers.push(fn),requestAnimationFrame:fn=>frames.push(fn)};
 const progress=Function('application','view','showProgress','hideProgress','t',
  `let phase='playing';${get(' let building=',' function awaitFirstUpdate(')};return awaitUpdate;`
 )(app,view,label=>shown.push(label),()=>shown.push('hidden'),s=>s);
 const notice={hidden:false},visits=[];
 const started=Function('application','view','startRecord','interrupted','savedData',
  `const phase='playing';${get(' function startReached(',' // On the main thread,')};return startReached;`
 )(app,view,{finish:()=>visits.push('finish')},notice,{begin:()=>visits.push('begin')});
 started(null);timers.shift()();app.tick=0;timers.shift()();assert.deepEqual(visits,[]);
 progress('Family Room',0);frames.shift()();assert.equal(frames.length,1);
 app.tick=1;frames.shift()();timers.shift()();
 assert.deepEqual(shown,['progress.buildScene','hidden']);assert.deepEqual(visits,['finish','begin']);
 assert.equal(notice.hidden,true);assert.equal(frames.length+timers.length,0);
});
for(const destination of ['playing','closed','failed','stopped'])test(`first update after early Close handles ${destination} without a second startup timer`,()=>{
 const begin=source.indexOf(' function startReached('),end=source.indexOf(' // On the main thread,',begin);
 assert.ok(begin>=0&&end>begin);
 const timers=[],visits=[],interrupted={hidden:false};let tickReads=0,tick=10;
 const run=Function('view','application','startRecord','interrupted','savedData',
  `let phase='playing';${source.slice(begin,end)};startReached(10);return state=>phase=state;`
 )({setTimeout(fn,ms){assert.equal(ms,250);assert.equal(timers.length,0);timers.push(fn);}},
  {currentTick(){tickReads++;return tick;}},{finish:()=>visits.push('finish')},interrupted,{begin:()=>visits.push('begin')});
 const poll=()=>{assert.equal(timers.length,1);timers.shift()();};
 run('closing');tick=12;poll();poll();poll();
 assert.equal(tickReads,1);assert.deepEqual(visits,[]);assert.equal(interrupted.hidden,false);
 run(destination);poll();
 assert.deepEqual(visits,destination==='playing'?['finish','begin']:[]);
 assert.equal(tickReads,destination==='playing'?2:1);
 assert.equal(interrupted.hidden,destination==='playing');assert.equal(timers.length,0);
});
test('a start that never gets ready still opens the window, thirty seconds after it began',()=>{
 const f=fixture();assert.equal(f.wait,30000);f.reopen({});f.workspace.inert=true;
 f.state.now+=29999;f.frame();assert.deepEqual(f.opened,[],'not before the bound');
 f.state.now+=1;f.frame();assert.equal(f.opened.length,1,'at the bound, tick unmoved and game area inert');assert.equal(f.frames.length,0);
});
test('a game that failed or closed before it was ready gets no window, and the watch ends',()=>{
 for(const phase of ['failed','closing','closed']){
  const f=fixture();f.reopen({});f.frame();f.phase(phase);f.state.tick=9;f.state.now+=60000;f.frame();
  assert.deepEqual(f.opened,[],phase);assert.equal(f.frames.length,0,phase);
 }
});
test('the first available tick sets the baseline and the next update opens Local Files',()=>{
 const f=fixture({tick:null});f.reopen({});f.frame();f.frame();assert.deepEqual(f.opened,[]);
 f.state.tick=0;f.frame();assert.deepEqual(f.opened,[],'the first tick the page sees');
 f.state.tick=1;f.frame();assert.equal(f.opened.length,1);
});
