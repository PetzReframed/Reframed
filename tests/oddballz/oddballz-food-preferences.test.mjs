// The favourite, poison and allergic flavour of each of the thirteen creatures, read from the tracked tree through the
// port's own readers. The table is the one of oddballz/creature-behaviour.md, "Food preferences".
//  - 1058:1513 reads [Favorite Flavor] and [Poison Flavor] into the model, over MASTER.LNZ as the bundle loader does
//    (lnz.js). 1058:4ac3 copies both words from the adult model at every age, never from the Little one (model.js);
//    10c0:1a22 copies them into the Cat (+9223, +9225) when an egg is loaded (world.js).
//  - 1120:0776 reads the egg's RDB over the common Brain packet (brain.js). A section 3 row pairs one (event, flavour)
//    with a response and a strength, and 1120:1e33 makes them the pending answer when the creature records that pair:
//    a swallowed Grub (24, 29, 34), the first bite of Liqui-Food (53), the first lick of a Locopop (95) and a
//    Flavorizer stroke of a flavour that is neither its favourite nor its poison (158). The rows of a table name two
//    flavours, the favourite and the allergic one. Snowbo's and 102's tables have no rows.
//  - A flavour is the Flavorizer's selection plus one (1150:353d). Flavours 1 to 16 are its solid colours: the palette
//    ramps of ten entries that begin at entry 10 + 10 x (flavour - 1).
// The tests read the tree and skip without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {reconstructOddballzAgeModel} from '../../web/oddballz/model.js';
import {createOddballzBrain,readOddballzSpeciesBrain} from '../../web/oddballz/brain.js';
import {readOddballzPalette} from '../../web/oddballz/art.js';

const tree=new URL('../../resources/oddballz/',import.meta.url);
const read=path=>readFileSync(new URL(path,tree));
const options={skip:!existsSync(new URL('index.json',tree))&&'The resources/oddballz tree is not checked out.'};

// In the tree's tray order: code, breed, origin, favourite, poison, allergic (null where the table names none), the
// Little one's two words, and the answer to the first bite of Liqui-Food (event 53) of the favourite and of the
// allergic flavour as [response, strength].
const PREFERENCES=[
 ['HK','Honker','retail',9,3,2,[0,0],[237,75],[75,50]],
 ['QP','Quadrapus','retail',3,7,13,[0,0],[238,75],[85,100]],
 ['NV','Norvil','download',11,8,13,[0,0],[239,50],[8,100]],
 ['AN','Zott','retail',1,11,12,[0,0],[15,75],[85,100]],
 ['JE','Jester','download',6,3,10,[0,0],[248,75],[79,100]],
 ['SM','Snowbo','download',1,5,null,[1,5],null,null],
 ['WA','Walret','retail',5,9,3,[0,0],[176,75],[86,75]],
 ['DI','Dynaroo','retail',5,2,1,[0,0],[289,75],[85,100]],
 ['AE','Modvark','retail',12,5,7,[0,0],[237,75],[77,100]],
 ['LP','Lips','retail',4,7,11,[0,0],[176,50],[44,100]],
 ['PF','Skorch','download',12,5,2,[1,3],[239,50],[8,100]],
 ['DA','102','download',4,8,null,[0,0],null,null],
 ['GZ','Grinnz','download',9,2,1,[1,3],[239,50],[8,100]],
];
// Every event a creature records with a flavour: the Shelf's favourite and poison swatch (13, 14), a swallowed Grub
// (24, 29, 34), the Liqui-Food's first bite, tenth bites and last bite (53, 54, 55), the Locopop's first and tenth
// licks (95, 96) and the three Flavorizer strokes (158, 159, 160).
const FLAVOUR_EVENTS=[13,14,24,29,34,53,54,55,95,96,158,159,160];
const ASKED=new Set([24,29,34,53,95,158]);
const byNumber=(a,b)=>a-b;

