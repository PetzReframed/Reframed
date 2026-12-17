import test from 'node:test';
import assert from 'node:assert/strict';
import {acmResult,verifyStream,verifyImaWave} from './windows-acm-fixture.mjs';
import {playsceneRiff,playsceneWaveFormat} from './playscene-fixture.mjs';

// Two 512-byte blocks use different starting samples. The incomplete IMA
// block reserves output space but contributes no samples to the conversion.
function generatedWave(ima){
 const block=512,samples=ima?1017:1012;
 const words=ima?[samples]:[samples,7,256,0,512,-256,0,0,192,64,240,0,460,-208,392,-232];
 const extra=Buffer.alloc(words.length*2);
 words.forEach((word,i)=>extra.writeInt16LE(word,i*2));
 const format=playsceneWaveFormat(ima?17:2,1,22050,Math.floor(22050*block/samples),block,4,extra);
 const fact=Buffer.alloc(4);
 fact.writeUInt32LE(samples*2);
 const data=Buffer.alloc(block*2+(ima?4:0));
 for(let at=0;at<block*2;at+=block){
  const start=at===0?1100:-2400;
  if(ima){
   data.writeInt16LE(start,at);
   data[at+2]=at===0?12:23;
   data.fill(Buffer.from([0x21,0x98,0x73,0xf4,0x00,0x80,0x10,0x11,0xb2,0x9b,0x08,0x00]),at+4,at+block);
  }else{
   data[at]=at===0?0:2;
   data.writeInt16LE(256,at+1);
   data.writeInt16LE(start,at+3);
   data.writeInt16LE(-start,at+5);
   data.fill(Buffer.from([0x12,0x3f,0xde,0x1f,0x2e,0x3d,0x4c]),at+7,at+block);
  }
 }
 return playsceneRiff([['fmt ',format],['fact',fact],['data',data]]);
}

for(const codec of ['IMA','Microsoft'])for(const bits of [8,16]){
 test(`Generated Windows ACM ${codec} ADPCM to PCM${bits}`,{skip:process.platform!=='win32'&&'Windows ACM is required'},()=>{
  const input=generatedWave(codec==='IMA');
  const oracle=acmResult('native_acm_oracle.py',[String(bits),'-'],input);
  assert.deepEqual(Buffer.from(oracle.original,'base64'),Buffer.from(input));
  verifyStream(bits,oracle,codec);
  if(codec==='IMA'&&bits===16){
   assert.equal(oracle.dstused,2*1017*2);
   const length=3*1017*2;
   verifyImaWave(oracle,'generated.wav',length,Math.floor(length*1000/22050));
  }
 });
}
