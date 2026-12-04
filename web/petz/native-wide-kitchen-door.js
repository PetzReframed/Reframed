import {wideKitchenDoor} from './wide-room-geometry.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';

// Expand only the presentation footprint. Cabinet hit areas, shelf cells and depth use the stock rect.
export function wideDoorBounds(world,actor,rect){
 if(!world.wideKitchenDoorFor?.(actor)||rect.field8<=rect.field0||rect.fieldc<=rect.field4)return rect;
 return {field0:rect.field0-wideKitchenDoor.left,field4:rect.field4,field8:rect.field8,fieldc:rect.fieldc};
}

// Encode the four native coverage levels once when the backdrop is installed. Mode 3 preserves
// opaque black outlines and paints the entire open cabinet in its ordinary depth-sorted draw.
export function prepareWideKitchenDoor(rgba){
 const {width,height}=wideKitchenDoor,stream=new Uint8Array(4+width*height*4);
 let end=4;
 for(let y=0;y<height;y++){
  for(let x=0;x<width;){
   const start=(y*width+x)*4,coverage=Math.round(rgba[start+3]/85);
   let count=1;
   while(count<64&&x+count<width&&Math.round(rgba[start+count*4+3]/85)===coverage)count++;
   stream[end++]=(coverage<<6)|(count&63);
   if(coverage)for(let i=start;i<start+count*4;i+=4){
    stream[end++]=rgba[i+2];stream[end++]=rgba[i+1];stream[end++]=rgba[i];
   }
   x+=count;
  }
 }
 new DataView(stream.buffer).setUint32(0,end,true);
 const descriptor=new Uint8Array(24),view=new DataView(descriptor.buffer);
 view.setUint16(8,height,true);view.setUint16(10,width,true);view.setUint32(20,3,true);
 const sprite={field8:stream.subarray(0,end),field14:0,field18:descriptor,field1c:1};
 const film={fieldc:1,field148:{field84:[sprite],field88:1}};
 let drawing;
 return {draw(world,destination,bounds,clip){
  drawing??=createNativeTextureDrawing(world);
  return drawing.draw(film,0,destination,bounds,clip,253,true);
 }};
}
