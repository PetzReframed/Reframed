"""Opt-in head geometry and texture checks using isolated Edge and local assets."""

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
    expect(page.locator("#results")).to_contain_text(re.compile(r"\d+ passed; \d+ failed"), timeout=120000)
    assert page.locator("body").get_attribute("data-test-status") == "passed", "\n".join(
        line for line in page.locator("#results").inner_text().splitlines() if line.startswith("FAIL"))
    assert errors == [], errors
    print(page.locator("#results").inner_text().splitlines()[-1])

    page.goto("http://127.0.0.1:8000/textures")
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-status")).to_have_text(
        "Left: adjusted closure 25/100, edge angle 8. Right: adjusted closure 20/100, edge angle -8.")
    page.locator("#eyelid-left-slant").fill("-17")
    page.locator("#eyelid-right-slant").fill("23")
    expect(page.locator("#eyelid-status")).to_have_text("No eyelid pose calculated.")
    page.locator("#eyelid-expression").select_option("closed")
    page.locator("#eyelid-preset").click()
    expect(page.locator("#eyelid-left-slant")).to_have_value("-17")
    expect(page.locator("#eyelid-right-slant")).to_have_value("23")
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-status")).to_have_text(
        "Left: adjusted closure 100/100, edge angle 0. Right: adjusted closure 100/100, edge angle 0.")
    page.locator("#eyelid-expression").select_option("wide")
    page.locator("#eyelid-preset").click()
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-status")).to_have_text("Left: open; no lid pass. Right: open; no lid pass.")
    page.get_by_text("Explicit eye and head rotations", exact=True).click()
    page.locator("#eyelid-head-rotation").fill("0,,0")
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-error")).to_contain_text("exactly three comma-separated integers")
    expect(page.locator("#eyelid-status")).to_have_text("No eyelid pose calculated.")
    page.locator("#eyelid-head-rotation").fill("129, 0, 0")
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-error")).to_contain_text("optional head angles")
    page.locator("#eyelid-head-rotation").fill("32, 0, 0")
    page.locator("#eyelid-expression").select_option("normal")
    page.locator("#eyelid-preset").click()
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-status")).to_have_text(
        "Left: adjusted closure 25/100, edge angle 9. Right: adjusted closure 20/100, edge angle -7.")
    expect(page.locator("#eyelid-error")).to_be_hidden()
    page.locator("#eyelid-left-closure").fill("101")
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-error")).to_contain_text("integer closure values")
    page.locator("#eyelid-left-closure").fill("20")
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-error")).to_be_hidden()
    print("PASS: eyelid presets, slant preservation, exact pose output, input errors and recovery")
    swatch = page.locator("#textures figure button").first
    expect(swatch).to_be_enabled(timeout=20000)
    swatch.click()
    page.locator("#orientation-load").click()
    expect(page.locator("#orientation-frame")).to_be_enabled(timeout=20000)
    expect(page.locator("#orientation-status")).to_contain_text("Raw rotations only")
    neutral = page.locator("#placement-canvas").screenshot()
    page.get_by_text("Explicit head-rotation experiment", exact=True).click()
    page.locator("#orientation-head").check()
    for axis, value in (("yaw", "64"), ("pitch", "16"), ("roll", "-8")):
        page.locator(f"#orientation-head-{axis}").fill(value)
    expect(page.locator("#orientation-frame")).to_be_disabled()
    page.locator("#orientation-load").click()
    expect(page.locator("#orientation-frame")).to_be_enabled(timeout=20000)
    expect(page.locator("#orientation-status")).to_contain_text("Explicit head rotation (64, 16, -8)")
    assert page.locator("#placement-canvas").screenshot() != neutral, "Head rotation did not affect swatch"
    page.locator("#orientation-head-yaw").fill("129")
    page.locator("#orientation-load").click()
    expect(page.locator("#error")).to_contain_text("Head rotation angles must be integers")
    expect(page.locator("#orientation-frame")).to_be_disabled()
    page.locator("#orientation-head").uncheck()
    page.locator("#orientation-load").click()
    expect(page.locator("#orientation-frame")).to_be_enabled(timeout=20000)
    expect(page.locator("#error")).to_be_hidden()
    assert page.locator("#placement-canvas").screenshot() == neutral, "Opt-out did not restore the neutral swatch"

    inventory = page.evaluate("""async () => {
      const {prepareBodyModel, prepareNativeShading, prepareNativeDepthOrder,
        prepareNativeGroupTimeline, prepareNativeBallStateTimeline, readNativeLookState,
        BaseTexturePreview, bodyTextureRequests} = await import('/petz/texture-body.js');
      const {createNativeDepthOrderState} = await import('/shared/renderer.js');
      const {rotateHeadPoint, rotateNativeActorPoint, nativeActorTilt} = await import('/shared/texture-orientation.js');
      const {NativeFuzzLookup} = await import('/shared/ball-surface.js');
      const {NativeLineFuzzLookup,rasterNativeWhisker} = await import('/shared/line-surface.js');
      const get = async (url,options) => {
        const response = await fetch(url,options);
        if (!response.ok) throw Error(`Head inventory request failed: ${response.status} ${url}`);
        return response.json();
      };
      const loadPixels = async (breedId,requests) => {
        const pixels=new Map();
        for(const [key,request] of requests) {
          const response=await fetch(`/api/texture/${breedId}?index=${request.index}&color=${request.color}`);
          if(!response.ok) throw Error(`Coat failed: ${key}, ${response.status}`);
          const image=await createImageBitmap(await response.blob());
          const canvas=new OffscreenCanvas(image.width,image.height),context=canvas.getContext('2d');
          context.drawImage(image,0,0);image.close();
          pixels.set(key,context.getImageData(0,0,canvas.width,canvas.height));
        }
        return pixels;
      };
      const catalog = await get('/api/catalog');
      const neutralActor = {yaw:0,pitch:0,roll:0,tilt:0};
      const neutralCoordinates = {scaleOffsets:[0,0,0],auxiliaryRotation:neutralActor};
      let actorFrames=0, materialFrames=0, stateFrames=0, viewportRejected=0, viewportChanges=0, lineClamps=0, lineViewportChanges=0;
      let whiskerRasters=0,whiskerPixels=0,whiskerRejected=0,whiskerChanges=0;
      let twitchChanges=0,twitchSurfaces=0;
      let seededFrames=0,seededMaterialFrames=0;
      let outlineSurfaces=0,outlinePixels=0;
      const seededChanges=[0,0,0],seeds=[0,1,0xffffffff];
      const whiskerBreeds=new Set();
      for (const breed of catalog.breeds) {
        const base = await get(`/api/texture-model/${breed.id}?animation=1`);
        const before = JSON.stringify(base);
        let actorModel, neutralModel, eyeBallStates;
        if (base.headRotation.pivot !== (breed.species === 'cat' ? 36 : 54)) throw Error('Wrong native neck pivot');
        for (const attachments of [false, true]) {
          const options = {attachments, projections: true, moves: true, head: true,
            extensions: true, legs: true, ears: true, feet: true};
          const plain = prepareBodyModel(base, options);
          const rotations = base.frames.map((_, frame) => [frame % 2 ? -32 : 32, 16, -8]);
          const turned = prepareBodyModel(base, {...options, headRotations: rotations});
          const neutral = prepareBodyModel(base, {...options, headRotations: base.frames.map(() => [0,0,0])});
          if (JSON.stringify(neutral.frames) !== JSON.stringify(plain.frames)) throw Error('Neutral geometry changed');
          const members = new Set(turned.headRotationBalls);
          for (let frame = 0; frame < plain.frames.length; frame++) {
            for (let ball = 0; ball < plain.balls.length; ball++) {
              const expected = members.has(ball)
                ? rotateHeadPoint(plain.frames[frame][ball], rotations[frame], plain.frames[frame][base.headRotation.pivot])
                    .map(value => (value << 16) >> 16)
                : plain.frames[frame][ball];
              if (JSON.stringify(turned.frames[frame][ball]) !== JSON.stringify(expected)) {
                throw Error(`Wrong head geometry: ${breed.id} frame ${frame} ball ${ball}`);
              }
            }
          }
          const scaled = prepareBodyModel(base, {...options, sizes: true, scales: true, headRotations: rotations});
          if (JSON.stringify(scaled.frameRotations) !== JSON.stringify(plain.frameRotations)) throw Error('Raw rotations changed');
          const unturnedSized = prepareBodyModel(base, {...options, sizes: true, scales: true});
          if (JSON.stringify(scaled.frameRadii) !== JSON.stringify(unturnedSized.frameRadii)) throw Error('Head rotation changed sizes');
          for (let frame = 0; frame < turned.frames.length; frame++) {
            for (let ball = 0; ball < turned.balls.length; ball++) {
              const expected = ball >= base.baseBallCount && turned.balls[ball].addGroup !== 0
                ? [0x5000, 0x5000, 0x5000]
                : turned.frames[frame][ball].map(value => ((Math.imul(value, scaled.scaleStats.points) >> 8) << 16) >> 16);
              if (JSON.stringify(scaled.frames[frame][ball]) !== JSON.stringify(expected)) throw Error('Head rotation applied after scale');
            }
          }
          const actors=base.frames.map((_,frame)=>({yaw:frame%2?24:-24,pitch:16,roll:-8,tilt:frame%3?"auto":3}));
          const resolvedActors=actors.map((rotation,frame)=>({...rotation,tilt:rotation.tilt==="auto"
            ? nativeActorTilt(base.actorTilt.base,rotation.yaw,turned.frameRotations[frame][base.actorTilt.referenceBall])
            : rotation.tilt}));
          const modifiers=base.frames.map((_,frame)=>({scaleOffsets:[64,-32,frame%2?48:-48],
            auxiliaryRotation:{yaw:frame%2?16:-16,pitch:-8,roll:4,tilt:2}}));
          const actor=prepareBodyModel(base,{...options,sizes:true,scales:true,headRotations:rotations,actorRotations:actors,
            coordinateTransforms:modifiers});
          const neutralActorModel=prepareBodyModel(base,{...options,sizes:true,scales:true,headRotations:rotations,
            actorRotations:base.frames.map(()=>neutralActor),coordinateTransforms:base.frames.map(()=>neutralCoordinates)});
          if(JSON.stringify(neutralActorModel.frames)!==JSON.stringify(scaled.frames) ||
            JSON.stringify(actor.frameRadii)!==JSON.stringify(scaled.frameRadii) ||
            JSON.stringify(actor.frameRotations)!==JSON.stringify(scaled.frameRotations) ||
            JSON.stringify(actor.actorRotationFrames)!==JSON.stringify(resolvedActors) ||
            JSON.stringify(actor.coordinateTransformFrames)!==JSON.stringify(modifiers)) {
            throw Error('Actor transform changed neutral geometry, radii or raw rotations');
          }
          for(let frame=0;frame<actor.frames.length;frame++) {
            actorFrames++;
            for(let ball=0;ball<actor.balls.length;ball++) {
              const expected=ball>=base.baseBallCount && actor.balls[ball].addGroup!==0
                ? [0x5000,0x5000,0x5000]
                : rotateNativeActorPoint(rotateNativeActorPoint(turned.frames[frame][ball].map((value,axis)=>
                    Math.imul(value,(scaled.scaleStats.points+modifiers[frame].scaleOffsets[axis])|0)>>8),
                    modifiers[frame].auxiliaryRotation),resolvedActors[frame]).map(value=>(value<<16)>>16);
              if(actor.frames[frame][ball].join()!==expected.join()) {
                throw Error(`Actor geometry order differs: ${breed.id} frame ${frame} ball ${ball}`);
              }
            }
          }
          if(attachments) {
            actorModel=actor; neutralModel=scaled;
            const definitions=plain.attachments.balls;
            const groupInput={projections:false,
              state:createNativeDepthOrderState(base.baseBallCount,plain.balls.length),
              geometry:{offsets:definitions.map(ball=>ball.offset.slice()),diameters:definitions.map(ball=>ball.sizeValue),
                addedActivity:definitions.map(()=>0)},
              frames:plain.frames.map((points,frame)=>({
                commands:frame?[]:[{group:0,value:100,force:false}],
                pose:{points,rotations:plain.frameRotations[frame]},forceReset:false,
                pointScale:scaled.scaleStats.points,headRotation:rotations[frame],
                actorRotation:actors[frame],coordinateTransform:modifiers[frame],
                sizing:{baseDiameters:base.sizing.baseSizes,
                  sizeOffsets:[...base.sizing.sizeOffsets.slice(0,base.baseBallCount),...definitions.map(()=>0)],
                  radii:actor.frameRadii[frame],scale:scaled.scaleStats.balls,
                  drawSmallBalls:base.sizing.drawSmallBalls,changes:base.sizing.changes[frame],
                  eyeOffsets:[{ball:base.eyes.right.ball,delta:frame%3-1},{ball:base.eyes.left.ball,delta:1-frame%3}]},
              }))};
            const stateInput={...groupInput,eyeSizesFromState:true,frames:groupInput.frames.map((snapshot,index)=>{
              const {pointScale,headRotation,actorRotation,coordinateTransform,sizing,...frame}=snapshot;
              const {scale,eyeOffsets,...sizes}=sizing;
              const ballState=new Uint8Array(0x134),view=new DataView(ballState.buffer);
              const write=(offset,value)=>view.setInt32(offset,value,true);
              write(0x14,pointScale);write(0x3c,scale);
              write(0x6c,0x12340000|(eyeOffsets[0].delta&0xffff));
              write(0x68,0x43210000|(eyeOffsets[1].delta&0xffff));
              write(0x60,7);write(0x64,-11);
              write(0x74,index%3===0?0:index%3===1?100:30);
              write(0x70,index%3===0?0:index%3===1?100:70);
              write(0x88,index%3);write(0x80,2);write(0x84,-1);
              coordinateTransform.scaleOffsets.forEach((value,axis)=>write(8+axis*4,value));
              headRotation.forEach((value,axis)=>write(0x54+axis*4,value));
              for(const [rotation,offset] of [[actorRotation,0x40],[coordinateTransform.auxiliaryRotation,0xa4]]) {
                write(offset,rotation.yaw);write(offset+8,rotation.pitch);write(offset+4,rotation.roll);
                write(offset+12,rotation.tilt==="auto"?99:rotation.tilt);
              }
              ballState[0x50]=actorRotation.tilt==="auto"?0:0x80;
              return {...frame,sizing:sizes,ballState};
            })};
            const stateBefore=JSON.stringify(stateInput),fromState=prepareNativeBallStateTimeline(plain,stateInput);
            eyeBallStates=fromState.ballStates;
            const explicit=prepareNativeGroupTimeline(plain,groupInput);
            if(JSON.stringify(fromState.model)!==JSON.stringify(explicit.model) ||
              JSON.stringify(fromState.state)!==JSON.stringify(explicit.state) ||
              JSON.stringify(fromState.geometry)!==JSON.stringify(explicit.geometry) ||
              JSON.stringify(stateInput)!==stateBefore) throw Error(`BallState geometry bridge differs: ${breed.id}`);
            fromState.ballStates.forEach((state,frame)=>{
              if(new DataView(state.buffer).getInt32(0x4c,true)!==explicit.model.actorRotationFrames[frame].tilt) {
                throw Error(`BallState tilt write-back differs: ${breed.id} frame ${frame}`);
              }
              stateFrames++;
            });
          }
        }
        actorModel.frames.forEach((points,frame)=>{
          for(const {start,end} of actorModel.whiskers) {
            const root=actorModel.balls[start],tip=actorModel.balls[end];
            if(!root.visible || !actorModel.frameRadii[frame][start] || (tip.addGroup!==undefined && tip.addGroup!==0)) continue;
            const [ax,ay]=points[start],[bx,by]=points[end];
            const image=rasterNativeWhisker({a:{x:ax,y:ay},b:{x:bx,y:by},color:tip.color});
            if(ax===bx && ay===by) {if(image!==null) throw Error('Coincident real whisker produced pixels');continue;}
            const count=image.data.filter((value,index)=>index%4===3 && value===255).length;
            if(count!==Math.max(Math.abs(bx-ax),Math.abs(by-ay))+1 ||
              image.data.some((value,index)=>index%4===3 && value!==0 && value!==255)) {
              throw Error('Real whisker lost inclusive integer coverage');
            }
            whiskerRasters++;whiskerPixels+=count;whiskerBreeds.add(breed.id);
          }
        });
        if(breed.name==='Calico') {
          if(!actorModel.paintballs.length) throw Error('Calico paint material fixture is missing');
          const irisMarked={...actorModel,paintballs:[...actorModel.paintballs,
            ...['left','right'].map((side,index)=>({...actorModel.paintballs[0],
              ball:actorModel.eyes[side].iris,texture:998+index}))]};
          const models=[neutralModel,actorModel,irisMarked].map(model=>prepareNativeDepthOrder(prepareNativeShading(model,10)));
          const requests=new Map(models.flatMap(model=>[...bodyTextureRequests(model,
            {lineCoats:true,paintballs:true,eyePass:true})]));
          if([...requests.values()].some(request=>request.index>=998)) throw Error('Native iris paint requested an unused coat');
          const pixels=await loadPixels(breed.id,requests);
          const settings={fur:new NativeFuzzLookup(()=>4),lineFur:new NativeLineFuzzLookup(()=>4),paintballs:true,
            eyelids:{leftClosure:40,rightClosure:40,leftSlant:10,rightSlant:10}};
          const outlineIds=[77,78],outlineSettings={...settings,paintballs:false};
          const legacyOutlines=prepareNativeDepthOrder(prepareNativeShading({
            ...actorModel,balls:actorModel.balls.map((ball,index)=>
              outlineIds.includes(index)?{...ball,outlineColor:'#ffffff'}:ball)},10));
          const correctedOutline=new BaseTexturePreview(models[1],pixels,outlineSettings);
          const legacyOutline=new BaseTexturePreview(legacyOutlines,pixels,outlineSettings);
          const outlineContext=new OffscreenCanvas(480,400).getContext('2d');
          for(const frame of [0,models[1].frames.length-1]) {
            correctedOutline.draw(outlineContext,frame,false);
            legacyOutline.draw(outlineContext,frame,false);
            for(const index of outlineIds) {
              const ball=models[1].balls[index];
              if(!ball.visible || ball.outline!==0 || ball.outlineColor!=='#000000') {
                throw Error(`Calico ${index} lost its native one-sided black outline`);
              }
              const readSurface=preview=>{
                const image=preview.surfaces.get(index)?.image;
                if(!image) throw Error(`Missing Calico outline surface ${index}`);
                return image.getContext('2d').getImageData(0,0,image.width,image.height).data;
              };
              const actual=readSurface(correctedOutline),legacy=readSurface(legacyOutline);
              if(actual.length!==legacy.length) throw Error('Palette correction changed surface dimensions');
              let changed=0;
              for(let at=0;at<actual.length;at+=4) {
                if(actual[at+3]!==legacy[at+3]) throw Error('Palette correction changed circle coverage');
                if([0,1,2].some(channel=>actual[at+channel]!==legacy[at+channel])) {
                  if(actual[at+3]!==255 || [0,1,2].some(channel=>
                    actual[at+channel]!==0 || legacy[at+channel]!==255)) {
                    throw Error('Palette correction changed a pixel other than white outline to black');
                  }
                  changed++;
                }
              }
              if(!changed) throw Error('Calico outline correction did not change visible surface pixels');
              outlineSurfaces++;outlinePixels+=changed;
            }
          }
          const [plain,rotated,irisSkipped]=models.map(model=>new BaseTexturePreview(model,pixels,settings));
          const decodedEyes=eyeBallStates.map(readNativeLookState);
          const manualEyes=new BaseTexturePreview(models[1],pixels,{...settings,
            eyelids:decodedEyes.map(look=>look.eyelids),gaze:decodedEyes.map(look=>look.gaze)});
          const stateEyes=new BaseTexturePreview(models[1],pixels,{...settings,eyelids:null,eyeBallStates});
          const viewportSettings={...settings,eyelids:null,eyeBallStates,
            ballViewport:{left:-32768,top:-32768,right:32767,bottom:32767}};
          const wideViewport=new BaseTexturePreview(models[1],pixels,viewportSettings);
          const bounded=new BaseTexturePreview(models[1],pixels,{...viewportSettings,
            ballViewport:{...viewportSettings.ballViewport,right:0}});
          const wideLines=new BaseTexturePreview(models[1],pixels,{...viewportSettings,
            lineViewport:viewportSettings.ballViewport});
          const lineViewport={...viewportSettings.ballViewport,right:0};
          const boundedLines=new BaseTexturePreview(models[1],pixels,{...settings,eyelids:null,eyeBallStates,lineViewport});
          const combined=new BaseTexturePreview(models[1],pixels,{...settings,eyelids:null,eyeBallStates,
            lineViewport,ballViewport:lineViewport});
          const whiskerSettings={...settings,eyelids:null,eyeBallStates,nativeWhiskers:true};
          const nativeWhiskers=new BaseTexturePreview(models[1],pixels,whiskerSettings);
          const wideWhiskers=new BaseTexturePreview(models[1],pixels,{...whiskerSettings,
            whiskerViewport:viewportSettings.ballViewport});
          const boundedWhiskers=new BaseTexturePreview(models[1],pixels,{...whiskerSettings,whiskerViewport:lineViewport});
          const twitchFrames=models[1].frames.map((_,frame)=>({counter:frame*2,
            samples:models[1].whiskers.map((_,index)=>(frame+index)%6*4)}));
          const twitchStates=twitchFrames.map((row,frame)=>{
            const ballState=new Uint8Array(eyeBallStates[frame]);
            new DataView(ballState.buffer).setInt32(4,row.counter,true);
            return {ballState,samples:row.samples};
          });
          const twitched=new BaseTexturePreview(models[1],pixels,{...whiskerSettings,whiskerTwitchFrames:twitchStates});
          const allViewports=new BaseTexturePreview(models[1],pixels,{...whiskerSettings,
            ballViewport:lineViewport,lineViewport,whiskerViewport:lineViewport,whiskerTwitchFrames:twitchStates});
          const context=new OffscreenCanvas(480,400).getContext('2d',{willReadFrequently:true});
          const read=()=>context.getImageData(0,0,480,400).data;
          const captures=[],eyeCaptures=[],viewportCaptures=[],lineCaptures=[],combinedCaptures=[];
          const whiskerCaptures=[],whiskerViewportCaptures=[],allCaptures=[],twitchCaptures=[];
          for(let frame=0;frame<actorModel.frames.length;frame++) {
            plain.draw(context,frame,true);const original=read();
            rotated.draw(context,frame,true);const pixels=read();
            if(!pixels.some((value,index)=>value!==original[index]) ||
              !pixels.some((value,index)=>index%4===3 && value>48)) throw Error('Actor material frame did not visibly rotate');
            irisSkipped.draw(context,frame,true);const skipped=read();
            if(!skipped.every((value,index)=>value===pixels[index]) ||
              JSON.stringify(irisSkipped.paintballStats)!==JSON.stringify(rotated.paintballStats)) {
              throw Error('Native iris paint dispatch changed real-breed material pixels or counts');
            }
            captures.push(pixels);materialFrames++;
            manualEyes.draw(context,frame,true);const expectedEyes=read();
            stateEyes.draw(context,frame,true);const actualEyes=read();
            if(!actualEyes.every((value,index)=>value===expectedEyes[index])) throw Error('BallState eye playback differs from decoded fields');
            eyeCaptures.push(actualEyes);
            wideViewport.draw(context,frame,true);
            if(!read().every((value,index)=>value===actualEyes[index])) throw Error('Admitting viewport changed real material pixels');
            wideLines.draw(context,frame,true);
            if(!read().every((value,index)=>value===actualEyes[index])) throw Error('Wide line viewport changed real material pixels');
            boundedLines.draw(context,frame,true);const linePixels=read();
            lineCaptures.push(linePixels);
            if(linePixels.some((value,index)=>value!==actualEyes[index])) lineViewportChanges++;
            for(const [index,surface] of boundedLines.lineSurfaces) {
              const original=stateEyes.lineSurfaces.get(index);
              if(surface===null) {if(original!==null) lineClamps++;continue;}
              const [x,y]=models[1].frames[frame][models[1].lines[index].start];
              if(x+surface.offsetX<lineViewport.left || x+surface.offsetX+surface.image.width>lineViewport.right ||
                y+surface.offsetY<lineViewport.top || y+surface.offsetY+surface.image.height>lineViewport.bottom) {
                throw Error('Clamped real line surface crossed viewport bounds');
              }
              if(!original || surface.image.width!==original.image.width || surface.image.height!==original.image.height ||
                surface.offsetX!==original.offsetX || surface.offsetY!==original.offsetY) lineClamps++;
            }
            combined.draw(context,frame,true);combinedCaptures.push(read());
            nativeWhiskers.draw(context,frame,true);const whiskerFrame=read();
            whiskerCaptures.push(whiskerFrame);
            if(whiskerFrame.some((value,index)=>value!==actualEyes[index])) whiskerChanges++;
            twitched.draw(context,frame,true);const twitchFrame=read();
            twitchCaptures.push(twitchFrame);
            if(twitchFrame.some((value,index)=>value!==whiskerFrame[index])) twitchChanges++;
            for(const [index,surface] of twitched.whiskerSurfaces) {
              const {start,end}=models[1].whiskers[index],[ax,ay]=models[1].frames[frame][start];
              let [bx,by]=models[1].frames[frame][end];
              const squared=(ax-bx)**2+(by-ay)**2,record=twitchFrames[frame];
              if(squared && record.counter%6===0) {
                const factor=(record.samples[index]>>2)%6-3;
                const rounded=n=>Math.sign(n)*(Number(n*n>=squared)+Number(n*n>=9*squared));
                const ox=rounded((by-ay)*factor),oy=rounded((ax-bx)*factor);
                bx+=ox;by+=oy;
              }
              const expected=rasterNativeWhisker({a:{x:ax,y:ay},b:{x:bx,y:by},
                color:models[1].nativeShading.frames[frame].balls[end].color});
              if(expected===null) {if(surface!==null) throw Error('Coincident real twitch drew a surface');continue;}
              if(surface.image.width!==expected.width || surface.image.height!==expected.height ||
                surface.offsetX!==expected.offsetX || surface.offsetY!==expected.offsetY ||
                surface.image.getContext('2d').getImageData(0,0,expected.width,expected.height).data.some((v,i)=>v!==expected.data[i])) {
                throw Error('Real twitch pixels differ from independently rounded endpoint oracle');
              }
              twitchSurfaces++;
            }
            wideWhiskers.draw(context,frame,true);
            if(!read().every((value,index)=>value===whiskerFrame[index])) throw Error('Wide whisker port changed native pixels');
            boundedWhiskers.draw(context,frame,true);whiskerViewportCaptures.push(read());
            for(const [index,surface] of boundedWhiskers.whiskerSurfaces) {
              const row=models[1].whiskers[index],a=models[1].frames[frame][row.start],b=models[1].frames[frame][row.end];
              const admitted=[a,b].every(([x,y])=>x>=lineViewport.left && x<lineViewport.right &&
                y>=lineViewport.top && y<lineViewport.bottom) && (a[0]!==b[0] || a[1]!==b[1]);
              if((surface!==null)!==admitted) throw Error('Real whisker endpoint admission differs from native port');
              if(!admitted) whiskerRejected++;
            }
            allViewports.draw(context,frame,true);allCaptures.push(read());
            bounded.draw(context,frame,true);const viewportPixels=read();
            viewportCaptures.push(viewportPixels);
            if(viewportPixels.some((value,index)=>value!==actualEyes[index])) viewportChanges++;
            models[1].balls.forEach((ball,index)=>{
              const radius=models[1].frameRadii[frame][index];
              if(!ball.visible || ball.whiskerTip || !radius) return;
              const extent=Math.min(radius*2,128-Math.max(0,Math.min(7,ball.fuzz)));
              const accepted=models[1].frames[frame][index][0]-Math.trunc(extent/2)+extent<=0;
              if(bounded.ballAdmission[frame][index]!==accepted ||
                (accepted ? !bounded.surfaces.get(index)?.image : bounded.surfaces.get(index)!==null)) {
                throw Error('Real ball viewport differs from capped-rectangle admission');
              }
              if(!accepted) viewportRejected++;
            });
            bounded.paintballs.rows.forEach((mark,index)=>{
              if(!bounded.ballAdmission[frame][mark.ball] && bounded.paintballs.frames[frame][index]!==null) {
                throw Error('Rejected real parent advanced paint rendering');
              }
            });
            for(const side of ['left','right']) {
              const ball=models[1].eyes[side].ball;
              if(!bounded.ballAdmission[frame][ball] && bounded.eyeImages.get(ball).image!==null) {
                throw Error('Rejected real eye still drew iris/lid');
              }
            }
          }
          for(let frame=actorModel.frames.length-1;frame>=0;frame--) {
            rotated.draw(context,frame,false);rotated.draw(context,frame,true);const replay=read();
            if(!replay.every((value,index)=>value===captures[frame][index])) throw Error('Actor material replay changed pixels');
            irisSkipped.draw(context,frame,false);irisSkipped.draw(context,frame,true);const skipped=read();
            if(!skipped.every((value,index)=>value===captures[frame][index])) throw Error('Skipped iris paint changed replay');
            stateEyes.draw(context,frame,false);stateEyes.draw(context,frame,true);const eyeReplay=read();
            if(!eyeReplay.every((value,index)=>value===eyeCaptures[frame][index])) throw Error('BallState eye playback changed on replay');
            bounded.draw(context,frame,false);bounded.draw(context,frame,true);
            if(!read().every((value,index)=>value===viewportCaptures[frame][index])) throw Error('Viewport replay changed pixels');
            boundedLines.draw(context,frame,false);boundedLines.draw(context,frame,true);
            if(!read().every((value,index)=>value===lineCaptures[frame][index])) throw Error('Line viewport replay changed pixels');
            combined.draw(context,frame,false);combined.draw(context,frame,true);
            if(!read().every((value,index)=>value===combinedCaptures[frame][index])) throw Error('Combined viewport replay changed pixels');
            for(const [preview,expected] of [[nativeWhiskers,whiskerCaptures],[boundedWhiskers,whiskerViewportCaptures],
              [allViewports,allCaptures],[twitched,twitchCaptures]]) {
              preview.draw(context,frame,false);preview.draw(context,frame,true);
              if(!read().every((value,index)=>value===expected[frame][index])) throw Error('Native whisker/all-viewport replay changed pixels');
            }
          }
        }
        const seededModels=[];
        for(const [index,seed] of seeds.entries()) {
          const suffix=`variationSeed=${seed}`;
          const url=`/api/texture-model/${breed.id}?animation=1&${suffix}`;
          const [selected,age,scales]=await Promise.all([get(url),
            get(`/api/age-anatomy/${breed.id}?${suffix}`),get(`/api/age-scales/${breed.id}?${suffix}`)]);
          if([selected,age,scales].some(value=>value.source.variationSeed!==seed) ||
            JSON.stringify(age.adult)!==JSON.stringify(selected.scales) ||
            JSON.stringify(scales.adult)!==JSON.stringify(age.adult) ||
            JSON.stringify(scales.juvenile)!==JSON.stringify(age.juvenile)) throw Error('Seeded age/model mismatch');
          const prepared=prepareBodyModel(selected,{attachments:true,projections:true,moves:true,head:true,
            extensions:true,legs:true,ears:true,feet:true,sizes:true,scales:true});
          if(!prepared.frames.every(points=>points.every(point=>point.every(Number.isFinite)))) {
            throw Error(`Non-finite seeded geometry: ${breed.id}, ${seed}`);
          }
          seededFrames+=prepared.frames.length;
          seededChanges[index]+=Number(Object.entries(base).some(([key,value])=>
            !['source','limitations'].includes(key) && JSON.stringify(value)!==JSON.stringify(selected[key])));
          if(JSON.stringify(await get(url))!==JSON.stringify(selected)) throw Error('Seeded HTTP replay changed');
          if(breed.name==='Calico') {
            const description=await get(`/api/textures/${breed.id}?${suffix}`);
            if(description.source.variationSeed!==seed) throw Error('Inventory lost its explicit seed');
            const balls=[...selected.balls,...selected.attachments.balls];
            const marks=[...selected.paintballs,...selected.attachments.paintballs];
            for(const texture of description.textures) {
              if(!texture.available) throw Error('Calico seeded texture fixture is missing');
              const used=balls.flatMap((ball,i)=>ball.texture===texture.index?[i]:[]);
              const colors=[...new Set([...used.map(i=>balls[i].colorIndex),
                ...marks.filter(mark=>mark.texture===texture.index).map(mark=>mark.colorIndex)]
                .filter(color=>color>=10 && color<150))].sort((a,b)=>a-b);
              if(JSON.stringify(used)!==JSON.stringify(texture.balls) ||
                JSON.stringify(colors)!==JSON.stringify(texture.swatches.map(swatch=>swatch.color))) {
                throw Error('Seeded inventory differs from selected material rows');
              }
            }
            const ids=[selected.resourceFrameIds[0],selected.resourceFrameIds.at(-1),selected.resourceFrameIds[0]];
            const [trace,geometry]=await Promise.all([
              get(`/api/frames/${breed.id}?${suffix}`,{method:'POST',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({frameIds:ids})}),
              get(`/api/breeds/${breed.id}?animation=1&${suffix}`)]);
            if(trace.source.variationSeed!==seed || geometry.source.variationSeed!==seed ||
              JSON.stringify(trace.frameIds)!==JSON.stringify(ids) ||
              JSON.stringify(trace.frames[0])!==JSON.stringify(trace.frames[2]) ||
              JSON.stringify(trace.frames[0].slice(0,selected.baseBallCount))!==JSON.stringify(selected.frames[0]) ||
              JSON.stringify(geometry.frames[0].slice(0,selected.baseBallCount))!==JSON.stringify(selected.frames[0])) {
              throw Error('Seeded animation/global-frame geometry differs');
            }
            seededModels.push(prepareNativeDepthOrder(prepareNativeShading(prepared,10)));
          }
        }
        if(seededModels.length) {
          const requests=new Map(seededModels.flatMap(model=>[...bodyTextureRequests(model,
            {lineCoats:true,paintballs:true,eyePass:true})]));
          const pixels=await loadPixels(breed.id,requests);
          const settings={fur:new NativeFuzzLookup(()=>4),lineFur:new NativeLineFuzzLookup(()=>4),paintballs:true,
            eyelids:{leftClosure:0,rightClosure:0,leftSlant:0,rightSlant:0}};
          const previews=seededModels.map(model=>new BaseTexturePreview(model,pixels,settings));
          const context=new OffscreenCanvas(480,400).getContext('2d',{willReadFrequently:true});
          const read=()=>context.getImageData(0,0,480,400).data;
          const captures=previews.map((preview,index)=>[0,seededModels[index].frames.length-1].map(frame=>{
            preview.draw(context,frame,true);
            const data=read();
            if(!data.some((value,i)=>i%4===3 && value>48)) throw Error('Seeded material frame is empty');
            seededMaterialFrames++;
            return data;
          }));
          if(captures[0][0].every((value,i)=>value===captures[1][0][i])) throw Error('Changing Calico seed did not change pixels');
          previews.forEach((preview,index)=>[0,seededModels[index].frames.length-1].forEach((frame,slot)=>{
            preview.draw(context,frame,true);
            if(!read().every((value,i)=>value===captures[index][slot][i])) throw Error('Seeded material replay changed');
          }));
        }
        if (JSON.stringify(base) !== before ||
          JSON.stringify(await get(`/api/texture-model/${breed.id}?animation=1`))!==before) {
          throw Error('Seeded preparation mutated default metadata');
        }
      }
      if(!materialFrames) throw Error('Calico actor material fixture was not exercised');
      if(!viewportRejected || !viewportChanges) throw Error('Real material viewport did not exercise rejection and changed pixels');
      if(!lineClamps || !lineViewportChanges) throw Error('Real line viewport did not clamp connecting surfaces and change pixels');
      if(!whiskerRasters || !whiskerRejected || !whiskerChanges) throw Error('Real whisker raster/admission paths were not exercised');
      if(!twitchChanges || !twitchSurfaces) throw Error('Explicit native twitch trace did not exercise changed pixels');
      if(JSON.stringify(seededChanges)!=='[22,23,23]' || seededMaterialFrames!==6) throw Error('Seeded coverage changed');
      if(outlineSurfaces!==4 || outlinePixels!==28) throw Error('Native outline correction coverage changed');
      return {breeds:catalog.breeds.length,actorFrames,materialFrames,stateFrames,viewportRejected,viewportChanges,lineClamps,lineViewportChanges,
        whiskerBreeds:whiskerBreeds.size,whiskerRasters,whiskerPixels,whiskerRejected,whiskerChanges,twitchChanges,twitchSurfaces,
        seededFrames,seededMaterialFrames,outlineSurfaces,outlinePixels};
    }""")
    print(f"PASS: {inventory['breeds']} breeds, {inventory['actorFrames']} head/scale-offset/auxiliary/actor geometry frames; "
          f"{inventory['materialFrames']} Calico actor frames with coats, eyes, paint, shading, depth, iris-paint skipping, BallState eye playback and replay")
    print(f"PASS: {inventory['stateFrames']} real-breed frames through BallState/group geometry, eye sizes and tilt write-back")
    print(f"PASS: {inventory['viewportRejected']} real circle rejections across {inventory['viewportChanges']} changed frames; "
          "admitted pixels, parent dispatch and viewport replay preserved")
    print(f"PASS: {inventory['lineClamps']} real connecting surfaces clamped across {inventory['lineViewportChanges']} changed frames; "
          "wide pixels, bounds and separate/combined replay preserved")
    print(f"PASS: {inventory['whiskerRasters']} native whiskers / {inventory['whiskerPixels']} pixels across {inventory['whiskerBreeds']} breeds; "
          f"{inventory['whiskerRejected']} Calico rejections and {inventory['whiskerChanges']} changed native frames; wide/all-viewport replay preserved")
    print(f"PASS: {inventory['twitchSurfaces']} Calico BallState-driven twitch surfaces match independent endpoint rounding; "
          f"{inventory['twitchChanges']} changed frames and exact explicit-input replay")
    print(f"PASS: {inventory['seededFrames']} seeded HTTP geometry frames, matching age/inventory/trace metadata, "
          f"{inventory['seededMaterialFrames']} Calico material frames, changed pixels and exact replay; defaults preserved")
    print(f"PASS: {inventory['outlineSurfaces']} Calico surfaces / {inventory['outlinePixels']} outline pixels "
          "corrected from white to black; dimensions, coverage and other pixels preserved")

    page.get_by_text("Explicit body head rotation", exact=True).click()
    for option in ("attachments", "projections", "moves", "head", "extensions", "legs", "ears", "feet", "sizes"):
        page.locator(f"#body-{option}").check()
    page.locator("#body-scale").select_option("breed")
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=20000)
    body_neutral = page.locator("#body-canvas").screenshot()
    page.locator("#body-head-rotation").check()
    page.locator("#body-head-yaw").fill("32")
    page.locator("#body-head-pitch").fill("16")
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-status")).to_contain_text("around neck 36", timeout=20000)
    expect(page.locator("#error")).to_be_hidden()
    assert page.locator("#body-canvas").screenshot() != body_neutral, "Head geometry did not visibly change"
    page.locator("#body-head-yaw").fill("129")
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("Body head rotation angles must be integers")
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-head-rotation").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=20000)
    assert page.locator("#body-canvas").screenshot() == body_neutral, "Body head opt-out changed default geometry"
    pending = []
    def hold_body(route):
        pending.append(route)

    context.route("**/api/texture-model/**", hold_body)
    with page.expect_request("**/api/texture-model/**"):
        page.locator("#body-load").click()
    page.locator("#body-head-rotation").check()
    page.locator("#body-head-yaw").fill("16")
    for route in pending:
        route.continue_()
    context.unroute("**/api/texture-model/**", hold_body)
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=20000)
    expect(page.locator("#body-status")).to_contain_text("Head rotation:")
    expect(page.locator("#error")).to_be_hidden()
    page.locator("#body-head-aim").check()
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=20000)
    expect(page.locator("#body-status")).to_contain_text("Head angles: 3, 3, 0.")
    page.locator("#body-frame").evaluate("""input => {
      input.value = '1';
      input.dispatchEvent(new Event('input', {bubbles: true}));
    }""")
    expect(page.locator("#body-status")).to_contain_text("Head angles: 9, 9, 0.")
    page.locator("#body-frame").evaluate("""input => {
      input.value = '0';
      input.dispatchEvent(new Event('input', {bubbles: true}));
    }""")
    expect(page.locator("#body-status")).to_contain_text("Head angles: 3, 3, 0.")
    assert page.evaluate("localStorage.length") == 0, "Texture experiment accessed a pet save"
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Mobile controls overflow"
    assert errors == [], errors
    browser.close()
    print("PASS: real head swatch/body, native aim and scrub, cancellation, bounds, opt-out, storage and mobile")
