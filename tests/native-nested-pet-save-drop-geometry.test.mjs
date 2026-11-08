import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./native-nested-pet-save-fixture.mjs',import.meta.url),'utf8');
const pure=source.slice(source.indexOf('export function droppedBasketGeometry'),source.indexOf('export function heldDropSnapshot'));
const {droppedBasketGeometry:g}=await import('data:text/javascript,'+encodeURIComponent(pure));
test('retained failed drop misses original raised draw rectangle despite nearby inner band',()=>{
 const r=g([610,515,699,656],[545,492,744,578]);
 assert.deepEqual(r.point,[654,585]);assert.deepEqual(r.band,[545,442,744,528]);assert.equal(r.inside,false);
});
test('single live correction aims at original raised rectangle center with half-open edges',()=>{
 assert.equal(g([600,450,680,520],[545,492,744,578]).inside,true);
 assert.equal(g([600,500,680,556],[545,492,744,578]).inside,false);
 assert.equal(g([734,450,754,520],[545,492,744,578]).inside,false);
 assert.deepEqual(g([-4,-4,1,1],[-10,-10,10,10]).point,[-1,-1]);
});
