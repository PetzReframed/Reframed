// Helpers of the natural-play soak (oddballz-soak.test.mjs): the scripted
// player, the observers and the report. The player only moves the pointer and
// its buttons, one step per stage update, as the page does. Nothing here draws
// from the stage's random stream or writes a creature or toy field.
import {readFileSync} from 'node:fs';
import {oddballzCreatureHitBall} from '../../web/oddballz/creature.js';
import {oddballzCrateRects} from '../../web/oddballz/egg.js';
import {sweepTree} from './oddballz-response-sweep-fixture.mjs';

// Shelf toys in the order the player takes them out (type, shelf name).
export const SOAK_TOYS=[[19,'Atomic Ball'],[25,'Locopop'],[17,'Seismo-Ball'],[24,'Liqui-Food'],[20,'Pop Box'],
 [21,'Robo Pogo'],[18,'Gravitron'],[23,'Flavorizer'],[22,'Sno-Blaster'],[16,'Transformer']];
const OWNERS=new Map([[1,'Shelf'],[8,'creature'],[9,'Grub 9'],[10,'Grub 10'],[11,'Grub 11'],[12,'eye 12'],[13,'eye 13'],
 [14,'egg'],[15,'Grubz Hole'],[26,'Switch'],[30,'TextTips'],...SOAK_TOYS]);
const ownerName=type=>OWNERS.get(type)??'type '+type;

// state names/3000.json (44 global) and 1000.json (102 local), without prefixes.
export function readSoakStateNames(){
 const names=id=>JSON.parse(readFileSync(new URL('program/state names/'+id+'.json',sweepTree),'utf8')).names
  .map(name=>name.replace(/^\++/,'').replace(/^eCat[A-Za-z]*_/,''));
 return {global:names(3000),local:names(1000)};
}

// The pattern repeats activeCycles times from firstAction, one entry every
// actionPeriod updates. 'rest' entries and everything after are left alone.
export function buildSoakSchedule({updates,firstAction,actionPeriod,pattern,activeCycles}){
 const schedule=[];let toys=0,side=1;
 for(let k=0;k<pattern.length*activeCycles;k++){
  const update=firstAction+k*actionPeriod,name=pattern[k%pattern.length];
  if(update>=updates)break;
  if(name==='rest')continue;
  if(!Object.hasOwn(actions,name))throw Error('Unknown soak action '+name);
  const entry={update,name,side,label:name};side=-side;
  if(name==='toy'){entry.toy=SOAK_TOYS[toys++%SOAK_TOYS.length];entry.label='toy '+entry.toy[1];}
  schedule.push(entry);
 }
 return schedule;
}

const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const middle=r=>({x:(r.left+r.right)>>1,y:(r.top+r.bottom)>>1});
const within=(r,x,y,pad=0)=>x>=r.left-pad&&x<=r.right+pad&&y>=r.top-pad&&y<=r.bottom+pad;
const empty=r=>r.left===0&&r.right===0&&r.top===0&&r.bottom===0;
function* glide(pointer,x,y,steps){
 const fromX=pointer.x,fromY=pointer.y;
 for(let i=1;i<=steps;i++){pointer.moveTo(fromX+(x-fromX)*i/steps,fromY+(y-fromY)*i/steps);yield;}
}
// A floor point beside the creature. A release inside the Shelf's toy area
// would put the toy away again, so the point moves left of the Shelf.
function besideCreature(w,side){
 const {stage}=w,c=middle(w.cat.being.rect),shelf=w.shelf.rect;
 let x=clamp(c.x+side*110,40,stage.width-40);
 const y=clamp(c.y+30,40,stage.height-40);
 if(within(shelf,x,y,20))x=clamp(shelf.left-80,40,stage.width-40);
 return {x,y};
}
// What the player sees: the first point near the middle of the body that is
// on a ball petting accepts (Cat +45c, 1160:19c8).
function strokePoint(w){
 const body=w.cat.being,c=middle(body.rect),rect={...body.rect};
 for(const dy of [0,-15,15,-30,30])for(const dx of [0,-15,15,-30,30]){
  const ball=oddballzCreatureHitBall(body,{x:c.x+dx,y:c.y+dy},0,0,rect);
  if(ball>=0&&ball<0x43&&ball!==0x41&&ball!==0x42)return {dx,dy,ball};
 }
 return null;
}
function quietSpot(w){
 const {width,height}=w.stage;
 const spots=[[60,60],[width-60,60],[width>>1,60],[60,height>>1],[60,height-60],[width>>1,height-60]];
 for(const [x,y] of spots){
  if(!w.list.some(owner=>owner.shown&&within(owner.type===8?owner.being.rect:owner.rect,x,y,30)))return {x,y};
 }
 return null;
}
const whereIs=(w,owner)=>owner.holder===w.shelf?'shelf':owner.holder===null?(owner.shown?'floor':'hidden'):
 owner.holder===w.cat||owner.holder==='cat'?'held by the creature':'held by another owner';

