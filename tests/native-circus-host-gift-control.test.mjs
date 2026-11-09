import test from 'node:test';
import assert from 'node:assert/strict';
const fresh=()=>import('./native-circus-host-gift-control.mjs?'+Math.random());
const fixture=()=>{const world={},owner={},area={fieldc6c:{fieldc:{}}};return{world,area,R:{owners:{world,heap:{owner:()=>owner}}}};};
test('generator forwards yields/return once and releases selected controls only after native completion',async()=>{
 const c=await fresh(),f=fixture();c.arm(f.R,'Striped Circus Ball');let calls=0;
 const task=c.observe(f.world,f.area,function*(){calls++;assert.equal(c.gate(f.world,'goal',88,false),true);yield 17;assert.equal(c.gate(f.world,'gift',33,false),true);assert.equal(c.choice(f.world,5,1),0);return 9;});
 assert.deepEqual(task.next(),{value:17,done:false});assert.equal(c.read().attempt.completed,false);assert.equal(c.read().owned,true);
 assert.deepEqual(task.next(),{value:9,done:true});assert.equal(calls,1);assert.equal(c.read().attempt.completed,true);assert.equal(c.read().removed,true);
 assert.deepEqual(c.read().attempt.choice,{draw:5,rolled:1,selected:0});
});
test('throw and abandonment preserve original control flow and cannot complete an attempt',async()=>{
 for(const abandon of[false,true]){const c=await fresh(),f=fixture(),error=Error('native');c.arm(f.R,'Red and Yellow Circus Ball');let final=0;
 const task=c.observe(f.world,f.area,function*(){try{yield 1;throw error;}finally{final++;}});task.next();
 if(abandon)task.return();else assert.throws(()=>task.next(),e=>e===error);
 assert.equal(final,1);assert.equal(c.read().removed,true);assert.equal(c.read().attempt.completed,false);
 }
});
test('unarmed generator forwards exactly, without selected gate changes',async()=>{const c=await fresh(),f=fixture();let n=0;
 const t=c.observe(f.world,f.area,function*(){n++;yield 3;return 4;});assert.deepEqual(t.next(),{value:3,done:false});assert.deepEqual(t.next(),{value:4,done:true});assert.equal(n,1);assert.equal(c.gate(f.world,'gift',77,false),false);
});

test('preexisting host hook is rejected and external hook ownership is preserved',async()=>{
 const c=await fresh(),f=fixture();f.world.acceptNativeHostCharacterRolls=false;
 assert.throws(()=>c.arm(f.R,'Striped Circus Ball'),/Preexisting/);
 delete f.world.acceptNativeHostCharacterRolls;c.arm(f.R,'Red and Yellow Circus Ball');
 f.world.acceptNativeHostCharacterRolls=false;c.release();
 assert.equal(f.world.acceptNativeHostCharacterRolls,false);assert.match(c.read().fault,/changed/);
});
