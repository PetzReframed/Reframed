"""Actual writable Pouncer -> durable IndexedDB commit -> native reload, offline."""
import base64
import json
import gzip
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from tests.native_saved_pet_world_inputs import payload

ROOT = Path(__file__).parents[1]
ORIGIN = "http://127.0.0.1:49343"


def main():
    source = payload()
    writable = True
    source["writable"] = writable
    ticks = int(os.environ.get("PETZ_SAVED_PET_TICKS", "10"))
    source["tickCount"] = ticks
    path = Path(os.environ.get("PETZ_GAME_DIR", "D:/Others/Petz 5")) / "Adopted Petz/Pouncer.pet"
    original = path.read_bytes()
    stat = path.stat()
    source["savedPet"] = base64.b64encode(original).decode("ascii")
    source["savedStat"] = {"mtime": int(stat.st_mtime), "ctime": int(stat.st_ctime)}
    packet = gzip.compress(json.dumps(source).encode("utf-8"))
    print(f"Compressed original browser packet: {len(packet)} bytes", flush=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        try:
            page = browser.new_page()
            errors, requests = [], []
            offline = False
            page.on("console", lambda message: print("Edge", message.text, flush=True) if message.type == "error" or message.text.startswith("Pouncer:") else None)
            page.on("crash", lambda: print("Edge page crashed", flush=True))
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("request", lambda request: requests.append(request.url) if offline else None)

            def route(request):
                if offline:
                    request.abort("internetdisconnected")
                    return
                url = request.request.url
                if not url.startswith(ORIGIN + "/"):
                    request.abort()
                    return
                relative = url[len(ORIGIN)+1:].split("?", 1)[0]
                if relative == "saved-pouncer":
                    request.fulfill(content_type="text/html", body='<button onclick="window.audioContext=new AudioContext();audioContext.resume()">Start</button><canvas width="640" height="480"></canvas>')
                elif relative == "inputs":
                    request.fulfill(content_type="application/gzip", body=packet)
                else:
                    target = (ROOT / relative).resolve()
                    if target.parent not in (ROOT / "tests", ROOT / "web", ROOT / "web/vendor") or target.suffix not in (".js", ".mjs") or not target.is_file():
                        request.abort()
                    else:
                        request.fulfill(content_type="text/javascript", body=target.read_text("utf-8"))
            page.route("**/*", route)
            page.goto(ORIGIN + "/saved-pouncer")
            page.get_by_role("button", name="Start").click()
            page.evaluate("""()=>{
             window.pending=(async()=>{
              console.log("Pouncer: importing modules");
              const [{runNativeSavedPetWorldFixture},{fixtureAssert:assert},{createAdoptionAudioFixture},{verifyBrowserNativePetPersistence}]=await Promise.all([import('/tests/native-saved-pet-world-fixture.js'),import('/tests/native-fixture-assert.js'),import('/tests/native-adoption-audio-fixture.js'),import('/tests/browser-native-pet-persistence-fixture.js')]);
              console.log("Pouncer: fetching original resources");
              const source=await new Response((await fetch('/inputs')).body.pipeThrough(new DecompressionStream('gzip'))).json(),savedBytes=Uint8Array.from(atob(source.savedPet),c=>c.charCodeAt(0)),audio=createAdoptionAudioFixture(audioContext,source.sounds),digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
              console.log("Pouncer: resources ready");window.ready=true;await new Promise(resolve=>window.release=resolve);
              const ctx=document.querySelector('canvas').getContext('2d');
              console.log("Pouncer: running offline native world");const result=await runNativeSavedPetWorldFixture({source,savedBytes,savedStat:source.savedStat,audio,assert,digest,tickCount:source.tickCount,writable:source.writable,afterLiveTicks:context=>verifyBrowserNativePetPersistence({...context,assert}),createDisplayContext:publish=>({canvas:ctx.canvas,createImageData:(...args)=>ctx.createImageData(...args),putImageData(image,x,y){ctx.putImageData(image,x,y);publish(image,x,y);}})});
              const pixels=ctx.getImageData(0,0,640,480).data;let visible=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]||pixels[i+1]||pixels[i+2])visible++;
              assert.ok(visible>0);assert.equal(audioContext.state,'running');return {...result,durability:window.nativeDurabilityResult,visiblePixels:visible,audioState:audioContext.state};
             })();pending.catch(error=>window.failure=String(error.stack??error));
            }""")
            page.wait_for_function("window.ready||window.failure", timeout=180000)
            assert not page.evaluate("window.failure"), page.evaluate("window.failure")
            offline = True
            page.context.set_offline(True)
            page.evaluate("window.release()")
            result = page.evaluate("window.pending")
            assert not errors, errors
            assert not requests, requests
            assert result["ticks"] == ticks and result["petTicks"] == ticks + int(writable), result
            assert result["disposed"] and result["failureBalanced"] and result["retried"], result
            if writable:
                assert result["saved"] and result["reloaded"], result
            assert result["durability"]["nativeReload"] and result["durability"]["quotaRollback"], result
            assert path.read_bytes() == original
            output = ROOT / "local"
            output.mkdir(exist_ok=True)
            page.screenshot(path=str(output / ("saved-pouncer-durable-edge.png" if writable else "saved-pouncer-world-edge.png")))
            (output / ("saved-pouncer-durable-edge.json" if writable else "saved-pouncer-world-edge.json")).write_text(json.dumps(result, indent=2), encoding="utf-8")
            print(json.dumps(result), flush=True)
            print(f"Offline Edge: saved Pouncer{ticks} ticks, rendered pixels, real AudioContext and complete disposal passed; zero gameplay requests.", flush=True)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
