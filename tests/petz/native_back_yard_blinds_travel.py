"""Public original Go To buttons, with one bounded travel deadline."""
import time
from tests.petz.check_browser_native_goto import AREA,ROWS,GROUPS,press
from tests.petz.native_application_context import native

def route(area):
    return ('global66aacc',0x3c90) if area=='Adoption Center' else ('global66ab54',0x3ca4)

def travel_room(page,poll,tick,destination):
    deadline=time.monotonic()+20
    def remaining():
        value=deadline-time.monotonic()
        assert value>0,'Public Go To exceeded 20 seconds'
        return value
    def bounded(expression,arg=None,timeout=None):
        return poll(expression,arg,timeout=min(remaining(),timeout if timeout is not None else 20))
    origin=native(page,AREA);global_name,offset=route(origin)
    try:
        press(page,bounded,tick,global_name,offset)
    finally:
        page.mouse.up()
    bounded("()=>document.querySelector('[data-native-track-popup=true]')!==null")
    rows=page.evaluate(ROWS);groups=page.evaluate(GROUPS)
    page.locator(f'[data-native-track-popup="true"] [role=menuitem]:text-is("{destination}")').click(timeout=remaining()*1000)
    bounded("()=>document.querySelector('[data-native-track-popup=true]')===null")
    while native(page,AREA)!=destination:
        remaining()
        # Use the existing fault-aware poll even during room transition.
        bounded('()=>true')
        page.wait_for_timeout(50)
    bounded('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+20)
    return {'origin':origin,'global':global_name,'offset':offset,'destination':destination,'rows':rows,'groups':groups}
