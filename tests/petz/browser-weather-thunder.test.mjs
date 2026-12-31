import test from 'node:test';
import assert from 'node:assert/strict';
import {createWeatherThunder} from '../../web/petz/browser-weather-thunder.js';
import {createBrowserSoundOutput} from '../../web/petz/browser-sound-options.js';
import {createBrowserRemoteAudioContext} from '../../web/petz/browser-remote-audio.js';

function fixture(worker=false){
 const sources=[],buffers=[];
 const page={
  state:'running',destination:{},
  createGain(){return {gain:{value:1},connect(node){this.destination=node;},disconnect(){}};},
  createBuffer(channels,length,sampleRate){
   assert.equal(channels,1);
   const samples=new Float32Array(length);
   const buffer={sampleRate,getChannelData:()=>samples,copyToChannel:data=>samples.set(data)};
   buffers.push(buffer);
   return buffer;
  },
  createBufferSource(){
   const source={connect(node){this.destination=node;},start(){this.started=true;},
    stop(){this.stopped=true;},disconnect(){this.destination=null;}};
   sources.push(source);
   return source;
  }
 };
 const storage={getItem:()=>null,setItem(){}};
 const output=createBrowserSoundOutput(worker?createBrowserRemoteAudioContext(page):page,{storage});
 const shell={flag3ec:1,flag3ed:1,flag3ee:1,flag28:1,field274:0};
 const thunder=createWeatherThunder({getShlGlobals:()=>shell},output);
 return {page,output,shell,thunder,sources,buffers};
}

for(const worker of [false,true])test(`thunder uses one quiet buffer through live ${worker?'worker':'page'} ambience and master gains`,()=>{
 const {output,thunder,sources,buffers}=fixture(worker);
 assert.equal(thunder.play(),true);
 assert.equal(thunder.play(),false);
 assert.equal(sources.length,1);
 const first=sources[0],ambience=output.destinationFor('ambience');
 assert.equal(first.started,true);
 assert.equal(first.destination,ambience);
 assert.equal(first.buffer,buffers[0]);
 const samples=first.buffer.getChannelData(0);
 assert.equal(Math.abs(samples[0]),0);
 assert.equal(Math.abs(samples.at(-1)),0);
 const peak=samples.reduce((level,value)=>Math.max(level,Math.abs(value)),0);
 assert.ok(peak>0.01&&peak<0.1);
 const energy=part=>part.reduce((sum,value)=>sum+value*value,0);
 const second=first.buffer.sampleRate;
 assert.ok(energy(samples.subarray(0,second))>energy(samples.subarray(-second)));
 output.setMaster({volume:75,ambienceVolume:40});
 assert.equal(ambience.gain.value,0.4);
 assert.equal(ambience.destination.gain.value,0.75);
 output.setMaster({muted:true});
 assert.equal(ambience.destination.gain.value,0);
 first.onended();
 assert.equal(first.destination,null);
 assert.equal(first.onended,null);
 output.setMaster({muted:false});
 assert.equal(thunder.play(),true);
 assert.equal(buffers.length,1);
 assert.equal(sources[1].buffer,first.buffer);
 const ended=sources[1].onended;
 thunder.stop();
 thunder.stop();
 assert.equal(sources[1].stopped,true);
 assert.equal(sources[1].destination,null);
 assert.equal(thunder.play(),true);
 ended();
 assert.equal(thunder.play(),false,'a late end event leaves the current source alone');
 thunder.stop();
});

test('disabled sound, inactive play and suspended audio never queue a late roll',()=>{
 const {page,output,shell,thunder,buffers,sources}=fixture();
 for(const key of ['flag3ec','flag3ed','flag28','field274']){
  const before=shell[key];
  shell[key]=key==='field274'?5:0;
  assert.equal(thunder.play(),false);
  shell[key]=before;
 }
 for(const key of ['volume','ambienceVolume','muted']){
  output.setMaster({[key]:key==='muted'?true:0});
  assert.equal(thunder.play(),false);
  output.setMaster({[key]:key==='muted'?false:100});
 }
 page.state='suspended';
 assert.equal(thunder.play(),false);
 assert.equal(buffers.length,0);
 assert.equal(sources.length,0);
 page.state='running';
 shell.flag28=0;
 shell.flag3ee=0;
 assert.equal(thunder.play(),true);
 thunder.stop();
});
