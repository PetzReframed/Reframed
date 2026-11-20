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
    change(' function place(o,phase){',' let __caseLastOverlay=null,__caseDirectFrame=0;\n function place(o,phase){')
    old='overlaid.set(o.element,o.seq);'
    change(old,old+"if(o.element?.dataset?.caseSearch==='true')__caseLastOverlay=o;")
    old='  frame=0;let shownNew=pending.size+submitted.size>0;'
    change(old,old+'const __caseDirect=[...pending].map(backing=>visibles.get(backing));')
    old='   if(t>=1)motions.delete(visible);'
    change(old,'   globalThis.__caseMotionObserve?.(visible,m,phase);\n'+old)
    old='  if(overlays.length)for(const {record} of overlays.splice(0))place(record,1);'
    change(old,old+"\n  if(__caseLastOverlay)for(const visible of __caseDirect)globalThis.__caseMotionObserve?.(visible,{frame:++__caseDirectFrame,overlays:[__caseLastOverlay]},1);")
    old="context.drawImage(source,0,0);context.globalCompositeOperation='source-over';"
    change(old,old+'globalThis.__caseNativeFrameObserve?.(visible,source);')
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
