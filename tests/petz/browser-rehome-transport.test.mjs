import test from 'node:test';
import assert from 'node:assert/strict';
import {createRehomeTransport} from '../../web/petz/browser-rehome-transport.js';
import {fetchRemoteRehome} from '../../web/petz/browser-rehome-network-worker.js';

test('desktop makes no connection until a Rehome operation and binds each claim to its server',async()=>{
 const calls=[],transport=createRehomeTransport({desktop:true,origin:'http://127.0.0.1',fetch:async(path,options)=>{
  calls.push([path,options]);return {ok:true,status:200};
 }});
 assert.deepEqual(calls,[]);
 const first='https://pool-one.example',second='https://pool-two.example',pets='/api/rehoming/pets';
 await transport(first,pets);
 await transport(first,pets);
 await transport(second,pets);
 await transport(first,pets+'/0123456789abcdef01234567/release',{method:'POST',body:'{"claim":"old"}'});
 assert.deepEqual(calls.map(([path,opts])=>path.endsWith('/origin')?JSON.parse(opts.body).origin:opts.headers['X-Reframed-Rehome-Origin']),[first,first,first,second,second,first,first]);
 assert.equal(calls.at(-1)[1].body,'{"claim":"old"}');
});

test('a failed desktop server selection cannot forward the pet and can be retried',async()=>{
 let accepted=false;const calls=[];
 const transport=createRehomeTransport({desktop:true,fetch:async path=>{calls.push(path);return{ok:accepted};}});
 await assert.rejects(transport('https://pool.example','/api/rehoming/pets',{body:'private'}));
 assert.deepEqual(calls,['/__desktop/rehoming/origin']);
 accepted=true;await transport('https://pool.example','/api/rehoming/pets');
 assert.equal(calls.length,3);
});

test('a custom web pool receives only Rehome traffic with no cookies or redirects',async()=>{
 const origin='https://pool.example',path='/api/rehoming/pets';let calls=0;
 const fetch=async(url,options)=>{
  calls++;assert.equal(url,origin+path);assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
  assert.equal(options.referrerPolicy,'no-referrer');return new Response('{"pets":[]}');
 };
 assert.deepEqual(await fetchRemoteRehome({origin,path},fetch),{status:200,text:'{"pets":[]}'});
 for(const args of [{origin:'https://user@pool.example',path},{origin,path:'/different'},{origin,path:'//other.example'}]){
  await assert.rejects(fetchRemoteRehome(args,fetch));
 }
 assert.equal(calls,1);
});
