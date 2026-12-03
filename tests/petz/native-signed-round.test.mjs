import assert from 'node:assert/strict';
import test from 'node:test';
import {nativeSignedRound} from '../../web/petz/color-state.js';

function reference(value) {
 if (!Number.isFinite(value)) throw Error('Native signed rounding requires a finite value.');
 const rounded = Math.trunc(value) + (Math.abs(value % 1) >= .5 ? Math.sign(value) : 0);
 if (rounded < -0x80000000 || rounded > 0x7fffffff) throw Error('Native signed rounding exceeds the supported integer range.');
 return rounded || 0;
}

function outcome(round,value) {
 try { return round(value); } catch (error) { return error.message; }
}

test('line and circle coordinates round identically on either side of every half-pixel boundary',()=>{
 const bits=new DataView(new ArrayBuffer(8));
 for(const exponent of [-1074,-1022,-54,-53,-52,-32,-4,-1,0,1,4,15,16,24,30,31,32,52,53,1023]){
  for(const offset of [0,0.5,1]){
   bits.setFloat64(0,2**exponent+offset);
   const centre=bits.getBigUint64(0);
   for(const difference of [-1n,0n,1n]){
    bits.setBigUint64(0,centre+difference);
    for(const sign of [1,-1]){
     const value=sign*bits.getFloat64(0);
     assert.equal(outcome(nativeSignedRound,value),outcome(reference,value),String(value));
    }
   }
  }
 }
 for(const value of [-0,0,2147483647.4999998,-2147483648.4999995])assert.equal(nativeSignedRound(value),reference(value));
 for(const value of [NaN,Infinity,-Infinity,'1',2147483647.5,-2147483648.5])assert.throws(()=>nativeSignedRound(value),Error);
});
