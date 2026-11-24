"""A writable built male cat -> durable IndexedDB commit -> native reload, offline."""
import argparse
import base64
import json
import gzip
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from tests.petz.native_saved_pet_world_inputs import payload
from tests.petz.built_pets import build_pets

ROOT = Path(__file__).parents[2]
ORIGIN = "http://127.0.0.1:49343"
# The module folders the page may load: this folder's fixtures and the game modules they import.
SERVED = tuple((ROOT / folder).resolve() for folder in ("tests/petz", "web/petz", "web/shared", "web/vendor"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "local", help="folder for the built pet, the screenshot and the result")
    args = parser.parse_args()
    source = payload()
    writable = True
    source["writable"] = writable
    ticks = int(os.environ.get("PETZ_SAVED_PET_TICKS", "10"))
    source["tickCount"] = ticks
    built = build_pets(args.out / "pets", "maleCat")[0]
    path = built["file"]
    original = path.read_bytes()
    source["savedPet"] = base64.b64encode(original).decode("ascii")
    source["savedStat"] = built["stat"]
    # The packet reaches the page in parts, one per key and one per sound packet: as one response it is a single
    # JSON text of several hundred megabytes, which the page cannot take.
    sounds = source.pop("sounds")
    parts = {**source, **{f"sounds.{position}": value for position, value in enumerate(sounds)}}
    packets = {name: gzip.compress(json.dumps(value).encode("utf-8")) for name, value in parts.items()}
    index = json.dumps({"keys": list(source), "sounds": len(sounds)})
    print(f"Compressed original browser packet: {sum(map(len, packets.values()))} bytes in {len(packets)} parts", flush=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        try:
            page = browser.new_page()
            errors, requests = [], []
            offline = False
            page.on("console", lambda message: print("Edge", message.text, flush=True) if message.type == "error" or message.text.startswith("Built cat:") else None)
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
                if relative == "saved-pet":
                    request.fulfill(content_type="text/html", body='<button onclick="window.audioContext=new AudioContext();audioContext.resume()">Start</button><canvas width="640" height="480"></canvas>')
                elif relative == "inputs":
                    request.fulfill(content_type="application/json", body=index)
                elif relative.startswith("inputs/") and relative[7:] in packets:
                    request.fulfill(content_type="application/gzip", body=packets[relative[7:]])
                else:
                    target = (ROOT / relative).resolve()
                    if target.parent not in SERVED or target.suffix not in (".js", ".mjs") or not target.is_file():
                        request.abort()
                    else:
                        request.fulfill(content_type="text/javascript", body=target.read_text("utf-8"))
            page.route("**/*", route)
            page.goto(ORIGIN + "/saved-pet")
            page.get_by_role("button", name="Start").click()
            page.evaluate("""()=>{
             window.pending=(async()=>{
              console.log("Built cat:importing modules");
              const [{runNativeSavedPetWorldFixture},{fixtureAssert:assert},{createAdoptionAudioFixture},{verifyBrowserNativePetPersistence}]=await Promise.all([import('/tests/petz/native-saved-pet-world-fixture.js'),import('/tests/petz/native-fixture-assert.js'),import('/tests/petz/native-adoption-audio-fixture.js'),import('/tests/petz/browser-native-pet-persistence-fixture.js')]);
              console.log("Built cat:fetching original resources");
              const part=async name=>new Response((await fetch('/inputs/'+name)).body.pipeThrough(new DecompressionStream('gzip'))).json(),index=await (await fetch('/inputs')).json(),source={sounds:[]};
              for(const key of index.keys)source[key]=await part(key);
              for(let i=0;i<index.sounds;i++)source.sounds.push(await part('sounds.'+i));
              const savedBytes=Uint8Array.from(atob(source.savedPet),c=>c.charCodeAt(0)),audio=createAdoptionAudioFixture(audioContext,source.sounds),digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
              console.log("Built cat:resources ready");window.ready=true;await new Promise(resolve=>window.release=resolve);
              const ctx=document.querySelector('canvas').getContext('2d');
              console.log("Built cat:running offline native world");const result=await runNativeSavedPetWorldFixture({source,savedBytes,savedStat:source.savedStat,audio,assert,digest,tickCount:source.tickCount,writable:source.writable,afterLiveTicks:context=>verifyBrowserNativePetPersistence({...context,assert}),createDisplayContext:publish=>({canvas:ctx.canvas,createImageData:(...args)=>ctx.createImageData(...args),putImageData(image,x,y){ctx.putImageData(image,x,y);publish(image,x,y);}})});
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
            output = args.out
            page.screenshot(path=str(output / ("saved-pet-durable-edge.png" if writable else "saved-pet-world-edge.png")))
            (output / ("saved-pet-durable-edge.json" if writable else "saved-pet-world-edge.json")).write_text(json.dumps(result, indent=2), encoding="utf-8")
            print(json.dumps(result), flush=True)
            print(f"Offline Edge: the saved male cat ran {ticks} ticks, rendered pixels, real AudioContext and complete disposal passed; zero gameplay requests.", flush=True)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
