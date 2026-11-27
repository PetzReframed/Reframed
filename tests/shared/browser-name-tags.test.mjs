// Name tags (port addition, web/shared/browser-name-tags.js): the one drawing module both games use. Where a tag goes
// (above its head point, inside the picture, stacked), how it is drawn (outline under the letters), the page's canvas
// over a game's (made at the first tag, one pixel a device pixel, nothing drawn when nothing changed) and a photo's stamp.
import test from 'node:test';
import assert from 'node:assert/strict';
import {BROWSER_NAME_TAG_LOOK,BROWSER_NAME_TAG_ROOM,browserNameTagMetrics,layoutBrowserNameTags,drawBrowserNameTags,createBrowserNameTagLayer,stampBrowserNameTags} from '../../web/shared/browser-name-tags.js';

// Six pixels a letter at scale 1, whatever the name.
const measure=name=>name.length*6;
const place=(tags,options={})=>layoutBrowserNameTags(tags,{measure,width:200,height:100,...options});
// A 2D context that records what is drawn; its letters are as wide as the font is tall, halved.
function context(image=null){
 const calls=[];
 return{calls,font:'',lineWidth:0,strokeStyle:'',fillStyle:'',textAlign:'',textBaseline:'',lineJoin:'',
  save(){calls.push(['save']);},restore(){calls.push(['restore']);},
  measureText(name){return{width:name.length*Number(/(\d+)px/.exec(this.font)[1])/2};},
  strokeText(name,x,y){calls.push(['stroke',name,x,y,this.font,this.lineWidth,this.strokeStyle,this.lineJoin,this.textBaseline,this.textAlign]);},
  fillText(name,x,y){calls.push(['fill',name,x,y,this.font,this.fillStyle]);},
  clearRect(...rect){calls.push(['clear',...rect]);},
  getImageData(x,y,width,height){calls.push(['read',x,y,width,height]);return{data:image};}};
}

test('the look: white letters, a dark outline, off the head by a gap; its sizes follow the scale',()=>{
 assert.deepEqual({...BROWSER_NAME_TAG_LOOK},{size:11,outline:2,gap:4,between:1,family:'Tahoma,"Microsoft Sans Serif",Arial,sans-serif',fill:'#fff',edge:'#1c1c1c'});
 assert.deepEqual(browserNameTagMetrics(),{size:11,edge:2,gap:4,between:1,height:15,font:'700 11px Tahoma,"Microsoft Sans Serif",Arial,sans-serif'});
 assert.deepEqual(browserNameTagMetrics(3),{size:33,edge:6,gap:12,between:3,height:45,font:'700 33px Tahoma,"Microsoft Sans Serif",Arial,sans-serif'});
 // A small scale still has letters, an outline and a space between stacked tags.
 assert.deepEqual([browserNameTagMetrics(0.04).size,browserNameTagMetrics(0.04).edge,browserNameTagMetrics(0.04).between],[1,1,1]);
 assert.equal(BROWSER_NAME_TAG_ROOM,19,'the letters, their outline above and below, and the gap');
});

test('a tag is centred over its head point with its foot the gap above it',()=>{
 // "Bo": 12 pixels of letters and 2 of outline each side; 15 tall; its foot at 50 - 4.
 assert.deepEqual(place([{name:'Bo',x:100,y:50}]),[{name:'Bo',left:92,top:31,width:16,height:15}]);
 assert.deepEqual(place([{name:'Bo',x:100.4,y:50.4},{name:'Abcde',x:60,y:80}]),[{name:'Bo',left:92,top:31,width:16,height:15},{name:'Abcde',left:43,top:61,width:34,height:15}]);
 // A tag without a name, or one that is not visible, is left out; the others keep their order.
 assert.deepEqual(place([{name:'',x:1,y:1},{x:1,y:1},null,{name:'Hidden',x:1,y:1,visible:false},{name:'Bo',x:100,y:50,visible:true}]).map(tag=>tag.name),['Bo']);
 assert.deepEqual(place([]),[]);
});

test('a tag stays inside the picture at every edge',()=>{
 const at=(x,y,options)=>{const [tag]=place([{name:'Bo',x,y}],options);return[tag.left,tag.top];};
 assert.deepEqual(at(3,50),[0,31],'left edge');assert.deepEqual(at(198,50),[184,31],'right edge');
 assert.deepEqual(at(100,5),[92,0],'top edge');assert.deepEqual(at(100,140),[92,85],'bottom edge');
 assert.deepEqual(at(-40,-40),[0,0]);assert.deepEqual(at(400,400),[184,85]);
 // A name wider than the picture starts at its left edge.
 assert.deepEqual(at(5,50,{width:10}),[0,31]);
});

