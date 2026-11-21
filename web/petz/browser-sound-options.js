import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createBrowserSoundOutput as createSoundOutput,validateBrowserSoundSettings} from '../shared/browser-sound-output.js';

const FLAGS=Object.freeze({soundEffects:[0x3ec,'Play Sound Effects'],areaSounds:[0x3ed,'Play Area Sounds'],onlyWhenActive:[0x3ee,'Only Sound in Front']});
export const BROWSER_SOUND_CHANNELS=Object.freeze([
 {id:'pets',key:'petsVolume',label:'Pets volume'},
 {id:'effects',key:'effectsVolume',label:'Toys and effects volume'},
 {id:'ambience',key:'ambienceVolume',label:'Ambience volume'},
 {id:'music',key:'musicVolume',label:'Music volume'},
 {id:'interface',key:'interfaceVolume',label:'Interface volume'},
 {id:'miniGames',key:'miniGamesVolume',label:'Mini-games volume'},
].map(Object.freeze));
const LEVELS=['volume',...BROWSER_SOUND_CHANNELS.map(c=>c.key)],OUTPUT_KEYS=[...LEVELS,'muted'];

// The output levels and the background mute are web/shared/browser-sound-output.js's, which Oddballz uses too, here
// with Petz 5's six categories and its own key; they are exported from here as before.
export function createBrowserSoundOutput(audioContext,{storage,key='petz-native.application.v1:sound-output'}={}){return createSoundOutput(audioContext,{storage,key,channels:BROWSER_SOUND_CHANNELS});}
export {BROWSER_BACKGROUND_MUTE_KEY,createBrowserBackgroundMute} from '../shared/browser-sound-output.js';
export const BROWSER_BACKGROUND_MUTE_CONTROL='menu.options.sound_options.background_mute';

// These are the same live ShlGlobals bytes and saved option names used by
// General Options40b0b0. Category levels belong to browser output routing;
// these original native gates remain shared with General Options.
export function createBrowserSoundOptions(world,output){
 if(typeof world?.getShlGlobals!=='function'||typeof output?.snapshot!=='function'||typeof output?.setMaster!=='function')throw TypeError('Sound options require the live native world and output.');
 function shell(){const owner=world.getShlGlobals(),heap=nativeRuntimeMemoryFor(owner);if(!heap)throw Error('Sound options require shared native Shell storage.');return{owner,heap};}
 function snapshot(){const{owner,heap}=shell();return{...output.snapshot(),...Object.fromEntries(Object.entries(FLAGS).map(([name,[offset]])=>[name,heap.bytes(owner,offset,1)[0]!==0]))};}
 function apply(settings){
  validateBrowserSoundSettings(settings,[...OUTPUT_KEYS,...Object.keys(FLAGS)],LEVELS);
  const{owner,heap}=shell(),master={};for(const key of OUTPUT_KEYS)if(key in settings)master[key]=settings[key];
  if(Object.keys(master).length)output.setMaster(master);
  for(const [key,[offset,name]]of Object.entries(FLAGS))if(key in settings){
   const value=heap.bytes(owner,offset,1);value[0]=Number(settings[key]);
   if(world.writeNativeShellOption477ab0===undefined)createNativeOptionWriting(world).write(world.global6658d0,name,value,1,3);
   else{const result=world.writeNativeShellOption477ab0(world.global6658d0,name,value,1,3);if(result?.then)throw Error('Native sound preferences require synchronous option writing.');}
  }
  return snapshot();
 }
 return{snapshot,apply};
}
