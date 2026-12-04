// The stage rule of both games' free-size playpens (Oddballz's playpen window, the Petz Playpen: docs
// interface/page-and-windows.md#the-playpen-page): a stage the size of the space the page gives it, at one stage
// pixel per CSS pixel, never smaller than minimum in either direction. A page smaller than the minimum shows the stage
// scaled down to fit. Answers the stage, the zoom, the scale the stage is shown at and that CSS size.
// - zoomStage (Oddballz): a page that could hold that stage twice over each way gets a whole-number zoom, the largest
//   that still leaves at least that much stage. Without it (the Petz Playpen) the zoom stays 1, so a large page is a
//   large stage, at one game pixel per CSS pixel however large.
// - widthStep: the stage is a whole number of these wide (the Petz Playpen: 4, which the Ballz drawing needs). The
//   minimum is taken to be one.
export function browserStageLayout(width,height,{minimum,zoomStage=null,widthStep=1}){
 const w=Math.max(0,Math.floor(width)),h=Math.max(0,Math.floor(height));
 const zoom=zoomStage?Math.max(1,Math.min(Math.floor(w/zoomStage.width),Math.floor(h/zoomStage.height))):1;
 const stage={width:Math.max(minimum.width,Math.floor(w/zoom/widthStep)*widthStep),height:Math.max(minimum.height,Math.floor(h/zoom))};
 const scale=Math.min(zoom,w/stage.width,h/stage.height);
 return{stage,zoom,scale,css:{width:Math.min(w,stage.width*scale),height:Math.min(h,stage.height*scale)}};
}
