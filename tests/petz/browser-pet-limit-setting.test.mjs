import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserPetLimitSetting,BROWSER_PET_LIMIT_KEY} from '../../web/shared/browser-pet-limit-setting.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
function storage(value){const data=new Map(value===undefined?[]:[[BROWSER_PET_LIMIT_KEY,value]]);return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k),get length(){return data.size;},key:i=>[...data.keys()][i]};}
test('a stored limit overrides deployment default, while malformed values fall back',()=>{for(const v of ['2','3','10'])assert.equal(createBrowserPetLimitSetting({storage:storage(v),defaultMaxPets:4}).current,Number(v));for(const v of [undefined,'1','0','3.5','foo','true','03',' 3','-4','10000'])assert.equal(createBrowserPetLimitSetting({storage:storage(v),defaultMaxPets:4}).current,4);assert.equal(createBrowserPetLimitSetting().current,50);});
// PETZ_MAX_PETS_CAP: the most a player may choose (2..100, absent 100). A stored choice above it gives the cap.
test('the deployment cap bounds stored and saved limits',()=>{
 for(const [v,cap,expected] of [['11',undefined,11],['101',undefined,100],['80',80,80],['250',80,80],['1000',50,50],['50',20,20],['3',20,3]])assert.equal(createBrowserPetLimitSetting({storage:storage(v),defaultMaxPets:2,maxPetsCap:cap}).current,expected,`${v} under ${cap}`);
 const s=storage(),setting=createBrowserPetLimitSetting({storage:s,defaultMaxPets:2});assert.equal(setting.cap,100);
 assert.deepEqual(setting.set(100),{current:2,next:100,pending:true});assert.equal(s.getItem(BROWSER_PET_LIMIT_KEY),'100');
 for(const v of [101,1000,1])assert.throws(()=>setting.set(v),/from 2 to 100/);assert.deepEqual(setting.snapshot(),{current:2,next:100,pending:true});
 for(const cap of [1,101,1000,'50',null,4.5])assert.equal(createBrowserPetLimitSetting({maxPetsCap:cap}).cap,100);
 assert.equal(createBrowserPetLimitSetting().cap,100);assert.equal(createBrowserPetLimitSetting({defaultMaxPets:20,maxPetsCap:10}).current,10,'a default above the cap uses the lower cap');
 assert.equal(createBrowserPetLimitSetting({defaultMaxPets:80,maxPetsCap:80}).current,80);
});
test('saving a limit leaves current application unchanged and a fresh setting applies it',()=>{const s=storage(),setting=createBrowserPetLimitSetting({storage:s,defaultMaxPets:2});setting.set(10);assert.deepEqual(setting.snapshot(),{current:2,next:10,pending:true});assert.equal(s.getItem(BROWSER_PET_LIMIT_KEY),'10');assert.equal(createBrowserPetLimitSetting({storage:s,defaultMaxPets:2}).current,10);setting.set(2);assert.deepEqual(setting.snapshot(),{current:2,next:2,pending:false});});
test('invalid values or failed durable writes cannot change pending state',()=>{const s=storage(),setting=createBrowserPetLimitSetting({storage:s,defaultMaxPets:6});for(const v of [1,101,3.5,'4',null,NaN])assert.throws(()=>setting.set(v));assert.deepEqual(setting.snapshot(),{current:6,next:6,pending:false});s.setItem=()=>{throw Error('quota');};assert.throws(()=>setting.set(3),/quota/);assert.deepEqual(setting.snapshot(),{current:6,next:6,pending:false});assert.throws(()=>createBrowserPetLimitSetting().set(4),/storage/);});
test('existing room/settings reset removes the preference only after successful native Close',async()=>{const s=storage('8');let closed=false;await resetBrowserGame({storage:s,close:async()=>{assert.equal(s.getItem(BROWSER_PET_LIMIT_KEY),'8');closed=true;return true;},reload:()=>assert.equal(closed,true)});assert.equal(s.getItem(BROWSER_PET_LIMIT_KEY),null);});
