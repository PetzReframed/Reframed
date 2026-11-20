import test from "node:test";
import assert from "node:assert/strict";
import { createNativeCursorFrame, createBrowserCursorFrameHost, loadOriginalCursorFrames }
  from "../../web/petz/native-cursor-frame.js";

function fixture() {
  const actor = {};
  const manager = { field4: 0, field120: -1 };
  const main = { field274: 0, flag28: 1, flag29: 0, flag2b: 0,
    field2ac: { left: 10, top: 20, right: 100, bottom: 200 },
    field2f8: 10, field2fc: 20, field53c: null };
  const events = [];
  const resource = { groupId: 1000 };
  const world = {
    getCursorFrameMainWindow(a) { assert.equal(a, actor); return main; },
    loadOriginalCursorResource(a, id) {
      assert.equal(a, actor); events.push(["load", id]); return resource;
    },
    loadSystemCursorResource(a, id) {
      assert.equal(a, actor); events.push(["system", id]); return resource;
    },
    setCursorWindowClass(a, window, value) {
      assert.equal(a, actor); assert.equal(window, main);
      assert.equal(manager.field120, -1); assert.equal(main.field53c, null);
      events.push(["class", value]);
    },
    setCursorWindowHandle(a, window, value) {
      assert.equal(a, actor); assert.equal(window, main);
      assert.equal(main.field53c, value); assert.equal(manager.field120, -1);
      events.push(["cursor", value]);
    },
    refreshCursorScreenPosition(a, window) {
      assert.equal(a, actor); assert.equal(window, main);
      events.push(["refresh", manager.field120]);
    },
  };
  const apply = frame => createNativeCursorFrame(actor, world).applyPettingCursorFrame(manager, frame);
  return { actor, manager, main, events, resource, world, apply };
}

test("45f310 loads frame+1000, changes class, writes main handle, sets cursor, then caches frame", () => {
  const f = fixture();
  f.apply(385);
  assert.deepEqual(f.events, [["load", 1385], ["class", f.resource], ["cursor", f.resource]]);
  assert.equal(f.manager.field120, 385);
  f.apply(385);
  assert.equal(f.events.length, 3);
});

test("native visibility gates preserve the cursor instead of hiding it", () => {
  for (const [target, key, value] of [
    ["manager", "field4", 1], ["main", "flag28", 0], ["main", "flag29", 1],
    ["main", "flag2b", 1], ["manager", "field120", 0],
  ]) {
    const f = fixture();
    f[target][key] = value;
    f.apply(0);
    assert.deepEqual(f.events, [], key);
    assert.equal(f.main.field53c, null);
  }
  const f = fixture();
  f.manager.field4 = true;
  delete f.world.getCursorFrameMainWindow;
  f.apply(0); // Disable byte precedes even singleton access.
});

test("class update precedes inclusive-left/top, exclusive-right/bottom rectangle tests", () => {
  for (const [x, y, inside] of [
    [10, 20, true], [99, 199, true], [9, 20, false], [10, 19, false],
    [100, 20, false], [10, 200, false],
  ]) {
    const f = fixture();
    f.main.field2f8 = x;
    f.main.field2fc = y;
    f.apply(20);
    assert.equal(f.events.length, inside ? 3 : 2);
    assert.equal(f.manager.field120, inside ? 20 : -1);
    assert.equal(f.main.field53c, inside ? f.resource : null);
  }
});

test("the same live shell supplies canonical flags and signed scalar cursor coordinates", () => {
  const f = fixture();
  const native = createNativeCursorFrame(f.actor, f.world);
  f.main.flag28 = 0;
  native.applyPettingCursorFrame(f.manager, 0);
  assert.deepEqual(f.events, []);
  f.main.flag28 = 1;
  f.main.field2ac.left = -10;
  f.main.field2ac.top = -10;
  f.main.field2f8 = 0;
  f.main.field2fc = -1;
  native.applyPettingCursorFrame(f.manager, 0);
  assert.equal(f.manager.field120, 0);
  assert.equal(f.main.field53c, f.resource);
  const legacy = fixture();
  legacy.main.field2f8 = { x: 10, y: 20 };
  assert.throws(() => legacy.apply(0), /main.field2f8/);
});

test("mode 5 skips activation gates and refreshes pointer only after field120 write", () => {
  const f = fixture();
  Object.assign(f.main, { field274: 5, flag28: 0, flag29: 1 });
  f.apply(7);
  assert.deepEqual(f.events.at(-1), ["refresh", 7]);
  const outside = fixture();
  outside.main.field274 = 5;
  outside.main.field2f8 = 100;
  outside.apply(7);
  assert.equal(outside.events.length, 2);
});

