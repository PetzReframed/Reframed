import test from 'node:test';
import assert from 'node:assert/strict';
import {browserMobileFit,browserMobileDialogFit,browserMobileViewport,browserMobilePlacement,browserMobileZoomView,BROWSER_MOBILE_ZOOM_STEP,BROWSER_TOUCH_COLUMN} from '../../web/shared/browser-mobile-layout.js';
import {BROWSER_GAME_TOP} from '../../web/shared/browser-game-area.js';
test('native fit preserves aspect ratio and logical point mapping in both orientations',()=>{
 // The fitted box is the shown game: 1024 by 742, the game area without its top 26 rows (the main window's caption strip).
 assert.equal(BROWSER_GAME_TOP,26);
 for(const [w,h]of [[374,700],[828,260],[1024,742],[1400,1000]]){
  const fit=browserMobileFit(w,h);assert.ok(fit.width<=w&&fit.height<=h);assert.ok(Math.abs(fit.width/fit.height-1024/742)<1e-12);assert.ok(fit.scale<=1);
  for(const [x,y]of [[0,0],[512,371],[1024,742]]){assert.ok(Math.abs(x*fit.scale/fit.width*1024-x)<1e-9);assert.ok(Math.abs(y*fit.scale/fit.height*742-y)<1e-9);}
 }
 assert.deepEqual(browserMobileFit(1024,742),{scale:1,width:1024,height:742});assert.equal(browserMobileFit(2000,371).scale,0.5);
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

test('the touch bar goes below the game, or beside it where that leaves the game larger',()=>{
 assert.equal(BROWSER_TOUCH_COLUMN,148);
 // No touch bar (a narrow desktop window): the fit the page always had, 64 pixels kept below.
 for(const [w,h]of [[374,836],[828,382],[1008,760]]){const p=browserMobilePlacement(w,h);assert.equal(p.side,false);assert.equal(p.availableHeight,h-64);assert.deepEqual([p.scale,p.width,p.height],Object.values(browserMobileFit(w,h-64)));}
 // A phone upright is limited by width: the bar stays below and the game keeps its size.
 const upright=browserMobilePlacement(374,836,{bar:true});assert.equal(upright.side,false);assert.equal(upright.scale,374/1024);
 // Sideways it is limited by height: the column beside the game gives back the 64 pixels below.
 const sideways=browserMobilePlacement(828,382,{bar:true}),before=browserMobileFit(828,382-64);assert.equal(sideways.side,true);assert.equal(sideways.availableHeight,374);assert.equal(sideways.scale,374/742);assert.ok(sideways.scale>before.scale*1.17);
 assert.ok(sideways.width+8+BROWSER_TOUCH_COLUMN<=828,'the game and the column fit side by side');
 const small=browserMobilePlacement(651,367,{bar:true});assert.equal(small.side,true);assert.ok(small.width+8+BROWSER_TOUCH_COLUMN<=651);assert.ok(small.height<=359);
 // A tablet near 4:3 loses more to the column than to the row below.
 assert.equal(browserMobilePlacement(1008,760,{bar:true}).side,false);assert.equal(browserMobilePlacement(100,400,{bar:true}).side,false);
});
test('the magnified view grows its window into the room the page has and keeps the picture over it',()=>{
 // An upright phone: a 1020 by 718 client, room for the same width and about 2.9 times the height.
 const cw=1020,ch=718,aw=1020,ah=2080;assert.equal(BROWSER_MOBILE_ZOOM_STEP,2);
 assert.deepEqual(browserMobileZoomView({scale:1,x:-50,y:-50},cw,ch,aw,ah),{scale:1,x:0,y:0,width:cw,height:ch},'unmagnified, the window is the client and nothing moves');
 const twice=browserMobileZoomView({scale:2,x:-510,y:-100},cw,ch,aw,ah);assert.deepEqual(twice,{scale:2,x:-510,y:0,width:cw,height:1436},'the window grows downward with the picture, which then has nowhere to move vertically');
 const filled=browserMobileZoomView({scale:3.4,x:0,y:0},cw,ch,aw,ah);assert.equal(filled.height,ah,'and stops at the room there is');
 assert.deepEqual(browserMobileZoomView({scale:3.4,x:100,y:100},cw,ch,aw,ah),{...filled,x:0,y:0},'the picture cannot leave a gap at the near edges');
 const far=browserMobileZoomView({scale:3.4,x:-1e6,y:-1e6},cw,ch,aw,ah);assert.equal(far.x,aw-cw*3.4);assert.equal(far.y,ah-ch*3.4);
 // Sideways the room is wider, not taller.
 const side=browserMobileZoomView({scale:2,x:0,y:-300},cw,ch,1400,ch);assert.deepEqual([side.width,side.height,side.y],[1400,ch,-300]);
 // The scale is held between the whole room and the given limit; nonsense is the whole room.
 assert.equal(browserMobileZoomView({scale:9},cw,ch,aw,ah,4).scale,4);assert.equal(browserMobileZoomView({scale:0.2},cw,ch,aw,ah).scale,1);assert.equal(browserMobileZoomView({scale:NaN},cw,ch,aw,ah).scale,1);assert.equal(browserMobileZoomView(undefined,cw,ch,aw,ah).scale,1);
});
