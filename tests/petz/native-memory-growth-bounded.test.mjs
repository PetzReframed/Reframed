import test from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import vm from 'node:vm';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';

// Memory growth over ordinary world updates: the saved test male cat in the
// Family Room, no input. The fixture's own step log, action and peer-event
// journals are cleared every update, so what remains is the game's own
// retention. The caches that fill as frames are first shown (raw-frame
// facades, sound buffers, JIT code) grow fastest early, so the window starts
// after 750 updates. Over updates 750 to 1500 the live heap grows about 19 KB
// per update; a port that never releases retired reference-link temporaries
// (the token-table leak fixed earlier) grows 50 KB per update and fails, as
// does a native block never freed per update. PETZ_MEMORY_WARM and
// PETZ_MEMORY_UPDATES override the two windows.
v8.setFlagsFromString('--expose-gc');
const gc=vm.runInNewContext('gc');
const WARM=Number(process.env.PETZ_MEMORY_WARM??750),UPDATES=Number(process.env.PETZ_MEMORY_UPDATES??750);
// Live JS heap after full collections, bytes per update over the window.
const HEAP_PER_UPDATE=32*1024;
// Native heap and global allocations: a leak of one block per update fails.
const ALLOCATIONS_PER_UPDATE=0.5;
// New pointer tokens per update. Tokens are never reused, so this rate sets how
// long a session can run before the 2^31 synthetic token range is exhausted.
const TOKENS_PER_UPDATE=4000;

test('ordinary Family Room updates keep JS heap, native allocations and pointer tokens bounded',{timeout:Infinity},context=>observePlayerInteraction(context,async({heap,step,log,actions,peerEvents})=>{
 const run=n=>{for(let i=0;i<n;i++){step(`m${i}`,{x:320,y:40},false);log.length=0;actions.length=0;peerEvents.length=0;}};
 const live=()=>{for(let i=0;i<4;i++)gc();return process.memoryUsage().heapUsed;};
 const allocations=()=>{const d=heap.diagnostics();return d.heapAllocations+d.globalAllocations;};
 // A fresh object's token is the next synthetic token (and pins one).
 const nextToken=()=>heap.token({});
 run(WARM);
 const before={heap:live(),allocations:allocations(),stack:heap.stackDiagnostics().frames,token:nextToken()};
 run(UPDATES);
 const after={heap:live(),allocations:allocations(),stack:heap.stackDiagnostics().frames,token:nextToken()};
 const perUpdate={heap:(after.heap-before.heap)/UPDATES,allocations:(after.allocations-before.allocations)/UPDATES,tokens:(after.token-before.token-1)/UPDATES};
 context.diagnostic(JSON.stringify({updates:UPDATES,before,after,perUpdate}));
 assert.equal(after.stack,before.stack,'automatic stack frames are released');
 assert.ok(perUpdate.heap<HEAP_PER_UPDATE,`live JS heap grows ${Math.round(perUpdate.heap)} bytes per update`);
 assert.ok(perUpdate.allocations<ALLOCATIONS_PER_UPDATE,`native allocations grow ${perUpdate.allocations} per update`);
 assert.ok(perUpdate.tokens<TOKENS_PER_UPDATE,`${perUpdate.tokens} new pointer tokens per update`);
}));
