import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Arabia's host gifts (port deviation; Petz5Reframed-Docs original-game/bug-fixes.md, "Arabia's host almost never brings a gem or a
// Scarab"): MakeHostCharacter's goal gate passes below 5 of 100 and its gift gate below 100 of 100 (always), where the
// original compares both draws with 1: the host rarely walks up to the player, and always with a gift. The three draws
// and their order are the original's.
// MakeHostCharacter after its host is in, cut from the room's source as the rooms' goal tests cut it.
const sprite=()=>({execution:{field130:{field4:0}}}); //its link head resolves to +130 itself
function hostGoal(file,until,giver,table){
 const source=readFileSync(new URL('../../web/petz/'+file,import.meta.url),'utf8'),start=source.indexOf(' function makeHost(area){'),end=source.indexOf(until,start);assert.ok(start>0&&end>start);
 const ring=()=>{const r={};r.field4=r;r.field8=r;return r;},host={execution:{field3d50:{field0:{}}}},state={given:[],made:0,goals:0,draws:[]},world={global66acf8:sprite(),global66a338:sprite(),nextRandom:()=>{state.made++;return state.draws.shift()<<2;}};
 const makeHost=Function('invoke','assign','rand',giver,'createNativePetAreaExit','tables','createNativeGoalTokens','createNativeGoalInsertion','assign2','links','call','world',
  `const nil=x=>x===null||x===0,HOST=[],${table.name}=${JSON.stringify(table.rows)},nativeArabiaTables=tables,nativeSouthSeasTables=tables;${source.slice(start,end)};return makeHost;`)(
  ()=>host,(link,target)=>{link.fieldc=target;},()=>world.nextRandom()>>2,(to,gift)=>{state.given.push(gift);return sprite();},()=>({invoke(){}}),()=>({hostLink:{}}),
  ()=>({constructParameterizedGoal(goal){goal.field40={fielde4:ring(),fieldd0:ring(),fieldc0:ring(),field18:ring(),field8:ring()};goal.field18=ring();goal.field8=ring();}}),()=>({addGoal(){state.goals++;}}),()=>{},{link(){}},()=>({}),world);
 return draws=>{Object.assign(state,{given:[],made:0,goals:0,draws:[...draws]});makeHost({field0:{module:{}},flagc84:0,fieldc6c:{fieldc:null}});return{given:state.given,made:state.made,goals:state.goals};};
}
const GEMS=['Ruby','Diamond','Emerald','Sapphire','ScarabA','ScarabB'],SOUTH=['Ruby','Diamond','Emerald','Sapphire','DoubloonA','DoubloonB','DoubloonC'].map(name=>'\\Resource\\Toyz\\'+name+'.toy');

test('Arabia\'s host: the goal below 5 of 100, a gift whatever the second draw, then one of the six by the third draw',()=>{
 const arabia=hostGoal('native-arabia-lifecycle.js',' // 10001df6','giveGem',{name:'GEMS',rows:GEMS});
 assert.deepEqual(arabia([5,0,0]),{given:[],made:1,goals:0},'the goal gate fails at 5: one draw, no goal');
 assert.deepEqual(arabia([4,99,0]),{given:['Ruby'],made:3,goals:1},'the gift gate passes at 99: the gift draw is still made');
 assert.deepEqual(arabia([4,9,4]),{given:['ScarabA'],made:3,goals:1});assert.deepEqual(arabia([0,0,5]),{given:['ScarabB'],made:3,goals:1});
 // The original's own passing draws (0 and 0) still pass, and goal draws 1 to 4, which it refused, pass too.
 assert.deepEqual(arabia([1,1,2]),{given:['Emerald'],made:3,goals:1},'refused by both of the original\'s gates (1 is not below 1)');
 // Every pair of gate draws: 500 of 10,000 host creations get the goal, each with a gift (the original: 100 and 1).
 let goals=0,gifts=0;const each=Object.fromEntries(GEMS.map(name=>[name,0]));
 for(let goal=0;goal<100;goal++)for(let gift=0;gift<100;gift++){const out=arabia([goal,gift,goal+gift]);goals+=out.goals;gifts+=out.given.length;for(const name of out.given)each[name]++;assert.equal(out.made,goal>=5?1:3);assert.equal(out.given.length,out.goals);}
 assert.deepEqual([goals,gifts],[500,500]);assert.equal(Object.values(each).reduce((a,b)=>a+b,0),500);assert.ok(GEMS.every(name=>each[name]>0));
});

test('Arabia\'s host brings a gift as often as the South Seas\' gates give one, and walks up a tenth as often',()=>{
 const arabia=hostGoal('native-arabia-lifecycle.js',' // 10001df6','giveGem',{name:'GEMS',rows:GEMS}),south=hostGoal('native-south-seas-lifecycle.js',' // 100022c5','giveGift',{name:'GIFTS',rows:SOUTH});
 const a={goals:0,gifts:0},s={goals:0,gifts:0};
 for(let goal=0;goal<100;goal++)for(let gift=0;gift<100;gift++){const x=arabia([goal,gift,0]),y=south([goal,gift,0]);a.goals+=x.goals;a.gifts+=x.given.length;s.goals+=y.goals;s.gifts+=y.given.length;}
 assert.deepEqual(a,{goals:500,gifts:500});assert.deepEqual(s,{goals:5000,gifts:500});
});
