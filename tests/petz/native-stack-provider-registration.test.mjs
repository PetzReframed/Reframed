import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';

// Every world.getNative<Name>StackBytes a web module asks for must be provided by
// the production page. Worker and main runtimes both compose their world in
// createBrowserNativeApplication, so browser-native-application.js is the one
// registration site.
const sources=['petz/','shared/'].map(folder=>new URL('../../web/'+folder,import.meta.url)).flatMap(web=>readdirSync(web).filter(f=>f.endsWith('.js')).map(f=>[f,readFileSync(new URL(f,web),'utf8')]));
const application=new Map(sources).get('browser-native-application.js');
const providerLoop=/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]=/g;

test('production page registers every automatic-stack provider web modules request',()=>{
 const registered=new Set([
  ...[...application.matchAll(providerLoop)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>`getNative${x.slice(1,-1)}StackBytes`)),
  ...[...application.matchAll(/\b(getNative\w+StackBytes)\s*(?::|=(?!=))/g)].map(m=>m[1])]);
 const composed=[],requested=new Map();
 for(const [file,text] of sources){
  const rest=file==='browser-native-application.js'?text.replace(providerLoop,''):text;
  if(/getNative['"`]\s*\+|getNative\$\{|\+\s*['"`]StackBytes/.test(rest))composed.push(file);
  for(const [name] of text.matchAll(/\bgetNative\w+StackBytes\b/g))if(!requested.has(name))requested.set(name,file);
 }
 // A composed name cannot be checked statically; resolve it to literals first.
 assert.deepEqual(composed,[]);
 assert.ok(registered.size>100&&requested.size>100);
 assert.deepEqual([...requested].filter(([name])=>!registered.has(name)).map(([name,file])=>`${name} (${file})`),[]);
});