const actions={
 // Take a toy from the Shelf (or from the floor once it is out), carry it to
 // the creature and let go without a throw.
 *toy({w,pointer},entry,timing){
  const [type,name]=entry.toy,toy=w.resolveSprite(type);
  if(toy?.type!==type)return name+' has no owner on this stage';
  if(w.held)return 'the hand is busy';
  const from=whereIs(w,toy);
  if(from!=='shelf'&&from!=='floor')return name+' is '+from;
  const at=middle(empty(toy.clampRect)?toy.rect:toy.clampRect);
  pointer.moveTo(at.x,at.y);yield;yield;
  pointer.leftDown();yield;
  if(!toy.held){pointer.leftUp();yield;return 'the press at ('+at.x+', '+at.y+') on the '+from+' did not take it';}
  const to=besideCreature(w,entry.side);
  yield* glide(pointer,to.x,to.y,timing.glide);
  yield;yield;
  pointer.leftUp();yield;
  return from+' -> '+whereIs(w,toy)+' at ('+toy.middle.x+', '+toy.middle.y+')';
 },
 // Pull a Grub out of the Grubz Hole and dangle it over the creature.
 *grub({w,pointer},entry,timing){
  const jar=w.resolveSprite(15);
  if(w.held)return 'the hand is busy';
  if(jar?.type!==15||jar.holder!==w.shelf)return 'the Grubz Hole is not on the open Shelf';
  pointer.moveTo(jar.middle.x,jar.middle.y);yield;yield;yield;
  pointer.leftDown();yield;
  const grub=w.foodOwners.find(food=>food.held);
  if(!grub){
   pointer.leftUp();yield;
   return 'no Grub came out (Grub locals '+[9,10,11].map(type=>w.resolveSprite(type).sm.state).join(', ')+')';
  }
  const r=w.cat.being.rect,c=middle(r);
  yield* glide(pointer,clamp(c.x+entry.side*40,20,w.stage.width-20),clamp(r.top-20,20,w.stage.height-20),timing.glide);
  let held=0;
  while(held<timing.grubOffer&&grub.held){held++;yield;}
  const taken=!grub.held;
  pointer.leftUp();yield;
  return 'Grub '+grub.type+' dangled for '+held+' updates, '+(taken?'left the hand by itself':'then dropped')+
   ' (Grub local '+grub.sm.state+', creature '+w.cat.gs.state+'/'+w.cat.sm.state+')';
 },
 // Hold the left button on the body and rub slowly from side to side. Runs
 // of timing.strokeRun updates in one direction are not the "shake" of 10e0:052f.
 *stroke({w,pointer},entry,timing){
  const {cat}=w;
  if(w.held)return 'the hand is busy';
  const spot=strokePoint(w);
  if(!spot)return 'no pettable ball near the middle of the body';
  const point=i=>{
   const c=middle(cat.being.rect),phase=i%(2*timing.strokeRun);
   const offset=(phase<timing.strokeRun?phase:2*timing.strokeRun-phase)-(timing.strokeRun>>1);
   return {x:c.x+spot.dx+offset*timing.strokeStep,y:c.y+spot.dy};
  };
  let p=point(0),petting=0;
  pointer.moveTo(p.x,p.y);yield;
  pointer.leftDown();
  for(let i=0;i<timing.stroke;i++){
   p=point(i);pointer.moveTo(p.x,p.y);yield;
   if(cat.gs.state===6)petting++;
  }
  pointer.leftUp();yield;
  return 'ball '+spot.ball+', petting (global 6) on '+petting+' of '+timing.stroke+' updates';
 },
 // The call: a left double click on empty floor (10c0:28a9, event 15 and
 // sound 0x8b or 0x8c).
 *call({w,pointer}){
  if(w.held)return 'the hand is busy';
  const spot=quietSpot(w);
  if(!spot)return 'no empty spot for the double click';
  pointer.moveTo(spot.x,spot.y);yield;yield;
  const before=w.cat.responsePacket.slice(0,3).join('/');
  pointer.leftDoubleClick();yield;
  return 'at ('+spot.x+', '+spot.y+'), Cat packet '+before+' -> '+w.cat.responsePacket.slice(0,3).join('/');
 },
};
// The creature went back into its egg and the egg is home: take it out again.
function* takeEggOut({w,pointer},timing){
 if(w.held)return 'the hand is busy';
 if(w.crate.out.length)return 'the creature is in its egg and the egg is not in the crate';
 const at=middle(oddballzCrateRects(w.crate,w.place).slots[w.scene.eggs[0].slot-1]);
 pointer.moveTo(at.x,at.y);yield;yield;
 pointer.leftDown();yield;
 if(!w.egg.held){pointer.leftUp();yield;return 'the press on the crate slot did not take the egg';}
 yield* glide(pointer,500,360,timing.glide);
 yield;yield;
 pointer.leftUp();yield;
 return 'egg taken out again and dropped at (500, 360)';
}

