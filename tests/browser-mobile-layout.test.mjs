import test from 'node:test';
import assert from 'node:assert/strict';
import {browserMobileFit,browserMobileDialogFit,browserMobileViewport} from '../web/browser-mobile-layout.js';
test('native fit preserves aspect ratio and logical point mapping in both orientations',()=>{
 for(const [w,h]of [[374,700],[828,260],[1024,768],[1400,1000]]){
  const fit=browserMobileFit(w,h);assert.ok(fit.width<=w&&fit.height<=h);assert.ok(Math.abs(fit.width/fit.height-4/3)<1e-12);assert.ok(fit.scale<=1);
  for(const [x,y]of [[0,0],[512,384],[1024,768]]){assert.ok(Math.abs(x*fit.scale/fit.width*1024-x)<1e-9);assert.ok(Math.abs(y*fit.scale/fit.height*768-y)<1e-9);}
 }
});
test('dialogs fit separately from the small game scale without enlarging desktop controls',()=>{
 const phone=browserMobileDialogFit(480,420,374,700);assert.ok(phone.scale>browserMobileFit(374,700).scale);assert.ok(phone.left>=8&&phone.top>=8);
 const landscape=browserMobileDialogFit(680,570,828,260);assert.ok(570*landscape.scale<=244);assert.ok(landscape.top>=8);
 assert.deepEqual(browserMobileDialogFit(200,100,1024,768),{scale:1,left:412,top:334});
});

test('pinch zoom keeps layout viewport dimensions while ordinary keyboard resizing remains visible',()=>{
 const view={innerWidth:390,innerHeight:844,visualViewport:{width:195,height:422,scale:2}};assert.deepEqual(browserMobileViewport(view),{width:390,height:844,pinched:true});
 view.visualViewport={width:390,height:400,scale:1};assert.deepEqual(browserMobileViewport(view),{width:390,height:400,pinched:false});
});
