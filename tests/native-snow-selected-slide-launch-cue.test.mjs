
import test from 'node:test';import assert from 'node:assert/strict';
import{createProbe,completedEpisode}from'./native-snow-selected-slide-observer.mjs';
function trace(){const p=createProbe({}, {}, {execution:{field3c60:55}});Object.assign(p,{selectedGeneration:1,selection:{id:1,calls:1,completed:true},episodes:[{generation:1,source:'controlled-selected',selection:1,outcome:'terminal',terminalCompleted:true}],requests:[{id:1,delivery:1,completed:true}],producers:[{id:1,completed:true}],deliveries:[{id:1,producer:1,dispatched:true}]});p.rows=[
{id:1,kind:'goal',completed:true,input:{status:0},output:{generation:1,action:460,plan:55}},
{id:2,kind:'state',completed:true,input:{generation:1,state:88,registeredState:88,cues:0,sliding:0},output:{sliding:1,speed:9,cues:1<<27}},
{id:3,parent:2,kind:'exit-test',completed:true,input:{generation:1,reason:'cue27',value:true}},
{id:4,kind:'state',completed:true,input:{generation:1,state:88,registeredState:88,sliding:1,speed:9,rect:[0,0,10,10]},output:{speed:8,rect:[1,0,11,10]}},
{id:5,kind:'plan',completed:true,input:{phase:8,generation:1}},
{id:6,parent:5,kind:'owner',completed:true,input:{generation:1,slot:0x8a8,args:['utility','empty',1,0]}},
{id:7,parent:5,kind:'manager',completed:true,input:{generation:1,slot:0x54,terminal:true}}];return p;}
test('cue set by original POP inside completed state proves launch even when input cue was zero',()=>{assert.equal(completedEpisode(trace()),true);});
test('stale pre-POP cue cannot substitute for actual same-callback cue result',()=>{const p=trace();p.rows[1].input.cues=1<<27;p.rows[2].input.value=false;assert.equal(completedEpisode(p),false);});
test('same callback parent/generation/completion and real launch remain mandatory',()=>{for(const change of[p=>p.rows[2].parent=4,p=>p.rows[2].input.generation=2,p=>p.rows[2].completed=false,p=>p.rows[1].completed=false,p=>p.rows[1].input.sliding=1,p=>p.rows[1].output.sliding=0,p=>p.rows[1].output.speed=0,p=>p.rows[2].input.reason='cue5']){const p=trace();p.rows[1].input.cues=1<<27;change(p);assert.equal(completedEpisode(p),false);}});

test('full-slide action/launch/motion/terminal cannot survive an abandoned or foreign-generation ancestor',()=>{for(const index of[0,1,3,4])for(const mode of['abandoned','foreign','missing','cycle']){const p=trace(),row=p.rows[index];row.parent=99;if(mode!=='missing')p.rows.push({id:99,parent:mode==='cycle'?99:null,kind:'outer-task',completed:mode!=='abandoned',input:{generation:mode==='foreign'?2:1}});assert.equal(completedEpisode(p),false,index+':'+mode);}});

test('natural or foreign selected provenance cannot reuse full completed action evidence',()=>{for(const change of[p=>p.episodes[0].source='natural',p=>p.selectedGeneration=2,p=>p.selection.completed=false,p=>p.selection.calls=2,p=>p.episodes[0].selection=2]){const p=trace();change(p);assert.equal(completedEpisode(p),false);}});
