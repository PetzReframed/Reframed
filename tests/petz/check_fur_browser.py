"""Native ball materials, fill/fuzz and original coat pixels, without touching pet saves."""

import re

from playwright.sync_api import expect, sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)


with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    context = browser.new_context()
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto("http://127.0.0.1:8000/tests/renderer")
    expect(page.locator("#results")).to_contain_text(re.compile(r"\d+ passed; \d+ failed"), timeout=30000)
    assert page.locator("body").get_attribute("data-test-status") == "passed", page.locator("#results").inner_text()
    print(page.locator("#results").inner_text().splitlines()[-1], flush=True)
    page.goto("http://127.0.0.1:8000/textures")
    expect(page.locator("#body-load")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-fur")).not_to_be_checked()
    expect(page.locator("#body-paintballs")).not_to_be_checked()
    page.locator("#body-paintballs").check()
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("native ball")
    page.locator("#body-paintballs").uncheck()
    page.locator("#body-fur").check()
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("Enable native frame sizing")
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-sizes").check()
    page.locator("#body-fur").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    original = page.locator("#body-canvas").screenshot()
    page.locator("#body-fur").check()
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Native ball fills and fur enabled")
    expect(page.locator("#body-status")).to_contain_text("Original outline/material modes")
    expect(page.locator("#body-status")).to_contain_text("Native fuzzy connecting lines enabled")
    expect(page.locator("#body-status")).to_contain_text("paintball definitions imported; paintball drawing is disabled")
    furry = page.locator("#body-canvas").screenshot()
    assert furry != original, "Native surface pass did not change pixels"
    page.locator("#body-frame").fill("4")
    page.locator("#body-frame").fill("0")
    assert page.locator("#body-canvas").screenshot() == furry, "Scrubbing regenerated fur"
    page.locator("#body-textures").uncheck()
    flat = page.locator("#body-canvas").screenshot()
    assert flat != furry, "Texture toggle did not preserve a distinct flat native fill"
    page.locator("#body-textures").check()
    assert page.locator("#body-canvas").screenshot() == furry, "Texture toggle lost coat pixels"
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == furry, "Reload replaced the page's lookup"
    page.locator("#body-paintballs").check()
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Native clipped paintballs enabled")
    painted = page.locator("#body-canvas").screenshot()
    assert painted != furry, "Paintball option did not change visible markings"
    page.locator("#body-frame").fill("4")
    page.locator("#body-textures").uncheck()
    page.locator("#body-frame").fill("0")
    page.locator("#body-textures").check()
    assert page.locator("#body-canvas").screenshot() == painted, "Paintball replay changed pixels"
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == painted, "Paintball reload changed pixels"
    page.locator("#body-paintballs").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == furry, "Paintball opt-out changed native rendering"
    page.get_by_text("Rendered eyelids and irises", exact=True).click()
    page.locator("#body-eyelids").check()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Native eye/iris outlines and fuzz active")
    material_eyes = page.locator("#body-canvas").screenshot()
    page.locator("#body-frame").fill("4")
    page.locator("#body-textures").uncheck()
    page.locator("#body-frame").fill("0")
    page.locator("#body-textures").check()
    assert page.locator("#body-canvas").screenshot() == material_eyes, "Native eye material replay changed pixels"
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == material_eyes, "Native eye reload changed pixels"
    page.locator("#body-fur").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() != material_eyes, "Eye material opt-in did not change output"
    page.locator("#body-eyelids").uncheck()
    page.locator("#body-fur").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == original, "Opt-out changed legacy rendering"
    print("PASS fur controls, required sizing, fixed lookup, texture toggle, scrubbing and exact opt-out", flush=True)

    result = page.evaluate("""async () => {
      const {NativeFuzzLookup} = await import('/shared/ball-surface.js');
      const {NativeLineFuzzLookup} = await import('/shared/line-surface.js');
      const {preparePaintballFrames} = await import('/shared/paintball-geometry.js');
      const {rasterNativePaintball,paintballClipGeometry} = await import('/petz/paintball-surface.js');
      const {rasterEye,rasterNativeEye} = await import('/petz/eyelids.js');
      const {prepareBodyModel, BaseTexturePreview, bodyTextureRequests} = await import('/petz/texture-body.js');
      const get = async url => {
        const response = await fetch(url);
        if (!response.ok) throw Error(`Asset failed: ${response.status} ${url}`);
        return response.json();
      };
      let draws = 0, texturedChanges = 0, materialChanges = 0, excludedMissingCoat = 0, drawAfterLines = 0, calicoChecks = 0;
      let lineDraws = 0, lineChanges = 0, lineImages = 0, coatedLineImages = 0, coatedLineBreeds = 0, checkedLineTexels = 0;
      let paintballDefinitions = 0, paintballBreeds = 0, paintballCandidates = 0, paintballFrames = 0;
      let paintedMarkings = 0, paintedPixels = 0, checkedPaintTexels = 0, paintedBreeds = 0, paintIrisConflicts = 0;
      let rejectedIrisFixture = false;
      let nativeEyeImages=0, changedEyeImages=0, closedLidPixels=0;
      const eyeModes=new Set(), irisModes=new Set();
      const modes = new Set(), lineModes = new Set();
      const lookup = new NativeFuzzLookup(()=> (draws++ * 4) % 32768);
      const lineLookup = new NativeLineFuzzLookup(()=> (lineDraws++ * 4) % 32768);
      const canvas = new OffscreenCanvas(480,400), ctx = canvas.getContext('2d',{willReadFrequently:true});
      const catalog = await get('/api/catalog');
      for (const breed of catalog.breeds) {
        const base = await get(`/api/texture-model/${breed.id}?animation=1`);
        if (!Array.isArray(base.paintballs) || !Array.isArray(base.attachments.paintballs)) throw Error('Missing paintball metadata');
        const markings = [...base.paintballs,...base.attachments.paintballs];
        paintballDefinitions += markings.length;
        if (markings.length) paintballBreeds++;
        if (base.paintballs.some(mark=>mark.ball>=base.baseBallCount) ||
            base.attachments.paintballs.some(mark=>mark.ball<base.baseBallCount)) throw Error('Paintball parent partition differs');
        const allLines = [...base.lines,...base.attachments.lines];
        if (allLines.some(line=>typeof line.drawAfter!=='boolean')) throw Error(`Missing line layering: ${breed.id}`);
        if (allLines.some(line=>line.textureBall!==null && line.textureBall!==line.start && line.textureBall!==line.end)) {
          throw Error(`Missing/invalid inherited line owner: ${breed.id}`);
        }
        drawAfterLines += allLines.filter(line=>line.drawAfter).length;
        const metadata = await get(`/api/textures/${breed.id}`);
        const before = JSON.stringify(base);
        let model = prepareBodyModel(base,{attachments:true,sizes:true,moves:true,scales:true});
        if ([...bodyTextureRequests(model,{lineCoats:true}).values()].some(request=>!metadata.textures[request.index]?.available)) {
          if (!metadata.textures.some(texture=>!texture.available && texture.error.includes('COTTONGREY'))) {
            throw Error(`Unexpected missing coat: ${breed.id}`);
          }
          // This fixture explicitly excludes Bunny's unresolved added-ball coat; the UI still rejects it.
          model = prepareBodyModel(base,{attachments:false,sizes:true,moves:true,scales:true});
          excludedMissingCoat++;
        }
        const paintBefore = JSON.stringify(model);
        const paintFrames = preparePaintballFrames(model);
        if (paintFrames.length!==model.frames.length || paintFrames.some(frame=>frame.length!==model.paintballs.length)) {
          throw Error(`Paintball frame shape differs: ${breed.id}`);
        }
        for (const frame of paintFrames) {
          paintballFrames++;
          for (const mark of frame) {
            if (mark===null) continue;
            paintballCandidates++;
            const {bounds,extent,diameter,point,center} = mark;
            if (extent!==diameter+1 || bounds.right-bounds.left!==extent || bounds.bottom-bounds.top!==extent ||
                ![...point,...center,...Object.values(bounds)].every(Number.isInteger)) throw Error('Invalid paintball candidate bounds');
          }
        }
        if (JSON.stringify(model)!==paintBefore || JSON.stringify(preparePaintballFrames(model))!==JSON.stringify(paintFrames)) {
          throw Error('Paintball preparation mutated its inputs or depended on replay');
        }
        const pixels = new Map();
        for (const [key, request] of bodyTextureRequests(model,{lineCoats:true,paintballs:true})) {
          const swatch = metadata.textures.find(texture=>texture.index===request.index)?.swatches.find(item=>item.color===request.color);
          if (!swatch) throw Error(`Missing swatch ${breed.id} ${key}`);
          const response = await fetch(swatch.url);
          if (!response.ok) throw Error(`Coat image failed: ${response.status}`);
          const image = await createImageBitmap(await response.blob());
          const source = new OffscreenCanvas(image.width,image.height), target = source.getContext('2d');
          target.drawImage(image,0,0);
          image.close();
          pixels.set(key,target.getImageData(0,0,source.width,source.height));
        }
        const modelBefore = JSON.stringify(model);
        const preview = new BaseTexturePreview(model,pixels,{fur:lookup,lineFur:lineLookup});
        preview.draw(ctx,0,true);
        const first = ctx.getImageData(0,0,480,400).data;
        model.balls.forEach((ball,index)=>{
          if (ball.visible && !ball.whiskerTip && model.frameRadii[0][index]>0) modes.add(ball.outline);
        });
        let breedCoats = 0;
        model.lines.forEach((line,index)=>{
          const surface = preview.lineSurfaces.get(index);
          if (!surface) return;
          lineImages++;
          const mode = line.extra?.[0] ?? -2;
          const outline = mode===-2 ? (line.leftColor===null && line.rightColor===null ? -1 : 0) : mode;
          lineModes.add(outline);
          const owner = line.textureBall===null ? null : model.balls[line.textureBall];
          const eligible = owner && owner.texture>=0 && owner.colorIndex>=10 && owner.colorIndex<150;
          if (!eligible) {
            if (surface.placement!==null) throw Error(`Explicit/ineligible line sampled a coat: ${breed.id}`);
            return;
          }
          const {image,placement} = surface;
          if (!placement || placement.x!==Math.trunc((256-image.width)/2) ||
              placement.y!==Math.trunc((256-image.height)/2)) throw Error(`Wrong line coat window: ${breed.id}`);
          coatedLineImages++;
          breedCoats++;
          if (outline!==-1) return;
          const source = pixels.get(`${owner.texture}:${owner.colorIndex}`);
          const data = image.getContext('2d').getImageData(0,0,image.width,image.height).data;
          for (let y=0;y<image.height;y++) for (let x=0;x<image.width;x++) {
            const at = (y*image.width+x)*4;
            if (!data[at+3]) continue;
            const sy = source.height-1-((placement.y+image.height-1-y)%source.height);
            const from = (sy*source.width+(placement.x+x)%source.width)*4;
            if ([0,1,2,3].some(channel=>data[at+channel]!==source.data[from+channel])) {
              throw Error(`Inherited line coat texel mismatch: ${breed.id}, line ${index}, (${x},${y})`);
            }
            checkedLineTexels++;
          }
        });
        if (breedCoats) coatedLineBreeds++;
        new BaseTexturePreview(model,pixels,{fur:lookup}).draw(ctx,0,true);
        if (ctx.getImageData(0,0,480,400).data.some((value,index)=>value!==first[index])) lineChanges++;
        const normal = new BaseTexturePreview({...model,balls:model.balls.map(ball=>({...ball,outline:-1}))},pixels,
          {fur:lookup,lineFur:lineLookup});
        normal.draw(ctx,0,true);
        if (ctx.getImageData(0,0,480,400).data.some((value,index)=>value!==first[index])) materialChanges++;
        preview.draw(ctx,model.frames.length-1,true);
        preview.draw(ctx,0,false);
        if ([...preview.lineSurfaces.values()].some(surface=>surface?.placement)) throw Error('Flat toggle retained line coats');
        const flat = ctx.getImageData(0,0,480,400).data;
        if (flat.some((value,index)=>value!==first[index])) texturedChanges++;
        preview.draw(ctx,0,true);
        if (ctx.getImageData(0,0,480,400).data.some((value,index)=>value!==first[index])) {
          throw Error(`Unstable fur/coat replay: ${breed.id}`);
        }
        const eyes = new BaseTexturePreview(model,pixels,{fur:lookup,lineFur:lineLookup,
          eyelids:{leftClosure:20,rightClosure:20,leftSlant:10,rightSlant:10}});
        eyes.draw(ctx,0,true);
        if (!eyes.eyeImages || !eyes.surfaces || !eyes.lineSurfaces) throw Error('Eye/ball/line passes were not all wired');
        const painted = new BaseTexturePreview(model,pixels,{fur:lookup,paintballs:true});
        const unpainted = new BaseTexturePreview(model,pixels,{fur:lookup});
        let changedBreed = false;
        for (let frame=0;frame<model.frames.length;frame++) {
          eyes.draw(ctx,frame,true);
          for (const side of ['left','right']) {
            const meta=model.eyes[side], image=eyes.eyeImages.get(meta.ball).image;
            if (!image) continue;
            const radius=model.frameRadii[frame][meta.ball], irisRadius=model.frameRadii[frame][meta.iris];
            eyeModes.add(model.balls[meta.ball].outline);irisModes.add(model.balls[meta.iris].outline);
            const offset=eyes.eyelids.offsets[frame][side], pose=eyes.eyelids.poses[frame][side];
            const actual=image.getContext('2d').getImageData(0,0,image.width,image.height).data;
            const legacy=rasterEye({radius,irisRadius,offset,pose,eyeColor:meta.color,
              irisColor:meta.irisColor,lidColor:model.eyes.lidColor});
            nativeEyeImages++;
            if (actual.some((v,i)=>v!==legacy.data[i])) changedEyeImages++;
            const closed=rasterNativeEye({eye:{...model.balls[meta.ball],radius,color:meta.color},
              iris:{...model.balls[meta.iris],radius:irisRadius,color:meta.irisColor},offset,
              pose:{closure:100,angle:0},lidColor:model.eyes.lidColor,lookup});
            const lid=[1,3,5].map(start=>parseInt(model.eyes.lidColor.slice(start,start+2),16));
            for (let at=0;at<closed.data.length;at+=4) if(closed.data[at+3]) {
              if(lid.some((v,i)=>v!==closed.data[at+i])) throw Error(`Iris leaked through closed lid: ${breed.id},${frame},${side}`);
              closedLidPixels++;
            }
          }
          painted.draw(ctx,frame,true);
          unpainted.draw(ctx,frame,true);
          paintedMarkings += painted.paintballStats.markings;
          paintedPixels += painted.paintballStats.pixels;
          for (const [id,surface] of painted.surfaces) {
            const image = surface.image, original = unpainted.surfaces.get(id).image;
            const actual = image.getContext('2d').getImageData(0,0,image.width,image.height).data;
            const expected = original.getContext('2d').getImageData(0,0,image.width,image.height).data;
            if (actual.some((value,index)=>value!==expected[index])) changedBreed = true;
            for (let at=3;at<actual.length;at+=4) {
              if(actual[at]!==expected[at]) throw Error(`Paint spilled outside parent: ${breed.id}, ${frame}, ${id}`);
            }
          }
          for (const [id,source] of painted.paintballs.sources) {
            const state = painted.paintballs.frames[frame][id];
            if (!state) continue;
            const mark = model.paintballs[id], parent = {...model.balls[mark.ball],radius:model.frameRadii[frame][mark.ball]};
            const clip = paintballClipGeometry(parent,state.geometry,mark.fuzz);
            const image = rasterNativePaintball({parent,mark,lookup,source,...state});
            for (let y=0;y<image.height;y++) for (let x=0;x<image.width;x++) {
              const at=(y*image.width+x)*4;
              if (!image.data[at+3]) continue;
              const row=clip.size-1-(y+image.offsetY-clip.top);
              const tile=(image.placement.y+row)*256+image.placement.x+x+image.offsetX-clip.left;
              const sy=source.height-1-(Math.trunc(tile/256)%source.height), sx=(tile%256)%source.width;
              const from=(sy*source.width+sx)*4;
              if ([0,1,2,3].some(channel=>image.data[at+channel]!==source.data[from+channel])) {
                throw Error(`Paint coat texel mismatch: ${breed.id}, ${frame}, ${id}`);
              }
              checkedPaintTexels++;
            }
          }
        }
        if (changedBreed) paintedBreeds++;
        painted.draw(ctx,0,true);
        const paintFirst = ctx.getImageData(0,0,480,400).data;
        painted.draw(ctx,model.frames.length-1,false);
        painted.draw(ctx,0,true);
        if (ctx.getImageData(0,0,480,400).data.some((value,index)=>value!==paintFirst[index])) throw Error('Paint replay differs');
        const eyeIds = new Set(Object.values(eyes.eyelids.eyes).map(eye=>eye.iris));
        const conflict = [...painted.paintballs.byBall.keys()].some(id=>eyeIds.has(id));
        try {
          new BaseTexturePreview(model,pixels,{fur:lookup,paintballs:true,
            eyelids:{leftClosure:20,rightClosure:20,leftSlant:10,rightSlant:10}}).draw(ctx,0,true);
          if (conflict) throw Error('Eye paint was silently accepted');
        } catch(error) {
          if (!conflict || !error.message.includes('iris parents')) throw error;
          paintIrisConflicts++;
        }
        if (!rejectedIrisFixture && model.paintballs.length) {
          const eyeFixture = {...model,paintballs:[{...model.paintballs[0],ball:eyes.eyelids.eyes.left.iris,texture:-1}]};
          try {
            new BaseTexturePreview(eyeFixture,pixels,{fur:lookup,paintballs:true,
              eyelids:{leftClosure:20,rightClosure:20,leftSlant:10,rightSlant:10}});
          } catch(error) {
            if (!error.message.includes('iris parents')) throw error;
            rejectedIrisFixture = true;
          }
          if (!rejectedIrisFixture) throw Error('Explicit iris-parent paint fixture was silently accepted');
        }
        if (breed.name==='Calico') {
          const face = prepareBodyModel(base,{attachments:true,sizes:true,moves:true,projections:true,
            head:true,extensions:true,legs:true,ears:true,feet:true});
          const withoutCheekLinks = {...face,lines:face.lines.filter(line=>
            !(line.end===24 && (line.start===30 || line.start===31)))};
          if (face.lines.length-withoutCheekLinks.lines.length!==2) throw Error('Calico cheek fixture changed');
          const points = face.frames[0], radii = face.frameRadii[0];
          const visible = face.balls.flatMap((ball,index)=>ball.visible ? [index] : []);
          const left = Math.min(...visible.map(i=>points[i][0]-radii[i]));
          const right = Math.max(...visible.map(i=>points[i][0]+radii[i]));
          const bottom = Math.max(...visible.map(i=>points[i][1]+radii[i]));
          const headX = 240+(points[24][0]-(left+right)/2)*.75, headY = 355+(points[24][1]-bottom)*.75;
          // Compare fully covered head pixels, not the legacy antialiased/scanline boundary.
          const interior = (radii[24]-2)*.75;
          for (const [fur,paintballs] of [[null,false],[lookup,false],[lookup,true]]) {
            const lineFur = fur ? lineLookup : null;
            new BaseTexturePreview(face,pixels,{fur,lineFur,paintballs}).draw(ctx,0,true);
            const linked = ctx.getImageData(0,0,480,400).data;
            new BaseTexturePreview(withoutCheekLinks,pixels,{fur,lineFur,paintballs}).draw(ctx,0,true);
            const unlinked = ctx.getImageData(0,0,480,400).data;
            let checked = 0, changed = 0;
            for (let at=0;at<linked.length;at+=4) {
              const x = (at/4)%480+.5, y = Math.floor(at/4/480)+.5;
              if (Math.hypot(x-headX,y-headY)>=interior) continue;
              checked++;
              if (linked.slice(at,at+4).some((value,index)=>value!==unlinked[at+index])) changed++;
            }
            if (checked<1000 || changed!==0) {
              throw Error(`Calico cheek connectors remain visible inside head (fur=${Boolean(fur)}, checked=${checked}, changed=${changed})`);
            }
            calicoChecks++;
          }
        }
        if (JSON.stringify(model)!==modelBefore || JSON.stringify(base)!==before) throw Error('Fur mutated model data');
      }
      const outlineModes = [...modes].sort((a,b)=>a-b);
      const coverage = {breeds:catalog.breeds.length,texturedChanges,materialChanges,outlineModes,
        excludedMissingCoat,draws,drawAfterLines,calicoChecks,lineDraws,lineChanges,lineImages,
        coatedLineImages,coatedLineBreeds,checkedLineTexels,
        paintballDefinitions,paintballBreeds,paintballCandidates,paintballFrames,
        paintedMarkings,paintedPixels,checkedPaintTexels,paintedBreeds,paintIrisConflicts,rejectedIrisFixture,
        lineModes:[...lineModes].sort((a,b)=>a-b)};
      Object.assign(coverage,{nativeEyeImages,changedEyeImages,closedLidPixels,
        eyeModes:[...eyeModes].sort(),irisModes:[...irisModes].sort()});
      if (draws!==58695 || excludedMissingCoat!==1 || texturedChanges<20 || materialChanges<20 ||
          drawAfterLines!==4 || calicoChecks!==3 ||
          paintedMarkings!==975 || paintedPixels!==37261 || checkedPaintTexels!==20400 ||
          paintedBreeds!==21 || paintIrisConflicts!==0 || !rejectedIrisFixture ||
          nativeEyeImages!==1408 || changedEyeImages!==1408 || closedLidPixels!==273920 ||
          coverage.eyeModes.join()!=='1,2,3' || coverage.irisModes.join()!=='3,4' ||
          lineDraws<=0 || lineChanges<20 || lineImages<128 || coverage.lineModes.join()!=='-1,0,1' ||
          coatedLineImages!==1914 || coatedLineBreeds!==32 || checkedLineTexels!==164615 ||
          paintballDefinitions!==483 || paintballBreeds!==30 || paintballCandidates!==1106 || paintballFrames!==704 ||
          outlineModes.join()!=='-3,-2,-1,0,1,2,3,4') throw Error(`Fur/material/line coverage differs: ${JSON.stringify(coverage)}`);
      return coverage;
    }""")
    assert result["breeds"] == 32, result
    print(f"PASS real breed coats, fur replay, eye compatibility and immutable models: {result}", flush=True)
    assert page.evaluate("localStorage.length") == 0, "Fur preview persisted pet data"
    assert not errors, errors
    context.close()
    browser.close()
