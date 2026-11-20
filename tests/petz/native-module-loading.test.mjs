import test from "node:test";
import assert from "node:assert/strict";
import {createNativeModuleLoading} from "../../web/petz/native-module-loading.js";

const bytes = text => new TextEncoder().encode(`${text}\0`);
const text = value => String.fromCharCode(...value.subarray(0, value.indexOf(0)));
function fixture() {
  const globals = {field38: "C:\\Petz"}, events = [], module = {}, state = {code: 77, parameter: "old", previousCode: 5};
  const world = {
    getShlGlobals() { events.push(["globals"]); return globals; },
    updateInitGasGuage(value) { assert.equal(value, globals); events.push(["progress"]); },
    loadLibraryA(path) { assert.equal(this, world); events.push(["load",path]); return module; },
    loadLibraryExA(...args) { events.push(["loadEx",...args]); return module; },
    getProcAddress(...args) { events.push(["export",...args]); return {}; },
    freeLibrary(value) { assert.equal(value,module); events.push(["free"]); },
    getRawMemoryErrorState() { return state; },
    reportRawMemoryDiagnostic(...args) { events.push(["diagnostic",...args]); },
  };
  return {world,globals,events,module,state,api:createNativeModuleLoading(world)};
}
test("module load rereads globals after progress and checks export presence without invoking it", () => {
  const f = fixture(), replacement = {field38: "D:\\Resource"};
  f.world.updateInitGasGuage = () => { f.events.push(["progress"]); f.world.getShlGlobals = () => replacement; };
  f.world.getProcAddress = (module, name) => {
    assert.equal(module, f.module); assert.equal(name,"GetDLLVersion");
    return () => { throw new Error("must not execute export"); };
  };
  assert.equal(f.api.load({},bytes("hat.clo"),0,-1,-1),f.module);
  assert.deepEqual(f.events,[ ["globals"],["progress"],["load","D:\\Resource\\hat.clo"] ]);
  assert.deepEqual(f.state,{code:77,parameter:"old",previousCode:5});
});
test("module flag uses its low byte and data-only load bypasses version lookup", () => {
  const f = fixture(); assert.equal(f.api.load(null,"hat.clo",0x100,0,0),f.module);
  assert.ok(f.events.some(event=>event[0]==="export"));
  const g = fixture(); assert.equal(g.api.load(null,"hat.clo",0x101,0,0),g.module);
  assert.deepEqual(g.events.at(-1),["loadEx","C:\\Petz\\hat.clo",null,2]);
  assert.equal(g.events.some(event=>event[0]==="export"),false);
});
test("null module returns without publishing an invented error or probing exports", () => {
  const f = fixture(); f.world.getShlGlobals=()=>null; f.world.loadLibraryA=()=>0;
  assert.equal(f.api.load(undefined,"hat.clo",0),0);
  assert.deepEqual(f.events,[]); assert.equal(f.state.code,77);
});
test("invalid module is freed before error publication and native throw rereads diagnostic mutations", () => {
  const f = fixture(); f.world.getProcAddress=()=>null;
  f.world.freeLibrary = module => { assert.equal(module,f.module); assert.equal(f.state.code,77); f.events.push(["free"]); };
  f.world.reportRawMemoryDiagnostic = (...args) => {
    assert.deepEqual(args,[0x63ac58,0x6414cc,0x2ea,10]);
    assert.equal(f.state.parameter,"hat.clo"); assert.equal(f.state.code,10);
    assert.equal(f.events.at(-1)[0],"free"); f.state.code=91;
  };
  assert.throws(()=>f.api.load(null,bytes("hat.clo"),0,-1,-1),error=>error.nativeCode===91&&error.parameter==="hat.clo");
  assert.equal(f.state.previousCode,5);
});
test("path resolution retains original dot, slash, drive and empty-name concatenation", () => {
  const f=fixture();
  for (const [source,expected] of [[".\\hat.clo","C:\\Petz\\hat.clo"],["..\\hat.clo","C:\\Petz.\\hat.clo"],
    ["\\hat.clo","C:\\Petz\\hat.clo"],["\\\\server\\hat.clo","\\\\server\\hat.clo"],
    ["x:hat.clo","x:hat.clo"],["1:hat.clo","1:hat.clo"],["\\:hat.clo","C:\\Petz\\:hat.clo"],
    ["","C:\\Petz\\"],["/hat.clo","C:\\Petz\\/hat.clo"]]) {
    assert.equal(text(f.api.resolve(bytes(source),new Uint8Array(260))),expected);
  }
  f.globals.field38=""; assert.equal(text(f.api.resolve("hat.clo",new Uint8Array(260))),".\\hat.clo");
});
test("static buffer and backing boundaries preserve reached path writes", () => {
  const f=fixture(), backing=new Uint8Array(12).fill(0xa5);
  f.world.getNativeModulePathBuffer=()=>backing;
  assert.equal(f.api.resolve("x",null),backing); assert.equal(text(backing),"C:\\Petz\\x");
  assert.throws(()=>f.api.resolve("longlongname",backing),/native path buffer access/);
  assert.equal(String.fromCharCode(...backing),"C:\\Petz\\long");
  const g=fixture(); g.globals.field38="x".repeat(260);
  assert.throws(()=>g.api.load(null,"C:\\hat.clo",0),/native path buffer access/);
  assert.equal(g.events.some(event=>event[0]==="load"),false);
});
test("platform exceptions and async callbacks propagate at their reached boundary", () => {
  const f=fixture(), error=Object.assign(new Error("native"),{nativeCode:31});
  f.world.loadLibraryA=()=>{throw error;};
  assert.throws(()=>f.api.load(null,"hat.clo",0),value=>value===error);
  assert.equal(f.events.some(event=>event[0]==="free"),false);
  f.world.loadLibraryA=()=>Promise.resolve(f.module);
  assert.throws(()=>f.api.load(null,"hat.clo",0),/synchronous loadLibraryA/);
});
test("module rejection rereads a mutated filename and preserves native490050 truncation bytes", () => {
  const f=fixture(), name=new Uint8Array(2048), backing=new Uint8Array(2046).fill(0x61);
  name.set(bytes("hat.clo")); f.world.getProcAddress=()=>null;
  f.world.freeLibrary=()=>{name.fill(120,0,1500); name[1500]=0;};
  f.world.getNativeModuleErrorParameterBuffer=()=>backing;
  assert.throws(()=>f.api.load(null,name,0),error=>error.nativeCode===10);
  assert.ok(backing.subarray(0,1023).every(byte=>byte===120));
  assert.ok(backing.subarray(1023,2045).every(byte=>byte===97));
  assert.equal(backing[2045],0); assert.equal(f.state.parameter.length,2045);
});
test("insufficient error backing keeps the copied prefix and leaves error code unpublished", () => {
  const f=fixture(), name=new Uint8Array(2048), backing=new Uint8Array(1024).fill(0x61);
  name.set(bytes("hat.clo")); f.world.getProcAddress=()=>null;
  f.world.freeLibrary=()=>{name.fill(120,0,1500); name[1500]=0;};
  f.world.getNativeModuleErrorParameterBuffer=()=>backing;
  assert.throws(()=>f.api.load(null,name,0),/truncation terminator backing/);
  assert.ok(backing.subarray(0,1023).every(byte=>byte===120)); assert.equal(backing[1023],97);
  assert.equal(f.state.code,77); assert.equal(f.events.some(event=>event[0]==="diagnostic"),false);
});
