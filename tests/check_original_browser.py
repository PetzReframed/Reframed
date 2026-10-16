"""Opt-in Edge regressions against the local server and private demo copies."""

import hashlib
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

ROOT = "http://127.0.0.1:8000"
KEY = "petz-online.original-copy.v1"
SAMPLES = Path(__file__).resolve().parents[1] / "local" / "pet-samples"

for name, expected in {
    "Chip.pet": "1f9a310921376c8a1a8af9a3ae7854ef5c0eb2939eef74b7ba37a466cc659c7c",
    "Jester.pet": "e63e34851314ba94440cc7deadc978d2791e41d37643e409f6824c25eb4a31fc",
}.items():
    actual = hashlib.sha256((SAMPLES / name).read_bytes()).hexdigest()
    if actual != expected:
        raise ValueError(f"{name} differs from the demo snapshot required by this test")


def saved(page):
    return page.evaluate("(key) => JSON.parse(localStorage.getItem(key))", KEY)

def native_action(page, action, snapshot):
    page.locator("#original-action").fill(str(action))
    page.locator("#original-action-run").click()
    expect(page.locator("#original-action-stop")).to_be_enabled(timeout=20000)
    expect(page.locator("#original-action-status")).to_contain_text(f"Action {action}:")
    first = page.locator("#world").screenshot()
    page.wait_for_timeout(150)
    assert page.locator("#world").screenshot() != first, "Native action did not animate"
    expect(page.locator("#original-action-status")).to_have_text(f"Completed original action {action}.", timeout=20000)
    expect(page.locator("#original-action-stop")).to_be_disabled()
    assert saved(page)["original"] == snapshot, "Native action changed original save snapshots"


