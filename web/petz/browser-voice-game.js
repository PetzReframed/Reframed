import {buildNativeVoiceDictionary,nativeVoiceVocabularySummary,NATIVE_VOICE_NAME_BASE,NATIVE_VOICE_NAME_LIMIT} from './native-voice-vocabulary.js';
import {createNativeVoiceRecognition} from './native-voice-recognition.js';
import {nativeAnsiDisplay} from './native-ansi-text.js';
// Voice commands option (port addition, off by default), game side. Enabling
// parses the player's original vocabulary resources and installs the Petz 4
// pipeline as world.nativeVoiceRecognition; disabling removes it, so the world
// update and pet update hooks do nothing again. Word ids arrive from the page.
// Adopted names are read live from the pet registry (Petz 4's
// AdoptedPetLoadInfo list): name i is word 1000 + i, at most 2000 names.
const latin1=bytes=>{const end=bytes.indexOf(0);return String.fromCharCode(...bytes.subarray(0,end<0?bytes.length:end));};
export function createBrowserVoiceGame(world,{pets}){
 if(typeof pets?.descriptorRows!=='function')throw TypeError('Voice commands require the pet registry.');
 let voice=null,summary=null;
 const rows=()=>pets.descriptorRows().slice(0,NATIVE_VOICE_NAME_LIMIT);
 const names=()=>rows().map((row,i)=>({id:NATIVE_VOICE_NAME_BASE+i,text:nativeAnsiDisplay(latin1(row.field2))}));
 function snapshot(){return{enabled:voice!==null,words:summary?.words??[],names:voice?names():[],...(voice?voice.snapshot():{})};}
 function enable({resources}={}){
  if(!Array.isArray(resources)||!resources.length)throw TypeError('Voice commands need the original vocabulary resources.');
  const bytes=resources.map(r=>{if(typeof r?.bytes!=='string')throw TypeError('Voice vocabulary resources must be base64 text.');const text=atob(r.bytes);return Uint8Array.from(text,c=>c.charCodeAt(0));});
  const dictionary=buildNativeVoiceDictionary(bytes);summary=nativeVoiceVocabularySummary(dictionary);
  // PORT EXTENSION on (owner decision 2026-10-30): keep a command said with a name.
  voice=createNativeVoiceRecognition(world,{dictionary,adoptedName:i=>rows()[i]?.field2??null,holdCommandsAfterName:true});
  world.nativeVoiceRecognition=voice;return snapshot();
 }
 function disable(){if(world.nativeVoiceRecognition===voice)delete world.nativeVoiceRecognition;voice=null;return snapshot();}
 function words({ids=[],level}={}){if(voice)voice.queueWords(ids,level);return voice!==null;}
 return Object.freeze({enable,disable,words,snapshot});
}