// act(update) runs before each stage update and applies at most one pointer
// step. An action that is due while another still runs starts when it ends.
export function createSoakPlayer(stage,schedule,timing){
 const outcomes=[];let next=0,running=null,last=null;
 return {
  outcomes,
  act(update){
   if(!running&&next<schedule.length&&schedule[next].update<=update){
    const entry=schedule[next],inEgg=!!stage.w.cat.inEgg;
    running={entry,number:next+1,started:update,steps:0,label:inEgg?entry.label+' (replaced: creature in its egg)':entry.label,
     script:inEgg?takeEggOut(stage,timing):actions[entry.name](stage,entry,timing)};
    next++;
   }
   if(!running)return;
   const {done,value}=running.script.next();
   running.steps++;
   if(done){
    outcomes.push('#'+running.number+' u'+running.started+' '+running.label+': '+value);
    last={...running,ended:update};running=null;
   }
  },
  position(){
   if(running)return 'action '+running.number+' of '+schedule.length+' "'+running.label+'" (scheduled for update '+running.entry.update+
    ', started at '+running.started+'), pointer step '+running.steps;
   return 'between actions, '+next+' of '+schedule.length+' started'+
    (last?'; last was #'+last.number+' "'+last.label+'", ended at update '+last.ended:'')+
    (next<schedule.length?'; next is #'+(next+1)+' "'+schedule[next].label+'" at update '+schedule[next].update:'; none left');
  }
 };
}

const bump=(map,key)=>map.set(key,(map.get(key)??0)+1);
// How many entries a ten-word state history gained during one update.
function gained(before,after){
 for(let k=0;k<10;k++){
  let same=true;
  for(let i=k;i<10;i++)if(after[i]!==before[i-k]){same=false;break;}
  if(same)return k;
 }
 return 10;
}
// Observers. The Brain's two selectors and each sound owner's admission are
// wrapped to count their calls. The wrapped functions run unchanged.
export function createSoakRecorder(w,keptTransitions){
 const {cat,brain}=w;
 const record={globals:new Map(),locals:new Map(),events:new Map(),choices:new Map(),stored:new Map(),sounds:new Map(),
  transitions:[],transitionCounts:{global:0,local:0},queueOverflows:0,inEgg:0,out:0,
  extent:{left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity}};
 const choose=brain.chooseEvent,take=brain.takePending;
 brain.chooseEvent=index=>{
  const packet=choose.call(brain,index);
  if(packet[2]>=0)bump(record.choices,packet[1]+'>'+packet[2]);
  return packet;
 };
 brain.takePending=()=>{
  const packet=take.call(brain);
  if(packet[1]===-2)bump(record.choices,'g>'+packet[2]);
  return packet;
 };
 const watched=new Set();
 for(const owner of [...w.list,...w.secondarySprites]){
  const sound=owner?.sound;
  if(!sound||typeof sound.admit!=='function'||watched.has(sound))continue;
  watched.add(sound);
  const admit=sound.admit,label=ownerName(owner.type);
  sound.admit=(request,shell)=>{
   const name=request.filenameFlag?String(request.filename).split('\\').pop():sound.table?.names?.[request.id];
   bump(record.sounds,label+' '+(request.filenameFlag?'':request.id+' ')+(typeof name==='string'?name:'(no table name)'));
   return admit(request,shell);
  };
 }
 const histories={global:new Int16Array(10),local:new Int16Array(10)};
 const machines=[['global',cat.gs],['local',cat.sm]];
 let stored=cat.field9273;
 return {
  record,
  before(){for(const [kind,machine] of machines)histories[kind].set(machine.history);},
  after(update){
   for(const [kind,machine] of machines){
    const after=machine.history,count=gained(histories[kind],after);
    record.transitionCounts[kind]+=count;
    for(let i=count-1;i>=0;i--){
     record.transitions.push({update,kind,from:i+1<10?after[i+1]:'?',to:after[i]});
     if(record.transitions.length>keptTransitions)record.transitions.shift();
    }
   }
   bump(record.globals,cat.gs.state);bump(record.locals,cat.sm.state);
   // Cat event log (10e0:2e37 queue writes). The stage only appends to it.
   const log=cat.heard??[];
   for(const entry of log){
    if(entry[0]==='event')bump(record.events,entry[1]);else record.queueOverflows++;
   }
   log.length=0;
   if(w.trace.length>4096)w.trace.length=0;
   const id=cat.field9273;
   if(id!==stored){stored=id;if(id>=0)bump(record.stored,id);}
   if(cat.inEgg)record.inEgg++;
   else if(cat.shown){
    record.out++;
    const c=middle(cat.being.rect),e=record.extent;
    e.left=Math.min(e.left,c.x);e.right=Math.max(e.right,c.x);e.top=Math.min(e.top,c.y);e.bottom=Math.max(e.bottom,c.y);
   }
  }
 };
}

