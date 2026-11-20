import test from 'node:test';import assert from 'node:assert/strict';
import {x87Atan2,x87SinCos,x87Store,x87Multiply,x87Ftol} from '../../web/petz/native-x87-math.js';

// Hardware values: an AMD Ryzen 5 2600 running FPATAN/FSIN/FCOS (local/editor-media2/x87/hwloop.py). The full comparison
// (every direction |dx| <= 1280, |dy| <= 1024 and the 3.2 million angles they give) is local/editor-media2/x87/result-full.json.
test('FPATAN gives 64-bit results; pi/4 and pi/2 match the FPU significand',()=>{
 assert.deepEqual(x87Atan2(1,1),{m:14488038916154245685n,e:-64});assert.deepEqual(x87Atan2(1,0),{m:14488038916154245685n,e:-63});
 assert.equal(x87Store(x87Atan2(1,1)),Math.PI/4);assert.equal(x87Store(x87Atan2(0,-5)),Math.PI);assert.equal(x87Store(x87Atan2(-3,0)),-Math.PI/2);assert.deepEqual(x87Atan2(0,0),{m:0n,e:0});});
test('FSIN/FCOS reduce with the 66-bit pi: sin(pi) and cos(pi/2) are the FPU values, not the true ones',()=>{
 const p=x87SinCos(Math.PI);assert.deepEqual(p.sin,{m:10173631558229950464n,e:-116});assert.equal(x87Store(p.sin),1.2246063538223773e-16);assert.equal(x87Store(p.cos),-1);
 assert.equal(x87Store(x87SinCos(Math.PI/2).cos),6.123031769111886e-17);assert.equal(x87Store(x87SinCos(0).cos),1);assert.equal(x87Store(x87SinCos(0).sin),0);});
test('FMUL st(1) rounds the exact product of the 64-bit value once; _ftol truncates to the low 32 bits',()=>{
 const c=x87SinCos(Math.PI/2).cos;assert.equal(x87Ftol(x87Multiply(c,-464)+500),500); //hardware 500
 assert.equal(x87Ftol(x87Multiply(x87SinCos(Math.PI/2).sin,-464)+7),-457);assert.equal(x87Ftol(-0.5),0);assert.equal(x87Ftol(NaN),0);assert.equal(x87Ftol(2**64),0);assert.equal(x87Ftol(2**32+5),5);});
