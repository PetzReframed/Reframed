import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {browserVoiceFeedbackText,createBrowserVoiceFeedback} from '../../web/petz/browser-voice-feedback.js';
import {createBrowserVoiceCommands} from '../../web/shared/browser-voice-capture.js';
import {TEST_PETS} from './test-pets.js';

// Concepts and texts as the game's vocabulary summary reports them (synthetic ids).
const words=[{id:0,concept:'sit',text:'sit'},{id:1,concept:'sit',text:'sit down'},{id:2,concept:'positiveFeedback',text:'good'},{id:3,concept:'comeHere',text:'come'},{id:4,concept:'comeHere',text:'here'},{id:5,concept:'ball',text:'get the ball'}];

test('feedback text names what each recognized word was taken as',()=>{
 assert.equal(browserVoiceFeedbackText({transcript:'Sit.',matches:[{id:0,text:'sit'}],words}),'Heard: “Sit.” → Sit');
 assert.equal(browserVoiceFeedbackText({transcript:'Good boy!',matches:[{id:2,text:'good'}],words}),'Heard: “Good boy!” → Praise','a word is shown as its concept');
 assert.equal(browserVoiceFeedbackText({transcript:'Come here.',matches:[{id:3,text:'come'},{id:4,text:'here'}],words}),'Heard: “Come here.” → Come','repeated concepts are shown once');
 const name=TEST_PETS.maleCat.name; //the pet's own name, spoken first
 assert.equal(browserVoiceFeedbackText({transcript:`${name}, sit down.`,matches:[{id:1000,text:name},{id:1,text:'sit down'}],words}),`Heard: “${name}, sit down.” → ${name} (name), Sit`);
 assert.equal(browserVoiceFeedbackText({transcript:'get the ball',matches:[{id:5,text:'get the ball'}],words}),'Heard: “get the ball” → Ball');
 assert.equal(browserVoiceFeedbackText({transcript:'sit',matches:[{id:77,text:'sit'}],words:[]}),'Heard: “sit” → sit','an unknown id falls back to the word text');
});

test('speech that matches no word is shown as no command; empty speech shows nothing',()=>{
 assert.equal(browserVoiceFeedbackText({transcript:'xylophone',matches:[{id:-2,text:'(general sound)'}],words}),'Heard: “xylophone” (no command)');
 assert.equal(browserVoiceFeedbackText({transcript:'  ',matches:[],words}),null);
 assert.equal(browserVoiceFeedbackText(),null);
});

function dom(){
 let next=1;const timers=new Map();
 const view={setTimeout:(fn,ms)=>{timers.set(next,{fn,ms});return next++;},clearTimeout:id=>timers.delete(id)};
 const doc={defaultView:view,createElement:tag=>({tag,style:{},dataset:{},attributes:{},textContent:'',setAttribute(k,v){this.attributes[k]=v;},remove(){container.children=container.children.filter(c=>c!==this);}})};
 const container={ownerDocument:doc,children:[],appendChild(c){this.children.push(c);}};
 const fire=()=>{const [id,{fn,ms}]=[...timers][0];timers.delete(id);fn();return ms;};
 return{view,container,timers,fire};
}

test('the overlay is created on the first result, replaced by the next and fades after two seconds',()=>{
 const f=dom(),feedback=createBrowserVoiceFeedback({container:f.container});
 assert.equal(f.container.children.length,0);assert.equal(f.timers.size,0);assert.equal(feedback.text,null);
 feedback.show(null);assert.equal(f.container.children.length,0,'nothing for empty speech');
 feedback.show('Heard: “sit” → Sit');const element=f.container.children[0];
 assert.equal(element.dataset.voiceFeedback,'true');assert.equal(element.style.pointerEvents,'none');assert.equal(element.style.position,'absolute');assert.equal(element.style.opacity,'1');
 assert.equal(feedback.text,'Heard: “sit” → Sit');assert.equal(f.timers.size,1);
 feedback.show('Heard: “good” → Praise');assert.equal(f.container.children.length,1);assert.equal(f.timers.size,1,'a new result restarts the timer');assert.equal(feedback.text,'Heard: “good” → Praise');
 assert.equal(f.fire(),1600);assert.equal(element.style.opacity,'0');assert.equal(element.style.transition,'opacity 400ms');assert.equal(f.container.children.length,1);
 assert.equal(f.fire(),400);assert.equal(f.container.children.length,0);assert.equal(f.timers.size,0);assert.equal(feedback.text,null);
 feedback.show('Heard: “x” (no command)');feedback.dispose();assert.equal(f.container.children.length,0);assert.equal(f.timers.size,0);
 assert.throws(()=>createBrowserVoiceFeedback({}),/DOM container/);
});

