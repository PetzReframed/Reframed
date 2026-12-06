const SPEED=2,RUN_SPEED=4,SPAWN_TICKS=101,EXIT_MARGIN=24,FORAGE_TICKS=120;
const ENTRY_SPACING=16,ENTRY_MARGIN=16;
export const BACKYARD_ANT_SPRAY_DETERRENCE_TICKS=1200;
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const outside=(rect,room)=>rect.right<room.left||rect.left>room.right;
const plateHeading=id=>id%2===0?0:Math.PI;

// A single group owns at most four food references. Plate translation belongs
// to the group, while each small item has exactly one carrier.
export function createBackyardAntGroup({food,bounds,ground,mouth}){
 let ants=[],jobs=[],plate=null,entry=null,panicking=false,area=null,room=null,spawnTicks=0,age=0,limit=0;
 let sprayTicks=0;
 function releasePlate(){
  if(!plate)return;
  // A native floor position is a screen-space resting point. Put the brief
  // visual lift back before saving or cancelling, unless a real holder won it.
  if(plate.lift&&food.valid(plate.handle)){
   const rect=food.bounds(plate.handle);if(rect)food.move(plate.handle,rect.x,rect.y+plate.lift);
  }
  food.release(plate.handle);plate=null;
 }
 function reset(){
  releasePlate();
  for(const job of jobs)if(job)food.release(job.handle);
  ants=[];jobs=[];plate=null;entry=null;panicking=false;area=null;room=null;spawnTicks=0;age=0;
 }
 function walkable(x,y){
  const floor=ground(clamp(x,room.left,room.right-1),y);
  if(!Number.isFinite(floor)||floor+2>room.bottom-2)return null;
  return {x,y:clamp(y,Math.max(room.top+2,floor+2),room.bottom-2)};
 }
 function anchor(ant,point,heading=ant.heading){
  const offset=mouth({...ant,heading});
  const target={x:point.x-offset.x,y:point.y-offset.y},fit=walkable(target.x,target.y);
  return fit&&Math.abs(fit.y-target.y)<1?fit:null;
 }
 function walk(ant,target,speed=SPEED){
  const fit=walkable(target.x,target.y);if(!fit)return null;
  const dx=fit.x-ant.x,dy=fit.y-ant.y,length=Math.hypot(dx,dy);
  if(length<=speed){ant.walking=length>0;ant.x=fit.x;ant.y=fit.y;return true;}
  ant.heading=Math.atan2(dy,dx);
  const next=walkable(ant.x+dx*speed/length,ant.y+dy*speed/length);if(!next)return null;
  ant.x=next.x;ant.y=next.y;ant.walking=true;return false;
 }
 const direction=x=>x-room.left<=room.right-x?-1:1;
 const exitX=dir=>dir<0?room.left-EXIT_MARGIN:room.right+EXIT_MARGIN;
 function exiting(ant){ant.mode='exit';ant.direction=direction(ant.x);}
 function clearJob(index){if(jobs[index])food.release(jobs[index].handle);jobs[index]=null;}
 function flee(){
  if(!ants.length||panicking)return false;
  let dir=entry?.dir??direction(ants.reduce((sum,ant)=>sum+ant.x,0)/ants.length);
  if(!entry&&!ants.every(ant=>walkable(exitX(dir),ant.y)))dir=-dir;
  releasePlate();for(const ant of ants)clearJob(ant.id);
  entry=null;panicking=true;
  for(const ant of ants){ant.mode='exit';ant.direction=dir;ant.heading=dir<0?Math.PI:0;ant.walking=false;}
  return true;
 }
 function spray(){
  if(!ants.length)return false;
  sprayTicks=BACKYARD_ANT_SPRAY_DETERRENCE_TICKS;spawnTicks=0;
  flee();return true;
 }
 function abandonPlate(){
  releasePlate();
  for(const ant of ants){ant.mode='forage';ant.wait=0;}
 }
 function grips(rect){
  if(rect.grips)return rect.grips;
  const insetX=1,insetY=Math.min(6,rect.height/4);
  return [{x:rect.left+insetX,y:rect.top+insetY},{x:rect.right-insetX,y:rect.top+insetY},
   {x:rect.left+insetX,y:rect.bottom-insetY},{x:rect.right-insetX,y:rect.bottom-insetY}];
 }
 function spawn(rows){
  const selected=rows.find(row=>row.kind==='plate')??rows[0],dir=direction(selected.x);
  const edge=dir<0?room.left:room.right,inside=ENTRY_SPACING*3+ENTRY_MARGIN;
  if(room.right-room.left<inside+ENTRY_MARGIN)return;
  // Use one safe entry height across the short approach corridor. A step in
  // the room horizon must not make the line jump or split into parallel lanes.
  let y=selected.y;
  for(let x=0;x<=inside;x+=SPEED){const fit=walkable(edge-dir*x,y);if(!fit)return;y=fit.y;}
  ants=Array.from({length:4},(_,id)=>({id,x:edge+dir*(ENTRY_MARGIN+id*ENTRY_SPACING),y,
   heading:dir<0?0:Math.PI,phase:id*4,walking:false,mode:'enter',wait:0}));
  entry={food:selected.actor,dir,target:{x:edge-dir*inside,y},
   trail:ants.slice().reverse().map((ant,i)=>({x:ant.x,y:ant.y,d:i*ENTRY_SPACING}))};
  jobs=Array(4).fill(null);age=0;limit=Math.min(2400,Math.ceil(Math.hypot(room.right-room.left,room.bottom-room.top)/SPEED)+180);
  if(selected.kind==='plate'){
   const handle=food.claim(selected.actor,area);
   if(handle)plate={handle,carried:false,direction:dir,lift:0};
  }
 }
 function updateEntry(rows){
  // Losing food during entry reverses the visitors instead of removing the
  // visible part of the line. Player and pet holders keep the item untouched.
  if(!rows.some(row=>row.actor===entry.food)||plate&&!food.valid(plate.handle)){flee();return true;}
  const trail=entry.trail,leader=ants[0],previous=trail.at(-1);
  if(walk(leader,entry.target)===null)return false;
  const travelled=distance(previous,leader);
  if(travelled>SPEED+1e-6)return false;
  if(travelled)trail.push({x:leader.x,y:leader.y,d:previous.d+travelled});
  const end=trail.at(-1).d;
  for(let id=1;id<4;id++){
   const ant=ants[id],at=end-id*ENTRY_SPACING;
   let index=0;while(index+1<trail.length-1&&trail[index+1].d<at)index++;
   const a=trail[index],b=trail[index+1],fraction=(at-a.d)/(b.d-a.d);
   const point={x:a.x+(b.x-a.x)*fraction,y:a.y+(b.y-a.y)*fraction},fit=walkable(point.x,point.y);
   if(!fit||Math.abs(fit.y-point.y)>1)return false;
   const dx=point.x-ant.x,dy=point.y-ant.y;
   ant.walking=!!(dx||dy);if(ant.walking)ant.heading=Math.atan2(dy,dx);
   Object.assign(ant,point);
  }
  // Keep only the segment needed by the last follower and the newer trail.
  while(trail.length>2&&trail[1].d<end-3*ENTRY_SPACING)trail.shift();
  if(ants.every(ant=>ant.x>=room.left+ENTRY_MARGIN&&ant.x<=room.right-ENTRY_MARGIN)){
   entry=null;for(const ant of ants)ant.mode=plate?'approach':'forage';
  }
  return true;
 }
 function updatePlate(){
  if(!food.valid(plate.handle)){abandonPlate();return true;}
  let rect=food.bounds(plate.handle);if(!rect){abandonPlate();return true;}
  const points=grips(rect),lifting=!plate.carried;
  if(!plate.carried){
   let ready=true;
   for(const ant of ants){
    const target=anchor(ant,points[ant.id],plateHeading(ant.id));
    if(!target)return false;
    const arrived=walk(ant,target);if(arrived===null)return false;
    ready&&=arrived;ant.mode=arrived?'waiting':'approach';
   }
   if(!ready)return true;
   plate.carried=true;plate.direction=direction(rect.x);
  }
  const dx=plate.direction*SPEED,dy=lifting?-2:0;
  // Face each rim from outside the dish so all four bodies remain visible.
  // The pair on the departure side walks backwards while holding its rim.
  for(const ant of ants){ant.mode='carry';ant.walking=true;ant.heading=plateHeading(ant.id);}
  const targets=points.map((point,i)=>anchor(ants[i],{x:point.x+dx,y:point.y+dy}));
  if(targets.some(target=>!target))return false;
  if(!food.move(plate.handle,rect.x+dx,rect.y+dy)){abandonPlate();return true;}
  plate.lift=2;
  for(const ant of ants)Object.assign(ant,targets[ant.id]);
  rect=food.bounds(plate.handle);
  if(rect&&outside(rect,room)){
   const departing=plate;plate=null;
   food.depart(departing.handle);food.release(departing.handle);
   for(const ant of ants){ant.mode='exit';ant.direction=departing.direction;}
  }
  return true;
 }
 function findSmall(ant,rows){
  const choices=rows.filter(row=>row.kind==='small').sort((a,b)=>distance(ant,a)-distance(ant,b));
  for(const row of choices){const handle=food.claim(row.actor,area);if(handle)return {handle,carried:false,direction:direction(row.x)};}
  return null;
 }
 function updateSmall(ant,job){
  if(!food.valid(job.handle)){clearJob(ant.id);ant.mode='forage';ant.wait=0;return true;}
  const rect=food.bounds(job.handle);if(!rect){clearJob(ant.id);ant.mode='forage';return true;}
  if(!job.carried){
   const target=anchor(ant,rect,job.direction<0?Math.PI:0);
   if(!target)return false;
   const arrived=walk(ant,target);if(arrived===null)return false;
   ant.mode='approach';if(!arrived)return true;
   job.carried=true;job.direction=direction(rect.x);
   ant.mode='carry';ant.walking=true;ant.heading=job.direction<0?Math.PI:0;
   const aligned=anchor(ant,rect,job.direction<0?Math.PI:0);
   if(!aligned)return false;
   Object.assign(ant,aligned);
  }
  ant.heading=job.direction<0?Math.PI:0;
  const next=walkable(ant.x+job.direction*SPEED,ant.y);if(!next)return false;
  Object.assign(ant,next);ant.walking=true;ant.mode='carry';
  const offset=mouth(ant);
  if(!food.move(job.handle,ant.x+offset.x,ant.y+offset.y)){clearJob(ant.id);ant.mode='forage';return true;}
  const moved=food.bounds(job.handle);
  if(moved&&outside(moved,room)){
   food.depart(job.handle);clearJob(ant.id);ant.mode='exit';ant.direction=job.direction;
  }
  return true;
 }
 function updateIndividuals(rows){
  for(const ant of ants){
   if(ant.mode==='exit'){
    // Visitors already beyond either edge remain outside during group panic.
    if(panicking&&(ant.x<=room.left-EXIT_MARGIN||ant.x>=room.right+EXIT_MARGIN))continue;
    if(ant.direction<0&&ant.x<=room.left-EXIT_MARGIN||ant.direction>0&&ant.x>=room.right+EXIT_MARGIN)continue;
    if(walk(ant,{x:exitX(ant.direction),y:ant.y},panicking?RUN_SPEED:SPEED)===null)return false;
    continue;
   }
   if(!jobs[ant.id])jobs[ant.id]=findSmall(ant,rows);
   const job=jobs[ant.id];
   if(job){if(!updateSmall(ant,job))return false;continue;}
   ant.mode='forage';ant.wait++;
   if(!rows.length||ant.wait>FORAGE_TICKS){exiting(ant);continue;}
   // Food too large to carry still attracts the group. Give it a bounded
   // investigation, without moving it or repeatedly claiming the same item.
   const target=rows[ant.id%rows.length],point=walkable(target.x+(ant.id-1.5)*10,target.bottom+12);
   if(!point||walk(ant,point)===null)return false;
  }
  return true;
 }
 function update(nextArea){
  // Deterrence follows native updates, including ticks spent in other rooms.
  // Group retirement, travel and resizing must not erase the last spray hit.
  const repelled=sprayTicks>0;if(repelled)sprayTicks--;
  if(!nextArea){reset();return;}
  const next=bounds();
  if(!next||![next.left,next.top,next.right,next.bottom].every(Number.isFinite)||next.right<=next.left||next.bottom<=next.top){reset();return;}
  if(area!==nextArea||room&&['left','top','right','bottom'].some(key=>room[key]!==next[key]))reset();
  area=nextArea;room={...next};
  if(!ants.length&&repelled){spawnTicks=0;return;}
  const rows=food.candidates(area);
  if(!ants.length){
   spawnTicks=rows.length?spawnTicks+1:0;
   if(spawnTicks>=SPAWN_TICKS){spawnTicks=0;spawn(rows);}
   return;
  }
  age++;
  for(const ant of ants){ant.walking=false;ant.phase+=panicking?2:1;}
  if(entry){if(!updateEntry(rows))reset();return;}
  if(age>limit){
   releasePlate();
   for(const ant of ants){clearJob(ant.id);if(ant.mode!=='exit')exiting(ant);}
  }
  if(!(plate?updatePlate():updateIndividuals(rows))){reset();return;}
  if(ants.every(ant=>ant.mode==='exit'&&(ant.x<=room.left-EXIT_MARGIN||ant.x>=room.right+EXIT_MARGIN))){
   reset();
  }
 }
 return {update,reset,flee,spray,get ants(){return ants;}};
}
