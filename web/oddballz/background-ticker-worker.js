// The Oddballz playpen's turns while its page is hidden (app.js createOddballzBackgroundTicker): a browser holds a
// hidden page's own timers back to about one a second and gives it no animation frame, and does not hold a worker's.
// The page posts the period in milliseconds; this posts one empty message every period until the page ends it. It
// keeps no time and runs nothing of the game: the page counts the updates that are due on its own clock.
let timer=null;
self.onmessage=({data})=>{
 if(timer!==null){clearInterval(timer);timer=null;}
 if(Number.isFinite(data)&&data>0)timer=setInterval(()=>self.postMessage(0),data);
};
