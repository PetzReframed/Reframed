// The Picture Gallery's side in the running game (port addition; browser-native-application.js gives it the game, on
// the page or in its worker). Everything the game does here is the original's own code: a picture reaches a frame
// through the frame's own click (Sprite_Pict click 49f7c0, or the Wanted Poster's: application notice 13, so Select a
// Picture, Complete415da0, which calls the frame's SetPictureFile 49fb50) with the file dialog's answer already given,
// as File > Local Files does for the Case's skin.
// - frames(): the picture frames and the Wanted Poster of the room the player is in (only there can a player click one):
//   [{token, name (the toy's name, 'Wanted Poster'), file (the file it shows, +3c78), picture (that file's stored
//   picture's SHA-256, else null), hanging, x}], left to right.
// - references(): the stored pictures the game names: every live frame's file and each PictFile option of the game's
//   registry key ({id, here}: here when a frame of this room shows it).
// - put({token, answer}): that frame's click, Select a Picture answered with answer ({bytes}: a picture to store and
//   mount, as a picked file is; {path}: a file the game has). Answers {ok: true} once the frame shows the file, else
//   {ok: false, code: 'busy' | 'gone' | 'refused'}.
// - empty(id, commit): every frame of this room that shows that picture gets the game's own picture the same way, its Select a
//   Picture answered with \Art\AutoBuild\Picture.bmp (the file SetPictureFile falls back to). Frames in other rooms or
//   in the Case are left: at their next build the file is gone and they fall back by themselves, as in the original.
//   If the optional storage commit refuses or throws, restore cleared frames before returning the refusal.
// game: {world, heap, busy() (a reason, or null when the game may take a command now), afterAutosave(work),
// answerPicture(answer) (resolvePicture's next answer), options() (the registry record's values, staged ones first)}.
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {createNativePictureFrameInteractions} from './native-picture-frame-interactions.js';
import {createNativeWildWestPoster} from './native-wild-west-poster.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeActorStorage} from './native-actor-storage.js';
export const BROWSER_PICTURE_GALLERY_DEFAULT='\\Art\\AutoBuild\\Picture.bmp';
const STORED=/^C:\\Petz\\Pictures\\([0-9a-f]{64})\.bmp$/i,nil=x=>x===null||x===0||x===undefined;
export function createBrowserPictureGalleryRuntime(game){
 const {world,heap}=game,tokens=new Map();let next=0;
 const text=(actor,offset,size)=>{const b=heap.bytes(actor,offset,size),end=b.indexOf(0);return String.fromCharCode(...b.subarray(0,end<0?b.length:end));};
 // The live picture frames and posters (the registry of every live sprite, as the room checkpoint reads it).
 function live(){
  const registry=world.global66a85c,n=world.global66a860|0,out=[];if(nil(registry))return out;
  for(let i=0;i<n;i++){const pointer=heap.readPointer(registry,i*4);if(nil(pointer))continue;
   const actor=pointer.execution?pointer:createNativeActorStorage(heap,pointer),s=actor.execution,table=s.field0,poster=nativeKitchenPropKind(table)==='westposter';
   if(!poster&&!isNativePictureFrameTable(table))continue;
   const here=!nil(s.field3b64)&&!nil(world.global66a820)&&heap.token(s.field3b64)===heap.token(world.global66a820); //in the scene the player is in
   const file=text(actor,0x3c78,260),found=STORED.exec(file);
   out.push({actor,poster,here,file,picture:found?found[1].toLowerCase():null,name:poster?'Wanted Poster':String(table.module?.container??'').replace(/^.*\//,'').replace(/\.toy$/i,''),hanging:poster||!s.flag3669,x:s.field140|0});
  }
  return out;
 }
 function frames(){tokens.clear();return live().filter(f=>f.here).sort((a,b)=>a.x-b.x).map(f=>{const token='frame-'+(++next);tokens.set(token,f.actor);return{token,name:f.name,file:f.file,picture:f.picture,hanging:f.hanging,x:f.x};});}
 function references(){
  const out=live().filter(f=>f.picture).map(f=>({id:f.picture,here:f.here}));
  for(const value of game.options?.()??[]){if(typeof value?.name!=='string'||!/'S PICTFILE$/i.test(value.name)||!Array.isArray(value.bytes))continue;const end=value.bytes.indexOf(0),found=STORED.exec(String.fromCharCode(...value.bytes.slice(0,end<0?value.bytes.length:end)));if(found&&!out.some(r=>r.id===found[1].toLowerCase()))out.push({id:found[1].toLowerCase(),here:false});}
  return out;
 }
 // The frame's own click with the dialog's answer set; done once the answer was taken and the command has ended.
 function click(actor,answer){
  return game.afterAutosave(()=>{
   const reason=game.busy();if(reason)return{ok:false,code:'busy'};
   if(!live().some(f=>f.here&&f.actor===actor))return{ok:false,code:'gone'};
   const given={...answer,taken:false};game.answerPicture(given);
   if(nativeKitchenPropKind(actor.execution.field0)==='westposter')createNativeWildWestPoster(world).clicked(actor);else createNativePictureFrameInteractions(world).clicked(actor);
   const until=Date.now()+5000;
   return new Promise(resolve=>{const wait=()=>{if(given.taken)return void game.afterAutosave(()=>resolve({ok:true,file:text(actor,0x3c78,260)}));if(Date.now()>until){game.answerPicture(null);return resolve({ok:false,code:'busy'});}setTimeout(wait,25);};wait();});
  });
 }
 async function put({token,answer}={}){
  const actor=tokens.get(token);if(!actor)return{ok:false,code:'gone'};
  const result=await click(actor,answer);if(!result.ok)return result;
  return result.file.toLowerCase()===(answer.path??result.file).toLowerCase()?{ok:true,file:result.file}:{ok:false,code:'refused'};
 }
 async function empty(id,commit=null){
  const showing=live().filter(f=>f.here&&f.picture===id),cleared=[];
  async function restore(){
   for(const f of cleared){
    // A later explicit assignment wins; only undo the default we installed.
    const current=live().find(row=>row.actor===f.actor);
    if(current&&current.file!==BROWSER_PICTURE_GALLERY_DEFAULT)continue;
    const result=await click(f.actor,{path:f.file});
    if(!result.ok||result.file!==f.file)throw Error('Could not restore a picture frame after deletion was refused.');
   }
  }
  for(const f of showing){const result=await click(f.actor,{path:BROWSER_PICTURE_GALLERY_DEFAULT});if(!result.ok){await restore();return result;}cleared.push(f);}
  if(commit){
   let result;
   try{result=await commit();}catch(error){try{await restore();}catch(rollback){throw new AggregateError([error,rollback],'Picture deletion failed and its frames could not all be restored.');}throw error;}
   if(!result.ok){await restore();return result;}
  }
  return{ok:true,emptied:showing.length};
 }
 return{frames,references,put,empty};
}
