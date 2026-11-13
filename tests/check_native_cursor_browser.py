"""Isolated Edge verification using installed resources; no user tab or original code execution."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
if not __package__: import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/browser_launch_guard.py)

from petz.assets import AssetStore
from petz.cursor import CURSOR_FRAME_IDS, CursorAssets
from petz.import_assets import load_project_assets

ROOT = Path(__file__).parents[1]
ORIGIN = "http://127.0.0.1:49317"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--game-dir", type=Path)
    source.add_argument("--assets-dir", type=Path)
    parser.add_argument("--base-url", help="Use the real local server instead of isolated response fixtures")
    args = parser.parse_args()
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
            response = page.goto(origin)
            assert response.status == 200
            result = page.evaluate("""async () => {
              const api = await import('/native-cursor-frame.js');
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
              const {createNativeWorldUpdate,NATIVE_WORLD_SCENE_VTABLE}=await import('/native-world-update.js');
              const {NATIVE_REFERENCE_LINK_VTABLE}=await import('/native-reference-link.js');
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
            failure = page.evaluate("""async () => {
              const {loadOriginalCursorFrames}=await import('/native-cursor-frame.js');
              try {await loadOriginalCursorFrames({imageUrl:f=>`/api/ui/cursor/${f}?retry`});}
              catch(error) {return error.message;}
            }""")
            # Use a distinct path to bypass the decoded-image cache.
            assert failure and "could not be decoded" in failure
            print("PASS 98 original Edge cursor images/hotspots/pixel hashes; native world tick/pause/reset delivery; explicit platform/resource failures")
        finally:
            context.close()
            browser.close()


if __name__ == "__main__":
    main()