test('the tree: the favourite, poison and allergic flavour of each of the thirteen creatures',options,()=>{
 const records=JSON.parse(read('index.json')).creatures;
 assert.deepEqual(records.map(row=>[row.code,row.name,row.origin]),PREFERENCES.map(([code,name,origin])=>[code,name,origin]));
 const master=read('common/base/lnz/MASTER.lnz'),packet=read('program/native/brain-defaults.bin');
 const defaults={events:packet.subarray(0,3960),responses:packet.subarray(3960,4676),groups:packet.subarray(4676)};
 for(const [code,name,,favourite,poison,allergic,littleOne,favouriteBite,allergicBite] of PREFERENCES){
  const egg=records.find(row=>row.code===code).egg;
  const model=file=>readOddballzLnzModel(read(`${egg}/odd/lnz/${file}`),readOddballzLnzModel(master));
  const adult=model(code+'.lnz'),little=model(adult.littleOne.slice(0,-4).toUpperCase()+'.lnz');
  assert.deepEqual([adult.favoriteFlavor,adult.poisonFlavor],[favourite,poison],name+': the adult LNZ');
  assert.deepEqual([little.favoriteFlavor,little.poisonFlavor],littleOne,name+': the Little one');
  for(const age of [0,1,7,49,97,100]){
   const active=emptyOddballzLnzModel();
   reconstructOddballzAgeModel(active,adult,little,age,{next:()=>0});
   assert.deepEqual([active.favoriteFlavor,active.poisonFlavor],[favourite,poison],name+': the model at age '+age);
  }

  const tables=readOddballzSpeciesBrain(read(`${egg}/odx/text/${code}.rdb`),defaults);
  assert.ok(tables,name+': the RDB decodes');
  const words=new DataView(tables.groups.buffer,tables.groups.byteOffset,tables.groups.byteLength),rows=[];
  for(let row=0;row<25;row++){
   const word=i=>words.getInt16(row*24+2*i,true);
   if(word(0)!==-1)rows.push({row,response:word(0),strength:word(1),event:word(2),flavor:word(3),next:word(4)});
  }
  assert.ok(rows.every(row=>row.next===-1&&ASKED.has(row.event)),name+': each row is one asked pair '+JSON.stringify(rows));
  assert.deepEqual([...new Set(rows.map(row=>row.flavor))].sort(byNumber),
   (allergic===null?[]:[favourite,allergic]).sort(byNumber),name+': the flavours section 3 names');

  // 1120:1e33 answers exactly these rows, and nothing for the poison flavour, which a creature refuses before it eats.
  const brain=createOddballzBrain(tables,{next:()=>0});
  const answer=(event,flavor)=>brain.recordEvent(event,flavor)?brain.takePending().slice(1,4):null;
  for(const row of rows)assert.deepEqual(answer(row.event,row.flavor),[-2,row.response,row.strength],name+': row '+row.row);
  for(let flavor=1;flavor<=16;flavor++)for(const event of FLAVOUR_EVENTS){
   if(!rows.some(row=>row.event===event&&row.flavor===flavor))assert.equal(answer(event,flavor),null,name+': '+event+'/'+flavor);
  }
  const bite=flavor=>answer(53,flavor)?.slice(1)??null;
  assert.deepEqual(bite(favourite),favouriteBite,name+': the first bite of the favourite');
  assert.deepEqual(allergic===null?null:bite(allergic),allergicBite,name+': the first bite of the allergic flavour');
 }
});

// The lightest and the darkest entry of each solid flavour's ramp in PAL.OUT. The colour words of the documentation
// describe these ramps; the game itself names no flavour.
const RAMPS=[
 ['#ffffff','#c3beb8'],['#999999','#404040'],['#424242','#000000'],['#6b4a0c','#3d170a'],
 ['#f5fd45','#decb20'],['#f58e3e','#be4c00'],['#ffc9d1','#ff8dab'],['#c5170f','#75170f'],
 ['#b51ca3','#570d4e'],['#907c4f','#655737'],['#0f915c','#0a553b'],['#0031f7','#280d91'],
 ['#c69cff','#77559c'],['#ffd277','#e48d00'],['#924a00','#581300'],['#0010a1','#00073e'],
];
test('the tree: flavours 1 to 16 are the palette ramps of ten entries from entry 10',options,()=>{
 const rgb=readOddballzPalette(read('common/base/text/PAL.out'));
 const hex=entry=>'#'+[0,1,2].map(channel=>rgb[3*entry+channel].toString(16).padStart(2,'0')).join('');
 assert.deepEqual(RAMPS.map((_,i)=>[hex(10+10*i),hex(19+10*i)]),RAMPS);
});
