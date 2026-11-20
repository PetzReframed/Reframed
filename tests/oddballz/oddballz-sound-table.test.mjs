//1018:07b1..0c59 and1098:0000: fixed byte-level oracles, no assets/audio owner.
import test from 'node:test';
import assert from 'node:assert/strict';
const bytes=text=>Uint8Array.from(text,c=>c.charCodeAt(0));
const read=async(text,root='GAME')=>(await import('../../web/oddballz/sound-table.js')).readOddballzSoundTable(bytes(text),root);
const header='Sounds root path=';
const invalid=pattern=>error=>error.name==='Error'&&pattern.test(error.message);

test('sound table keeps native root separators and first whitespace-delimited tokens',async()=>{
 assert.deepEqual(await read(header+' \tSounds ignored\r\n A.WAV comment\r\n;comment remains a name\r\n','C:\\GAME\\'),
  {root:'C:\\GAME\\\\Sounds\\',names:['A.WAV',';comment']});
});

test('sound line reader skips CR after each copied byte and after LF',async()=>{
 assert.deepEqual(await read(header+'Sounds\n\rA\rB.WAV\n\r\rC.WAV\n'),
  {root:'GAME\\Sounds\\',names:['AB.WAV','C.WAV']});
});

test('first LF ends counting, while a whitespace-only row has an unwritten native slot',async()=>{
 assert.deepEqual(await read(header+'Sounds\nA.WAV\n\nIGNORED.WAV\n'),{root:'GAME\\Sounds\\',names:['A.WAV']});
 await assert.rejects(read(header+'Sounds\n \t\nA.WAV\n'),invalid(/unwritten sound name/));
});

test('sound reader retains C-string NUL semantics and an unterminated final row',async()=>{
 assert.deepEqual(await read(header+'Sounds\nA\0discarded\nB.WAV'),{root:'GAME\\Sounds\\',names:['A','B.WAV']});
 assert.deepEqual(await read(header+'Sounds\n\0IGNORED.WAV\n'),{root:'GAME\\Sounds\\',names:[]});
 assert.deepEqual(await read(header+'Sounds'),{root:'GAME\\Sounds\\',names:[]});
});

test('sound table preserves byte-valued names and leaves offset input buffers untouched',async()=>{
 const module=await import('../../web/oddballz/sound-table.js'),raw=bytes('!'+header+'Sounds\n\x80\xe9.WAV\n?'),before=raw.slice();
 assert.deepEqual(module.readOddballzSoundTable(raw.subarray(1,-1),'G'),{root:'G\\Sounds\\',names:['\x80\xe9.WAV']});
 assert.deepEqual(raw,before);
});

test('sound header prefix is case-sensitive and missing root tokens are explicit unsupported input',async()=>{
 for(const text of ['', 'sounds root path=Sounds\n', ' '+header+'Sounds\n'])await assert.rejects(read(text),invalid(/sound table header/));
 await assert.rejects(read(header+' \t\n'),invalid(/unwritten sound root/));
});

test('sound name slots admit63 bytes and reject native slot or line buffer overflow',async()=>{
 const name='N'.repeat(63);assert.deepEqual((await read(header+'Sounds\n'+name+'\n')).names,[name]);
 await assert.rejects(read(header+'Sounds\n'+'N'.repeat(64)+'\n'),invalid(/64-byte sound slot/));
 await assert.rejects(read(header+'Sounds\nA '+'x'.repeat(254)+'\n'),invalid(/256-byte sound line/));
 await assert.rejects(read(header+'Sounds\n','G'.repeat(248)),invalid(/256-byte sound root/));
});

test('sound table rejects the first native16-bit slot-offset wrap rather than inventing extra slots',async()=>{
 assert.equal((await read(header+'Sounds\n'+'A\n'.repeat(1024))).names.length,1024);
 await assert.rejects(read(header+'Sounds\n'+'A\n'.repeat(1025)),invalid(/sound slot offset/));
});
