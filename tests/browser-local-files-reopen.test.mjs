import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserNativeSaveBoundary} from '../web/browser-native-save-boundary.js';

// Local Files after its Reload game (native-application-page.js reopenLocalFiles): the window opens again once the
// game is ready, which the page reads in both runtimes from two things: the snapshot's tick has moved since the start
// (an update has run) and the game area is not inert (the save boundary makes it inert while a task of the game's
// runs, as a start's first update is). The page's own code is run here over a frame queue and a clock of the test's.
const source=readFileSync(new URL('../web/native-application-page.js',import.meta.url),'utf8');
const begin=source.indexOf(' const LOCAL_FILES_REOPEN_WAIT_MS='),end=source.indexOf(' function openLocalFiles(place=null){',begin);
function fixture({tick=0}={}){
 const frames=[],opened=[],state={tick,now:5000,modules:0},workspace={inert:false};
 const view={requestAnimationFrame:fn=>frames.push(fn)},application={snapshot:()=>state.tick===null?{state:'prepared'}:{state:'initialized',tick:state.tick}};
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
test('a snapshot without a tick yet gives no start value: the first tick seen is the start, the next one the update',()=>{
 const f=fixture({tick:null});f.reopen({});f.frame();f.frame();assert.deepEqual(f.opened,[]);
 f.state.tick=0;f.frame();assert.deepEqual(f.opened,[],'the first tick the page sees');
 f.state.tick=1;f.frame();assert.equal(f.opened.length,1);
});
