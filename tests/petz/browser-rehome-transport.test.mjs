import test from 'node:test';
import assert from 'node:assert/strict';
import {createRehomeTransport} from '../../web/shared/browser-rehome-transport.js';
import {fetchRemoteRehome} from '../../web/shared/browser-rehome-network-worker.js';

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

// A report sent to another server (web/shared/browser-report-server.js) takes the same transport with its own desktop
// selection and header (desktop/src/reports.rs), so it never moves Rehome's server.
test('a report transport selects its own desktop server and pins each request to it in its own header',async()=>{
 const calls=[],server='https://reports.example',transport=createRehomeTransport({desktop:true,select:'/__desktop/reports/origin',header:'X-Reframed-Report-Origin',
  fetch:async(path,options)=>{calls.push([path,options]);return{ok:true,status:200};}});
 await transport(server,'/api/crash-reports',{cache:'no-store'});
 await transport(server,'/api/crash-reports',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"code":"RF-1234ABCD"}'});
 assert.deepEqual(calls.map(([path])=>path),['/__desktop/reports/origin','/api/crash-reports','/api/crash-reports']);
 assert.deepEqual(JSON.parse(calls[0][1].body),{origin:server});assert.equal(calls[0][1].method,'POST');
 for(const [,options]of calls.slice(1)){assert.equal(options.headers['X-Reframed-Report-Origin'],server);assert.equal(options.headers['X-Reframed-Rehome-Origin'],undefined);}
 assert.deepEqual([calls[2][1].method,calls[2][1].headers['Content-Type'],calls[2][1].body],['POST','application/json','{"code":"RF-1234ABCD"}']);
});

test('the network worker carries a report server\'s settings and Send, and nothing else of that server',async()=>{
 const origin='https://reports.example',seen=[];
 const fetch=async(url,options)=>{seen.push([url,options.method,options.credentials,options.redirect,options.headers['Content-Type']]);return new Response('{"enabled":true}');};
 assert.deepEqual(await fetchRemoteRehome({origin,path:'/api/crash-reports'},fetch),{status:200,text:'{"enabled":true}'});
 assert.deepEqual(await fetchRemoteRehome({origin,path:'/api/crash-reports',body:'{}'},fetch),{status:200,text:'{"enabled":true}'});
 for(const path of ['/api/crash-reports/','/api/crash-reports/bug','/api/crash-reports?x=1','/api/bug-reports'])await assert.rejects(fetchRemoteRehome({origin,path},fetch),path);
 assert.deepEqual(seen,[[origin+'/api/crash-reports','GET','omit','error',undefined],[origin+'/api/crash-reports','POST','omit','error','application/json']]);
});
