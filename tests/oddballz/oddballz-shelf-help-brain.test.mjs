import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzBrain,readOddballzSpeciesBrain} from '../../web/oddballz/brain.js';
import {selectOddballzCatEvent} from '../../web/oddballz/cat-events.js';
import {readOddballzScripts} from '../../web/oddballz/script.js';

const originals=new URL('../../resources/oddballz/',import.meta.url);
const read=path=>readFileSync(new URL(path,originals));

test('retail Shelf Help selects authored shell-event responses across all thirteen creature banks',{skip:!existsSync(originals)},()=>{
 const bytes=read('program/native/brain-defaults.bin');
 const defaults={events:bytes.subarray(0,3960),responses:bytes.subarray(3960,4676),groups:bytes.subarray(4676)};
 // [first random WORD, expected response]. Newly registered candidates have
 // strength 32767, so a first draw of 50 and second draw 0 starts slot two
 // after a first weight of 50. Each selection starts from the fresh egg RDB.
 const usual=[[0,191],[50,181]];
 for(const [folder,code,priority,cases] of [
  ['HONKER','HK',50,usual],['QUADRPUS','QP',50,usual],['DYNAROO','DI',50,usual],
  ['LIPS','LP',50,usual],['GRINNZ','GZ',50,usual],['NORVIL','NV',50,usual],['SKORCH','PF',50,usual],
  ['ZOTT','AN',50,[[0,198],[50,191]]],['MODVARK','AE',25,[[0,282]]],
  ['102','DA',50,[[0,285],[50,288],[100,181]]],['JESTER','JE',50,[[0,191],[50,298],[100,181]]],
  ['WALRET','WA',0,[[0,null]]],['SNOWBO','SM',0,[[0,null]]],
 ]){
  const root='eggs/'+folder+'/',tables=readOddballzSpeciesBrain(read(root+'odx/text/'+code+'.rdb'),defaults);
  const scripts=cases.some(([,response])=>response>=282)?readOddballzScripts(read(root+'odd/scripts/'+code+'.json')):null;
  for(const [draw,response] of cases){
   const draws=[draw,0],brain=createOddballzBrain(tables,{next:()=>draws.shift()});
   const cat={events:[10]},packet=selectOddballzCatEvent(cat,brain);
   assert.deepEqual(packet&&[packet[0],packet[1],packet[2],packet[5]],response===null?null:[1,10,response,priority],code);
   assert.deepEqual(cat.events,[-1]);assert.equal(draws.length,response===null?2:0);
   if(response>=282){
    // Native local79 routes these action-only responses to +94.
    const action={282:984,285:987,288:990,298:1000}[response];
    assert.ok(scripts.actions[action]?.count>0,code+' lacks action '+action);
   }
  }
 }
});
