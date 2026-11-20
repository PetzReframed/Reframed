"""Public Case relocation to expose a toy; no native-state writes."""
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import BUTTON
CASE_ACCESS="""R=>{const{world:w,windows}=R.owners,s=w.global66ab54.execution,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540);return{tick:R.snapshot().tick,width:client.clientWidth,pointer:[sh.field2f8,sh.field2fc],size:s.field3c60,rect:[s.field140,s.field144,s.field148,s.field14c],handle:[s.field3bb0,s.field3bb4,s.field3bb8,s.field3bbc],held:s.field3c38===w.global66a338,exactHeld:w.global66a094===w.global66ab54};}"""
def free_left(width,case_width,rectangles,current_left,gap=8):
    assert 0<case_width<=width
    blocked=sorted((max(0,r[0]-gap),min(width,r[2]+gap)) for r in rectangles)
    candidates=[];left=0
    for start,end in blocked+[(width,width)]:
        if start-left>=case_width:candidates.extend([left,start-case_width])
        left=max(left,end)
    assert candidates,('No horizontal Case interval',width,case_width,rectangles)
    return max(candidates,key=lambda x:abs(x-current_left))
def clear_case_subject(page,move,wait,protected,save):
    """protected() returns current [subject effective grab, Basket band]."""
    edit=page.locator('[data-case-search-field=true] input')
    if edit.is_visible():edit.focus();page.keyboard.press('Escape');wait(4)
    read=lambda:native(page,CASE_ACCESS)
    before=read();save('case-clear-before',caseBefore=before,protectedBefore=protected())
    if before['size']!=0:
        assert before['size']==1,before
        point=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(point['x'],point['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
    def stable():
        previous=read();since=previous['tick'];start=since
        while previous['tick']-start<180:
            wait(2);current=read()
            if current['rect']!=previous['rect']:since=current['tick']
            previous=current
            if current['tick']-since>=20:
                assert not current['held'],current
                return current
        raise AssertionError(('Case did not settle',previous))
    folded=stable();assert folded['size']==0,folded
    r=folded['rect'];target=free_left(folded['width'],r[2]-r[0],protected(),r[0])
    h=folded['handle'];x=(h[0]+h[2])/2;y=(h[1]+h[3])/2
    move(x,y);before_press=read();assert before_press['rect']==r,before_press
    px,py=before_press['pointer'];h=before_press['handle'];assert h[0]<=px<h[2] and h[1]<=py<h[3],before_press
    page.mouse.down();wait(3);held=read();assert held['held'] and held['exactHeld'],held
    move(x+target-r[0],y);wait(6);page.mouse.up()
    after=stable();rectangles=protected();save('case-clear-after',caseAfter=after,protectedAfter=rectangles,targetLeft=target)
    assert after['rect']!=r,after
    a=after['rect']
    assert all(a[2]+8<=q[0] or a[0]>=q[2]+8 for q in rectangles),(after,rectangles)
    return after
