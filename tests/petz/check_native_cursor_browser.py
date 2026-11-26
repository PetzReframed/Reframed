"""Isolated cursor checks for desktop Edge and touch-only phone profiles."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

from server.petz.assets import AssetStore
from server.petz.cursor import CURSOR_FRAME_IDS, ORIGINAL_SHA256, CursorAssets
from server.petz.import_assets import load_project_assets

ROOT = Path(__file__).parents[2]
ORIGIN = "http://127.0.0.1:49317"
# Use the game's mobile viewport so WebKit hit-tests in device-width CSS pixels.
CURSOR_PAGE = """<!doctype html>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>summary { width: 9rem; padding: 1rem; }</style>
<main><details><summary>Touch test</summary>Opened</details></main>"""


def check_phone(engine, *, packet_cache=False):
    manifest = {
        "format": "petz-native-cursor-v1", "sourceSha256": ORIGINAL_SHA256,
        "frames": [{"frame": frame, "groupId": 1000 + frame, "width": 32, "height": 32,
                    "hotspotX": 7, "hotspotY": 11, "inversionPixels": 0} for frame in CURSOR_FRAME_IDS],
    }
    with sync_playwright() as playwright:
        browser = (playwright.webkit.launch(timeout=10000) if engine == "webkit"
                   else playwright.chromium.launch(channel="msedge", timeout=10000))
        try:
            phone = {k: v for k, v in playwright.devices["iPhone 13"].items() if k != "default_browser_type"}
            profiles = [("iPhone 13", phone)]
            if engine == "webkit":
                profiles.append(("desktop", {}))
            for name, options in profiles:
                context = browser.new_context(**options)
                try:
                    page = check_cursor_profile(context, name, manifest)
                    if packet_cache and name == "iPhone 13":
                        from tests.petz.browser_packet_cache_probe import check_packet_cache
                        check_packet_cache(page, ORIGIN)
                finally:
                    context.close()
                print(f"PASS {name} cursor delivery ({engine})")
        finally:
            browser.close()


def check_phone_tap(page):
    summary = page.locator("summary")
    hit = summary.evaluate("""element => {
      const r = element.getBoundingClientRect();
      const target = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return {width: innerWidth, scale: visualViewport.scale, target: target?.tagName};
    }""")
    assert hit == {"width": page.viewport_size["width"], "scale": 1, "target": "SUMMARY"}, hit
    summary.tap(timeout=5000)
    page.locator("details[open]").wait_for(state="visible", timeout=5000)


def check_cursor_profile(context, name, manifest):
    page = context.new_page()
    page.route(f"{ORIGIN}/**", lambda route: route.fulfill(
        content_type="text/javascript", path=ROOT / "web" / "petz" / "native-cursor-frame.js")
        if urlsplit(route.request.url).path == "/petz/native-cursor-frame.js" else
        route.fulfill(content_type="text/html", body=CURSOR_PAGE))
    page.goto(ORIGIN, timeout=10000)
    result = page.evaluate("""async ({manifest, desktop}) => {
              const {loadOriginalCursorFrames,createBrowserCursorFrameHost,createNativeCursorFrame} =
                await import('/petz/native-cursor-frame.js');
              const fine = matchMedia('(any-pointer: fine)').matches;
              const coarse = matchMedia('(any-pointer: coarse)').matches;
              let sample = null;
              if (desktop) {
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = 32;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#2468ac';
                ctx.fillRect(7,11,1,1);
                sample = URL.createObjectURL(await new Promise(resolve => canvas.toBlob(resolve,'image/png')));
              }
              let requested = 0;
              const resources = await loadOriginalCursorFrames({view:document.defaultView,
                fetchImpl:async()=>({ok:true,json:async()=>manifest}),
                imageUrl:()=>{requested++;return sample;}});
              const element = document.querySelector("main");
              const main = {field274:0,flag28:1,flag29:0,flag2b:0,
                field2ac:{left:0,top:0,right:32,bottom:32},field2f8:1,field2fc:1};
              const manager = {field4:0,field120:-1};
              const host = createBrowserCursorFrameHost({resources,clientElement:()=>element,getMainWindow:()=>main});
              const native = createNativeCursorFrame({},host);
              for (const {frame} of manifest.frames) native.applyPettingCursorFrame(manager,frame);
              const cursor = getComputedStyle(element).cursor;
              let pixel = null, size = null;
              if (main.field53c.image) {
                const image = main.field53c.image;
                size = [image.naturalWidth,image.naturalHeight];
                const ctx = document.createElement('canvas').getContext('2d');
                ctx.drawImage(image,0,0);
                pixel = Array.from(ctx.getImageData(7,11,1,1).data);
              }
              if (sample) URL.revokeObjectURL(sample);
              return {requested,count:resources.size,frame:manager.field120,group:main.field53c.groupId,
                fine,coarse,cursor,sample,size,pixel};
            }""", {"manifest": manifest, "desktop": name == "desktop"})
    last = CURSOR_FRAME_IDS[-1]
    assert (result["count"], result["frame"], result["group"]) == (len(CURSOR_FRAME_IDS), last, 1000 + last), result
    if name == "desktop":
        assert result["fine"] and result["requested"] == len(CURSOR_FRAME_IDS), result
        assert result["size"] == [32, 32] and result["pixel"] == [36, 104, 172, 255], result
        assert result["sample"] in result["cursor"] and result["cursor"].endswith(" 7 11, auto"), result
    else:
        assert result["coarse"] and not result["fine"] and result["requested"] == 0, result
        assert result["cursor"] == "default" and result["pixel"] is None, result
        from tests.petz.check_browser_mobile_webkit import phone_input_profile
        phone_input_profile(page)
        check_phone_tap(page)
    return page


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--game-dir", type=Path)
    source.add_argument("--assets-dir", type=Path)
    source.add_argument("--iphone", choices=("webkit", "edge"), help="Check touch-only startup on an isolated page")
    parser.add_argument("--base-url", help="Use the real local server instead of isolated response fixtures")
    parser.add_argument("--packet-cache", action="store_true", help="Check cold/warm packet storage on the same WebKit phone page")
    args = parser.parse_args()
    if args.packet_cache and args.iphone != "webkit":
        parser.error("--packet-cache requires --iphone webkit")
    if args.iphone:
        return check_phone(args.iphone, packet_cache=args.packet_cache)
    origin = args.base_url.rstrip("/") if args.base_url else ORIGIN
    assets = CursorAssets(load_project_assets(args.assets_dir) if args.assets_dir else AssetStore(args.game_dir))
    manifest = assets.manifest()
    requests = []

    def route_request(route):
        path = route.request.url.removeprefix(origin).split("?", 1)[0]
        requests.append(path)
        if path == "/":
            route.fulfill(content_type="text/html", body='<canvas id="world" width="320" height="200"></canvas>')
        elif path.count("/") == 1 and path.endswith(".js") and (ROOT / "web" / path[1:]).is_file():
            route.fulfill(content_type="text/javascript", body=(ROOT / "web" / path[1:]).read_text("utf-8"))
        elif path == "/api/ui/cursor":
            route.fulfill(content_type="application/json", body=json.dumps(manifest))
        elif path.startswith("/api/ui/cursor/"):
            route.fulfill(content_type="image/png", body=assets.image(int(path.rsplit("/", 1)[1])))
        else:
            route.fulfill(status=404, body="No test resource")

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        context = browser.new_context(viewport={"width": 640, "height": 480}, device_scale_factor=1)
        try:
            page = context.new_page()
            if args.base_url:
                page.on("request", lambda request: requests.append(urlsplit(request.url).path))
            else:
                page.route(f"{origin}/**", route_request)
            response = page.goto(origin + '/petz/' if args.base_url else origin)
            assert response.status == 200
            result = page.evaluate("""async () => {
              const api = await import('/petz/native-cursor-frame.js');
              const resources = await api.loadOriginalCursorFrames();
              const element = document.querySelector('#world');
              const main = {field274:0,flag28:1,flag29:0,flag2b:0,
                field2ac:{left:0,top:0,right:320,bottom:200},field2f8:10,field2fc:10,field53c:null};
              const manager = {field4:0,field120:-1};
              const host = api.createBrowserCursorFrameHost({clientElement:()=>element,resources,getMainWindow:()=>main});
              const native = api.createNativeCursorFrame({},host);
              const applied = [], pixels = [];
              const scratch = document.createElement('canvas'); scratch.width=32; scratch.height=32;
              const ctx=scratch.getContext('2d',{willReadFrequently:true});
              for (const resource of resources.values()) {
                native.applyPettingCursorFrame(manager,resource.frame);
                applied.push({frame:manager.field120,groupId:main.field53c.groupId,
                  cursor:getComputedStyle(element).cursor,hotspot:[resource.hotspotX,resource.hotspotY]});
                ctx.clearRect(0,0,32,32); ctx.drawImage(resource.image,0,0);
                const hash=await crypto.subtle.digest('SHA-256',ctx.getImageData(0,0,32,32).data);
                pixels.push({frame:resource.frame,sha256:[...new Uint8Array(hash)]
                  .map(v=>v.toString(16).padStart(2,'0')).join('')});
              }
              native.applyPettingCursorFrame(manager,0);
              const initial=element.style.cursor;
              main.flag28=0; native.applyPettingCursorFrame(manager,20);
              const inactive=element.style.cursor===initial && manager.field120===0;
              main.flag28=1; main.field2f8=320;
              native.applyPettingCursorFrame(manager,20);
              const outside=manager.field120===0 && main.field53c.groupId===1000 &&
                element.style.cursor.includes('/api/ui/cursor/20');
              main.field2f8=10; native.applyPettingCursorFrame(manager,20);
              const inside=manager.field120===20 && main.field53c.groupId===1020;
              const failures={};
              for(const frame of [8,-98]) {
                try {native.applyPettingCursorFrame(manager,frame);}
                catch(error) {failures[frame]=error.message;}
              }
              native.applyPettingCursorFrame(manager,-100);
              const systemArrow=manager.field120===-100 && getComputedStyle(element).cursor==='default' && main.field53c.systemId===32512;
              main.field274=5;
              try {native.applyPettingCursorFrame(manager,0);}
              catch(error) {failures.mode5=error.message;}
              const mode5Applied=manager.field120;
              const {createNativeWorldUpdate,NATIVE_WORLD_SCENE_VTABLE}=await import('/petz/native-world-update.js');
              const {NATIVE_REFERENCE_LINK_VTABLE}=await import('/petz/native-reference-link.js');
              const reference=(target=null)=>{
                const value={field0:NATIVE_REFERENCE_LINK_VTABLE,fieldc:target};
                value.field4=value; value.field8=value; return value;
              };
              Object.assign(main,{flag28:1,flag29:0,flag2b:0,flag1d:0,flag2c4:0,
                flag2da:0,flag2d0:0,field274:1,field348:0,field34a:0,
                field368:0,field370:100,field2f8:10,field2fc:10});
              const cursor={}, timeline=[];
              const active={field4:0,field120:-1,field11c:-1,field12c:0,
                field130:-1,field134:1,field138:0,
                field124:{words:[40,41],field90:2,field98:0}};
              const scene={field0:NATIVE_WORLD_SCENE_VTABLE,flag8:1,field10c:3,field110:[],field114:0};
              const sceneManager={field4:reference(scene),field14:reference(),field24:reference(),field58:[]};
              // These record the out-of-scope scene services; cursor delivery is the actual browser host.
              const world={...host,global66a810:sceneManager,global66a678:0,
                global66a098:reference(),global66a088:reference(),
                getCursorSprite:()=>cursor,getPettingCursorManager:()=>active,
                updateWorldCursorPosition:(_cursor,out,x,y)=>{out.x=x;out.y=y;timeline.push('position');},
                collectWorldSpriteOrdinals:()=>timeline.push(['ordinals',main.field368,active.field120]),
                updateWorldSceneCollisions:()=>timeline.push('collisions'),
                collectWorldFrameOutput:()=>timeline.push('collect'),
                publishWorldFrameOutput:()=>timeline.push('publish'),
                resolveWorldSceneChanges:()=>timeline.push('resolve')};
              const runtime=createNativeWorldUpdate(main,world);
              runtime.update();
              const firstFrame=active.field120;
              main.flag29=1;runtime.update();
              const paused=main.field368===1 && active.field120===40;
              main.flag29=0;main.flag2c4=1;runtime.update();
              const scheduled={firstFrame,paused,ticks:main.field368,afterReset:active.field120,
                empty:active.field124.field90===0,resetFlag:main.flag2c4,timeline,
                originalImage:element.style.cursor.includes('/api/ui/cursor/0')};
              return {applied,pixels,inactive,outside,inside,systemArrow,failures,mode5Applied,scheduled};
            }""")
            assert len(result["applied"]) == 98
            for actual, expected in zip(result["applied"], manifest["frames"]):
                assert actual["frame"] == expected["frame"] and actual["groupId"] == expected["groupId"]
                assert actual["hotspot"] == [expected["hotspotX"], expected["hotspotY"]]
                assert f'/api/ui/cursor/{expected["frame"]}"' in actual["cursor"]
                assert actual["cursor"].endswith(f'{expected["hotspotX"]} {expected["hotspotY"]}, auto')
            for actual in result["pixels"]:
                frame = assets._frame(actual["frame"])
                rgba = b"".join(b"\0\0\0\0" if v is None else b"\xff" * 4 if v else b"\0\0\0\xff"
                                for v in frame["indices"])
                assert actual["sha256"] == sha256(rgba).hexdigest()
            assert result["inactive"] and result["outside"] and result["inside"] and result["systemArrow"]
            assert "Missing original cursor group 1008" in result["failures"]["8"]
            assert "Unsupported Win32 system cursor" in result["failures"]["-98"]
            assert "cannot warp" in result["failures"]["mode5"] and result["mode5Applied"] == 0
            scheduled = result["scheduled"]
            assert scheduled["firstFrame"] == 40 and scheduled["paused"]
            assert scheduled["ticks"] == 2 and scheduled["afterReset"] == 0
            assert scheduled["empty"] and scheduled["resetFlag"] == 0 and scheduled["originalImage"]
            assert [event for event in scheduled["timeline"] if isinstance(event, list)] == [
                ["ordinals", 1, 40], ["ordinals", 2, 41]]
            assert {f"/api/ui/cursor/{frame}" for frame in CURSOR_FRAME_IDS} <= set(requests)
            page.route(f"{origin}/api/ui/cursor/0?retry", lambda route: route.fulfill(status=404, body="missing"))
            fallback = page.evaluate("""async () => {
              const {loadOriginalCursorFrames,createBrowserCursorFrameHost}=await import('/petz/native-cursor-frame.js');
              const resources=await loadOriginalCursorFrames({imageUrl:f=>`/api/ui/cursor/${f}?retry`});
              const element=document.querySelector('#world'),main={};
              const host=createBrowserCursorFrameHost({resources,clientElement:()=>element,getMainWindow:()=>main});
              host.setCursorWindowClass(null,main,host.loadOriginalCursorResource(null,1000));
              return [resources.size,resources.get(1000).image===null,element.style.cursor];
            }""")
            assert fallback == [98, True, "default"]
            print("PASS 98 original Edge cursor images/hotspots/pixel hashes; native world tick/pause/reset delivery; explicit platform/resource failures")
        finally:
            context.close()
            browser.close()


if __name__ == "__main__":
    main()