test('the voice controller reports each result it sends to the game, but not Practice or empty results',async()=>{
 const sent=[],heard=[];let worker=null;
 const view={localStorage:{getItem:()=>null,setItem(){}},console,addEventListener(){},removeEventListener(){},setInterval:()=>1,clearInterval(){},
  fetch:async path=>({ok:true,json:async()=>path==='/api/voice-engine'?{available:true,model:'base-en'}:{resources:[]}}),
  Worker:class{constructor(){worker=this;}postMessage(message){if(message.type==='load')queueMicrotask(()=>this.onmessage({data:{type:'ready'}}));}terminate(){}}};
 const application={voiceOptions:{enable:()=>({}),disable:()=>({}),snapshot:()=>({words,names:[]}),words:value=>{sent.push(value.ids);return true;}}};
 const voice=createBrowserVoiceCommands({view,application,onHeard:value=>heard.push(value)});
 await voice.enable();assert.equal(voice.snapshot().enabled,true);
 worker.onmessage({data:{type:'result',transcript:'sit',ids:[0],matches:[{id:0,text:'sit'}],milliseconds:5}});
 worker.onmessage({data:{type:'result',transcript:'',ids:[],matches:[],milliseconds:5}});
 assert.deepEqual(heard,[{transcript:'sit',matches:[{id:0,text:'sit'}],words}]);
 assert.equal(browserVoiceFeedbackText(heard[0]),'Heard: “sit” → Sit');
 voice.practice(true);worker.onmessage({data:{type:'result',transcript:'good',ids:[2],matches:[{id:2,text:'good'}],milliseconds:5}});
 assert.equal(heard.length,1,'Practice never reaches the pets, so it is not shown over the game');
 await new Promise(resolve=>setTimeout(resolve,0));assert.deepEqual(sent,[[0]]);
 voice.dispose();
});
test('Practice: the worker gets the target word and only its target check accepts a try',async()=>{
 const posted=[];let worker=null;
 const view={localStorage:{getItem:()=>null,setItem(){}},console,addEventListener(){},removeEventListener(){},setInterval:()=>1,clearInterval(){},
  fetch:async path=>({ok:true,json:async()=>path==='/api/voice-engine'?{available:true,model:'base-en'}:{resources:[]}}),
  Worker:class{constructor(){worker=this;}postMessage(message){posted.push(message);if(message.type==='load')queueMicrotask(()=>this.onmessage({data:{type:'ready'}}));}terminate(){}}};
 const application={voiceOptions:{enable:()=>({}),disable:()=>({}),snapshot:()=>({words,names:[]}),words:()=>true}};
 const voice=createBrowserVoiceCommands({view,application});await voice.enable();
 voice.practice(true);const target=voice.snapshot().practice.target;
 assert.deepEqual(posted.at(-1),{type:'target',text:target.text});
 const other=words.find(w=>w.id!==target.id);
 worker.onmessage({data:{type:'result',transcript:other.text,ids:[other.id],matches:[{id:other.id,text:other.text}],target:null,milliseconds:5}});
 assert.equal(voice.snapshot().practice.target.id,target.id,'another command heard does not count');
 assert.equal(voice.snapshot().practice.message,`Try 1: Recognized ${other.text}.`);
 worker.onmessage({data:{type:'result',transcript:'dead',ids:[],matches:[],target:{heard:'dead',score:0.86},milliseconds:5}});
 assert.equal(voice.snapshot().practice.message,`Try 2: Recognized ${target.text}!`);assert.equal(voice.snapshot().practice.tries,0);
 assert.equal(posted.at(-1).type,'target');
 voice.practice(false);assert.deepEqual(posted.at(-1),{type:'target',text:null});
 voice.dispose();
});

test('feedback catalog translates known concepts without changing vocabulary or matching data',()=>{
 const concepts=['userName','positiveFeedback','negativeFeedback','getAttention','beQuiet','comeHere','fetchPrefix','sit','rollover','playDead','hold','speak','up','down','hide','beg','ball','stick','milkBottle','tossToy','foodBowl','brush','chewMan','clothes','shell'];
 const messages={'voiceFeedback.heard':'Input “{transcript}”: {outcome}','voiceFeedback.commands':'Commands {commands}','list.separator':' | '};
 for(const c of concepts)messages['voiceFeedback.concept.'+c]='Caption '+c;
 const i18n=createBrowserI18n({messages});
 const data={transcript:'raw user speech',words:concepts.map((concept,id)=>({id,concept,text:'original '+concept})),matches:concepts.map((concept,id)=>({id,text:'recognized '+concept}))};
 const before=structuredClone(data);assert.equal(browserVoiceFeedbackText(data,i18n),'Input “raw user speech”: Commands '+concepts.map(c=>'Caption '+c).join(' | '));assert.deepEqual(data,before);
});

test('feedback preserves literal names/transcripts, deduplicates labels and falls back to English',()=>{
 const i18n=createBrowserI18n({messages:{'voiceFeedback.name':'Pet {name}','voiceFeedback.heard':'{transcript} / {outcome}','voiceFeedback.concept.sit':'Rest'}});
 const literal=`<${TEST_PETS.maleCat.name}>{name}`; //a pet's name as markup and a placeholder, kept as it is
 const data={transcript:' <b>{outcome}</b> ',words,matches:[{id:1001,text:literal},{id:0,text:'sit'},{id:1,text:'sit down'},{id:2,text:'good'}]};
 const text=browserVoiceFeedbackText(data,i18n);assert.equal(text,`<b>{outcome}</b> / → Pet ${literal}, Rest, Praise`);
 const f=dom(),overlay=createBrowserVoiceFeedback({container:f.container});overlay.show(text);assert.equal(f.container.children[0].textContent,text);overlay.dispose();
 assert.equal(browserVoiceFeedbackText({transcript:'  ',matches:[]},i18n),null);assert.equal(browserVoiceFeedbackText(undefined,i18n),null);
});

test('feedback translates no-command chrome and treats unknown concepts as literal recognized words',()=>{
 const i18n=createBrowserI18n({messages:{'voiceFeedback.noCommand':'unrecognized'}});
 assert.equal(browserVoiceFeedbackText({transcript:'noise',matches:[{id:-2,text:'general sound'}]},i18n),'Heard: “noise” unrecognized');
 for(const concept of ['notInCatalog','constructor','__proto__'])assert.equal(browserVoiceFeedbackText({transcript:'word',words:[{id:7,concept}],matches:[{id:7,text:'literal {commands}'}]},i18n),'Heard: “word” → literal {commands}');
});
