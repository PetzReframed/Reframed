"""Guarded presentation observer and completeness checks for the Case motion test."""
import math
# The open Case's control panel, from the top of the 108 px top bar (its cells take in the body's blue row
# above the native buttons, native-case-geometry.js) to the bottom of the second slot row: 108 x 70.
PANEL=(108,70)

def instrument(source):
    assert '__caseMotionObserve' not in source
    def change(old,new):
        nonlocal source
        assert source.count(old)==1,old
        source=source.replace(old,new)
    old=' function place(o,phase,visible,frame){'
    change(old,' const __casePlaced=new WeakMap();\n let __caseDirectFrame=0,__caseBlits=null;\n'+old)
    old='overlaid.set(o.element,o.seq);'
    change(old,old+"\n  if(visible&&o.element?.dataset?.caseSearch==='true')__casePlaced.set(visible,{record:o,phase});")
    old='  frame=0;let shownNew=pending.size+submitted.size>0;'
    change(old,old+'\n  const __casePresented=__caseBlits=new Map();')
    old='   if(phaseChanged||m.posesShown!==m.poses){'
    change(old,old+'\n    __casePresented.set(visible,m.frame);')
    # Read the actual accepted Case placement after composition and both overlay queues drain.
    old='  if(shownNew)frames++;'
    change(old,old+'''
  __caseBlits=null;
  if(!disposed)for(const [visible,frame] of __casePresented){
   const placed=__casePlaced.get(visible);
   if(placed)globalThis.__caseMotionObserve?.(visible,{frame:frame??++__caseDirectFrame,overlays:[placed.record]},placed.phase);
  }''')
    # Both draw queues share this blit. A submitted worker bitmap is still live here.
    old="context.drawImage(source,0,0);context.globalCompositeOperation='source-over';"
    change(old,old+'__caseBlits?.set(visible,null);globalThis.__caseNativeFrameObserve?.(visible,source);')
    return source

def accept(rows,fps):
    assert fps in (20,40,60) and rows,'Missing presented frames'
    for r in rows:
        p=r.get('panel',{})
        assert p.get('width')==PANEL[0] and p.get('height')==PANEL[1] and p.get('compared')==PANEL[0]*PANEL[1] and p.get('mismatch')==0,('Incomplete or mismatching panel',r)
        assert r['left']==r['x']+math.floor(r['dx']*(1-r['phase'])+0.5) and r['top']==r['y']+math.floor(r['dy']*(1-r['phase'])+0.5),('Search drift',r)
        camera=r.get('camera',{})
        assert camera.get('shown') and camera['actual']==camera['expected'],('Missing or drifting camera zone',r)
        assert 0<r['phase']<=1,r
    for leg in (0,1):
        samples=[r for r in rows if r['leg']==leg]
        assert samples,('Missing drag leg',leg)
        if fps==20:assert all(r['phase']==1 for r in samples),samples
        else:
            moving=[r for r in samples if r['phase']<1 and (r['dx'] or r['dy'])]
            assert len({r['frame'] for r in moving})>=3,('Missing distinct moving frames',leg)
            phases={r['phase'] for r in moving};required={0.5} if fps==40 else {1/3,2/3}
            assert required.issubset(phases),('Missing intermediate phases',leg,required,phases)

def accept_native20(rows):
    assert rows and all(any(r['leg']==leg for r in rows) for leg in (0,1)),'Missing native frame leg'
    assert all(r['width']>0 and r['height']>0 and r['bytes']==r['width']*r['height']*4 and r['mismatch']==0 for r in rows),rows
