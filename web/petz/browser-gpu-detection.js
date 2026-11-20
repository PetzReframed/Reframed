// Whether this browser draws WebGL2 on a GPU. General Options > Use GPU drawing is on by default, and its check
// box can be changed, only where it does (browser-general-options-extension.js: createBrowserGpuDrawingSetting).
// A software renderer is not a GPU: the probe context is asked for with failIfMajorPerformanceCaveat, which
// browsers refuse when WebGL would run in software or cannot run, and the renderer name it reports must not be
// a software rasterizer's (SwiftShader, llvmpipe, lavapipe, softpipe, swrast, WARP as "Microsoft Basic Render
// Driver", any "software" renderer, Windows' "GDI Generic"). A browser that hides the name is trusted on the
// first test alone. One 1 x 1 context, released before returning; nothing is drawn. Never throws.
const SOFTWARE=/swiftshader|llvmpipe|lavapipe|softpipe|swrast|software|basic render|basic display|\bwarp\b|gdi generic/i;
export const browserGpuSoftwareRenderer=name=>SOFTWARE.test(String(name));
// view: the page's window.
export function detectBrowserGpu(view){
 let gl=null;
 try{
  const canvas=view.document.createElement('canvas');canvas.width=canvas.height=1;
  gl=canvas.getContext('webgl2',{failIfMajorPerformanceCaveat:true,alpha:false,antialias:false,depth:false,stencil:false});
  if(!gl||gl.isContextLost())return false;
  const info=gl.getExtension('WEBGL_debug_renderer_info'),renderer=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  return typeof renderer==='string'&&renderer.trim()!==''&&!browserGpuSoftwareRenderer(renderer);
 }catch{return false;}
 finally{try{gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}}
}
