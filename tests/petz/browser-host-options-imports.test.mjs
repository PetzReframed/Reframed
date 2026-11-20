import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('page host settings imports only the pure roster, not native runtime construction',async()=>{
 const start=new URL('../../web/petz/browser-host-options.js',import.meta.url),seen=new Set(),todo=[start];
 while(todo.length){const url=todo.pop();if(seen.has(url.href))continue;seen.add(url.href);const source=await readFile(url,'utf8');for(const match of source.matchAll(/(?:from\s*|import\s*)['"](\.\/[^'"]+)['"]/g))todo.push(new URL(match[1],url));}
 assert.deepEqual([...seen].map(url=>url.split('/').at(-1)).sort(),['browser-host-options.js','native-room-hosts.js']);
});
