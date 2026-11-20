import test from 'node:test';
import assert from 'node:assert/strict';
import {NATIVE_ANSI_CHARACTERS,nativeAnsiByte,nativeAnsiDisplay,nativeAnsiText} from '../../web/petz/native-ansi-text.js';

const bytes=text=>Array.from({length:text.length},(_,i)=>nativeAnsiByte(text.charCodeAt(i)));
test('every byte has its Windows-1252 character and comes back from it',()=>{
 assert.equal(NATIVE_ANSI_CHARACTERS.length,256);
 for(let n=0;n<256;n++){assert.equal(NATIVE_ANSI_CHARACTERS[n].length,1);assert.equal(nativeAnsiByte(NATIVE_ANSI_CHARACTERS[n].charCodeAt(0)),n);}
 // ASCII and 0xA0-0xFF are the same code points; 0x80-0x9F are Windows-1252's own, and its five unassigned bytes are C1 controls.
 for(let n=0;n<256;n++)if(n<0x80||n>=0xa0)assert.equal(NATIVE_ANSI_CHARACTERS[n].charCodeAt(0),n);
 assert.equal(nativeAnsiText(Uint8Array.of(0x80,0x8a,0x9c,0x99,0x85,0x93,0x94)),'€Šœ™…“”');
 assert.deepEqual([0x81,0x8d,0x8f,0x90,0x9d].map(n=>NATIVE_ANSI_CHARACTERS[n].charCodeAt(0)),[0x81,0x8d,0x8f,0x90,0x9d]);
 // A TextDecoder that knows Windows-1252 agrees (Node builds without it decode 0x80 as U+0080).
 const decoder=new TextDecoder('windows-1252');
 if(decoder.decode(Uint8Array.of(0x80))==='€')for(let n=0;n<256;n++)assert.equal(decoder.decode(Uint8Array.of(n)),NATIVE_ANSI_CHARACTERS[n]);
});
test('typed characters become the byte an ANSI window receives: own byte, best fit, or a question mark',()=>{
 assert.deepEqual(bytes('Zoé üñßÅØ'),[0x5a,0x6f,0xe9,0x20,0xfc,0xf1,0xdf,0xc5,0xd8]);
 assert.deepEqual(bytes('€ŠšŽžŒœŸ'),[0x80,0x8a,0x9a,0x8e,0x9e,0x8c,0x9c,0x9f]);
 // Windows' best fit: Latin letters of other code pages lose their marks; a full-width letter is the plain one.
 assert.deepEqual(bytes('ČčłŁőęＡｚ'),[0x43,0x63,0x6c,0x4c,0x6f,0x65,0x41,0x7a]);
 // No Windows-1252 character: '?', one for each half of a surrogate pair.
 assert.deepEqual(bytes('אЖ中😀'),[0x3f,0x3f,0x3f,0x3f,0x3f]);
 // The port's strings that hold bytes as characters pass unchanged.
 for(let n=0;n<256;n++)assert.equal(nativeAnsiByte(n),n);
});
test('a string of byte characters shows the Windows-1252 characters of 0x80-0x9F',()=>{
 assert.equal(nativeAnsiDisplay('a\x8a\xe9\x80 \x81'),'aŠé€ \x81');
 assert.equal(nativeAnsiDisplay('plain … text'),'plain … text');
 for(const text of ['Zoé','Šárka €','']){const stored=Uint8Array.from(bytes(text));assert.equal(nativeAnsiText(stored),text);assert.equal(nativeAnsiDisplay(String.fromCharCode(...stored)),text);}
});