test('tags that would cover each other are stacked: the lowest keeps its place and the others stand above it',()=>{
 // Side by side, nothing moves.
 assert.deepEqual(place([{name:'Bo',x:50,y:60},{name:'Bo',x:66,y:60}]).map(tag=>[tag.left,tag.top]),[[42,41],[58,41]]);
 // Over each other at one height: the first keeps its place, each next one goes above, one pixel between.
 assert.deepEqual(place([{name:'Bo',x:100,y:60},{name:'Bo',x:104,y:60},{name:'Bo',x:98,y:60}]).map(tag=>[tag.left,tag.top]),[[92,41],[96,25],[90,9]]);
 // The lower of two keeps its place whichever came first.
 assert.deepEqual(place([{name:'Bo',x:100,y:70},{name:'Bo',x:100,y:80}]).map(tag=>tag.top),[45,61]);
 assert.deepEqual(place([{name:'Bo',x:100,y:80},{name:'Bo',x:100,y:70}]).map(tag=>tag.top),[61,45]);
 // A lower pet arriving after two level pets keeps its anchor; the two tied names keep their order.
 const rising=place([{name:'A',x:100,y:60},{name:'B',x:100,y:60},{name:'C',x:100,y:70}]);
 assert.deepEqual(rising.map(tag=>[tag.name,tag.top]),[['A',35],['B',19],['C',51]]);
 // No tag leaves the picture: at the top edge a stack ends.
 const crowded=place([{name:'Bo',x:100,y:30},{name:'Bo',x:100,y:30},{name:'Bo',x:100,y:30}]);
 assert.deepEqual(crowded.map(tag=>tag.top),[11,0,0]);
 // Nothing overlaps after stacking while there is room.
 const many=place(Array.from({length:5},(_,i)=>({name:'Name',x:100+i,y:95})));
 for(const a of many)for(const b of many)if(a!==b)assert.ok(a.top+a.height<=b.top||b.top+b.height<=a.top,'two tags share rows');
});

test('at a scale the head points are scaled and the letters are measured in the drawing\'s pixels',()=>{
 // Twice: 22 pixel letters (12 a letter here), a 4 pixel outline, an 8 pixel gap.
 assert.deepEqual(layoutBrowserNameTags([{name:'Bo',x:100,y:50}],{measure:name=>name.length*12,width:400,height:200,scale:2}),[{name:'Bo',left:184,top:62,width:32,height:30}]);
 assert.deepEqual(layoutBrowserNameTags([{name:'Bo',x:100,y:50}],{measure:name=>name.length*9,width:300,height:150,scale:1.5}),[{name:'Bo',left:138,top:46,width:24,height:23}]);
});

test('drawing strokes the outline under the letters, each name once, and leaves the context as it was',()=>{
 const c=context(),font='700 11px Tahoma,"Microsoft Sans Serif",Arial,sans-serif';
 // 5.5 pixels a letter in this context: "Bo" is 11, so 15 wide with its outline.
 const placed=drawBrowserNameTags(c,[{name:'Bo',x:100,y:50},{name:'',x:5,y:5}],{width:200,height:100});
 assert.deepEqual(placed,[{name:'Bo',left:93,top:31,width:15,height:15}]);
 assert.deepEqual(c.calls,[['save'],['stroke','Bo',95,38.5,font,4,'#1c1c1c','round','middle','left'],['fill','Bo',95,38.5,font,'#fff'],['restore']]);
 // Nothing to draw: nothing is stroked or filled.
 const none=context();assert.deepEqual(drawBrowserNameTags(none,[],{width:200,height:100}),[]);assert.deepEqual(none.calls,[['save'],['restore']]);
 // Twice the scale: twice the letters and the outline.
 const big=context();drawBrowserNameTags(big,[{name:'Bo',x:100,y:50}],{width:400,height:200,scale:2});
 assert.deepEqual(big.calls[1].slice(0,6),['stroke','Bo',189,77,'700 22px Tahoma,"Microsoft Sans Serif",Arial,sans-serif',8]);
});

