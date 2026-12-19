import assert from 'node:assert/strict';
import test from 'node:test';
import {editorConnection} from '../src/editor-connection.js';

async function launch(t){
 t.mock.timers.enable({apis:['setTimeout']});
 const started=Promise.withResolvers(),result=Promise.withResolvers(),idle=Promise.withResolvers();
 const poll=Promise.withResolvers(),status=Promise.withResolvers(),sent=Promise.withResolvers(),reply=Promise.withResolvers();
 let first=true;
 const server=editorConnection({
  tools:[],disconnected:assert.fail,
  invoke(name,args,signal){started.resolve(signal);return result.promise;},
  async request(url,{body}){
   const command=url.split('/').pop();
   if(command==='start')return Response.json({session:'private'});
   if(command==='next'){
    if(!first){idle.resolve();return new Promise(()=>{});}
    first=false;return Response.json({id:7,name:'pen_run'});
   }
   if(command==='pending'){poll.resolve(JSON.parse(body));return status.promise;}
   if(command==='reply'){sent.resolve(JSON.parse(body));return reply.promise;}
   return Response.json({});
  }
 });
 t.after(()=>server.stop());
 await server.start();
 return {signal:await started.promise,result,idle,poll,status,sent,reply};
}

test('a cancelled client call releases a pending trial without blocking the next poll',async t=>{
 const f=await launch(t);
 t.mock.timers.tick(1000);
 assert.deepEqual(await f.poll.promise,{session:'private',id:7});
 f.status.resolve(Response.json({active:false}));
 await f.idle.promise;
 assert.equal(f.signal.aborted,true);
});

test('a cancellation that beats the reply shuts down the starting trial',async t=>{
 const f=await launch(t);
 f.result.resolve({content:[]});
 assert.equal((await f.sent.promise).id,7);
 f.reply.resolve(new Response(null,{status:410}));
 await f.idle.promise;
 assert.equal(f.signal.aborted,true);
});

test('a stale pending check cannot end an accepted trial',async t=>{
 const f=await launch(t);
 t.mock.timers.tick(1000);
 await f.poll.promise;
 f.result.resolve({content:[]});
 await f.sent.promise;
 // The server has accepted the result, but the page still awaits its response.
 f.status.resolve(Response.json({active:false}));
 f.reply.resolve(Response.json({}));
 await f.idle.promise;
 assert.equal(f.signal.aborted,false);
});
