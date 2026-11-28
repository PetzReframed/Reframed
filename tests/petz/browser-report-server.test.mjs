// Where Send report takes a report (web/shared/browser-report-server.js): Online Options' report switch and server decide,
// as each report window opens, whether Send is offered and with which server's settings. The windows' side of it is in
// the tests of the crash window, the calm window and Help > Report a Bug....
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserReportServer,browserReportSettings,browserReportServerOf} from '../../web/shared/browser-report-server.js';
import {createBrowserReportSetting,PUBLIC_REHOME_ORIGIN,REPORTS_KEY,REPORTS_SERVER_KEY} from '../../web/shared/browser-online-options.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';

const {t}=createBrowserI18n();
// A report server's settings as server/shared/server.py publishes them (its runtime configuration's crashReports).
const SETTINGS=Object.freeze({enabled:true,maxBytes:65536,buildId:'server-build',screenshotEnabled:true,savedDataEnabled:false,maxScreenshotBytes:2097152,maxSavedDataBytes:8388608,maxRequestBytes:3194252});
const PLAIN={enabled:true,maxBytes:65536,maxRequestBytes:3194252,maxScreenshotBytes:2097152,maxSavedDataBytes:8388608,screenshotEnabled:true,savedDataEnabled:false};
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function setting(stored={},desktop=false){
 const rows=new Map(Object.entries(stored));
 return createBrowserReportSetting({storage:{getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)},desktop,defaultServer:desktop?PUBLIC_REHOME_ORIGIN:'https://game.example'});
}
function ask(server){const taken=[],said=[];server.lookup(target=>taken.push(target),text=>said.push(text));return{taken,said};}
const nothing=()=>assert.fail('no server is asked');

test('switched off, no server is asked and Send is not offered, on the web and on desktop',()=>{
 for(const desktop of [false,true]){
  const {taken,said}=ask(createBrowserReportServer({setting:setting({[REPORTS_KEY]:'false'},desktop),configuration:SETTINGS,desktop,fetch:nothing,t,transport:nothing}));
  assert.equal(taken.length,1,'answered at once');assert.equal(taken[0].configuration,null);assert.equal(taken[0].off,true);assert.deepEqual(said,[]);
 }
});

test('the page\'s own server keeps the page\'s runtime configuration and its own fetch, at once',()=>{
 const fetch=async()=>({status:201});
 for(const stored of [{},{[REPORTS_SERVER_KEY]:'https://game.example'}]){
  const {taken,said}=ask(createBrowserReportServer({setting:setting(stored),configuration:SETTINGS,fetch,t,transport:nothing}));
  assert.equal(taken.length,1);assert.equal(taken[0].configuration,SETTINGS);assert.equal(taken[0].fetch,fetch);assert.deepEqual(said,[]);
 }
 // A page whose server takes no reports (its runtime configuration has no crashReports): no Send, as before.
 assert.equal(ask(createBrowserReportServer({setting:setting(),configuration:undefined,fetch,t,transport:nothing})).taken[0].configuration,null);
});

test('another server is asked for its settings through the transport, says the asking, and keeps only plain settings',async()=>{
 const server='https://reports.example',calls=[];
 const transport=async(origin,path,options)=>{calls.push([origin,path,options]);return{ok:true,status:200,json:async()=>({...SETTINGS,extra:'dropped'})};};
 const {taken,said}=ask(createBrowserReportServer({setting:setting({[REPORTS_SERVER_KEY]:server}),configuration:SETTINGS,fetch:nothing,t,transport}));
 assert.deepEqual(taken,[],'not before the server answers');assert.deepEqual(said,['Asking https://reports.example whether it takes reports…']);
 await settle();
 assert.deepEqual(calls,[[server,'/api/crash-reports',{cache:'no-store'}]]);assert.deepEqual(taken[0].configuration,PLAIN);assert.ok(Object.isFrozen(taken[0].configuration));
 assert.deepEqual(said.slice(1),['']);
 // Send goes to that server through the same transport.
 await taken[0].fetch('/api/crash-reports',{method:'POST',body:'{}'});assert.deepEqual(calls[1],[server,'/api/crash-reports',{method:'POST',body:'{}'}]);
});

