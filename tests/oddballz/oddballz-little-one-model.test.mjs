//1058:28fb..293c, literal1017 '[Little one]',1024 '%s', destination+2209.
//Tiny text only; resource resolution and age interpolation are separate owners.
import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {reconstructOddballzSameParentModel} from '../../web/oddballz/model.js';
const text=value=>new TextEncoder().encode(value+'\0');

test('constructor has an independent empty Little one filename without inventing a species',()=>{
 const a=emptyOddballzLnzModel(),b=emptyOddballzLnzModel();assert.equal(a.littleOne,'');assert.equal(b.littleOne,'');
 a.littleOne='A_SMALL.lnz';assert.equal(b.littleOne,'');assert.equal(a.valid,0);
});

test('Little one reads exactly one whitespace-delimited token without normalizing its path or case',()=>{
 const model=readOddballzLnzModel(text('[Little one]\r\n \tSub\\qP_small.lnz trailing text\r\nIgnored.lnz\r\n'));
 assert.equal(model.littleOne,'Sub\\qP_small.lnz');assert.equal(model.valid,1);
});

test('absent or failed first-line scan preserves inherited filename while later explicit value replaces it',()=>{
 const model=readOddballzLnzModel(text('[Little one]\nMASTER_SMALL.lnz\n'));
 for(const source of ['[Default Scales]\n100\n130\n','[Little one]\n \t\r\nignored.lnz\n']){
  assert.equal(readOddballzLnzModel(text(source),model),model);assert.equal(model.littleOne,'MASTER_SMALL.lnz');
 }
 readOddballzLnzModel(text('[Little one]\nAE_SMALL.lnz\n'),model);assert.equal(model.littleOne,'AE_SMALL.lnz');
});

test('native first matching case-sensitive section and literal first line remain authoritative',()=>{
 const model=readOddballzLnzModel(text('[little one]\nwrong.lnz\n[Little one] annotation\n;not-skipped\n[Little one]\nsecond.lnz\n'));
 assert.equal(model.littleOne,';not-skipped');
 const empty=readOddballzLnzModel(text('[little one]\nwrong.lnz\n'));assert.equal(empty.littleOne,'');
});

test('same-parent bulk copy publishes Little one before Sounds RNG and does not reread it afterward',()=>{
 const parent=readOddballzLnzModel(text('[Little one]\nAN_SMALL.lnz\n')),destination=emptyOddballzLnzModel();let calls=0;
 reconstructOddballzSameParentModel(destination,parent,{next(){calls++;assert.equal(destination.littleOne,'AN_SMALL.lnz');parent.littleOne='changed.lnz';return 0;}});
 assert.equal(calls,1);assert.equal(destination.littleOne,'AN_SMALL.lnz');assert.equal(parent.littleOne,'changed.lnz');
});
