export const overlaps=(a,b)=>b[0]<a[2]&&b[1]<a[3]&&b[2]>a[0]&&b[3]>a[1];
export function chooseMount({rect,cursor,regions,obstacles}){
 const width=rect[2]-rect[0],height=rect[3]-rect[1];if(!(width>0&&height>0))throw Error('Invalid held feeder dimensions');
 const ordered=regions.map(q=>q.slice()).sort((a,b)=>(b[2]-b[0])*(b[3]-b[1])-(a[2]-a[0])*(a[3]-a[1]));
 for(const q of ordered){const loX=Math.ceil(q[0]+4+width/2),hiX=Math.floor(q[2]-4-width/2),loY=Math.ceil(q[1]+4+height/2),hiY=Math.floor(q[3]-4-height/2);if(loX>hiX||loY>hiY)continue;
  const xs=[Math.floor((loX+hiX)/2),loX,hiX,...obstacles.flatMap(o=>[Math.floor(o.rect[0]-width/2-4),Math.ceil(o.rect[2]+width/2+4)])],ys=[Math.floor((loY+hiY)/2),loY,hiY,...obstacles.flatMap(o=>[Math.floor(o.rect[1]-height/2-4),Math.ceil(o.rect[3]+height/2+4)])];
  for(const y of new Set(ys))for(const x of new Set(xs)){if(x<loX||x>hiX||y<loY||y>hiY)continue;const next=[x-width/2,y-height/2,x+width/2,y+height/2];if(obstacles.some(o=>overlaps(next,o.rect)))continue;return{destination:[cursor[0]+x-(rect[0]+rect[2])/2,cursor[1]+y-(rect[1]+rect[3])/2],region:q,expected:next,obstacles};}
 }
 throw Error('No native Region3 position clears all read-only grabbable/Case bounds');
}
