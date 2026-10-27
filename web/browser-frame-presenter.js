// Presentation only. A native window display is a game-owned backing canvas:
// native drawing, text readback and regression hashes use that backing. Each
// animation frame copies backings written since the previous presentation to
// their visible canvases. Simulation timing, drawing and backing pixels are
// unchanged; only the moment the browser shows a published frame moves to vsync.
// submit(visible, bitmap) shows a snapshot produced elsewhere (a worker canvas);
// a newer snapshot for the same canvas replaces an unshown one.
export function createBrowserFramePresenter(view){
 if(typeof view?.requestAnimationFrame!=='function'||typeof view.cancelAnimationFrame!=='function')throw TypeError('Frame presenter requires requestAnimationFrame.');
 const visibles=new Map(),pending=new Set(),submitted=new Map();let frame=0;
 function present(){
  frame=0;
  for(const backing of pending)draw(visibles.get(backing),backing);
  pending.clear();
  for(const [visible,source] of submitted){draw(visible,source);source.close?.();}
  submitted.clear();
 }
 function draw(visible,source){
  if(visible.width!==source.width)visible.width=source.width;
  if(visible.height!==source.height)visible.height=source.height;
  const context=visible.getContext('2d');context.globalCompositeOperation='copy';context.drawImage(source,0,0);
 }
 function schedule(){if(!frame)frame=view.requestAnimationFrame(present);}
 function invalidate(backing){
  if(!visibles.has(backing))return;
  pending.add(backing);schedule();
 }
 return Object.freeze({
  bind(backing,visible){if(visibles.has(backing))throw Error('Frame presenter backing is already bound.');visibles.set(backing,visible);invalidate(backing);},
  unbind(backing){visibles.delete(backing);pending.delete(backing);if(!pending.size&&!submitted.size&&frame){view.cancelAnimationFrame(frame);frame=0;}},
  invalidate,
  submit(visible,source){const prior=submitted.get(visible);if(prior&&prior!==source)prior.close?.();submitted.set(visible,source);schedule();},
  pending:()=>pending.size+submitted.size,
 });
}
