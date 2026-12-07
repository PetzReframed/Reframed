// Isolated renderer contact sheet, without starting either game's simulation.
// node tools/petz/preview_backyard_ant_model.mjs OUTPUT.png [--carry]
// Columns: screen headings 0,45,...315 degrees. Rows: walk phases 0,4,8,12
// or carry phases 0,2,4,6.
// Each cell shows the actual native-size ant above its nearest-neighbor 4x view.
import {readFileSync,writeFileSync} from 'node:fs';
import {createBackyardAntModel} from '../../web/shared/backyard-ant-model.js';
import {encodePhotoRgbaPng} from '../../web/shared/browser-photo-encoding.js';

if(!process.argv[2])throw Error('Supply the output PNG path.');
const packet=JSON.parse(readFileSync(new URL('../../resources/shared/backyard-ants/model.json',import.meta.url),'utf8'));
const ants=createBackyardAntModel(packet),carrying=process.argv.includes('--carry'),width=1024,height=512,rgba=new Uint8ClampedArray(width*height*4),metrics=[];
for(let y=0;y<height;y++)for(let x=0;x<width;x++)rgba.set(y<256?[235,235,235,255]:[91,123,65,255],(y*width+x)*4);
function place(frame,x,y,zoom){
 const left=Math.round(x-frame.width*zoom/2),top=Math.round(y-frame.height*zoom/2);
 for(let sy=0;sy<frame.height;sy++)for(let sx=0;sx<frame.width;sx++){
  const source=(sy*frame.width+sx)*4,alpha=frame.rgba[source+3]/255;
  for(let dy=0;dy<zoom;dy++)for(let dx=0;dx<zoom;dx++){
   const px=left+sx*zoom+dx,py=top+sy*zoom+dy;if(px<0||py<0||px>=width||py>=height)continue;
   const target=(py*width+px)*4;for(let c=0;c<3;c++)rgba[target+c]=frame.rgba[source+c]*alpha+rgba[target+c]*(1-alpha);
  }
 }
}
for(let row=0;row<4;row++)for(let col=0;col<8;col++){
 const phase=row*(carrying?2:4),frame=ants.frame(col%4,{phase,heading:col*Math.PI/4,carrying});
 place(frame,col*128+64,row*128+22,1);place(frame,col*128+64,row*128+82,4);
 metrics.push({heading:col*45,phase,carrying,width:frame.width,height:frame.height,anchor:[frame.anchorX,frame.anchorY],mouth:[frame.mouthX,frame.mouthY],head:[frame.headX,frame.headY],butt:[frame.buttX,frame.buttY]});
}
writeFileSync(process.argv[2],encodePhotoRgbaPng(width,height,rgba));
process.stdout.write(JSON.stringify({output:process.argv[2],metrics})+'\n');
