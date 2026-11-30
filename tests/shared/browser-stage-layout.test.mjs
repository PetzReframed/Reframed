import test from 'node:test';import assert from 'node:assert/strict';
import {browserStageLayout} from '../../web/shared/browser-stage-layout.js';
import {oddballzStageLayout,ODDBALLZ_MIN_STAGE,ODDBALLZ_ZOOM_STAGE} from '../../web/oddballz/playpen.js';
import {browserPlaypenLayout,browserPhonePlaypenStage,BROWSER_PLAYPEN_MINIMUM} from '../../web/shared/browser-mobile-layout.js';

// The stage rule both games' playpens share (docs interface/page-and-windows.md#the-playpen-page).
// Oddballz's rule as it was written before it was shared: the shared rule with Oddballz's zoom must answer the same.
function oddballzBefore(width,height){
 const w=Math.max(0,Math.floor(width)),h=Math.max(0,Math.floor(height));
 const zoom=Math.max(1,Math.min(Math.floor(w/ODDBALLZ_ZOOM_STAGE.width),Math.floor(h/ODDBALLZ_ZOOM_STAGE.height)));
 const stage={width:Math.max(ODDBALLZ_MIN_STAGE.width,Math.floor(w/zoom)),height:Math.max(ODDBALLZ_MIN_STAGE.height,Math.floor(h/zoom))};
 const scale=Math.min(zoom,w/stage.width,h/stage.height);
 return{stage,zoom,scale,css:{width:Math.min(w,stage.width*scale),height:Math.min(h,stage.height*scale)}};
}
test('Oddballz keeps its results: the shared rule with its smallest stage and its zoom',()=>{
 for(const [w,h] of [[0,0],[200,150],[374,299],[375,300],[376.6,301.2],[1024,742],[1280,960],[2559,1919],[2560,1920],[2561,1921],[3840,2160],[3840,2880],[5000,4000]])
  assert.deepEqual(oddballzStageLayout(w,h),oddballzBefore(w,h),`${w} by ${h}`);
 assert.deepEqual(browserStageLayout(2560,1920,{minimum:ODDBALLZ_MIN_STAGE,zoomStage:ODDBALLZ_ZOOM_STAGE}),oddballzBefore(2560,1920));
});
test('the Petz Playpen fills any large page at one game pixel per CSS pixel, with no zoom, in whole steps of 4',()=>{
 const shown=(w,h,top)=>{const l=browserPlaypenLayout(w,h,top);return[l.stage.width,l.stage.height,l.zoom,l.scale,l.desktop.width,l.desktop.height];};
 // The shown stage and the logical desktop: the 26 rows above the menu bar (BROWSER_GAME_TOP) are the page's crop.
 assert.deepEqual(shown(1280,720),[1280,720,1,1,1280,746]);
 assert.deepEqual(shown(1920,1080),[1920,1080,1,1,1920,1106]);
 assert.deepEqual(shown(2560,1300),[2560,1300,1,1,2560,1326],'where Oddballz would zoom, the Playpen stays one to one');
 assert.deepEqual(shown(3840,2880),[3840,2880,1,1,3840,2906]);
 assert.deepEqual(shown(1923,1080),[1920,1080,1,1,1920,1106],'the width is a whole number of 4-pixel steps');
 // The menu bar hidden: 22 rows more above the page's top, and the smallest shown stage 22 rows lower.
 assert.deepEqual(shown(1280,720,48),[1280,720,1,1,1280,768]);
 assert.deepEqual(shown(500,300,48),[560,392,1,Math.min(500/560,300/392),560,440]);
});
test("below Petz 4's smallest Playpen window the stage keeps that size and is shown scaled down to fit",()=>{
 assert.deepEqual(BROWSER_PLAYPEN_MINIMUM,{width:560,height:440});
 const at=browserPlaypenLayout(560,414);
 assert.deepEqual([at.stage,at.scale,at.desktop],[{width:560,height:414},1,{width:560,height:440}],'at the minimum: a 556 by 390 client');
 const below=browserPlaypenLayout(480,360);
 assert.deepEqual([below.stage,below.desktop],[{width:560,height:414},{width:560,height:440}]);
 assert.equal(below.scale,480/560);assert.deepEqual(below.css,{width:Math.min(480,560*(480/560)),height:414*(480/560)});
 // One direction below the minimum: the other keeps the page's size (the rule Oddballz has), shown at the same scale.
 const narrow=browserPlaypenLayout(400,900);
 assert.deepEqual([narrow.stage,narrow.scale],[{width:560,height:900},400/560]);
});
test("a phone's Playpen is the space its touch bar leaves, below the game or beside it where that shows more",()=>{
 // Upright: the bar's 64 rows below the game. The stage is 560 wide, shown at 374/560.
 assert.deepEqual(browserPhonePlaypenStage(374,780,{bar:true}),{width:560,height:716+26});
 // Sideways: the column beside the game shows the stage larger (374/414 against 318/414).
 assert.deepEqual(browserPhonePlaypenStage(844,382,{bar:true}),{width:688,height:440});
 // No touch bar: the 64 rows are kept below, as for a room.
 assert.deepEqual(browserPhonePlaypenStage(844,382),{width:844,height:440});
});