// Null while the creature is a valid object, else what is wrong with it.
export function soakCreatureProblem(w,names,margin){
 const {cat,stage}=w,global=cat.gs.state,local=cat.sm.state;
 if(!Number.isInteger(global)||global<1||global>=names.global.length)return 'global state '+global+' is not one of 1..'+(names.global.length-1);
 if(!Number.isInteger(local)||local<1||local>=names.local.length)return 'local state '+local+' is not one of 1..'+(names.local.length-1);
 const r=cat.being?.rect;
 if(!r)return 'the creature has no body rectangle';
 for(const [name,value] of [['left',r.left],['top',r.top],['right',r.right],['bottom',r.bottom],['middle x',cat.middle.x],['middle y',cat.middle.y]]){
  if(!Number.isFinite(value))return 'creature '+name+' is '+value;
 }
 if(r.right<r.left||r.bottom<r.top)return 'creature rectangle is inverted: '+JSON.stringify(r);
 if(cat.shown&&!cat.inEgg){
  const c=middle(r);
  if(c.x<-margin||c.x>stage.width+margin||c.y<-margin||c.y>stage.height+margin)
   return 'creature centre ('+c.x+', '+c.y+') is more than '+margin+' px outside the '+stage.width+'x'+stage.height+' stage';
 }
 for(const owner of w.list){
  if(owner.type===8)continue;
  const o=owner.rect;
  if(!Number.isFinite(o.left)||!Number.isFinite(o.top)||!Number.isFinite(o.right)||!Number.isFinite(o.bottom))
   return ownerName(owner.type)+' rectangle is '+JSON.stringify(o);
 }
 return null;
}

const stateText=(names,id)=>id+' '+(names[id]??'?');
export function soakTransitionLines(record,names){
 return record.transitions.map(({update,kind,from,to})=>
  '  update '+update+': '+kind+' '+(from==='?'?'?':stateText(names[kind],from))+' -> '+stateText(names[kind],to));
}
export function soakReport(record,names){
 const numeric=map=>[...map].sort((a,b)=>a[0]-b[0]);
 const visited=(kind,map)=>{
  const all=names[kind],rows=numeric(map),missing=[];
  for(let id=1;id<all.length;id++)if(!map.has(id))missing.push(stateText(all,id));
  return [kind+' states visited, '+rows.length+' of '+(all.length-1)+' (updates spent in each): '+
    rows.map(([id,count])=>stateText(all,id)+' x'+count).join(', '),
   kind+' states never visited: '+(missing.join(', ')||'none')];
 };
 const responses=new Map();
 for(const [key,count] of record.choices){const id=Number(key.split('>')[1]);responses.set(id,(responses.get(id)??0)+count);}
 const e=record.extent;
 return [
  ...visited('global',record.globals),...visited('local',record.locals),
  'state changes: '+record.transitionCounts.global+' global, '+record.transitionCounts.local+' local (a re-entry of the same state can go uncounted)',
  'events queued, '+record.events.size+' kinds (event xcount): '+numeric(record.events).map(([id,count])=>id+' x'+count).join(', ')+
   (record.queueOverflows?'; the ten-slot queue was full '+record.queueOverflows+' times':''),
  'Brain choices (event>response xcount, g = section 3 group row): '+
   [...record.choices].sort((a,b)=>parseInt(a[0])-parseInt(b[0])||a[0].localeCompare(b[0])).map(([key,count])=>key+' x'+count).join(', '),
  'responses chosen by the Brain, '+responses.size+' (response xcount): '+numeric(responses).map(([id,count])=>id+' x'+count).join(', '),
  'responses stored in the Cat packet +9273 (response xtimes it became current): '+numeric(record.stored).map(([id,count])=>id+' x'+count).join(', '),
  'sound requests, '+record.sounds.size+' kinds (owner, table row, file; the fixture has no output so none is admitted): '+
   [...record.sounds].sort((a,b)=>a[0].localeCompare(b[0])).map(([key,count])=>key+' x'+count).join(', '),
  'creature: on the stage for '+record.out+' updates, in its egg for '+record.inEgg+
   (record.out?'; centre x '+e.left+'..'+e.right+', y '+e.top+'..'+e.bottom:''),
 ];
}
