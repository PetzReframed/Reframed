"""Public Case handle parking; actual geometry remains the acceptance oracle."""
def overlaps(a,b):return a[0]<b[2] and a[2]>b[0] and a[1]<b[3] and a[3]>b[1]
def origin(case,viewport,protected):
    l,t,r,b=case['rect'];width,height=r-l,b-t;left,top,right,bottom=viewport
    if width<=0 or height<=0:return None
    xs={left+10,right-width-10}
    for q in protected:xs.update((q[0]-width-10,q[2]+10))
    xs=[x for x in xs if left+10<=x and x+width<=right-10 and all(x+width<=q[0]-10 or x>=q[2]+10 for q in protected)]
    if not xs or height>bottom-top-20:return None
    return [min(xs,key=lambda x:(abs(x-l),x)),max(top+10,min(t,bottom-height-10))]
def park_case(state,move,wait,mouse,collapse,record):
    first=state();token=first['case']['token'];theme=first['theme']['token'];basket=first['basket']['token']
    def check(s):
        c=s['case'];assert c['sameOwner'] and c['token']==token,'Case allocation changed'
        assert s['theme']['token']==theme and s['remembered']['sameOwner'] and s['basket']['token']==basket,'Protected actor changed'
        return c,[s['theme']['rect'],s['basket']['band']]
    s=first;c,protected=check(s);record({'stage':'before','case':c,'protected':protected,'viewport':s['viewport']})
    if any(overlaps(c['rect'],q) for q in protected):
        target=origin(c,s['viewport'],protected)
        if target is None and c['size']==1:
            collapse();s=state();c,protected=check(s);assert c['size']==0 and not c['holder'],'Public shelf collapse did not finish'
            record({'stage':'collapsed','case':c,'protected':protected});target=origin(c,s['viewport'],protected)
        if target is None:raise AssertionError('No supported horizontal Case parking interval')
        handle=c['grab'];assert handle[0]<handle[2] and handle[1]<handle[3]
        hx,hy=(handle[0]+handle[2])/2,(handle[1]+handle[3])/2
        move(hx,hy);mouse.down()
        try:
            wait(3);held=state();hc,_=check(held);record({'stage':'held','case':hc});assert hc['held'],'Public Case handle pickup missed'
            dx,dy=target[0]-c['rect'][0],target[1]-c['rect'][1]
            for step in range(1,11):move(hx+dx*step/10,hy+dy*step/10,1)
        finally:mouse.up()
    wait(30);after=state();c,protected=check(after)
    record({'stage':'settled','case':c,'protected':protected,'viewport':after['viewport']})
    v=after['viewport'];assert not c['holder'] and v[0]<=c['rect'][0]<c['rect'][2]<=v[2] and v[1]<=c['rect'][1]<c['rect'][3]<=v[3]
    assert all(not overlaps(c['rect'],q) for q in protected),'Settled Case still occludes selected toy or Basket drop band'
    wait(2);stable=state();sc,protected=check(stable);assert sc['rect']==c['rect'] and not sc['holder'] and all(not overlaps(sc['rect'],q) for q in protected),'Case did not settle clear'
    return stable
