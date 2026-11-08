import test from 'node:test';import assert from 'node:assert/strict';
import {caseClear} from './native-snow-selected-slide-call-oracle.mjs';
test('horizontal overlap alone does not reject a vertically separated pet; real overlap does',()=>{
 const box={left:870,top:400,right:1000,bottom:630};
 assert.equal(caseClear({left:689,top:640,right:898,bottom:744},box),true);
 assert.equal(caseClear({left:689,top:590,right:898,bottom:694},box),false);
 assert.equal(caseClear({left:689,top:630,right:898,bottom:734},box),true);
 assert.equal(caseClear({left:740,top:500,right:870,bottom:600},box),true);
});