test('desktop asks the chosen server, the public site by default, and a server that takes no report gives no Send and a sentence',async()=>{
 const calls=[],answers=[{ok:true,status:200,json:async()=>SETTINGS},null,{ok:false,status:404,json:async()=>({error:'Crash reporting is disabled'})},
  {ok:true,status:200,json:async()=>({...SETTINGS,enabled:false})},{ok:true,status:200,json:async()=>({...SETTINGS,maxBytes:'65536'})},
  {ok:true,status:200,json:async()=>{throw SyntaxError('not JSON');}},{ok:true,status:200,json:async()=>({...SETTINGS,maxRequestBytes:undefined})}];
 const transport=async(origin,path)=>{calls.push([origin,path]);const answer=answers.shift();if(!answer)throw Error('Rehome server unavailable.');return answer;};
 const server=createBrowserReportServer({setting:setting({},true),configuration:null,desktop:true,fetch:nothing,t,transport});
 const first=ask(server);await settle();assert.deepEqual(first.taken[0].configuration,PLAIN);assert.deepEqual(calls[0],[PUBLIC_REHOME_ORIGIN,'/api/crash-reports']);
 const unavailable=`${PUBLIC_REHOME_ORIGIN} could not be reached or does not take reports from this game, so Send report is not offered. You can copy or download the report instead.`;
 for(let n=0;n<6;n++){
  const {taken,said}=ask(server);await settle();
  assert.equal(taken[0].configuration,null,String(n));assert.deepEqual(said,[`Asking ${PUBLIC_REHOME_ORIGIN} whether it takes reports…`,unavailable]);
 }
 assert.equal(calls.length,7,'each window asks again');
});

test('the default transport selects the report server on desktop and pins its settings and Send to it',async()=>{
 const calls=[],fetch=async(path,options={})=>{calls.push([path,options]);return path==='/__desktop/reports/origin'?{ok:true,status:200}:{ok:true,status:200,json:async()=>SETTINGS};};
 const {taken}=ask(createBrowserReportServer({setting:setting({[REPORTS_SERVER_KEY]:'http://127.0.0.1:8000'},true),desktop:true,fetch,t}));await settle();
 assert.deepEqual(taken[0].configuration,PLAIN);
 await taken[0].fetch('/api/crash-reports',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
 assert.deepEqual(calls.map(([path])=>path),['/__desktop/reports/origin','/api/crash-reports','/api/crash-reports']);
 assert.deepEqual(JSON.parse(calls[0][1].body),{origin:'http://127.0.0.1:8000'});
 for(const [,options]of calls.slice(1))assert.equal(options.headers['X-Reframed-Report-Origin'],'http://127.0.0.1:8000');
});

test('a server\'s settings are kept only when complete: switches as booleans, sizes as positive whole bytes',()=>{
 assert.deepEqual(browserReportSettings(SETTINGS),PLAIN);
 assert.deepEqual(browserReportSettings({...SETTINGS,screenshotEnabled:'true',savedDataEnabled:1}),{...PLAIN,screenshotEnabled:false,savedDataEnabled:false});
 for(const value of [null,undefined,[],{},{...SETTINGS,enabled:'true'},{...SETTINGS,maxBytes:0},{...SETTINGS,maxBytes:-1},{...SETTINGS,maxBytes:1.5},{...SETTINGS,maxSavedDataBytes:Infinity},{...SETTINGS,maxScreenshotBytes:null}])
  assert.equal(browserReportSettings(value),null,JSON.stringify(value));
});

test('a window given its configuration and fetch has its target at once',()=>{
 const fetch=async()=>({}),configuration={enabled:true,maxBytes:65536},taken=[];
 browserReportServerOf(configuration,fetch).lookup(target=>taken.push(target));
 assert.deepEqual(taken,[{configuration,fetch}]);
});