test("all six jump-table system resources and MAKEINTRESOURCE truncation match native", () => {
  for (const [index, id] of [32512, 32514, 32644, 32645, 32642, 32643].entries()) {
    const f = fixture(); f.apply(index - 100);
    assert.deepEqual(f.events[0], ["system", id]);
  }
  const f = fixture(); f.apply(65536);
  assert.deepEqual(f.events[0], ["load", 1000]);
});

test("missing reached services/resources fail, and no applied frame is recorded prematurely", () => {
  for (const service of ["loadOriginalCursorResource", "setCursorWindowClass", "setCursorWindowHandle"]) {
    const f = fixture();
    delete f.world[service];
    assert.throws(() => f.apply(0), new RegExp(service));
    assert.equal(f.manager.field120, -1);
  }
  const f = fixture();
  f.world.loadOriginalCursorResource = () => null;
  assert.throws(() => f.apply(0), /loaded cursor resource/);
  assert.deepEqual(f.events, []);
  f.world.loadOriginalCursorResource = async () => f.resource;
  assert.throws(() => f.apply(0), /synchronous/);
});

test("browser adapter accepts only its decoded resources and rejects native-only services", () => {
  const image = { complete: true, naturalWidth: 32, naturalHeight: 32 };
  const resource = { groupId: 1000, hotspotX: 4, hotspotY: 3, image, url: "http://localhost/0.png" };
  const element = { style: { cursor: "" } }, main = { field540: 7 };
  const host = createBrowserCursorFrameHost({
    clientElement: window => window === main ? element : null, resources: new Map([[1000, resource]]), getMainWindow: () => main,
  });
  host.setCursorWindowClass(null, main, resource);
  assert.equal(element.style.cursor, 'url("http://localhost/0.png") 4 3, auto');
  assert.throws(() => host.setCursorWindowHandle(null, main, { ...resource }), /not decoded/);
  assert.throws(() => host.loadOriginalCursorResource(null, 1008), /Missing original cursor group/);
  assert.throws(() => host.loadSystemCursorResource(null, 32644), /Unsupported Win32/);
  // IDC_WAIT (the clothes closet's LoadClotData, JumpCutToCursor(-99)) is the browser wait cursor.
  const wait=host.loadSystemCursorResource(null,32514);host.setCursorWindowClass(null,main,wait);assert.equal(element.style.cursor,'wait');
  const arrow=host.loadSystemCursorResource(null,32512);host.setCursorWindowClass(null,main,arrow);assert.equal(element.style.cursor,'default');
  assert.throws(()=>host.setCursorWindowHandle(null,main,{...arrow}),/not decoded/);
  assert.throws(() => host.refreshCursorScreenPosition(), /cannot warp/);
});

// 45f310 SetClassLong(GCL_HCURSOR) on the main window (Shell +540) and its
// SetCursor: the class cursor DefWindowProc shows over the client area, so the
// CSS cursor belongs to that window's client element, not the page container.
test("browser adapter puts the class cursor on the main window client element only", () => {
  const image = { complete: true, naturalWidth: 32, naturalHeight: 32 };
  const hand = { groupId: 1000, hotspotX: 12, hotspotY: 12, image, url: "blob:hand" };
  const client = { style: { cursor: "" } }, container = { style: { cursor: "default" } };
  const main = { field540: 7 }, asked = [];
  const host = createBrowserCursorFrameHost({
    clientElement: window => { asked.push(window.field540); return client; },
    resources: new Map([[1000, hand]]), getMainWindow: () => main,
  });
  host.setCursorWindowClass(null, main, hand);
  assert.equal(client.style.cursor, 'url("blob:hand") 12 12, auto');
  client.style.cursor = "";
  host.setCursorWindowHandle(null, main, hand);
  assert.equal(client.style.cursor, 'url("blob:hand") 12 12, auto');
  assert.equal(container.style.cursor, "default");
  assert.deepEqual(asked, [7, 7]);
  const missing = createBrowserCursorFrameHost({ clientElement: () => null, resources: new Map([[1000, hand]]), getMainWindow: () => main });
  // Close: the destroyed main window has no client element; delivery is dropped, not an error.
  missing.setCursorWindowClass(null, main, hand);
  missing.setCursorWindowHandle(null, main, missing.loadSystemCursorResource(null, 32512));
  assert.throws(() => missing.setCursorWindowClass(null, main, { ...hand }), /not decoded/);
  assert.throws(() => createBrowserCursorFrameHost({ element: client, resources: new Map(), getMainWindow: () => main }), /client-element reader/);
});

