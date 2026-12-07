// Exact display outlines for rectangle regions. Native rows and their random
// selection remain untouched. Pathological unions fall back to those rows.
const MAX_ROWS=4096,MAX_EDGES=65536,MAX_WORK=2000000;
const vertex=(x,y)=>x+','+y;
const pointOrder=(a,b)=>a[1]-b[1]||a[0]-b[0];

export function regionOutlines(rows){
 if(rows.length>MAX_ROWS)return null;
 const rectangles=rows.filter(r=>r.length===4&&r.every(Number.isFinite)&&r[0]<r[2]&&r[1]<r[3]);
 if(!rectangles.length)return [];
 const xs=[...new Set(rectangles.flatMap(r=>[r[0],r[2]]))].sort((a,b)=>a-b),index=new Map(xs.map((x,i)=>[x,i]));
 const events=rectangles.flatMap(([l,t,r,b])=>[[t,index.get(l),index.get(r),1],[b,index.get(l),index.get(r),-1]])
  .sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]||a[3]-b[3]);
 const cover=new Int32Array(xs.length*4),present=new Uint8Array(xs.length*4),edges=[];
 let work=0,overflow=false;
 function change(node,left,right,from,to,delta){
  if(++work>MAX_WORK){overflow=true;return;}
  if(from<=left&&right<=to)cover[node]+=delta;
  else{
   const middle=(left+right)>>1;
   if(from<middle)change(node*2,left,middle,from,to,delta);
   if(to>middle)change(node*2+1,middle,right,from,to,delta);
  }
  present[node]=Number(cover[node]>0||(right-left>1&&(present[node*2]||present[node*2+1])));
 }
 function spans(){
  const result=[];
  function visit(node,left,right){
   if(++work>MAX_WORK){overflow=true;return;}
   if(!present[node])return;
   if(cover[node]>0){
    const previous=result.at(-1);
    if(previous&&previous[1]===xs[left])previous[1]=xs[right];else result.push([xs[left],xs[right]]);
   }else{const middle=(left+right)>>1;visit(node*2,left,middle);visit(node*2+1,middle,right);}
  }
  visit(1,0,xs.length-1);return result;
 }
 // Emit the part of each disjoint interval in a that is absent from b.
 function difference(a,b,emit){
  let j=0;
  for(const [left,right]of a){
   while(j<b.length&&b[j][1]<=left)j++;
   let x=left;
   for(let k=j;k<b.length&&b[k][0]<right;k++){
    if(x<b[k][0])emit(x,Math.min(right,b[k][0]));
    x=Math.max(x,b[k][1]);if(x>=right)break;
   }
   if(x<right)emit(x,right);
  }
 }
 function edge(x0,y0,x1,y1){
  if(edges.length>=MAX_EDGES){overflow=true;return;}
  edges.push({a:[x0,y0],b:[x1,y1],direction:x1>x0?0:y1>y0?1:x1<x0?2:3});
 }
 let previous=[],cursor=0;
 while(cursor<events.length){
  const y=events[cursor][0];
  do{const [,l,r,delta]=events[cursor++];change(1,0,xs.length-1,l,r,delta);}while(cursor<events.length&&events[cursor][0]===y);
  const current=spans();
  // Directed edges keep occupied space on their right in screen coordinates.
  difference(current,previous,(l,r)=>edge(l,y,r,y));
  difference(previous,current,(l,r)=>edge(r,y,l,y));
  if(cursor<events.length){const next=events[cursor][0];for(const [l,r]of current){edge(l,next,l,y);edge(r,y,r,next);}}
  if(overflow)return null;
  previous=current;
 }
 edges.sort((a,b)=>pointOrder(a.a,b.a)||a.direction-b.direction);
 const outgoing=new Map();
 for(const e of edges){const key=vertex(...e.a);if(!outgoing.has(key))outgoing.set(key,[]);outgoing.get(key).push(e);}
 const loops=[],turnRank=[1,0,3,2];
 for(const first of edges){
  if(first.used)continue;
  const points=[];let e=first;
  do{
   if(e.used)return null;
   e.used=true;points.push(e.a);
   const choices=outgoing.get(vertex(...e.b));if(!choices)return null;
   // Right turns keep rectangles touching only at one corner in separate loops.
   e=choices.reduce((best,next)=>turnRank[(next.direction-e.direction+4)%4]<turnRank[(best.direction-e.direction+4)%4]?next:best);
  }while(e!==first);
  const corners=points.filter((p,i)=>{const a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length];return (p[0]-a[0])*(b[1]-p[1])!==(p[1]-a[1])*(b[0]-p[0]);});
  if(corners.length<4)return null;
  let start=0,area=0;
  for(let i=0;i<corners.length;i++){
   if(pointOrder(corners[i],corners[start])<0)start=i;
   const p=corners[i],q=corners[(i+1)%corners.length];area+=p[0]*q[1]-q[0]*p[1];
  }
  loops.push({points:[...corners.slice(start),...corners.slice(0,start)],hole:area<0});
 }
 return loops.sort((a,b)=>pointOrder(a.points[0],b.points[0])||Number(a.hole)-Number(b.hole));
}