// A game canvas of 640 by 480 game pixels shown 960 by 720 CSS pixels on a display of two device pixels a CSS pixel.
function page({inside=true}={}){
 const made=[],doc={createElement(tag){
  const c=context(),node={tag,style:{},dataset:{},attributes:{},hidden:false,width:300,height:150,context:c,removed:false,
   setAttribute(key,value){this.attributes[key]=value;},getContext(kind){assert.equal(kind,'2d');return c;},remove(){this.removed=true;}};
  made.push(node);return node;}};
 const host={inserted:[],offsetLeft:4,offsetTop:6,insertBefore(node,before){this.inserted.push([node,before]);}};
 const rect={width:960,height:720},target={ownerDocument:doc,parentNode:inside?host:{},nextSibling:'after',width:640,height:480,offsetLeft:10,offsetTop:20,offsetWidth:960,offsetHeight:720,getBoundingClientRect:()=>rect};
 return{made,host,target,rect,layer:createBrowserNameTagLayer({host,target,view:{devicePixelRatio:2}})};
}

test('the page\'s canvas is made at the first tag, lies over the game\'s canvas and has one pixel for each device pixel',()=>{
 const f=page();
 f.layer.draw([]);f.layer.draw([{name:'',x:1,y:1},{name:'Hidden',x:1,y:1,visible:false}]);
 assert.deepEqual(f.made,[],'no tag: no canvas');assert.equal(f.layer.canvas,null);
 f.layer.draw([{name:'Bo',x:100,y:50}]);
 const [canvas]=f.made;assert.equal(f.made.length,1);assert.equal(f.layer.canvas,canvas);
 assert.deepEqual([canvas.tag,canvas.dataset.nameTags,canvas.attributes['aria-hidden'],canvas.hidden],['canvas','true','true',false]);
 // The game's canvas place and size on the page; the pointer passes through.
 assert.deepEqual(canvas.style,{position:'absolute',pointerEvents:'none',imageRendering:'auto',left:'10px',top:'20px',width:'960px',height:'720px'});
 assert.deepEqual(f.host.inserted,[[canvas,'after']],'right after the game\'s canvas');
 // 960 by 720 CSS pixels at two device pixels each: three device pixels a game pixel.
 assert.deepEqual([canvas.width,canvas.height],[1920,1440]);
 assert.deepEqual(canvas.petzNameTagBounds.map(({left,top,width,height})=>[left,top,width,height]),[[278,93,45,45]]);
 // 33 pixel letters (16.5 a letter here), a 6 pixel outline, a 12 pixel gap: the head point (100, 50) is device (300, 150),
 // so the 45 by 45 tag is at (278, 93) and its letters start 6 pixels in, on its middle row.
 assert.deepEqual(canvas.context.calls,[['clear',0,0,1920,1440],['save'],['stroke','Bo',284,115.5,'700 33px Tahoma,"Microsoft Sans Serif",Arial,sans-serif',12,'#1c1c1c','round','middle','left'],['fill','Bo',284,115.5,'700 33px Tahoma,"Microsoft Sans Serif",Arial,sans-serif','#fff'],['restore']]);
});

test('the canvas is drawn again only when a tag, the game\'s place or its size changed; no tag hides it',()=>{
 const f=page();f.layer.draw([{name:'Bo',x:100,y:50}]);
 const canvas=f.made[0],drawn=()=>canvas.context.calls.filter(call=>call[0]==='clear').length;
 f.layer.draw([{name:'Bo',x:100,y:50}]);f.layer.draw([{name:'Bo',x:100.1,y:50.1},{name:'',x:0,y:0}]);
 assert.equal(drawn(),1,'the same picture is not drawn twice');
 f.layer.draw([{name:'Bo',x:101,y:50}]);assert.equal(drawn(),2,'a moved tag');
 f.layer.draw([{name:'Bob',x:101,y:50}]);assert.equal(drawn(),3,'another name');
 f.layer.draw([{name:'Bob',x:101,y:50},{name:'Al',x:300,y:200}]);assert.equal(drawn(),4,'another tag');
 // The page scaled the game: the canvas follows, sharp at the new size.
 f.rect.width=480;f.rect.height=360;f.target.offsetWidth=480;f.target.offsetHeight=360;
 f.layer.draw([{name:'Bob',x:101,y:50},{name:'Al',x:300,y:200}]);
 assert.equal(drawn(),5);assert.deepEqual([canvas.width,canvas.height,canvas.style.width,canvas.style.height],[960,720,'480px','360px']);
 assert.equal(canvas.context.calls.findLast(call=>call[0]==='stroke')[4],'700 17px Tahoma,"Microsoft Sans Serif",Arial,sans-serif');
 f.layer.draw([]);assert.equal(canvas.hidden,true);assert.equal(drawn(),5);
 assert.deepEqual(canvas.petzNameTagBounds,[]);
 f.layer.draw([]);assert.equal(f.made.length,1);
 f.layer.draw([{name:'Bob',x:101,y:50},{name:'Al',x:300,y:200}]);assert.equal(canvas.hidden,false);assert.equal(drawn(),6,'shown again, drawn again');
 f.layer.remove();assert.equal(canvas.removed,true);assert.equal(f.layer.canvas,null);
 f.layer.draw([{name:'Bo',x:1,y:1}]);assert.equal(f.made.length,2,'a new canvas after remove');
});

