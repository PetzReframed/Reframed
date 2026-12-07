"""Evaluate native Application expressions where the Application runs.

On the main thread that is the page (entryModule.applicationSession.runtime);
with ?runtime=worker it is the dedicated worker (self.nativeApplicationRuntime).
native(page, source, arg) evaluates source, a function (R, C, G, arg) => value,
with R the runtime (owners, snapshot()), C the persistence fixture module
loaded in that context, and G that context's global object."""
import time
WORKER_SCRIPT='browser-native-application-worker.js'
FIXTURES='/tests/petz/native-application-persistence-fixture.js'
RUNTIME_STOPPED="()=>entryModule.applicationSession.snapshot().application?.loop?.running===false"

def goto_row(area):
    """The Go To row of a room: its TranslationKit name, which for the AsianTemple room is the port's
    'Asian Temple' and for the Snow Scene the port's 'Snow'
    (server/petz/native_application_resources.py PORT_ROOM_NAMES)."""
    return {'AsianTemple':'Asian Temple','Snow Scene':'Snow'}.get(area,area)

def application_worker(page):
    return next((w for w in page.workers if w.url.split('?')[0].endswith('/'+WORKER_SCRIPT)),None)

def native(page,source,arg=None,fixtures=FIXTURES):
    """fixtures names the module passed as C (imported once per context)."""
    worker=application_worker(page)
    if worker:
        return worker.evaluate(f"async(arg)=>{{const C=(self.nativeFixtures??={{}})['{fixtures}']??=await import('{fixtures}');return await ({source})(self.nativeApplicationRuntime,C,self,arg);}}",arg)
    return page.evaluate(f"async(arg)=>{{const C=(window.nativeFixtures??={{}})['{fixtures}']??=await import('{fixtures}');return await ({source})(entryModule.applicationSession.runtime,C,window,arg);}}",arg)

PAIR_CHEAT="async(R,C,G,a)=>(await R.cheatOptions.apply({action:a[0],petId:a[1],partnerId:a[2],...(a[3]?{litterSize:a[3]}:{})})).message"

def pair_cheat(page,action,pet,partner,litter=None,fixtures=FIXTURES):
    """Love ('love') or Make pregnant ('make-pregnant') for a pair, by the pets' cheat IDs; litter is Make
    pregnant's litter size. The Cheat Options window has no button for them (Tools > Breed took their place);
    the cheat service still takes the actions, which is how a check gets a real pregnancy. Returns the
    service's message; a refusal raises."""
    return native(page,PAIR_CHEAT,[action,pet,partner,litter],fixtures=fixtures)

def stop_application(page):
    """Stops the timer; a worker Application publishes its stopped snapshot shortly after."""
    page.evaluate("()=>entryModule.applicationSession.stop()")
    page.wait_for_function(RUNTIME_STOPPED)

def wait_native(page,source,arg=None,timeout=90):
    until=time.monotonic()+timeout
    while time.monotonic()<until:
        if native(page,source,arg):return
        page.wait_for_timeout(50)
    raise AssertionError('Native condition did not complete: '+source)

def load_native_fixtures(page,fixtures=FIXTURES):
    """Imports the fixture module where the Application runs, before a check
    blocks the network (a worker exists only once the game has started)."""
    native(page,'()=>true',fixtures=fixtures)

CERTIFICATE='[role=dialog][data-native-dialog-id="235"]'

def answer_certificates(page,wait_ms=0):
    """Presses OK on the Happy Pet Certificate (dialog 235) while one is up, as a player does, waiting up to wait_ms
    for the first. A built pet aged 50 or more earns it on its first update outside the Adoption Center, and the
    dialog is modal: the room takes no input until it is answered. Returns how many were answered."""
    ok=page.locator(CERTIFICATE+' [data-native-control-id="1"]');answered=0
    if wait_ms:
        try:ok.first.wait_for(state='visible',timeout=wait_ms)
        except Exception:return 0
    while ok.count() and ok.first.is_visible() and ok.first.is_enabled():
        ok.first.click();answered+=1
        page.wait_for_function("()=>!document.querySelector('[data-native-dialog-id=\"235\"]')",timeout=30000)
    return answered