with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    context = browser.new_context(viewport={"width": 1280, "height": 1000})
    context.add_init_script("""
        if (location.pathname === '/original') {
          globalThis.prototypeAccesses = [];
          for (const method of ['getItem', 'setItem', 'removeItem']) {
            const original = Storage.prototype[method];
            Storage.prototype[method] = function(key, ...args) {
              if (key === 'petz-online.prototype.v1') {
                prototypeAccesses.push(method);
                throw Error('Prototype storage is out of scope');
              }
              return original.call(this, key, ...args);
            };
          }
        }
    """)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    dialogs = {"accept": True, "count": 0}

    def dialog_handler(dialog):
        dialogs["count"] += 1
        if dialogs["accept"]:
            dialog.accept()
        else:
            dialog.dismiss()

    page.on("dialog", dialog_handler)
    page.goto(ROOT + "/original")
    expect(page.locator("#original-sample-load")).to_be_enabled(timeout=20000)
    expect(page.locator("#feed")).to_be_disabled()
    page.locator("#original-sample").select_option("jester")
    page.locator("#original-sample-load").click()
    expect(page.locator("#pet-name")).to_have_text("Jester", timeout=20000)
    expect(page.locator("#feed")).to_be_enabled()
    initial = saved(page)
    surface_checks = page.evaluate("""async () => {
      const {loadIndividualModel,individualRenderer}=await import('/individual-model.js');
      const {BaseTexturePreview,prepareBodyModel,bodyTextureRequests}=await import('/texture-body.js');
      const pet=JSON.parse(localStorage.getItem('petz-online.original-copy.v1'));
      const {base,pixels}=await loadIndividualModel(pet.breedId,pet.original.adult,pet.original.juvenile,1);
      const before=JSON.stringify(base),age=pet.original.brainValues[8],fatness=pet.original.brainValues[2];
      const renderer=individualRenderer(base,pixels,age,fatness);
      if(!renderer.fur || !renderer.lineFur || !renderer.paintballs) throw Error('Playable renderer lacks native surfaces/paint');
      for(const key of bodyTextureRequests(renderer.model,{lineCoats:true,paintballs:true}).keys()) {
        if(!pixels.has(key)) throw Error(`Missing individual line/body/paint coat ${key}`);
      }
      const model=prepareBodyModel(base,{attachments:true,projections:true,moves:true,head:true,extensions:true,
        legs:true,ears:true,feet:true,sizes:true,scales:true,ageAnatomy:true,age,fatness});
      const legacy=new BaseTexturePreview(model,pixels);
      const reference=new BaseTexturePreview(model,pixels,{fur:renderer.fur,lineFur:renderer.lineFur,paintballs:true});
      const unpainted=new BaseTexturePreview(model,pixels,{fur:renderer.fur,lineFur:renderer.lineFur});
      const rebuilt=individualRenderer(base,pixels,age,fatness);
      if(rebuilt.fur!==renderer.fur || rebuilt.lineFur!==renderer.lineFur) throw Error('Rebuilding regenerated fur lookups');
      const ctx=new OffscreenCanvas(480,400).getContext('2d');
      const read=()=>ctx.getImageData(0,0,480,400).data;
      let changed=0,checks=0,painted=0,paintChanges=0;
      for(const frame of [0,Math.min(3,model.frames.length-1),model.frames.length-1]) {
        for(const angle of [0,35]) {
          renderer.draw(ctx,frame,true,{angle});const actual=read();
          painted+=renderer.paintballStats.pixels;
          if(!renderer.surfaces.size || !renderer.lineSurfaces.size) throw Error('Native surfaces were not built');
          reference.draw(ctx,frame,true,{angle});
          if(read().some((v,i)=>v!==actual[i])) throw Error('Playable pixels differ from shared native renderer');
          legacy.draw(ctx,frame,true,{angle});
          if(read().some((v,i)=>v!==actual[i])) changed++;
          unpainted.draw(ctx,frame,true,{angle});
          if(read().some((v,i)=>v!==actual[i])) paintChanges++;
          renderer.draw(ctx,frame,false,{angle});renderer.draw(ctx,frame,true,{angle});
          if(read().some((v,i)=>v!==actual[i])) throw Error('Texture toggle lost native replay');
          rebuilt.draw(ctx,frame,true,{angle});
          if(read().some((v,i)=>v!==actual[i])) throw Error('Rebuild changed native fur pixels');
          checks++;
        }
      }
      const frameIds=base.frames.map((_,i)=>i);
      const trace={frameIds,motionFrames:base.frames.map((_,i)=>({yaw:i%2?64:-32,step:0})),
        frameGlueBalls:base.frames.map(()=>null)};
      const turning=individualRenderer({...base,frameIds},pixels,age,fatness,trace);
      for(const frame of [0,Math.min(3,model.frames.length-1),model.frames.length-1]) {
        for(const angle of [0,35]) {
          turning.draw(ctx,frame,true,{angle});const actual=read();
          turning.draw(ctx,frame,false,{angle:180});turning.draw(ctx,frame,true,{angle});
          if(read().some((v,i)=>v!==actual[i])) throw Error('Actor-turn paint replay changed pixels');
        }
      }
      if(!changed || JSON.stringify(base)!==before) throw Error('Surface integration had no effect or mutated saved geometry');
      if(!painted || !paintChanges) throw Error('Paintballs were enabled but did not affect playable pixels');
      return {checks,changed,painted,paintChanges};
    }""")
    assert surface_checks["checks"] == 6 and surface_checks["changed"] == 6, surface_checks
    print(f"PASS playable native surfaces/paint, camera/toggle/rebuild and actor-turn replay: {surface_checks}")
    assert initial["energy"] == 62 and initial["fullness"] == 13
    assert initial["original"]["brainValues"] == [62, 13, 50, 0, 0, 0, 10, 0, 12]
    assert not dialogs["count"]
    native_action(page, 1244, initial["original"])
    page.locator("#original-action-run").click()
    expect(page.locator("#original-action-stop")).to_be_enabled(timeout=20000)
    page.locator("#original-action").fill("99999999")
    page.locator("#original-action-run").click()
    expect(page.locator("#error")).to_be_visible()
    expect(page.locator("#original-action-run")).to_be_enabled()
    expect(page.locator("#original-action-stop")).to_be_enabled()
    page.locator("#original-action-stop").click()
    expect(page.locator("#original-action-status")).to_contain_text("prototype animation restored")
    page.locator("#original-action").fill("1244")
    page.locator("#original-action-run").click()
    expect(page.locator("#original-action-stop")).to_be_enabled(timeout=20000)
    page.locator("#feed").click()
    expect(page.locator("#original-action-stop")).to_be_disabled()
    assert saved(page)["fullness"] > 34
    print("PASS native cat action pixels, completion, failed-action rollback, stop and feeding interruption")
    page.locator("#pet").click()
    assert saved(page)["happiness"] > 96
    page.locator("#world").press("ArrowRight")
    page.wait_for_timeout(900)
    page.locator("#pet").click()
    assert saved(page)["x"] > initial["x"] + 50
    page.locator("#call").click()
    page.wait_for_timeout(900)
    page.locator("#pet").click()
    assert abs(saved(page)["x"] - 512) < 2
    page.locator("#play").click()
    expect(page.locator("#message")).to_have_text("Jester caught the ball!", timeout=15000)
    assert saved(page)["original"] == initial["original"]
    print("PASS real Jester import, native snapshots, feed/pet/movement/call/ball, snapshot immutability")

    frame_requests = []

    def record_frames(request):
        if "/api/individual-preview/" in request.url:
            payload = request.post_data_json
            if "frameIds" in payload:
                frame_requests.append(payload["frameIds"])

    page.on("request", record_frames)
    expect(page.locator("#original-start-state")).to_be_disabled()
    page.locator("#original-transitions").check()
    page.locator("#original-start-state").fill("130")
    native_action(page, 10, initial["original"])
    expect(page.locator("#original-state-status")).to_contain_text("state 130 -> 130; 1 automatic transition actions")
    assert frame_requests[-1] == list(range(2829, 2838)) + list(range(15258, 15266))
    assert not any(key in saved(page) for key in ("scriptState", "initialState", "finalState"))
    retained_status = page.locator("#original-state-status").inner_text()
    retained_count = len(frame_requests)
    page.locator("#original-start-state").fill("227")
    page.locator("#original-action-run").click()
    expect(page.locator("#error")).to_contain_text("Invalid state 227")
    assert len(frame_requests) == retained_count
    assert page.locator("#original-state-status").inner_text() == retained_status
    page.locator("#original-start-state").fill("130")

    def missing_transition(route):
        route.fulfill(status=422, content_type="application/json", body='{"error":"Injected transition unavailable"}')

    page.route("**/api/scripts/*?*action=525&script=0", missing_transition)
    page.locator("#original-action-run").click()
    expect(page.locator("#error")).to_contain_text("Injected transition unavailable")
    assert len(frame_requests) == retained_count
    assert saved(page)["original"] == initial["original"]
    page.unroute("**/api/scripts/*?*action=525&script=0", missing_transition)
    page.locator("#original-start-state").fill("")
    native_action(page, 10, initial["original"])
    expect(page.locator("#original-state-status")).to_contain_text("state 79 -> 130; 0 automatic transition actions")
    assert frame_requests[-1] == list(range(15258, 15266))
    page.locator("#original-transitions").uncheck()
    native_action(page, 10, initial["original"])
    expect(page.locator("#original-state-status")).to_have_text("State transitions disabled for the last trace.")
    assert frame_requests[-1] == list(range(15258, 15266))
    print("PASS native CAT 525 transition ordering on individual geometry, state validation, rollback and default-state bypass")

    page.locator("#scene").select_option(label="Kitchen")
    expect(page.locator("#room-name")).to_have_text("Kitchen", timeout=15000)
    page.locator("summary").click()
    page.locator("#animation").fill("2")
    page.locator("#preview-animation").click()
    expect(page.locator("#message")).to_contain_text("Previewing original animation 2", timeout=15000)
    expect(page.locator("#error")).to_be_hidden()
    before_reload = saved(page)
    page.reload()
    expect(page.locator("#pet-name")).to_have_text("Jester", timeout=15000)
    expect(page.locator("#feed")).to_be_enabled()
    assert saved(page)["sceneId"] == before_reload["sceneId"]
    assert saved(page)["original"] == initial["original"]
    assert not page.evaluate("() => prototypeAccesses")
    print("PASS animation/scene switching and reload restoration without prototype-key access")

    dialogs["accept"] = False
    page.locator("#original-sample").select_option("chip")
    page.locator("#original-sample-load").click()
    assert dialogs["count"] == 1 and saved(page)["name"] == "Jester"
    dialogs["accept"] = True
    page.locator("#original-sample-load").click()
    expect(page.locator("#pet-name")).to_have_text("Chip", timeout=15000)
    chip = saved(page)
    assert chip["original"]["brainValues"] == [99, 49, 50, 0, 0, 0, 3, 0, 12]
    chip_paint = page.evaluate("""async () => {
      const {loadIndividualModel,individualRenderer}=await import('/individual-model.js');
      const {BaseTexturePreview}=await import('/texture-body.js');
      const pet=JSON.parse(localStorage.getItem('petz-online.original-copy.v1'));
      const {base,pixels}=await loadIndividualModel(pet.breedId,pet.original.adult,pet.original.juvenile,1);
      const renderer=individualRenderer(base,pixels,pet.original.brainValues[8],pet.original.brainValues[2]);
      const unpainted=new BaseTexturePreview(renderer.model,pixels,{fur:renderer.fur,lineFur:renderer.lineFur});
      const ctx=new OffscreenCanvas(480,400).getContext('2d');
      let painted=0;
      for(let frame=0;frame<base.frames.length;frame++) for(const angle of [0,35,-90]) {
        renderer.draw(ctx,frame,true,{angle});painted+=renderer.paintballStats.pixels;
        const actual=ctx.getImageData(0,0,480,400).data;
        unpainted.draw(ctx,frame,true,{angle});
        if(ctx.getImageData(0,0,480,400).data.some((v,i)=>v!==actual[i])) throw Error('Culled Chip markings changed pixels');
      }
      return {definitions:renderer.paintballs.rows.length,painted};
    }""")
    assert chip_paint == {"definitions": 16, "painted": 0}, chip_paint
    print(f"PASS Chip saved paintball definitions retain native back-facing/tiny-mark culling: {chip_paint}")
    native_action(page, 205, chip["original"])
    page.locator("#original-transitions").check()
    expect(page.locator("#original-start-state")).to_have_value("")
    native_action(page, 133, chip["original"])
    expect(page.locator("#original-state-status")).to_contain_text("state 28 -> 59; 0 automatic transition actions")
    page.locator("#original-transitions").uncheck()
    print("PASS native dog action pixels and automatic prototype restoration")
    page.locator("#original-file").set_input_files(
        {"name": "broken.pet", "mimeType": "application/octet-stream", "buffer": b"broken"}
    )
    page.locator("#original-import-submit").click()
    expect(page.locator("#error")).to_contain_text("Original copy was not replaced")
    assert saved(page)["original"] == chip["original"]
    expect(page.locator("#feed")).to_be_enabled()
    print("PASS replacement confirmation/cancel, real Chip import, invalid-file rollback")

    def unavailable(route):
        route.fulfill(status=422, content_type="application/json", body='{"error":"Injected renderer failure"}')

    page.route("**/api/individual-preview/*", unavailable)
    page.locator("#original-sample").select_option("jester")
    page.locator("#original-sample-load").click()
    expect(page.locator("#error")).to_contain_text("Injected renderer failure")
    assert saved(page)["original"] == chip["original"]
    page.reload()
    expect(page.locator("#error")).to_contain_text("Could not open the playroom")
    assert saved(page)["original"] == chip["original"]
    expect(page.locator("#original-sample-load")).to_be_enabled()
    page.unroute("**/api/individual-preview/*", unavailable)
    page.locator("#original-sample").select_option("jester")
    page.locator("#original-sample-load").click()
    expect(page.locator("#pet-name")).to_have_text("Jester", timeout=15000)
    expect(page.locator("#feed")).to_be_enabled()
    print("PASS render/import failure rollback and recovery after failed saved-copy restoration")

    page.route("**/api/pet-samples", unavailable)
    page.reload()
    expect(page.locator("#pet-name")).to_have_text("Jester", timeout=15000)
    expect(page.locator("#error")).to_contain_text("Private demo list unavailable")
    expect(page.locator("#original-import-submit")).to_be_enabled()
    expect(page.locator("#original-sample-load")).to_be_disabled()
    page.locator("#original-file").set_input_files(str(SAMPLES / "Chip.pet"))
    page.locator("#original-import-submit").click()
    expect(page.locator("#pet-name")).to_have_text("Chip", timeout=15000)
    page.unroute("**/api/pet-samples", unavailable)
    print("PASS optional demo-catalog failure does not block restore or local-file import")

    retained = saved(page)
    page.evaluate("""() => {
        globalThis.beforeQuota = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
          if (key === 'petz-online.original-copy.v1') throw new DOMException('Test quota', 'QuotaExceededError');
          return beforeQuota.call(this, key, value);
        };
    }""")
    page.locator("#original-file").set_input_files(str(SAMPLES / "Jester.pet"))
    page.locator("#original-import-submit").click()
    expect(page.locator("#pet-name")).to_have_text("Jester", timeout=15000)
    expect(page.locator("#error")).to_contain_text("Browser saving failed")
    expect(page.locator("#save-status")).to_have_text("Saving unavailable")
    assert saved(page)["original"] == retained["original"]
    page.evaluate("() => { Storage.prototype.setItem = beforeQuota; }")
    page.reload()
    expect(page.locator("#pet-name")).to_have_text("Chip", timeout=15000)
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth")
    assert not page.evaluate("() => prototypeAccesses")
    assert not errors, errors
    print("PASS explicit quota error, retained stored copy, mobile layout and zero page errors")
    context.close()

    prototype = browser.new_context()
    page = prototype.new_page()
    page.goto(ROOT)
    expect(page.locator("#pet-name")).to_have_text("Mochi", timeout=15000)
    expect(page.locator("#feed")).to_be_enabled()
    expect(page.locator("#original-import")).to_be_hidden()
    assert page.evaluate("(key) => localStorage.getItem(key) === null", KEY)
    print("PASS default prototype startup unchanged in a fresh isolated browser")
    prototype.close()
    browser.close()
