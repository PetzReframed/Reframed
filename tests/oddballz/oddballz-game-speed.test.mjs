import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzGameSpeed,ODDBALLZ_GAME_SPEEDS,ODDBALLZ_DEFAULT_GAME_SPEED,ODDBALLZ_SYSTEM_TICK_MS} from '../../web/oddballz/game-speed.js';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {oddballzPreferenceStorage} from '../../web/oddballz/storage.js';
import {oddballzGameSpeedOf} from '../../web/oddballz/app.js';

const kept=()=>{const rows=new Map();return {rows,win:{localStorage:{getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,String(value))}}};};

test('each speed is a time between two updates: the system timer tick of Windows 95 by default, two and three times it, and the 30 ms asked for (stored value only)',()=>{
 // 1193182 Hz / 65536: 18.2065 ticks a second, one WM_TIMER a tick for a timer shorter than a tick.
 assert.ok(Math.abs(ODDBALLZ_SYSTEM_TICK_MS-54.9254)<1e-4);assert.ok(Math.abs(1000/ODDBALLZ_SYSTEM_TICK_MS-18.2065)<1e-4);
 assert.equal(ODDBALLZ_UPDATE_MS,30,'what the program asks of SETTIMER (11b0:18a3)');
 assert.deepEqual({...ODDBALLZ_GAME_SPEEDS},{pause:Infinity,'0.5':ODDBALLZ_SYSTEM_TICK_MS*2,original:ODDBALLZ_SYSTEM_TICK_MS,'1.5':ODDBALLZ_SYSTEM_TICK_MS/1.5,double:ODDBALLZ_SYSTEM_TICK_MS/2,'2.5':ODDBALLZ_SYSTEM_TICK_MS/2.5,triple:ODDBALLZ_SYSTEM_TICK_MS/3,timer:30});
 assert.equal(ODDBALLZ_DEFAULT_GAME_SPEED,'original');
 const speed=createOddballzGameSpeed(null);
 assert.deepEqual([speed.speed,speed.period],['original',ODDBALLZ_SYSTEM_TICK_MS]);
 for(const [name,period] of Object.entries(ODDBALLZ_GAME_SPEEDS)){speed.choose(name);assert.deepEqual([speed.speed,speed.period],[name,period]);}
 // Every period leaves room for the playpen's two updates a frame on a 60 Hz display.
 assert.ok(Object.values(ODDBALLZ_GAME_SPEEDS).every(period=>period*2>1000/60));
 assert.throws(()=>speed.choose('warp'),RangeError);assert.throws(()=>speed.choose(2),RangeError);assert.equal(speed.speed,'timer');
});

test('the choice is kept in the preferences of Oddballz through storage.js; nothing kept, or a value not in the list, is the original speed',()=>{
 const {rows,win}=kept(),storage=oddballzPreferenceStorage(win);
 const first=createOddballzGameSpeed(storage);
 assert.equal(first.speed,'original','a player with nothing kept gets the default');assert.equal(rows.size,0,'reading keeps nothing');
 first.choose('original');assert.equal(rows.size,0,'choosing the current speed writes nothing');
 first.choose('timer');assert.deepEqual([...rows],[['oddballz.game-speed','timer']]);
 assert.deepEqual([createOddballzGameSpeed(storage).speed,createOddballzGameSpeed(storage).period],['timer',30],'the next visit starts with it');
 first.choose('double');assert.equal(rows.get('oddballz.game-speed'),'double');
 for(const bad of ['warp','','2','Original','constructor','toString']){rows.set('oddballz.game-speed',bad);assert.equal(createOddballzGameSpeed(storage).speed,'original',bad);}
 // A browser that denies its storage: the default, and a choice lasts for the visit.
 const denied=oddballzPreferenceStorage({get localStorage(){throw Error('denied');}}),visit=createOddballzGameSpeed(denied);
 assert.equal(visit.speed,'original');visit.choose('triple');assert.equal(visit.speed,'triple');assert.equal(createOddballzGameSpeed(denied).speed,'original');
});

test('a page has one game speed, read from its window\'s preferences: General Options and the playpen share it',()=>{
 const {rows,win}=kept(),doc={},other={};rows.set('oddballz.game-speed','double');
 const speed=oddballzGameSpeedOf(doc,win);
 assert.equal(speed.speed,'double');assert.equal(oddballzGameSpeedOf(doc,win),speed);assert.equal(oddballzGameSpeedOf(doc,null),speed);
 assert.notEqual(oddballzGameSpeedOf(other,null),speed);assert.equal(oddballzGameSpeedOf(other,null).speed,'original','a page without a window');
});
