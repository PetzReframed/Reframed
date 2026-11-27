import {openOddballzPortraitPoses} from './creature.js';
import {oddballzEyelidAngle} from './draw.js';
import {cachedOddballzPortrait} from './storage.js';
import {oddballzUnitsOut} from './units.js';

// Dialog 602 has a 177 × 175 image control in this shell. 11b8:2ebb
// fills its working bitmap with COLOR_BTNFACE; the classic controls use #d4d0c8.
async function portraitDisplay(world,row,signal){
 if(signal?.aborted)return null;
 const {scene}=world;
 const source=row.collected?scene.creatures.get(row.code):await row.loadPortraitSource(scene,signal);
 if(signal?.aborted||!source)return null;
 const portrait=openOddballzPortraitPoses(scene,row.code,source);
 const width=177,height=175,frames=[];
 if((source.parents?.primary??source.model)?.getInfo?.count===0)return {width,height,palette:scene.rgb,frames};
 if(!portrait)return null;
 const sequence=portrait.indexedFrames({width,height,buttonFace:0xc8d0d4,colours:scene.colours,
  randomState:world.random.state,whiskerPhase:world.whiskerPhase,eyelidAngle:oddballzEyelidAngle(),lightsOn:world.lightsOn});
 let started=performance.now();
 for(let i=0;i<portrait.count;i++){
  if(signal?.aborted)return null;
  frames.push(sequence.next().value);
  if(i+1<portrait.count&&performance.now()-started>=8){
   await new Promise(resolve=>setTimeout(resolve,0));
   started=performance.now();
  }
 }
 return {width,height,palette:scene.rgb,frames};
}

// Dialog 602 walks the two introductory pages and the eligible TAG slots
// in tray order (11b8:514e..5330). The active egg supplies its live age.
export function createOddballzEggInfo(world,data,outCode,openCode=outCode){
 const {scene}=world,{strings}=data;
 const eggs=data.entries.map(entry=>({kind:'egg',...entry}));
 // Port addition (egg-copies.js): a copy of an egg has a page of its own after the eggs' pages: its type's page with
 // the copy's slot (its name and age) and key (its notes). openCode names a copy by its key.
 for(const egg of world.crate?.eggs??[]){
  const type=egg.key&&eggs.find(row=>row.code===egg.code&&row.collected&&!row.key);
  if(type)eggs.push({...type,tray:egg.tray,slot:egg.slot,key:egg.key});
 }
 const pages=[{kind:'welcome',...data.welcome},...eggs,{kind:'collection',...data.collection}];
 let index=Math.max(0,pages.findIndex(row=>(row.key??row.code)===openCode&&row.kind==='egg'));
 const profiles=scene.creatureProfiles;
 // 1118:012b plus 11b8:3f2f resolves the TXU beside the egg's LNZ.
 // The prepared Eggz installation and an advertised PTZFILES slot use separate directories.
 const notesKey=row=>row.kind==='egg'?(row.collected?'eggz/':'ptzfiles/odd/')+(row.key??row.code):row.kind;
 function current(){
  const row=pages[index],egg=row.kind==='egg',slot=egg?row.slot-1:null;
  const profileKey=row.tray+'/'+slot;
  const breed=egg?(row.name||strings.get(9311)):strings.get(row.kind==='welcome'?7055:7057);
  let age='',name='';
  if(egg){
   if(row.collected){
    name=profiles?.eggNames?.get(profileKey)??'';
    // The book can stay open through another hatch. Match the live creature to this page's slot each time it is shown.
    const active=world.crate?.out?world.crate.out.some(out=>out.tray===row.tray&&out.slot===slot):row.code===outCode;
    const live=world.allUnits?.length>1?oddballzUnitsOut(world).find(unit=>unit.shell.eggTray===row.tray&&unit.shell.eggSlot===slot)?.cat.sliders?.[14]?.value:
     active?world.cat.sliders?.[14]?.value:undefined;
    // 11b8:3f2f asks the profile receiver for integer 20, including
    // checkpointed values from this room when durable storage is unavailable.
    const value=live!=null&&live!==-1?live:world.catProfile?.readProfileInt(20,0,row.tray,slot)??profiles?.integers?.get(profileKey+'/20')??0;
    const band=value<1?0:value<5?1:value<30?2:value<60?3:value<90?4:5;
    age=strings.get(7100+band);
   }else name=age=strings.get(7150)??'';
  }
  // Earlier saves identified a page only by code. Its original directory cannot be inferred.
  const notes=profiles?.eggNotes?.get(notesKey(row))??(egg&&!row.key?profiles?.eggNotes?.get('egg/'+row.code):undefined);
  return {kind:row.kind,title:'Info on:  '+breed,breed,name,age,description:row.description,
   ...(row.picture&&{picture:row.picture}),
   ...(egg&&row.collected&&scene.creatures?.has(row.code)&&{portrait:()=>openOddballzPortraitPoses(scene,row.code)}),
   ...(egg&&(row.collected?scene.creatures?.has(row.code):row.loadPortraitSource)&&{
    portraitDisplay:async signal=>{
     const result=await cachedOddballzPortrait(row.portraitStem,()=>portraitDisplay(world,row,signal),signal);
     return result?.frames.length?result:null;
    }}),
   notes:(notes??row.defaultNotes).replace(/\r\n?/g,'\n'),
   nameEditable:egg&&row.collected,notesEditable:true,canNavigate:data.trayCount>1};
 }
 // 11b8:2c65 stores notes for this page and the 127-character edit for a
 // named egg. Keep the current page and draft available if persistence fails.
 function commit(draft,done){
  if(!draft)return done();
  const row=pages[index],page=current(),egg=row.kind==='egg',slot=egg?row.slot-1:null;
  const key=notesKey(row);
  const edit=egg?{tray:row.tray,slot,notesKey:key}:{notesKey:key};
  if(page.nameEditable&&draft.name!==page.name){
   const name=draft.name.slice(0,127);
   if(name!==page.name)edit.name=name;
  }
  if(draft.notes!==page.notes)edit.notes=draft.notes;
  if(edit.name===undefined&&edit.notes===undefined)return done();
  const saved=()=>{
   if(edit.name!==undefined){
    (profiles.eggNames??=new Map()).set(row.tray+'/'+slot,edit.name);
    world.refreshPlaypenTitle?.();
   }
   if(edit.notes!==undefined)(profiles.eggNotes??=new Map()).set(key,edit.notes);
   done();
  };
  const result=scene.writeEggInfo(edit);
  if(result&&typeof result.then==='function')return result.then(saved);
  saved();
 }
 return {get page(){return current();},
  move(direction,draft){if(data.trayCount>1)return commit(draft,()=>{index=(index+direction+pages.length)%pages.length;});},
  accept(draft){return commit(draft,()=>{});},cancel(){}};
}
