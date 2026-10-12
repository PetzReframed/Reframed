"""Opt-in native eyelid raster checks in an isolated Edge context."""

import re

from playwright.sync_api import expect, sync_playwright


with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    context = browser.new_context()
    page = context.new_page()
    errors = []
    audio_requests = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: audio_requests.append(request.url)
            if re.search(r"/api/(?:audio|sound)|\.(?:wav|mp3|ogg)(?:\?|$)", request.url) else None)
    page.goto("http://127.0.0.1:8000/tests/renderer")
    expect(page.locator("#results")).to_contain_text(re.compile(r"\d+ passed; \d+ failed"), timeout=30000)
    assert page.locator("body").get_attribute("data-test-status") == "passed", page.locator("#results").inner_text()
    print(page.locator("#results").inner_text().splitlines()[-1])
    page.goto("http://127.0.0.1:8000/textures")
    expect(page.locator("#body-load")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-attachments")).to_be_checked()
    page.get_by_text("Rendered eyelids and irises", exact=True).click()
    page.locator("#body-eyelids").check()
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("Enable native frame sizing")
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-sizes").check()
    page.locator("#body-eye-expression").select_option("wide")
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Native eye pass: Wide open")
    wide = page.locator("#body-canvas").screenshot()
    page.locator("#body-attachments").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("breed ears and other details may be missing")
    assert page.locator("#body-canvas").screenshot() != wide, "Attachment opt-out did not change breed geometry"
    page.locator("#body-attachments").check()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == wide, "Restoring breed details did not restore ear geometry"
    print("PASS breed details enabled by default, explicit missing-ear warning and exact geometry restoration")
    expect(page.locator("#body-eye-x")).to_be_disabled()
    expect(page.locator("#body-gaze-aim")).to_be_disabled()
    expect(page.locator("#body-gaze-aim")).not_to_be_checked()
    page.locator("#body-eye-gaze").select_option("1")
    page.locator("#body-eye-x").fill("12")
    page.locator("#body-eye-y").fill("-4")
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Iris offset: 12, -4.")
    directed = page.locator("#body-canvas").screenshot()
    assert directed != wide, "Explicit gaze did not move visible iris pixels"
    page.locator("#body-frame").fill("4")
    page.locator("#body-frame").fill("0")
    assert page.locator("#body-canvas").screenshot() == directed, "Gaze changed after backward scrubbing"
    page.locator("#body-eye-x").fill("35")
    page.locator("#body-eye-y").fill("-23")
    page.locator("#body-gaze-aim").check()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Iris offset: 10, -10.")
    expect(page.locator("#body-status")).to_contain_text("Iris aim target: 35, -23.")
    aimed = page.locator("#body-canvas").screenshot()
    page.locator("#body-frame").fill("1")
    expect(page.locator("#body-status")).to_contain_text("Iris offset: 20, -23.")
    page.locator("#body-frame").fill("2")
    expect(page.locator("#body-status")).to_contain_text("Iris offset: 35, -23.")
    page.locator("#body-frame").fill("0")
    assert page.locator("#body-canvas").screenshot() == aimed, "Iris aim changed after backward scrubbing"
    page.locator("#body-gaze-aim").uncheck()
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-eye-x").fill("12")
    page.locator("#body-eye-y").fill("-4")
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == directed, "Disabling iris aim did not restore static gaze"
    page.locator("#body-eye-gaze").select_option("2")
    expect(page.locator("#body-gaze-aim")).to_be_disabled()
    expect(page.locator("#body-eye-x")).to_be_disabled()
    expect(page.locator("#body-eye-y")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Iris centered before eyelid adjustment.")
    assert page.locator("#body-canvas").screenshot() != directed, "Center mode retained explicit gaze"
    page.locator("#body-eye-gaze").select_option("1")
    for axis, invalid, restored in [("x", "32768", "0"), ("y", "1.5", "0"), ("x", "", "0")]:
        page.locator(f"#body-eye-{axis}").fill(invalid)
        page.locator("#body-load").click()
        expect(page.locator("#error")).to_contain_text("Iris offsets must be integers")
        expect(page.locator("#body-frame")).to_be_disabled()
        page.locator(f"#body-eye-{axis}").fill(restored)
    page.locator("#body-eye-gaze").select_option("0")
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#error")).to_be_hidden()
    assert page.locator("#body-canvas").screenshot() == wide, "Animated gaze opt-out did not restore original pixels"
    print("PASS iris offset/center modes, native iris aiming, exact scrubbing, validation and static/default restoration")
    page.locator("#body-eye-expression").select_option("closed")
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    closed = page.locator("#body-canvas").screenshot()
    assert closed != wide, "Real breed closed eyelids did not change rendered pixels"
    page.locator("#body-textures").uncheck()
    expect(page.locator("#body-status")).to_contain_text("Native eye pass: Closed")
    page.locator("#body-eye-expression").select_option("wide")
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    flat_wide = page.locator("#body-canvas").screenshot()
    page.locator("#body-eye-expression").select_option("closed")
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() != flat_wide, "Flat-color view ignored eyelids"
    page.get_by_text("Explicit body head rotation", exact=True).click()
    page.locator("#body-head-rotation").check()
    page.locator("#body-head-yaw").fill("32")
    page.locator("#body-head-pitch").fill("-16")
    page.locator("#body-head-aim").check()
    page.locator("#body-eye-expression").select_option("sad")
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    first = page.locator("#body-canvas").screenshot()
    last = page.locator("#body-frame").get_attribute("max")
    page.locator("#body-frame").fill(last)
    assert page.locator("#body-canvas").screenshot() != first, "Frame scrub did not update eyes and geometry"
    page.locator("#body-frame").fill("0")
    assert page.locator("#body-canvas").screenshot() == first, "Backward eye scrub changed raster history"
    expect(page.locator("#body-blink-countdown")).to_be_disabled()
    page.locator("#body-blink").check()
    expect(page.locator("#body-blink-countdown")).to_be_enabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Blink phase: waiting; countdown 3.")
    assert page.locator("#body-canvas").screenshot() == first, "Blink countdown changed initial eye pixels"
    for frame, phase, countdown in [(3, "waiting", 0), (4, "holding", 2), (6, "holding", 0), (7, "waiting", 30)]:
        page.locator("#body-frame").fill(str(frame))
        expect(page.locator("#body-status")).to_contain_text(f"Blink phase: {phase}; countdown {countdown}.")
    page.locator("#body-frame").fill("4")
    blink_closed = page.locator("#body-canvas").screenshot()
    page.locator("#body-frame").fill("7")
    assert page.locator("#body-canvas").screenshot() != blink_closed, "Blink did not redraw reopened frame"
    page.locator("#body-frame").fill("4")
    assert page.locator("#body-canvas").screenshot() == blink_closed, "Blink backward scrub changed pixels"
    page.locator("#body-blink-close").fill("4")
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    page.locator("#body-frame").fill("7")
    expect(page.locator("#body-status")).to_contain_text("Blink phase: holding; countdown 0.")
    page.locator("#body-frame").fill("8")
    expect(page.locator("#body-status")).to_contain_text("Blink phase: waiting; countdown 30.")
    for field, invalid, restored in [("countdown", "-1", "4"), ("close", "32768", "0"), ("reopen", "1.5", "0")]:
        page.locator(f"#body-blink-{field}").fill(invalid)
        page.locator("#body-load").click()
        expect(page.locator("#error")).to_contain_text("Blink timing requires")
        expect(page.locator("#body-frame")).to_be_disabled()
        page.locator(f"#body-blink-{field}").fill(restored)
    page.locator("#body-blink").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#error")).to_be_hidden()
    expect(page.locator("#body-status")).not_to_contain_text("Blink phase")
    page.locator("#body-eye-aim").check()
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Eyelid channels: closure 30/30; slant 13/13.")
    aimed_first = page.locator("#body-canvas").screenshot()
    page.locator("#body-frame").fill("5")
    expect(page.locator("#body-status")).to_contain_text("slant 45/45.")
    page.locator("#body-frame").fill("8")
    expect(page.locator("#body-status")).to_contain_text("slant 40/40.")
    page.locator("#body-frame").fill("0")
    assert page.locator("#body-canvas").screenshot() == aimed_first, "Aim scrubbing retained later velocity"
    page.locator("#body-eye-expression").select_option("normal")
    page.locator("#body-blink").check()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    page.locator("#body-frame").fill("5")
    expect(page.locator("#body-status")).to_contain_text("Eyelid channels: closure 83/83; slant 10/10.")
    expect(page.locator("#body-status")).to_contain_text("Blink phase: holding; countdown 1.")
    eased_blink = page.locator("#body-canvas").screenshot()
    page.locator("#body-frame").fill("6")
    expect(page.locator("#body-status")).to_contain_text("closure 51/51;")
    page.locator("#body-frame").fill("7")
    expect(page.locator("#body-status")).to_contain_text("closure 20/20;")
    expect(page.locator("#body-status")).to_contain_text("Blink phase: waiting; countdown 30.")
    page.locator("#body-eye-aim").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    page.locator("#body-frame").fill("5")
    assert page.locator("#body-canvas").screenshot() != eased_blink, "Fudger feedback did not change rendered blink pixels"
    expect(page.locator("#body-status")).not_to_contain_text("Eyelid channels")
    page.locator("#body-blink").uncheck()
    page.locator("#body-eyelids").uncheck()
    expect(page.locator("#body-eye-expression")).to_be_disabled()
    expect(page.locator("#body-eye-aim")).to_be_disabled()
    expect(page.locator("#body-eye-gaze")).to_be_disabled()
    expect(page.locator("#body-gaze-aim")).to_be_disabled()
    expect(page.locator("#body-blink")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).not_to_contain_text("Native eye pass")
    expect(page.locator("#error")).to_be_hidden()
    print("PASS real breed eye pixels, native easing/overshoot, blink feedback, exact timing, scrubbing, validation and opt-out")

    pending = []

    def hold_body(route):
        pending.append(route)

    context.route("**/api/texture-model/**", hold_body)
    with page.expect_request("**/api/texture-model/**"):
        page.locator("#body-load").click()
    page.locator("#body-eyelids").check()
    page.locator("#body-eye-expression").select_option("mean")
    for route in pending:
        route.continue_()
    context.unroute("**/api/texture-model/**", hold_body)
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Native eye pass: Mean")

    pending.clear()
    context.route("**/api/texture-model/**", hold_body)
    with page.expect_request("**/api/texture-model/**"):
        page.locator("#body-load").click()
    page.locator("#body-blink").check()
    page.locator("#body-blink-countdown").fill("0")
    for route in pending:
        route.continue_()
    context.unroute("**/api/texture-model/**", hold_body)
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Blink phase: holding; countdown 2.")
    page.locator("#body-blink").uncheck()

    pending.clear()
    context.route("**/api/texture-model/**", hold_body)
    with page.expect_request("**/api/texture-model/**"):
        page.locator("#body-load").click()
    page.locator("#body-eye-aim").check()
    for route in pending:
        route.continue_()
    context.unroute("**/api/texture-model/**", hold_body)
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Eyelid channels: closure 30/30; slant 7/7.")

    pending.clear()
    context.route("**/api/texture-model/**", hold_body)
    with page.expect_request("**/api/texture-model/**"):
        page.locator("#body-load").click()
    page.locator("#body-eye-gaze").select_option("1")
    page.locator("#body-eye-x").fill("9")
    page.locator("#body-eye-y").fill("-4")
    for route in pending:
        route.continue_()
    context.unroute("**/api/texture-model/**", hold_body)
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Iris offset: 9, -4.")

    pending.clear()
    context.route("**/api/texture-model/**", hold_body)
    with page.expect_request("**/api/texture-model/**"):
        page.locator("#body-load").click()
    page.locator("#body-gaze-aim").check()
    page.locator("#body-eye-x").fill("35")
    for route in pending:
        route.continue_()
    context.unroute("**/api/texture-model/**", hold_body)
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Iris offset: 10, -4.")
    expect(page.locator("#body-status")).to_contain_text("Iris aim target: 35, -4.")

    def malformed_eyes(route):
        response = route.fetch()
        model = response.json()
        model["eyes"]["left"]["iris"] = model["eyes"]["left"]["ball"]
        route.fulfill(response=response, json=model)

    context.route("**/api/texture-model/**", malformed_eyes)
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("valid eye/iris metadata")
    expect(page.locator("#body-frame")).to_be_disabled()
    context.unroute("**/api/texture-model/**", malformed_eyes)
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#error")).to_be_hidden()
    print("PASS pending eye changes cancel stale previews; malformed metadata fails and recovers")

    count = page.evaluate("""async () => {
      const {prepareBodyModel, BaseTexturePreview, bodyTextureRequests} = await import('/texture-body.js');
      const {eyelidExpressionTargets, nativeCircleRows, blinkTrace, eyelidAimTrace, irisAimTrace, rasterEye} = await import('/eyelids.js');
      const {drawModel} = await import('/renderer.js');
      const get = async url => {
        const response = await fetch(url);
        if (!response.ok) throw Error(`Eye inventory failed: ${response.status} ${url}`);
        return response.json();
      };
      const catalog = await get('/api/catalog');
      const state = eyelidExpressionTargets({leftClosure:20,rightClosure:20,leftSlant:10,rightSlant:10}, 'closed');
      let tabbyEarsChecked = false;
      for (const breed of catalog.breeds) {
        const base = await get(`/api/texture-model/${breed.id}?animation=1`);
        const source = JSON.stringify(base);
        const expected = breed.species === 'cat' ? [14,15,27,28] : [8,32,14,38];
        const eyes = base.eyes;
        if (JSON.stringify([eyes.left.ball,eyes.right.ball,eyes.left.iris,eyes.right.iris]) !== JSON.stringify(expected)) {
          throw Error(`Eye role mapping differs: ${breed.id}`);
        }
        const model = prepareBodyModel(base, {sizes:true, scales:true, attachments:true, moves:true, projections:true,
          headRotations:base.frames.map((_,i) => [i % 2 ? -32 : 32, -16, 8])});
        const pixels = new Map([...bodyTextureRequests(model)].map(([key]) =>
          [key, {width:1,height:1,data:new Uint8ClampedArray([128,128,128,255])}]));
        const plain = new BaseTexturePreview(model,pixels);
        const preview = new BaseTexturePreview(model,pixels,{eyelids:state});
        // Keep pixel readbacks on one backend rather than triggering adaptive GPU/CPU switching.
        const canvas = new OffscreenCanvas(640,480), ctx = canvas.getContext('2d',{willReadFrequently:true});
        if (!ctx) throw Error('Canvas unavailable');
        const aimedGaze = irisAimTrace({x:0,y:0},{x:35,y:-23},model.frames.length);
        for (const mode of [1,2,'aim']) {
          const gaze = mode === 'aim' ? aimedGaze.map(frame => ({...frame})) : {mode,x:9,y:-4};
          const directed = new BaseTexturePreview(model,pixels,{eyelids:eyelidExpressionTargets(state,'wide'),gaze});
          if (Array.isArray(gaze)) gaze.forEach(frame => { frame.x = -20; });
          else gaze.x = -20;
          for (const frame of new Set([0,Math.min(1,model.frames.length-1),model.frames.length-1])) {
            directed.draw(ctx,frame,false);
            for (const side of ['left','right']) {
              const {ball,iris,color,irisColor} = eyes[side];
              const expectedOffset = mode===2 ? [0,0] : [0,1].map(axis=>
                model.frames[frame][iris][axis]-model.frames[frame][ball][axis]+
                (mode === 'aim' ? aimedGaze[frame][axis===0 ? 'x' : 'y'] : axis===0 ? 9 : -4));
              if (JSON.stringify(directed.eyelids.offsets[frame][side])!==JSON.stringify(expectedOffset)) {
                throw Error('Gaze used pre-head geometry or retained mutable option state');
              }
              const radius = model.frameRadii[frame][ball];
              if (!radius) continue;
              const expected = rasterEye({radius,irisRadius:model.balls[iris].visible?model.frameRadii[frame][iris]:0,
                offset:expectedOffset,pose:directed.eyelids.poses[frame][side],eyeColor:color,irisColor,lidColor:eyes.lidColor});
              const image = directed.eyeImages.get(ball).image;
              const actual = image.getContext('2d').getImageData(0,0,image.width,image.height).data;
              if (actual.some((value,i)=>value!==expected.data[i])) throw Error('Gaze offset was not wired into eye raster pixels');
            }
          }
        }
        for (const options of [{gaze:{mode:1,x:0,y:0}},{eyelids:state,gaze:{mode:1,x:NaN,y:0}},
          {eyelids:state,gaze:{mode:3}},{eyelids:state,gaze:[]},
          {eyelids:state,gaze:new Array(model.frames.length)},
          {eyelids:state,gaze:model.frames.map(()=>null)},
          {eyelids:state,gaze:model.frames.map(()=>({mode:1,x:0,y:NaN}))}]) {
          let rejected = false;
          try { new BaseTexturePreview(model,pixels,options); } catch { rejected = true; }
          if (!rejected) throw Error('Unsupported gaze options were accepted');
        }
        if (breed.name === 'Tabby') {
          const detailed = prepareBodyModel(base,{attachments:true});
          let earLines = 0;
          for (const ids of [[8,9,80,81,82,86,87,90],[10,11,83,84,85,88,89,91]]) {
            const members = new Set(ids);
            const lines = detailed.lines.filter(line=>members.has(line.start)&&members.has(line.end));
            if (lines.length !== 8 || ids.some(id=>!detailed.balls[id]?.visible)) throw Error('Original Tabby ear geometry missing');
            earLines += lines.length;
            const ear = {...detailed,whiskers:[],lines,balls:detailed.balls.map((ball,id)=>({...ball,visible:members.has(id)}))};
            const options = {time:0,angle:0,scale:2,x:320,y:400,centered:true};
            ctx.clearRect(0,0,640,480);
            drawModel(ctx,ear,options);
            const connected = ctx.getImageData(0,0,640,480).data;
            ctx.clearRect(0,0,640,480);
            drawModel(ctx,{...ear,lines:[]},options);
            const disconnected = ctx.getImageData(0,0,640,480).data;
            let surface = 0;
            for (let i=3;i<connected.length;i+=4) if (connected[i]>disconnected[i]) surface++;
            if (!surface) throw Error('Ear connectors add no visible surface beyond disconnected balls');
          }
          if (earLines !== 16) throw Error('Tabby ear surface count differs');
          tabbyEarsChecked = true;
        }
        for (const frame of new Set([0, Math.trunc(model.frames.length/2), model.frames.length-1])) {
          preview.draw(ctx,frame,false);
          for (const side of ['left','right']) {
            const {ball,iris} = eyes[side], entry = preview.eyeImages.get(ball);
            if (entry.iris !== iris) throw Error('Iris suppression differs');
            const radius = model.frameRadii[frame][ball];
            if (!radius) {
              if (entry.image !== null) throw Error('Zero-sized eye rendered');
              continue;
            }
            const image = entry.image, rgba = image.getContext('2d').getImageData(0,0,image.width,image.height).data;
            const color = [1,3,5].map(i => parseInt(eyes.lidColor.slice(i,i+2),16));
            let count = 0;
            for (let i=0;i<rgba.length;i+=4) {
              if (!rgba[i+3]) continue;
              count++;
              if (rgba[i+3] !== 255 || color.some((v,j)=>v!==rgba[i+j])) throw Error(`Closed lid leak: ${breed.id}`);
            }
            const area = nativeCircleRows(2*radius-1).reduce((n,row)=>n+row.end-row.start,0);
            if (count !== area) throw Error('Eye circle area differs');
          }
        }
        const before = ctx.getImageData(0,0,640,480).data;
        let rejected = false;
        try { preview.draw(ctx,0,false,{angle:1}); } catch (error) { rejected = /neutral preview camera/.test(error.message); }
        if (!rejected || ctx.getImageData(0,0,640,480).data.some((v,i)=>v!==before[i])) throw Error('Unsupported camera partially drew');
        plain.draw(ctx,0,false);
        const plainPixels = ctx.getImageData(0,0,640,480).data;
        new BaseTexturePreview(model,pixels,{eyelids:null}).draw(ctx,0,false);
        if (ctx.getImageData(0,0,640,480).data.some((v,i)=>v!==plainPixels[i])) throw Error('Default render changed');
        const initial = {...state,leftClosure:20,rightClosure:40};
        const timing = {initialCountdown:0,closeSample:0,reopenSample:0};
        for (const trace of [blinkTrace(initial,model.frames.length,timing),
          eyelidAimTrace(initial,eyelidExpressionTargets(initial,'sad'),model.frames.length,timing)]) {
          const timeline = trace.map(frame=>frame.eyes);
          const blinking = new BaseTexturePreview(model,pixels,{eyelids:timeline});
          for (const frame of new Set([0,1,3,5,model.frames.length-1])) {
            if (frame >= model.frames.length) continue;
            for (const textured of [false,true]) {
              blinking.draw(ctx,frame,textured);
              const actual = ctx.getImageData(0,0,640,480).data;
              new BaseTexturePreview(model,pixels,{eyelids:timeline[frame]}).draw(ctx,frame,textured);
              const expectedPixels = ctx.getImageData(0,0,640,480).data;
              const different = expectedPixels.findIndex((v,i)=>v!==actual[i]);
              if (different !== -1) throw Error(`Eye timeline differs: ${breed.id}, frame ${frame}, textured=${textured}, byte ${different}: ${actual[different]} vs ${expectedPixels[different]}`);
            }
          }
          const sparse = [...timeline]; delete sparse[0];
          for (const invalid of [[],timeline.slice(1),sparse,[null,...timeline.slice(1)]]) {
            let failed = false;
            try { new BaseTexturePreview(model,pixels,{eyelids:invalid}); } catch { failed = true; }
            if (!failed) throw Error('Invalid eye timeline accepted');
          }
        }
        if (JSON.stringify(base) !== source) throw Error('Eye preview mutated source metadata');
      }
      if (!tabbyEarsChecked) throw Error('Installed Tabby is required for the ear surface regression');
      return catalog.breeds.length;
    }""")
    print(f"PASS all {count} breeds: static/aimed gaze pixels, immutable timelines, lid coverage, eased blink/static parity; both Tabby ears retain all 16 surface connections")
    assert page.evaluate("() => localStorage.length") == 0, "Eye lab accessed browser saves"
    assert not audio_requests, f"Sound-free eye lab requested audio: {audio_requests}"
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"), "Eye controls overflow mobile"
    assert not errors, errors
    page.reload()
    expect(page.locator("#body-load")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-attachments")).to_be_checked()
    assert page.evaluate("() => localStorage.length") == 0, "Ear default changed browser saves"
    assert not errors, errors
    print("PASS isolated storage, mobile layout and zero page errors")
    context.close()
    browser.close()
