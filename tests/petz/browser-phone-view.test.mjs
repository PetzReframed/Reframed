import assert from 'node:assert/strict';
import test from 'node:test';
import {createBrowserPhoneView} from '../../web/petz/browser-phone-view.js';

test('phone room mode persists independently and reports only changes',()=>{
 const values=new Map([['desktop-wide',true]]),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
 const setting=createBrowserPhoneView({storage}),changes=[],unsubscribe=setting.subscribe(value=>changes.push(value));
 assert.equal(setting.mode,'fit');setting.set('native');setting.set('native');
 assert.equal(createBrowserPhoneView({storage}).mode,'native');assert.equal(values.get('desktop-wide'),true);
 unsubscribe();setting.set('fit');assert.deepEqual(changes,['native']);assert.throws(()=>setting.set('crop'));
});

test('phone room controls remain usable without browser storage',()=>{
 const setting=createBrowserPhoneView({storage:{getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}}});
 assert.equal(setting.mode,'fit');setting.set('native');assert.equal(setting.mode,'native');
});
