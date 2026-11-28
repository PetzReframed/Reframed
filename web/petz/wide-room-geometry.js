// At the original room scale, each 240-pixel margin in the 1080p art
// occupies 170 2/3 pixels. Native surfaces and world coordinates use whole pixels.
export const CLASSIC_ROOM_WIDTH=1024;
export const WIDE_ROOM_HEIGHT=768;
export const WIDE_ROOM_WING=Math.round(240*WIDE_ROOM_HEIGHT/1080);
export const WIDE_ROOM_WIDTH=CLASSIC_ROOM_WIDTH+2*WIDE_ROOM_WING;

export const wideRoomProjectedEdge=(v,a,s)=>Math.ceil(a+(v-a)*s-.5)+0;

// Native BGR and coverage planes use the same pixel-centre sampling as a
// published actor. Interpolate the group's ground anchor along with the pose.
export function projectWideRoomPlane(plane,p,t=1){
 if(!p||!plane)return plane;
 const s=p.scale,ax=p.x+((p.previousX??p.x)-p.x)*(1-t),ay=p.y+((p.previousY??p.y)-p.y)*(1-t);
 const left=wideRoomProjectedEdge(plane.left,ax,s),top=wideRoomProjectedEdge(plane.top,ay,s);
 const width=wideRoomProjectedEdge(plane.left+plane.width,ax,s)-left,height=wideRoomProjectedEdge(plane.top+plane.height,ay,s)-top;
 const result={...plane,left,top,width,height};
 for(const key of ['pixels','mask','under','native']){
  const source=plane[key];if(!source)continue;
  const channels=key==='mask'?1:3,dest=new Uint8Array(width*height*channels);
  for(let y=0;y<height;y++){
   const row=(Math.floor(ay+(top+y+.5-ay)/s)-plane.top)*plane.width;
   for(let x=0;x<width;x++){
    const src=(row+Math.floor(ax+(left+x+.5-ax)/s)-plane.left)*channels,at=(y*width+x)*channels;
    dest[at]=source[src];
    if(channels===3){dest[at+1]=source[src+1];dest[at+2]=source[src+2];}
   }
  }
  result[key]=dest;
 }
 return result;
}

const activeDraws=new WeakMap();
export const wideRoomDrawingPlacement=surface=>activeDraws.get(surface);
export function setWideRoomDrawingPlacement(surface,placement){
 if(placement)activeDraws.set(surface,placement);
 else activeDraws.delete(surface);
}