test("resource loader fails explicit HTTP and provenance errors", async () => {
  await assert.rejects(loadOriginalCursorFrames({
    fetchImpl: async () => ({ ok: false, status: 503 }),
  }), /HTTP 503/);
  await assert.rejects(loadOriginalCursorFrames({
    fetchImpl: async () => ({ ok: true, json: async () => ({ frames: [] }) }),
  }), /manifest\/source/);
});

function cursorAssets(ImageClass, options={}) {
  const manifest = {
    format: "petz-native-cursor-v1",
    sourceSha256: "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab",
    frames: Array.from({length:98}, (_, frame) => ({
      frame, groupId:1000+frame, width:32, height:32, hotspotX:7, hotspotY:11, inversionPixels:0
    }))
  };
  return loadOriginalCursorFrames({ImageClass, fetchImpl:async()=>({ok:true,json:async()=>manifest}), ...options});
}

test("touch-only iPhone startup retains native cursor handles without requesting any cursor pictures", async () => {
  let requests=0;
  const view={matchMedia:query=>({matches:query==="(any-pointer: coarse)"})};
  const resources=await cursorAssets(undefined,{view,imageUrl:()=>{requests++;return "/unused";}});
  assert.equal(requests,0);assert.equal(resources.size,98);
  const client={style:{cursor:""}},main={};
  const host=createBrowserCursorFrameHost({resources,clientElement:()=>client,getMainWindow:()=>main});
  const hand=host.loadOriginalCursorResource(null,1000);
  host.setCursorWindowClass(null,main,hand);
  assert.equal(client.style.cursor,"default");assert.equal(hand.groupId,1000);
});

test("a rejected first cursor PNG falls back while later frames retain their original hotspots",async()=>{
  class BrowserImage {
    onload=null;onerror=null;complete=false;naturalWidth=0;naturalHeight=0;
    set src(url){this.url=url;queueMicrotask(()=>{
      this.complete=true;
      if(url.endsWith("/0")){this.onerror?.();return;}
      this.naturalWidth=this.naturalHeight=32;this.onload?.();
    });}
    get src(){return this.url;}
    decode(){return Promise.reject(new Error("Image decode unavailable"));}
  }
  const view={matchMedia:()=>({matches:true})}; // touch plus a mouse
  const resources=await cursorAssets(BrowserImage,{view});
  const element={style:{cursor:""}},main={};
  const host=createBrowserCursorFrameHost({resources,clientElement:()=>element,getMainWindow:()=>main});
  host.setCursorWindowClass(null,main,resources.get(1000));assert.equal(element.style.cursor,"default");
  host.setCursorWindowClass(null,main,resources.get(1001));assert.match(element.style.cursor,/\/1"\) 7 11, auto$/);
});

test("a silent image loader has one deadline and releases its listeners",async()=>{
  const pending=[];
  class SilentImage {
    onload=null;onerror=null;complete=false;naturalWidth=0;naturalHeight=0;
    constructor(){pending.push(this);}
  }
  const resources=await cursorAssets(SilentImage,{timeoutMs:10});
  assert.equal(resources.size,98);
  assert.ok(pending.length>0&&pending.length<98);
  assert.ok(pending.every(image=>image.onload===null&&image.onerror===null));
  assert.ok([...resources.values()].every(resource=>resource.image===null));
});

test("a client that ignores CSS cursor URLs clears the previous hand and accepts the next supported frame",()=>{
  let value="",ignore=false;
  const style={get cursor(){return value;},set cursor(next){if(!ignore||!next.startsWith("url("))value=next;}};
  const image={complete:true,naturalWidth:32,naturalHeight:32};
  const first={groupId:1000,image,url:"blob:first",hotspotX:3,hotspotY:4};
  const second={...first,groupId:1001,url:"blob:second"};
  const main={},resources=new Map([[1000,first],[1001,second]]);
  const host=createBrowserCursorFrameHost({clientElement:()=>({style}),resources,getMainWindow:()=>main});
  host.setCursorWindowClass(null,main,first);assert.match(value,/blob:first/);
  ignore=true;host.setCursorWindowClass(null,main,second);assert.equal(value,"default");
  ignore=false;host.setCursorWindowClass(null,main,second);assert.match(value,/blob:second/);
});
