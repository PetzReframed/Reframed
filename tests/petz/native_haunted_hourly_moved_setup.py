"""Public-only room tip and Case placement helpers for the isolated gift check."""
TIP='Click on Mr. Bonez to play the mini-game.'
def dismiss_tip(page,record):
    dialogs=page.locator('[data-native-error-dialog="true"]:visible')
    if dialogs.count()!=1:return False
    dialog=dialogs.first;body=dialog.locator('#native-error-detail').inner_text().strip()
    if body!=TIP:return False
    button=dialog.get_by_role('button',name='OK',exact=True)
    if button.count()!=1:return False
    button.click(timeout=5000);dialog.wait_for(state='detached',timeout=5000)
    record({'text':body,'input':'public OK'});return True

def parking(case,viewport):
    r=case['rect'];width=r[2]-r[0];height=r[3]-r[1]
    for x,y in [(viewport[0]+20,viewport[1]+20),(viewport[2]-width-20,viewport[1]+20)]:
        box=[x,y,x+width,y+height]
        if box[0]<viewport[0] or box[1]<viewport[1] or box[2]>viewport[2] or box[3]>viewport[3]:continue
        if box[0]<200 and box[2]>80:continue # remain clear even if Case settles vertically
        return [x,y]
    return None

def park_case(state,move,wait,mouse,record):
    s=state();assert s['minute']==59 and s['gift'] is None,'Case parking must precede first gift';case=s['case'];point=parking(case,s['viewport'])
    record({'stage':'placement','case':case,'viewport':s['viewport'],'obstacles':s['obstacles'],'requestedOrigin':point})
    if point is None:raise AssertionError('No clear supported Case parking position')
    h=case['handle'];hx,hy=(h[0]+h[2])/2,(h[1]+h[3])/2
    move(hx,hy);mouse.down()
    try:
        wait(3);held=state()['case'];record({'stage':'held','before':case,'current':held})
        assert held['held'] and held['token']==case['token'],'Single public Case handle pickup missed'
        move(hx+point[0]-case['rect'][0],hy+point[1]-case['rect'][1])
    finally:mouse.up()
    wait(8);after=state()['case'];record({'stage':'dropped','current':after,'requestedOrigin':point})
    assert not after['held'] and after['token']==case['token']
    # Verify actual resulting bounds clear the hourly point; no forced coordinates.
    assert not (after['rect'][0]<200 and after['rect'][2]>80),'Dropped Case still spans gift horizontal region'
    return after


def pickup_point(row):
    l,t,r,b=row['rect']
    if r<=l or b<=t:return None
    if row.get('kind')!='tbox':return [(l+r)/2,(t+b)/2]
    # Existing native TBox child grab rectangles own the dispensing region.
    grabs=[c['grab'] for c in row['childGrabs']]
    xs=sorted({l,r,*[max(l,min(r,x)) for q in grabs for x in (q[0],q[2])]})
    ys=sorted({t,b,*[max(t,min(b,y)) for q in grabs for y in (q[1],q[3])]})
    cells=[]
    for x0,x1 in zip(xs,xs[1:]):
        for y0,y1 in zip(ys,ys[1:]):
            if x1<=x0 or y1<=y0:continue
            x,y=(x0+x1)/2,(y0+y1)/2
            if any(q[0]<=x<q[2] and q[1]<=y<q[3] for q in grabs):continue
            cells.append(((x1-x0)*(y1-y0),y,x))
    if not cells:return None
    _,y,x=max(cells)
    return [x,y]


GIFT_ZONE=[80,490,200,610]
def overlaps(a,b):return a[0]<b[2] and a[2]>b[0] and a[1]<b[3] and a[3]>b[1]
def clear_stock(state,move,wait,mouse,record):
    initial=state();assert initial['minute']==59 and initial['gift'] is None
    blocked=[r for r in initial['toys'] if overlaps(r['rect'],GIFT_ZONE)]
    assert len(blocked)<=4,'Reserved zone exceeds bounded stock list'
    record({'stage':'stock-census','zone':GIFT_ZONE,'toys':initial['toys'],'obstacles':initial['obstacles']})
    for old in blocked:
        assert old['grabbable'] and stock_pickup_point(old) is not None,'Unsupported obstructing stock; no substitute'
        s=state();assert s['minute']==59 and s['gift'] is None
        rows=[r for r in s['toys'] if r['token']==old['token'] and r['ownerId']==old['ownerId']]
        assert len(rows)==1;row=rows[0];point=stock_pickup_point(row);assert point is not None;target=None
        width=row['rect'][2]-row['rect'][0];height=row['rect'][3]-row['rect'][1]
        for x,y in [(400,550),(550,600),(700,550)]:
            box=[x-width/2,y-height/2,x+width/2,y+height/2];v=s['viewport']
            if box[0]<v[0] or box[1]<v[1] or box[2]>v[2] or box[3]>v[3] or overlaps(box,GIFT_ZONE):continue
            if any(o['token']!=old['token'] and overlaps(box,o['rect']) for o in s['obstacles']):continue
            target=[x,y];break
        assert target is not None,'No clear bounded stock destination'
        record({'stage':'stock-before','actor':row,'point':point,'target':target})
        move(*point);mouse.down()
        try:
            wait(3);held=state()['cursorHeld'];record({'stage':'stock-held','actor':held})
            assert held and held['token']==old['token'] and held['ownerId']==old['ownerId'] and held['held'],'Stock parent pickup missed'
            move(*target)
        finally:mouse.up()
        wait(12);after=state();rows=[r for r in after['toys'] if r['token']==old['token'] and r['ownerId']==old['ownerId']]
        assert len(rows)==1 and not rows[0]['held'] and rows[0]['inArea'];record({'stage':'stock-dropped','actor':rows[0]})
        assert not overlaps(rows[0]['rect'],GIFT_ZONE),'Moved stock still blocks reserved gift zone'
    final=state();assert final['minute']==59 and final['gift'] is None
    assert not any(overlaps(r['rect'],GIFT_ZONE) for r in final['toys']),'Reserved gift zone remains occupied'


def ready_gift(snapshot,first,elapsed,limit=20):
    if elapsed>=limit:raise AssertionError('First gift rectangle readiness exceeded bound')
    if snapshot.get('nativeFault') or snapshot.get('error') or snapshot.get('overflow'):raise AssertionError('First gift observation fault')
    row=snapshot.get('gift')
    if not row or not row.get('alive') or not row.get('sameOwner') or row['token']!=first['token'] or row['ownerId']!=first['ownerId']:raise AssertionError('First gift disappeared or changed owner')
    l,t,r,b=row['rect']
    return r>l and b>t


def stock_pickup_point(row):
    module=row.get('module')
    if row.get('hauntedBox'):
        bounds=row['grab']
    elif module=='Toyz/Spider Snacks Box.toy' and row.get('kind')=='tbox':
        return pickup_point(row)
    elif (module=='Toyz/Scarecrow Ragdoll.toy' and row.get('kind')=='ragdoll') or (module=='Toyz/Paw Night Light.toy' and row.get('kind')=='clock'):
        # Original Alpo +228 420970: any nonzero override, otherwise draw RECT.
        bounds=row['grab'] if any(row['grab']) else row['rect']
    else:return None
    l,t,r,b=bounds
    return [(l+r)/2,(t+b)/2] if r>l and b>t else None