test('odd-width names repaint at the same subpixel boundary as their centered text',()=>{
 const f=page(),tag={name:'Bo',x:99.9,y:50};
 f.layer.draw([tag]);
 tag.x=100;f.layer.draw([tag]);
 tag.x=100.2;f.layer.draw([tag]);
 const positions=f.layer.canvas.context.calls.filter(call=>call[0]==='fill').map(call=>call[2]);
 assert.deepEqual(positions,[283,284]);
});

test('moving names repaint their pixels without rewriting unchanged overlay placement',()=>{
 const f=page(),tag={name:'Bo',x:100,y:50};f.layer.draw([tag]);
 const canvas=f.layer.canvas,styles=[];
 canvas.style=new Proxy(canvas.style,{set(target,key,value){styles.push(key);target[key]=value;return true;}});
 for(let i=0;i<60;i++){tag.x++;f.layer.draw([tag]);}
 assert.deepEqual(styles,[]);
 assert.equal(canvas.context.calls.filter(call=>call[0]==='fill').length,61);
 f.target.offsetLeft++;f.layer.draw([tag]);
 assert.deepEqual(styles,['left','top','width','height']);assert.equal(canvas.style.left,'11px');
});
test('a host that is not the game canvas\'s parent holds the canvas at the game canvas\'s place from its own corner',()=>{
 const f=page({inside:false});f.layer.draw([{name:'Bo',x:100,y:50}]);
 const canvas=f.made[0];
 assert.deepEqual(f.host.inserted,[[canvas,null]],'appended to the host');
 assert.deepEqual([canvas.style.left,canvas.style.top,canvas.style.width,canvas.style.height],['6px','14px','960px','720px']);
});

test('a photo takes a tag\'s colour wholly where the drawing covers a pixel at least half, and keeps its own elsewhere',()=>{
 // A 2 by 2 photo of one colour; the drawing covers its pixels fully, just under half, exactly half and not at all.
 const image=Uint8ClampedArray.of(255,255,255,255, 1,2,3,127, 28,28,28,128, 0,0,0,0),made=[];
 const createCanvas=(width,height)=>{const c=context(image);made.push([width,height,c]);return{getContext:()=>c};};
 const rgba=new Uint8ClampedArray(16).fill(9);
 const taken=stampBrowserNameTags(rgba,2,2,[{name:'Bo',x:1,y:1}],{createCanvas});
 assert.deepEqual([...taken],[1,0,1,0]);
 assert.deepEqual([...rgba],[255,255,255,255, 9,9,9,9, 28,28,28,255, 9,9,9,9]);
 assert.deepEqual([made.length,made[0][0],made[0][1]],[1,2,2]);
 // Drawn at the photo's own scale by default: 11 pixel letters.
 assert.match(made[0][2].calls.find(call=>call[0]==='stroke')[4],/^700 11px /);assert.deepEqual(made[0][2].calls.at(-1),['read',0,0,2,2]);
 // No tag: the photo's bytes are not touched and nothing is read back.
 const plain=new Uint8ClampedArray(16).fill(9);
 assert.equal(stampBrowserNameTags(plain,2,2,[{name:'',x:1,y:1}],{createCanvas:()=>assert.fail('empty name allocated a photo canvas')}),null);
 assert.deepEqual([...plain],Array(16).fill(9));
});

test('a name containing tag separators and a resized game surface invalidate the overlay',()=>{
 const f=page();
 const tags=[{name:'Bo',x:100,y:50},{name:'Al',x:200,y:100}];
 f.layer.draw(tags);
 const calls=f.made[0].context.calls;
 f.layer.draw([{name:'Bo\n300,150|Al',x:200,y:100}]);
 assert.equal(calls.findLast(call=>call[0]==='fill')[1],'Bo\n300,150|Al');
 const clears=()=>calls.filter(call=>call[0]==='clear').length;
 f.layer.draw([{name:'Origin',x:0,y:0}]);
 const before=clears();
 f.target.width*=2;
 f.layer.draw([{name:'Origin',x:0,y:0}]);
 assert.equal(clears(),before+1);
});
