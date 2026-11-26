import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {join,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {TEST_PETS,ADOPTION_NAMES,LEGACY_NAMES} from './test-pets.js';

// AGENTS.md, "Game and test conventions": a test never writes a pet's name. tests/petz/test-pets.js names every test
// pet by role, and every other file takes a name from there or from the pet it built. This guard reads every file
// under tests/ (no assets, no game files) and names the file and line where that rule is broken:
//  - one of the test pets' names, in any letter case, or its letters spelled as character codes (83,105,...);
//  - a build spec (an object with a name, a breed and a sex) whose name is typed in.
const tests=fileURLToPath(new URL('..',import.meta.url)),table=fileURLToPath(new URL('./test-pets.js',import.meta.url));
const SKIP=new Set(['__pycache__','node_modules']);
function* files(folder){
 for(const entry of readdirSync(folder,{withFileTypes:true})){
  if(SKIP.has(entry.name)||entry.name.startsWith('.'))continue;
  const path=join(folder,entry.name);
  if(entry.isDirectory())yield* files(path);else if(entry.isFile()&&path!==table)yield path;
 }
}
const names=[...Object.values(TEST_PETS).map(pet=>pet.name),...Object.values(ADOPTION_NAMES),...Object.values(LEGACY_NAMES)];
const codes=name=>new RegExp('(?<!\\d)'+[...name].map(c=>c.charCodeAt(0)).join('\\s*,\\s*')+'(?!\\d)','g');
const SPELLED=names.flatMap(name=>[[name,codes(name)],[name,codes(name.toUpperCase())]]);
// A typed name in an object or dict literal; it is a build spec when the same braces also hold a breed and a sex.
const NAMED=/\bname['"]?\s*:\s*(['"`])[^'"`\n]*\1/g;

test('the test pets have distinct made-up names of at most six ASCII letters, none inside another',()=>{
 for(const name of names)assert.match(name,/^[A-Z][a-z]{2,5}$/,name);
 for(const name of names)assert.deepEqual(names.filter(other=>other.toLowerCase().includes(name.toLowerCase())),[name],name);
 // build-test-pets.mjs --names gives the three tables as one {role: name}.
 const roles=[...Object.keys(TEST_PETS),...Object.keys(ADOPTION_NAMES),...Object.keys(LEGACY_NAMES)];
 assert.deepEqual(roles.filter((role,at)=>roles.indexOf(role)!==at),[]);
 const adopted=Object.values(ADOPTION_NAMES);assert.deepEqual([...adopted].sort(),adopted,'the adoption names sort in their order');
});

test('no file under tests/ but tests/petz/test-pets.js writes a test pet name or names a pet it builds',()=>{
 const found=[],line=(text,at)=>text.slice(0,at).split('\n').length;
 for(const path of files(tests)){
  const text=readFileSync(path,'latin1'),lower=text.toLowerCase(),where=relative(join(tests,'..'),path).split(sep).join('/');
  for(const name of names){for(let at=lower.indexOf(name.toLowerCase());at>=0;at=lower.indexOf(name.toLowerCase(),at+1))found.push(`${where}:${line(text,at)}: the name of a test pet (${name})`);}
  for(const [name,pattern] of SPELLED)for(const match of text.matchAll(pattern))found.push(`${where}:${line(text,match.index)}: the name of a test pet (${name}) as character codes`);
  if(!/\.(?:m?js|py)$/.test(path))continue;
  for(const match of text.matchAll(NAMED)){
   const start=text.lastIndexOf('{',match.index);if(start<0||text.lastIndexOf('}',match.index)>start)continue;
   const ends=[text.indexOf('{',match.index),text.indexOf('}',match.index)].filter(at=>at>=0),inside=text.slice(start,ends.length?Math.min(...ends):text.length);
   if(/\bbreed['"]?\s*:/.test(inside)&&/\bsex['"]?\s*:/.test(inside))found.push(`${where}:${line(text,match.index)}: a build spec with a typed name (${match[0]}); take a role of tests/petz/test-pets.js`);
  }
 }
 assert.deepEqual(found,[],'\n'+found.join('\n'));
});
