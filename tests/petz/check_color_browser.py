"""Read-only native color-state probes against every imported paint definition."""

import re
import struct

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
    result = page.evaluate("""async () => {
      const {readNativeColorState,nativePaintballColor,applyNativeColorState,NATIVE_COLOR_STATE_BYTES,
        createNativeShadeState,stepNativeShadeState,nativeShadedColor,nativeSignedRound} = await import('/petz/color-state.js');
      const {prepareBodyModel,bodyTextureRequests,BaseTexturePreview,nativeFrameBounds,nativeShadeFrame,prepareNativeShading,prepareNativeDepthOrder,
        prepareNativeAddedActivity,prepareNativeGroupTimeline,setNativeAddedGroupGeometry,stepNativeAddedPose,stepNativeFrameRadii,rawAttachmentModel} = await import('/petz/texture-body.js');
      const {NativeFuzzLookup} = await import('/shared/ball-surface.js');
      const {NativeLineFuzzLookup} = await import('/shared/line-surface.js');
      const {createNativeDepthOrder,stepNativeDepthOrder,createNativeDepthOrderState} = await import('/shared/renderer.js');
      const get = async url => {
        const response = await fetch(url);
        if (!response.ok) throw Error(`Asset failed: ${response.status} ${url}`);
        return response.json();
      };
      const bytes = new Uint8Array(NATIVE_COLOR_STATE_BYTES), view = new DataView(bytes.buffer);
      view.setInt32(4,-1,true);
      for (let group=0;group<15;group++) view.setInt32(0x208+group*4,-1,true);
      const state = readNativeColorState(bytes), before = JSON.stringify(state);
      const catalog = await get('/api/catalog');
      let definitions=0,bindings=0,boundBreeds=0,restoredModels=0,snapshotRender=false,shadeFrames=0,shadedBreeds=0;
      const shadeValues=new Set(), spans=[];
      let materialFrames=0,maxShadeSources=0,shadedRender=false;
      let depthOrderFrames=0,historyOrderFrames=0;
      let preparedOrderFrames=0,faceOrderFrames=0,orderedPixelFrames=0;
      let groupGeometryBalls=0,groupGeometryUpdates=0,groupPoseFrames=0,groupRadiusFrames=0,groupReferenceSlots=0;
      let activityBoundsFrames=0,activityPixelFrames=0,activityOffPixels=0;
      let groupTimelineFrames=0,groupTimelineInactiveSlots=0,groupTimelinePixels=0,groupProjectionRows=0;
      for (const breed of catalog.breeds) {
        const model = await get(`/api/texture-model/${breed.id}?animation=1`);
        const modelBefore=JSON.stringify(model), restored=applyNativeColorState(model,bytes);
        const addedDefinitions=model.attachments.balls;
        groupGeometryBalls+=addedDefinitions.length;
        groupReferenceSlots+=addedDefinitions.filter(ball=>ball.sizeReference!==null).length;
        let groupState=createNativeDepthOrderState(model.baseBallCount,model.baseBallCount+addedDefinitions.length);
        let geometry={offsets:addedDefinitions.map(ball=>ball.offset.slice()),diameters:addedDefinitions.map(ball=>ball.addGroup===0?ball.sizeValue:0),
          addedActivity:addedDefinitions.map(()=>0)};
        const originalGeometry=JSON.stringify({offsets:geometry.offsets,diameters:geometry.diameters});
        for(const value of [100,25,50,75,0,100]) {
          const stateBefore=JSON.stringify(groupState),geometryBefore=JSON.stringify(geometry);
          const result=setNativeAddedGroupGeometry(groupState,addedDefinitions,geometry,
            {group:0,value,force:true,headBalls:model.headRotation.balls});
          if(!result.updated) throw Error('Explicit group geometry update was skipped');
          addedDefinitions.forEach((ball,index)=>{
            const expectedOffset=ball.addGroup===0?ball.offset.map(v=>nativeSignedRound(v*(value*.01))):geometry.offsets[index];
            const expectedDiameter=ball.addGroup===0 && ball.sizeReference===null?
              nativeSignedRound(ball.sizeValue*(value*.01)):geometry.diameters[index];
            if(result.geometry.offsets[index].join()!==expectedOffset.join() ||
                result.geometry.diameters[index]!==expectedDiameter ||
                result.geometry.addedActivity[index]!== (ball.addGroup===0?value:0)) {
              throw Error(`Added group geometry differs: ${breed.id}, ${value}, ${index}`);
            }
          });
          if(JSON.stringify(groupState)!==stateBefore || JSON.stringify(geometry)!==geometryBefore) {
            throw Error('Added group update mutated previous caches or order state');
          }
          groupState=result.state;geometry=result.geometry;groupGeometryUpdates++;
          const expected=rawAttachmentModel({...model,attachments:{...model.attachments,
            balls:addedDefinitions.map((ball,index)=>({...ball,offset:geometry.offsets[index],
              ...(value===0?{addGroup:1,visible:false}:{})}))}});
          model.frames.forEach((points,index)=>{
            const pose=stepNativeAddedPose(addedDefinitions,geometry,{
              baseBallCount:model.baseBallCount,activeCount:groupState.activeCount,
              points:[...points,...addedDefinitions.map(()=>[0x5000,0x5000,0x5000])],
              rotations:[...model.frameRotations[index],...addedDefinitions.map(()=>[0,0,0])],
            });
            if(JSON.stringify(pose.points)!==JSON.stringify(expected.frames[index]) ||
                JSON.stringify(pose.rotations)!==JSON.stringify(expected.frameRotations[index])) {
              throw Error(`Cached pose differs from static attachment reference: ${breed.id}, ${value}, ${index}`);
            }
            groupPoseFrames++;
          });
          for(const fatness of [50,75]) {
            const sizingReference=prepareBodyModel({...model,attachments:{...model.attachments,
              balls:addedDefinitions.map((ball,index)=>({...ball,sizeValue:geometry.diameters[index]}))}},
              {attachments:true,sizes:true,scales:true,fatness});
            const sizeOffsets=Array(model.baseBallCount+addedDefinitions.length).fill(0);
            if(fatness===75) for(const row of model.sizing.thinFat) {
              sizeOffsets[row.ball]=(row.fat-Math.trunc(Math.imul(row.fat,25)/50))|0;
            }
            model.sizing.sizeOffsets.forEach((offset,index)=>sizeOffsets[index]=(sizeOffsets[index]+offset)|0);
            model.sizing.changes.forEach((changes,index)=>{
              const radiusInput={baseBallCount:model.baseBallCount,activeCount:groupState.activeCount,
                baseDiameters:model.sizing.baseSizes,sizeOffsets,changes,scale:model.scales.balls,
                drawSmallBalls:model.sizing.drawSmallBalls,radii:sizeOffsets.map(()=>-7),
                eyeOffsets:[{ball:-1,delta:0},{ball:-1,delta:0}]};
              const radii=stepNativeFrameRadii(addedDefinitions,geometry,radiusInput).radii;
              radii.forEach((radius,ball)=>{
                let expectedRadius=ball>=groupState.activeCount?-7:sizingReference.frameRadii[index][ball];
                const added=ball-model.baseBallCount;
                if(ball<groupState.activeCount && added>=0 && geometry.addedActivity[added]<=0 &&
                    addedDefinitions[added].sizeReference===null) expectedRadius=0;
                if(radius!==expectedRadius) throw Error(`Cached radius differs: ${breed.id}, ${value}, ${fatness}, ${index}, ${ball}`);
              });
              if(radiusInput.radii.some(radius=>radius!==-7)) throw Error('Radius probe mutated scratch input');
              groupRadiusFrames++;
            });
          }
        }
        if(JSON.stringify({offsets:geometry.offsets,diameters:geometry.diameters})!==originalGeometry) {
          throw Error(`Full group activity did not restore definitions: ${breed.id}`);
        }
        const {nativeColorState,...restoredBase}=restored;
        if (JSON.stringify(restoredBase)!==modelBefore) throw Error(`Inactive color snapshot changed ${breed.id}`);
        restoredModels++;
        if (model.shading.referenceBalls.join()!==(breed.name==='Bunny'?'6,-1':breed.species==='cat'?'6,3':'50,49')) {
          throw Error(`Native shading key-ball metadata differs: ${breed.id}`);
        }
        const prepared=prepareBodyModel(model,{attachments:true,sizes:true,moves:true,scales:true});
        const rawBase=prepareBodyModel(model,{moves:true});
        const headAngles=model.frames.map((_,index)=>[0,(index%3)*4,index%5]);
        groupProjectionRows+=model.projections.length;
        const timelinePairs=[false,true].map(projections=>{
          const headReference=prepareBodyModel(model,{attachments:true,sizes:true,moves:true,scales:true,headRotations:headAngles,projections});
          const timelineInput={projections,state:createNativeDepthOrderState(model.baseBallCount,prepared.balls.length),
            geometry:{offsets:addedDefinitions.map(ball=>ball.offset.slice()),
              diameters:addedDefinitions.map(ball=>ball.addGroup===0?ball.sizeValue:0),addedActivity:addedDefinitions.map(()=>0)},
            frames:model.frames.map((_,frame)=>({
              commands:frame===0?[{group:0,value:100,force:true}]:frame%4===0?
                [{group:0,value:0,force:false},{group:0,value:100,force:false}]:[],
              pose:{points:[...rawBase.frames[frame],...addedDefinitions.map(()=>[0x5000,0x5000,0x5000])],
                rotations:[...rawBase.frameRotations[frame],...addedDefinitions.map(()=>[0,0,0])]},
              headRotation:headAngles[frame],pointScale:model.scales.points,forceReset:false,
              sizing:{baseDiameters:model.sizing.baseSizes,sizeOffsets:[...model.sizing.sizeOffsets,...addedDefinitions.map(()=>0)],
                radii:prepared.balls.map(()=>0),scale:model.scales.balls,drawSmallBalls:model.sizing.drawSmallBalls,
                changes:model.sizing.changes[frame],eyeOffsets:[{ball:-1,delta:0},{ball:-1,delta:0}]},
            }))};
          const timelineBefore=JSON.stringify(timelineInput),timeline=prepareNativeGroupTimeline(prepared,timelineInput);
          let timelineOrder=createNativeDepthOrder(prepared.balls.length);
          const expectedTimelineFrames=[],expectedTimelineOrders=[];
          headReference.frames.forEach((points,frame)=>{
            let carried=0;
            const expected=points.map((point,index)=>{
              if(index<model.baseBallCount || addedDefinitions[index-model.baseBallCount].addGroup===0) {
                carried=point[2];return point.slice();
              }
              groupTimelineInactiveSlots++;return [0x5000,0x5000,carried];
            });
            const threshold=frame%4===0?0:4;
            if(frame>0 && frame%4===0) {
              timelineOrder=stepNativeDepthOrder(timelineOrder,{
                depths:prepared.balls.map(()=>0),threshold:0,
                activeCount:Math.max(model.baseBallCount,...model.headRotation.balls.map(ball=>ball+1)),
                headBall:-1,eyeBalls:[-1,-1],mouthBalls:[-1,-1,-1,-1],
              });
            }
            timelineOrder=stepNativeDepthOrder(timelineOrder,{...model.depthOrder,eyeBalls:[model.eyes.right.ball,model.eyes.left.ball],
              depths:expected.map(point=>point[2]),threshold});
            if(JSON.stringify(timeline.model.frames[frame])!==JSON.stringify(expected) ||
                timeline.model.frameRadii[frame].join()!==headReference.frameRadii[frame].join() ||
                timeline.model.nativeDepthOrder.frames[frame].join()!==timelineOrder.join() ||
                timeline.model.nativeGroupTimeline[frame].threshold!==threshold) {
              throw Error(`Composed group timeline differs: ${breed.id}, ${frame}; `+
                `points=${JSON.stringify(timeline.model.frames[frame])===JSON.stringify(expected)}, `+
                `radii=${timeline.model.frameRadii[frame].join()===headReference.frameRadii[frame].join()}, `+
                `order=${timeline.model.nativeDepthOrder.frames[frame].join()===timelineOrder.join()}, `+
                `threshold=${timeline.model.nativeGroupTimeline[frame].threshold}/${threshold}`);
            }
            expectedTimelineFrames.push(expected);expectedTimelineOrders.push(timelineOrder);
            groupTimelineFrames++;
          });
          if(JSON.stringify(timelineInput)!==timelineBefore || timeline.state.pendingReset) throw Error('Timeline mutated snapshots or retained consumed reset');
          const timelineReference={...headReference,frames:expectedTimelineFrames,
            nativeDepthOrder:{activeCount:prepared.balls.length,frames:expectedTimelineOrders}};
          return [timeline.model,timelineReference];
        });
        const staticActivity=prepared.frames.map(()=>addedDefinitions.map(ball=>ball.addGroup===0?100:0));
        const activityModel=prepareNativeAddedActivity(prepared,staticActivity);
        for(let frame=0;frame<prepared.frames.length;frame++) {
          if(JSON.stringify(nativeFrameBounds(activityModel,frame))!==JSON.stringify(nativeFrameBounds(prepared,frame))) {
            throw Error(`Explicit activity changed stock bounds: ${breed.id}, ${frame}`);
          }
          activityBoundsFrames++;
        }
        if(JSON.stringify([...bodyTextureRequests(activityModel,{lineCoats:true,paintballs:true,eyePass:true})])!==
            JSON.stringify([...bodyTextureRequests(prepared,{lineCoats:true,paintballs:true,eyePass:true})])) {
          throw Error(`Explicit activity changed stock coat requests: ${breed.id}`);
        }
        const preparedBefore=JSON.stringify(prepared);
        let shadeState=createNativeShadeState(), nonzero=false;
        const inputs=prepared.frames.map((_,index)=>nativeShadeFrame(prepared,index,0));
        const orderInputs=inputs.map((input,index)=>({
          depths:input.depths,threshold:index===0?0:4,headBall:-1,eyeBalls:[-1,-1],mouthBalls:[-1,-1,-1,-1],
        }));
        let order=createNativeDepthOrder(prepared.balls.length);
        const orders=orderInputs.map(input=>{
          order=stepNativeDepthOrder(order,input);depthOrderFrames++;
          const sorted=createNativeDepthOrder(order.length).sort((a,b)=>input.depths[b]-input.depths[a]);
          if(order.join()!==sorted.join()) historyOrderFrames++;
          if(new Set(order).size!==prepared.balls.length ||
              order.some((ball,index)=>index>0 && input.depths[ball]-input.depths[order[index-1]]>input.threshold)) {
            throw Error(`Incomplete core depth order: ${breed.id}`);
          }
          return order;
        });
        let orderReplay=createNativeDepthOrder(prepared.balls.length);
        orderInputs.forEach((input,index)=>{
          orderReplay=stepNativeDepthOrder(orderReplay,input);
          if(orderReplay.join()!==orders[index].join()) throw Error(`Core depth-order replay differs: ${breed.id}`);
        });
        const orderedModel=prepareNativeDepthOrder(prepared);
        if(orderedModel.nativeDepthOrder.activeCount!==prepared.balls.length) {
          throw Error(`Stock static-group sort prefix changed: ${breed.id}`);
        }
        let fullOrder=createNativeDepthOrder(prepared.balls.length);
        orderInputs.forEach((input,index)=>{
          fullOrder=stepNativeDepthOrder(fullOrder,{...input,...prepared.depthOrder,
            eyeBalls:[prepared.eyes.right.ball,prepared.eyes.left.ball]});
          const actual=orderedModel.nativeDepthOrder.frames[index];
          if(actual.join()!==fullOrder.join()) throw Error(`Prepared face/depth order differs: ${breed.id}`);
          if(actual.join()!==orders[index].join()) faceOrderFrames++;
          preparedOrderFrames++;
        });
        if(JSON.stringify([...bodyTextureRequests(orderedModel,{lineCoats:true,paintballs:true,eyePass:true})])!==
            JSON.stringify([...bodyTextureRequests(prepared,{lineCoats:true,paintballs:true,eyePass:true})])) {
          throw Error('Prepared ordering changed texture requests');
        }
        const states=inputs.map(input=>{
          shadeState=stepNativeShadeState(shadeState,input);shadeFrames++;spans.push(input.depthScale);
          const values=shadeState.shades.slice(0,prepared.balls.length);
          values.forEach(value=>shadeValues.add(value));
          nonzero ||= values.some(value=>value!==0);
          return shadeState;
        });
        if (nonzero) shadedBreeds++;
        const shaded=prepareNativeShading(prepared,0);
        if(JSON.stringify(shaded.nativeShading.states)!==JSON.stringify(states)) throw Error('Material timeline used different shade states');
        const shadeRequests=bodyTextureRequests(shaded,{lineCoats:true,paintballs:true,eyePass:true});
        maxShadeSources=Math.max(maxShadeSources,shadeRequests.size);
        const eyeIds=new Set(['left','right'].flatMap(side=>[prepared.eyes[side].ball,prepared.eyes[side].iris]));
        shaded.nativeShading.frames.forEach((material,frame)=>{
          materialFrames++;
          const shades=states[frame].shades;
          material.balls.forEach((ball,id)=>{
            const expected=nativeShadedColor(prepared.balls[id].colorIndex,eyeIds.has(id)?0:shades[id]);
            if(ball.colorIndex!==expected.colorIndex || ball.color!==prepared.palette[expected.paletteIndex]) {
              throw Error(`Shaded ball differs: ${breed.id}, ${frame}, ${id}`);
            }
          });
          material.lines.forEach((line,id)=>{
            const raw=prepared.lines[id],owner=raw.colorIndex<0?(raw.colorIndex===-1?raw.start:raw.end):null;
            const expected=nativeShadedColor(owner===null?raw.colorIndex:prepared.balls[owner].colorIndex,
              Math.trunc((shades[raw.start]+shades[raw.end])/2));
            if(line.textureBall!==owner || line.textureColorIndex!==expected.colorIndex ||
                line.color!==prepared.palette[expected.paletteIndex]) throw Error(`Shaded line differs: ${breed.id}, ${frame}, ${id}`);
          });
          material.paintballs.forEach((mark,id)=>{
            const expected=nativePaintballColor(prepared.paintballs[id],state.groupColors,shades[mark.ball]);
            if(mark.colorIndex!==expected.colorIndex || mark.color!==prepared.palette[expected.paletteIndex]) {
              throw Error(`Shaded paint differs: ${breed.id}, ${frame}, ${id}`);
            }
          });
          const frameRequests=bodyTextureRequests({...shaded,...material,nativeShading:undefined},
            {lineCoats:true,paintballs:false,eyePass:true});
          for(const key of frameRequests.keys()) if(!shadeRequests.has(key)) throw Error(`Missing shaded coat ${key}`);
        });
        if(breed.name==='Bunny' && states.some(state=>state.shades.some(value=>value!==0) ||
          state.depthOffsets.some(value=>value!==9999))) throw Error('Disabled Bunny reference updated shading state');
        let replay=createNativeShadeState();
        for(let index=0;index<inputs.length;index++) {
          replay=stepNativeShadeState(replay,inputs[index]);
          if(JSON.stringify(replay)!==JSON.stringify(states[index])) throw Error(`Native shade replay differs: ${breed.id}`);
        }
        if(JSON.stringify(prepared)!==preparedBefore || JSON.stringify(model)!==modelBefore) throw Error('Shade preparation mutated geometry');
        const markings = [...model.paintballs,...model.attachments.paintballs];
        const original = JSON.stringify(markings);
        let bound = false;
        for (const mark of markings) {
          definitions++;
          const color = nativePaintballColor(mark,state.groupColors,0);
          if (model.palette[color.paletteIndex]!==mark.color) {
            throw Error(`Static paint color differs: ${breed.id}, parent ${mark.ball}`);
          }
          if (mark.colorGroup<0) continue;
          bound=true;bindings++;
          const override = [...state.groupColors];
          override[mark.colorGroup]=105;
          const shifted = nativePaintballColor(mark,override,2);
          if (shifted.colorIndex!==107 || shifted.paletteIndex!==107) throw Error('Bound group/shade differs');
          override[mark.colorGroup]=-1;
          if (nativePaintballColor(mark,override,0).paletteIndex!==color.paletteIndex) throw Error('Override did not reset');
        }
        if (bound) boundBreeds++;
        if (JSON.stringify(markings)!==original) throw Error('Color resolver mutated definitions');
        if (breed.name==='Calico') {
          const snapshot=bytes.slice(), values=new DataView(snapshot.buffer);
          for(let group=0;group<15;group++) values.setInt32(0x208+group*4,105,true);
          const parent=markings.find(mark=>mark.colorGroup>=0).ball;
          snapshot[8+parent]=255;values.setInt32(0x244+parent*4,75,true);
          snapshot[8+model.baseBallCount]=2;values.setInt32(0x244+model.baseBallCount*4,85,true);
          values.setInt32(4,95,true);
          const options={attachments:true,sizes:true,moves:true,scales:true};
          const base=prepareBodyModel(model,options);
          const changed=prepareBodyModel(applyNativeColorState(model,snapshot),options);
          const shadedChanged=prepareNativeShading(changed,0);
          const noOp=prepareBodyModel(restored,options);
          const requests=new Map([...bodyTextureRequests(base,{lineCoats:true,paintballs:true,eyePass:true}),
            ...bodyTextureRequests(changed,{lineCoats:true,paintballs:true,eyePass:true}),
            ...shadeRequests,...bodyTextureRequests(shadedChanged,{lineCoats:true,paintballs:true,eyePass:true})]);
          const pixels=new Map();
          for(const [key,request] of requests) {
            const response=await fetch(`/api/texture/${breed.id}?index=${request.index}&color=${request.color}`);
            if(!response.ok) throw Error(`Snapshot coat failed: ${key}, ${response.status}`);
            const bitmap=await createImageBitmap(await response.blob());
            const canvas=new OffscreenCanvas(bitmap.width,bitmap.height),context=canvas.getContext('2d');
            context.drawImage(bitmap,0,0);bitmap.close();
            pixels.set(key,context.getImageData(0,0,canvas.width,canvas.height));
          }
          const fur=new NativeFuzzLookup(()=>4),lineFur=new NativeLineFuzzLookup(()=>4);
          const settings={fur,lineFur,paintballs:true,
            eyelids:{leftClosure:40,rightClosure:40,leftSlant:10,rightSlant:10}};
          const ctx=new OffscreenCanvas(480,400).getContext('2d');
          for(const [timelineModel,timelineReference] of timelinePairs) {
            const timelinePreview=new BaseTexturePreview(timelineModel,pixels,settings);
            const timelineReferencePreview=new BaseTexturePreview(timelineReference,pixels,settings);
            for(let frame=0;frame<timelineModel.frames.length;frame++) {
              timelineReferencePreview.draw(ctx,frame,true);const expected=ctx.getImageData(0,0,480,400).data;
              timelinePreview.draw(ctx,frame,true);
              if(ctx.getImageData(0,0,480,400).data.some((v,i)=>v!==expected[i])) throw Error('Composed timeline pixels differ');
              timelinePreview.draw(ctx,(frame+1)%timelineModel.frames.length,false);timelinePreview.draw(ctx,frame,true);
              if(ctx.getImageData(0,0,480,400).data.some((v,i)=>v!==expected[i])) throw Error('Composed timeline replay differs');
              groupTimelinePixels++;
            }
          }
          for(const [input,useShade] of [[base,false],[base,true],[changed,true]]) {
            const explicit=prepareNativeAddedActivity(input,staticActivity);
            const actual=new BaseTexturePreview(useShade?prepareNativeShading(explicit,0):explicit,pixels,settings);
            const ordinary=new BaseTexturePreview(useShade?prepareNativeShading(input,0):input,pixels,settings);
            for(let frame=0;frame<input.frames.length;frame++) {
              ordinary.draw(ctx,frame,true);const expected=ctx.getImageData(0,0,480,400).data;
              actual.draw(ctx,frame,true);
              if(ctx.getImageData(0,0,480,400).data.some((v,i)=>v!==expected[i])) {
                throw Error(`Explicit activity changed actual pixels: ${useShade}, ${frame}`);
              }
              activityPixelFrames++;
            }
          }
          const alternating=prepareNativeAddedActivity(base,staticActivity.map((row,index)=>index%2?row.map(()=>0):row));
          const alternatingPreview=new BaseTexturePreview(alternating,pixels,settings);
          const allOff={...base,balls:base.balls.map((ball,index)=>index<base.baseBallCount?ball:{...ball,visible:false,addGroup:1})};
          const offPreview=new BaseTexturePreview(allOff,pixels,settings);
          for(let frame=1;frame<base.frames.length;frame+=2) {
            offPreview.draw(ctx,frame,true);const expected=ctx.getImageData(0,0,480,400).data;
            alternatingPreview.draw(ctx,frame,true);
            if(ctx.getImageData(0,0,480,400).data.some((v,i)=>v!==expected[i])) throw Error('Inactive Calico groups still draw');
            activityOffPixels++;
          }
          new BaseTexturePreview(base,pixels,settings).draw(ctx,0,true);
          const originalPixels=ctx.getImageData(0,0,480,400).data;
          new BaseTexturePreview(noOp,pixels,settings).draw(ctx,0,true);
          if(ctx.getImageData(0,0,480,400).data.some((v,i)=>v!==originalPixels[i])) throw Error('No-op snapshot changed actual pixels');
          const preview=new BaseTexturePreview(changed,pixels,settings);
          preview.draw(ctx,0,true);
          const colored=ctx.getImageData(0,0,480,400).data;
          if(!colored.some((v,i)=>v!==originalPixels[i])) throw Error('Explicit snapshot did not change visible colors');
          preview.draw(ctx,changed.frames.length-1,false);preview.draw(ctx,0,true);
          if(ctx.getImageData(0,0,480,400).data.some((v,i)=>v!==colored[i])) throw Error('Snapshot color replay differs');
          if(!preview.paintballs.rows.some(mark=>mark.colorGroup>=0 && mark.colorIndex===105) ||
            changed.balls[parent].colorIndex!==75 || changed.balls[model.baseBallCount].colorIndex!==85 ||
            changed.eyes.colorIndex!==95) throw Error('Snapshot surface wiring incomplete');
          snapshotRender=true;
          for(const [materialModel,unshaded] of [[shaded,originalPixels],[shadedChanged,colored]]) {
            const materialBefore=JSON.stringify(materialModel),render=new BaseTexturePreview(materialModel,pixels,settings);
            render.draw(ctx,0,true);
            const first=ctx.getImageData(0,0,480,400).data;
            if(!first.some((v,i)=>v!==unshaded[i])) throw Error('Prepared shading did not change actual pixels');
            for(const frame of [0,materialModel.frames.length-1,4]) {
              render.draw(ctx,frame,true);
              const coat=ctx.getImageData(0,0,480,400).data;
              render.draw(ctx,frame,false);
              if(!ctx.getImageData(0,0,480,400).data.some((v,i)=>v!==coat[i])) throw Error('Shaded texture toggle did not change pixels');
              render.draw(ctx,frame,true);
              if(ctx.getImageData(0,0,480,400).data.some((v,i)=>v!==coat[i])) throw Error('Shaded texture replay differs');
            }
            render.draw(ctx,0,true);
            if(ctx.getImageData(0,0,480,400).data.some((v,i)=>v!==first[i])) throw Error('Shaded frame replay differs');
            if(JSON.stringify(materialModel)!==materialBefore) throw Error('Shaded drawing mutated materials');
          }
          shadedRender=true;
          for(const unordered of [base,shaded,shadedChanged]) {
            const ordered=prepareNativeDepthOrder(unordered),saved=JSON.stringify(ordered);
            const ordinary=new BaseTexturePreview(unordered,pixels,settings),native=new BaseTexturePreview(ordered,pixels,settings);
            let changedFrames=0;
            for(let frame=0;frame<ordered.frames.length;frame++) {
              ordinary.draw(ctx,frame,true);const previous=ctx.getImageData(0,0,480,400).data;
              native.draw(ctx,frame,true);const current=ctx.getImageData(0,0,480,400).data;
              if(current.some((value,index)=>value!==previous[index])) changedFrames++;
              native.draw(ctx,(frame+1)%ordered.frames.length,false);native.draw(ctx,frame,true);
              if(ctx.getImageData(0,0,480,400).data.some((value,index)=>value!==current[index])) {
                throw Error('Prepared order frame/texture replay differs');
              }
            }
            if(!changedFrames) throw Error('Prepared order did not change actual Calico occlusion');
            orderedPixelFrames+=changedFrames;
            if(JSON.stringify(ordered)!==saved) throw Error('Drawing mutated prepared order');
          }
        }
        if(JSON.stringify(model)!==modelBefore) throw Error('Snapshot application mutated source model');
      }
      if (JSON.stringify(state)!==before) throw Error('Color resolver mutated decoded snapshot');
      if(shadeFrames!==704 || shadedBreeds!==31 || spans.some(span=>span<=0)) throw Error('Incomplete native shade input coverage');
      return {breeds:catalog.breeds.length,definitions,bindings,boundBreeds,restoredModels,snapshotRender,
        shadeFrames,shadedBreeds,shadeValues:[...shadeValues].sort((a,b)=>a-b),depthSpanRange:[Math.min(...spans),Math.max(...spans)],
        materialFrames,maxShadeSources,shadedRender,depthOrderFrames,historyOrderFrames,
        preparedOrderFrames,faceOrderFrames,orderedPixelFrames,groupGeometryBalls,groupGeometryUpdates,groupPoseFrames,
        groupRadiusFrames,groupReferenceSlots,activityBoundsFrames,activityPixelFrames,activityOffPixels,
        groupTimelineFrames,groupTimelineInactiveSlots,groupTimelinePixels,groupProjectionRows};
    }""")
    assert result.pop("groupTimelineFrames") == 1408, result
    assert result.pop("groupTimelinePixels") == 34, result
    assert result.pop("groupProjectionRows") == 646, result
    timeline_inactive_slots = result.pop("groupTimelineInactiveSlots")
    assert timeline_inactive_slots > 0, timeline_inactive_slots
    print(f"PASS 1408 composed frames with projections off/on, 646 projection rows, {timeline_inactive_slots} inactive Z carries and 34 Calico renders", flush=True)
    assert result.pop("activityBoundsFrames") == 704, result
    assert result.pop("activityPixelFrames") == 51, result
    assert result.pop("activityOffPixels") == 8, result
    print("PASS 704 activity-aware bounds, 51 unchanged Calico renders and 8 inactive-group pixel comparisons", flush=True)
    assert result.pop("groupRadiusFrames") == 8448, result
    group_reference_slots = result.pop("groupReferenceSlots")
    assert group_reference_slots > 0, group_reference_slots
    print(f"PASS 8448 cached radius frames at neutral/non-neutral fatness; {group_reference_slots} referenced additions", flush=True)
    assert result.pop("groupPoseFrames") == 4224, result
    print("PASS 4224 cached added-pose frames match static attachment references across six activity probes", flush=True)
    assert result.pop("groupGeometryUpdates") == 192, result
    group_geometry_balls = result.pop("groupGeometryBalls")
    assert group_geometry_balls > 0, group_geometry_balls
    print(f"PASS 192 added-group cache updates across {group_geometry_balls} definitions; full activity restores originals", flush=True)
    assert result.pop("preparedOrderFrames") == 704, result
    face_order_frames = result.pop("faceOrderFrames")
    ordered_pixel_frames = result.pop("orderedPixelFrames")
    assert face_order_frames > 0 and ordered_pixel_frames > 0, (face_order_frames, ordered_pixel_frames)
    print(f"PASS 704 complete order frames; {face_order_frames} face-corrected; {ordered_pixel_frames} changed Calico renders across base/shading/snapshot probes", flush=True)
    assert result.pop("depthOrderFrames") == 704, result
    history_order_frames = result.pop("historyOrderFrames")
    assert 0 < history_order_frames <= 704 - 32, history_order_frames
    print(f"PASS 704 sort-only depth-order frames; {history_order_frames} differ from fresh depth sorting (face corrections disabled)", flush=True)
    assert result.pop("materialFrames") == 704, result
    assert result.pop("shadedRender") is True, result
    max_shade_sources = result.pop("maxShadeSources")
    assert 0 < max_shade_sources <= 64, max_shade_sources
    print(f"PASS 704 shaded material frames and actual Calico coats/snapshots; maximum {max_shade_sources}/64 sources", flush=True)
    assert result == {"breeds": 32, "definitions": 483, "bindings": 13, "boundBreeds": 6,
                      "restoredModels": 32, "snapshotRender": True, "shadeFrames": 704, "shadedBreeds": 31,
                      "shadeValues": list(range(-6, 7)), "depthSpanRange": [82, 250]}, result
    print(f"PASS native paint color defaults, explicit group/shade probes and immutable snapshots: {result}", flush=True)
    page.goto("http://127.0.0.1:8000/textures")
    expect(page.locator("#body-load")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-shading")).not_to_be_checked()
    expect(page.locator("#body-order")).not_to_be_checked()
    page.locator("#breed").select_option(label="Calico (cat)")
    expect(page.locator("#body-load")).to_be_enabled(timeout=30000)
    page.get_by_text("Native color snapshot (zero-shade probe)", exact=True).click()
    expect(page.locator("#body-colors")).not_to_be_checked()
    expect(page.locator("#body-color-clear")).to_be_disabled()
    page.locator("#body-colors").check()
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("Select a valid color snapshot")

    record = bytearray(0xa44)
    struct.pack_into("<i", record, 4, 95)
    for group in range(15):
        struct.pack_into("<i", record, 0x208 + group * 4, 117)
    record[8 + 24] = 255
    struct.pack_into("<i", record, 0x244 + 24 * 4, 67)
    upload = {"name": "explicit-test-color.bin", "mimeType": "application/octet-stream", "buffer": bytes(record)}
    requests = []
    page.on("request", lambda request: requests.append((request.method, request.url)))
    page.locator("#body-color-file").set_input_files(upload)
    expect(page.locator("#body-color-status")).to_contain_text("2,628 bytes read locally")
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("Enable native ball fills and fur")
    page.locator("#body-fur").check()
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("Enable native frame sizing")
    page.locator("#body-colors").uncheck()
    page.locator("#body-sizes").check()
    page.locator("#body-fur").check()
    page.locator("#body-paintballs").check()
    page.get_by_text("Rendered eyelids and irises", exact=True).click()
    page.locator("#body-eyelids").check()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    baseline = page.locator("#body-canvas").screenshot()
    page.locator("#body-colors").check()
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Explicit color snapshot applied at zero shade")
    expect(page.locator("#body-status")).to_contain_text("Snapshot color-group overrides applied")
    expect(page.locator("#body-status")).not_to_contain_text("Static definition colors")
    colored = page.locator("#body-canvas").screenshot()
    assert colored != baseline, "Color snapshot UI did not change pixels"
    assert page.evaluate("""async () => {
      const response=await fetch(`/api/textures/${encodeURIComponent(document.querySelector('#breed').value)}`);
      if (!response.ok) throw Error(`Texture metadata failed: ${response.status}`);
      const metadata=await response.json();
      return !metadata.textures.find(texture=>texture.index===1).swatches.some(swatch=>swatch.color===117);
    }"""), "Snapshot fixture must request a shade absent from the static swatch list"
    assert any("/api/texture/" in url and "color=117" in url for _, url in requests), "New snapshot shade was not requested"
    page.locator("#body-frame").fill("4")
    page.locator("#body-textures").uncheck()
    page.locator("#body-frame").fill("0")
    page.locator("#body-textures").check()
    assert page.locator("#body-canvas").screenshot() == colored, "Snapshot UI replay changed pixels"
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == colored, "Snapshot skeleton reload changed pixels"

    def fail_snapshot_coat(route):
        if "color=117" in route.request.url:
            route.fulfill(status=503, content_type="application/json", body='{"error":"Synthetic missing snapshot coat"}')
        else:
            route.continue_()

    context.route("**/api/texture/**", fail_snapshot_coat)
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("Synthetic missing snapshot coat")
    expect(page.locator("#body-frame")).to_be_disabled()
    context.unroute("**/api/texture/**", fail_snapshot_coat)
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == colored, "Snapshot coat error did not recover"

    pending = []

    def hold_body(route):
        if not pending:
            pending.append(route)
        else:
            route.continue_()

    context.route("**/api/texture-model/**", hold_body)
    with page.expect_request("**/api/texture-model/**"):
        page.locator("#body-load").click()
    page.locator("#body-colors").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    with page.expect_event("requestfinished", predicate=lambda request: "/api/texture-model/" in request.url):
        for route in pending:
            route.continue_()
    context.unroute("**/api/texture-model/**", hold_body)
    page.evaluate("() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
    assert page.locator("#body-canvas").screenshot() == baseline, "Late snapshot load replaced opt-out pixels"
    expect(page.locator("#body-status")).not_to_contain_text("Explicit color snapshot")
    page.locator("#body-colors").check()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == colored, "Re-enabling the retained snapshot changed pixels"
    page.locator("#body-color-clear").click()
    expect(page.locator("#body-colors")).not_to_be_checked()
    expect(page.locator("#body-color-file")).to_have_value("")
    expect(page.locator("#body-color-status")).to_have_text("No color snapshot selected.")
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == baseline, "Clearing the snapshot did not restore definition colors"

    page.locator("#body-shading").check()
    page.locator("#body-fur").uncheck()
    page.locator("#body-paintballs").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("Enable native ball fills and fur to apply depth shading")
    page.locator("#body-fur").check()
    page.locator("#body-attachments").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("Enable breed details")
    page.locator("#body-attachments").check()
    page.locator("#body-paintballs").check()
    with page.expect_response(lambda response: "/api/texture-model/" in response.url) as model:
        page.locator("#body-load").click()
    contrast = model.value.json()["shading"].get("contrast", 0)
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text(f"Prepared native depth shading enabled at contrast {contrast}.")
    shaded = page.locator("#body-canvas").screenshot()
    assert shaded != baseline, "Prepared shade control did not change pixels"
    page.locator("#body-frame").fill("4")
    page.locator("#body-textures").uncheck()
    page.locator("#body-frame").fill("0")
    assert page.locator("#body-canvas").screenshot() != shaded, "Shaded flat toggle did not change pixels"
    page.locator("#body-textures").check()
    assert page.locator("#body-canvas").screenshot() == shaded, "Shaded UI frame/coat replay differs"
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == shaded, "Shaded reload differs"

    def fail_shaded_coat(route):
        route.fulfill(status=503, content_type="application/json", body='{"error":"Synthetic missing shaded coat"}')

    context.route("**/api/texture/**", fail_shaded_coat)
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("Synthetic missing shaded coat")
    expect(page.locator("#body-frame")).to_be_disabled()
    context.unroute("**/api/texture/**", fail_shaded_coat)
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == shaded, "Shaded coat error did not recover"
    page.locator("#body-color-file").set_input_files(upload)
    expect(page.locator("#body-color-status")).to_contain_text("shading is controlled separately")
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Explicit color snapshot applied before shading")
    assert page.locator("#body-canvas").screenshot() not in (colored, shaded), "Snapshot/shading combination did not change pixels"
    page.locator("#body-color-clear").click()
    pending.clear()
    context.route("**/api/texture-model/**", hold_body)
    with page.expect_request("**/api/texture-model/**"):
        page.locator("#body-load").click()
    page.locator("#body-shading").uncheck()
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    with page.expect_event("requestfinished", predicate=lambda request: "/api/texture-model/" in request.url):
        for route in pending:
            route.continue_()
    context.unroute("**/api/texture-model/**", hold_body)
    page.evaluate("() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
    assert page.locator("#body-canvas").screenshot() == baseline, "Late shaded load replaced exact opt-out pixels"
    expect(page.locator("#body-status")).not_to_contain_text("Prepared native depth shading enabled")
    print("PASS default-off shading controls, prerequisites, exact replay/opt-out, snapshot ordering, source errors and cancellation", flush=True)

    page.locator("#body-order").check()
    page.locator("#body-eyelids").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("rendered eyelids/irises")
    page.locator("#body-eyelids").check()
    page.locator("#body-attachments").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("Enable breed details")
    page.locator("#body-attachments").check()
    page.locator("#body-order").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    frames = range(int(page.locator("#body-frame").get_attribute("max")) + 1)
    ordinary_frames = []
    for frame in frames:
        page.locator("#body-frame").fill(str(frame))
        ordinary_frames.append(page.locator("#body-canvas").screenshot())
    page.locator("#body-order").check()
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Prepared native draw order enabled: first threshold 0, then 4")
    ordered_frames = []
    for frame in frames:
        page.locator("#body-frame").fill(str(frame))
        ordered_frames.append(page.locator("#body-canvas").screenshot())
    assert any(a != b for a, b in zip(ordinary_frames, ordered_frames)), "Ordering UI did not change occlusion"
    page.locator("#body-textures").uncheck()
    page.locator("#body-frame").fill("0")
    page.locator("#body-textures").check()
    assert page.locator("#body-canvas").screenshot() == ordered_frames[0], "Order/texture replay differs"
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == ordered_frames[0], "Prepared order reload differs"
    page.locator("#body-color-file").set_input_files(upload)
    expect(page.locator("#body-color-status")).to_contain_text("read locally")
    page.locator("#body-shading").check()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).to_contain_text("Explicit color snapshot applied before shading")
    expect(page.locator("#body-status")).to_contain_text("Prepared native draw order enabled")
    combined_order = page.locator("#body-canvas").screenshot()
    page.locator("#body-order").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-status")).not_to_contain_text("Prepared native draw order enabled")
    page.locator("#body-order").check()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == combined_order, "Snapshot/shading/order re-enable differs"
    page.locator("#body-color-clear").click()
    page.locator("#body-shading").uncheck()
    pending.clear()
    context.route("**/api/texture-model/**", hold_body)
    with page.expect_request("**/api/texture-model/**"):
        page.locator("#body-load").click()
    page.locator("#body-order").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    with page.expect_event("requestfinished", predicate=lambda request: "/api/texture-model/" in request.url):
        for route in pending:
            route.continue_()
    context.unroute("**/api/texture-model/**", hold_body)
    page.evaluate("() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
    for frame in frames:
        page.locator("#body-frame").fill(str(frame))
        assert page.locator("#body-canvas").screenshot() == ordinary_frames[frame], "Order opt-out/cancellation changed pixels"
    page.locator("#body-frame").fill("0")
    assert page.locator("#body-canvas").screenshot() == baseline, "Ordering changed the original default preview"
    print("PASS prepared ordering controls, prerequisites, all-frame replay/opt-out, snapshot/shading composition and cancellation", flush=True)

    page.locator("#body-color-file").set_input_files({"name": "wrong.pet", "mimeType": "application/octet-stream", "buffer": b"not a snapshot"})
    expect(page.locator("#error")).to_contain_text("exactly 2,628 bytes")
    expect(page.locator("#body-frame")).to_be_disabled()
    invalid = bytearray(record)
    struct.pack_into("<i", invalid, 0x244 + 24 * 4, 256)
    page.locator("#body-color-file").set_input_files({**upload, "buffer": bytes(invalid)})
    expect(page.locator("#body-color-status")).to_contain_text("2,628 bytes read locally")
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("outside the palette")
    expect(page.locator("#body-frame")).to_be_disabled()

    page.evaluate("""() => {
      window.colorOriginalRead=File.prototype.arrayBuffer;
      File.prototype.arrayBuffer=() => Promise.reject(Error('Synthetic file read failure'));
    }""")
    page.locator("#body-color-file").set_input_files(upload)
    expect(page.locator("#error")).to_contain_text("Synthetic file read failure")
    expect(page.locator("#body-frame")).to_be_disabled()
    page.evaluate("""() => {
      window.colorPendingReads=[];
      File.prototype.arrayBuffer=function() {
        const file=this;
        return new Promise((resolve,reject)=>window.colorPendingReads.push(()=>
          window.colorOriginalRead.call(file).then(resolve,reject)));
      };
    }""")
    page.locator("#body-color-file").set_input_files(upload)
    expect(page.locator("#body-color-status")).to_have_text("Reading color snapshot...")
    page.locator("#body-color-clear").click()
    page.evaluate("async () => { await Promise.all(window.colorPendingReads.splice(0).map(read=>read())); }")
    expect(page.locator("#body-color-status")).to_have_text("No color snapshot selected.")
    expect(page.locator("#body-colors")).not_to_be_checked()
    page.locator("#body-color-file").set_input_files(upload)
    expect(page.locator("#body-color-status")).to_have_text("Reading color snapshot...")
    page.locator("#body-colors").uncheck()
    page.evaluate("async () => { await Promise.all(window.colorPendingReads.splice(0).map(read=>read())); }")
    expect(page.locator("#body-colors")).not_to_be_checked()
    expect(page.locator("#body-color-status")).to_contain_text("read locally")
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=30000)
    assert page.locator("#body-canvas").screenshot() == baseline, "Async file read re-enabled a disabled snapshot"
    page.locator("#reload").click()
    expect(page.locator("#body-load")).to_be_enabled(timeout=30000)
    expect(page.locator("#body-color-file")).to_have_value("")
    expect(page.locator("#body-colors")).not_to_be_checked()
    page.locator("#body-color-file").set_input_files(upload)
    expect(page.locator("#body-color-status")).to_have_text("Reading color snapshot...")
    page.locator("#breed").select_option(label="Tabby (cat)")
    expect(page.locator("#body-load")).to_be_enabled(timeout=30000)
    page.evaluate("async () => { await Promise.all(window.colorPendingReads.splice(0).map(read=>read())); }")
    page.evaluate("() => { File.prototype.arrayBuffer=window.colorOriginalRead; delete window.colorOriginalRead; delete window.colorPendingReads; }")
    expect(page.locator("#body-color-status")).to_have_text("No color snapshot selected.")
    expect(page.locator("#body-color-file")).to_have_value("")
    expect(page.locator("#body-colors")).not_to_be_checked()
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Expanded snapshot controls overflow on mobile"
    assert all(method == "GET" for method, _ in requests), "Snapshot file or state was uploaded"
    print("PASS explicit snapshot controls, new shade requests, exact replay/opt-out, source failures, invalid files and stale-load cancellation", flush=True)
    assert page.evaluate("localStorage.length") == 0, "Color probes persisted pet data"
    assert not errors, errors
    context.close()
    browser.close()
