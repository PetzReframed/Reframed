import json,sys,time
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import menu
from tests.petz.check_browser_native_salon_towel import activated_start
from tests.petz.native_back_yard_blinds_travel import travel_room
from tests.petz.check_browser_native_goto import AREA
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.native_arabia_contained_public_setup import dismiss_tip,close_owned_panels
from tests.petz.native_arabia_host_gift_oracle import selected
from tests.petz.native_arabia_gift_delivery_oracle import offered,pickup
from tests.petz.check_browser_native_held_toy_position import STATE as VIEW
class Incomplete(Exception):pass
from tests.petz.native_arabia_host_gift_diagnostics import dumps,error_record,failure_report,SNAPSHOT
CONTROL="async(R,C,G,args)=>{const p=await import('/__arabiaGift/control.mjs');return p[args[0]](...(['arm','retirement'].includes(args[0])?[R,...args.slice(1)]:args.slice(1)));}"
PERSIST="async(R,C,G,args)=>{const p=await import('/__arabiaGift/persistence.mjs');return p[args[0]](...(['bind','current'].includes(args[0])?[R,...args.slice(1)]:args.slice(1)));}"

DELIVERY="async(R,C,G,args)=>{const m=await import('/__arabiaDelivery/observer.mjs');return m[args[0]]();}"

def run(browser,origin,runtime,out,gift):
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block');page=poll=None;errors=[];owned=set()
    e={'status':'running','runtime':runtime,'requestedGift':gift,'scope':'Selected initial ScarabA host/gift branch only; native Goal42 skip and all later behavior untouched. Actual Plan22/State25 offer plus public same-gift pickup; no automatic cursor transfer or persistence replay.','tips':[]}
    def save(stage,**values):
        e.update(stage=stage,**values);(out/'evidence.json').write_text(dumps(e),encoding='utf8');print(stage,flush=True)
    def tip():return dismiss_tip(page,lambda r:(e['tips'].append(r),save('authored-tip')))
    def wait_until(fn,seconds,label):
        limit=time.monotonic()+seconds
        while True:
            assert time.monotonic()<limit,label
            assert not errors,errors
            status=page.evaluate('()=>entryModule.applicationSession.snapshot()');assert not status.get('error'),status
            value=fn()
            assert time.monotonic()<limit,label
            if value:return value
            page.wait_for_timeout(50)
    try:
        page,errors,poll,tick=activated_start(context,origin,runtime)
        e['earliestPageErrors']=[]
        page.on('pageerror',lambda error:e['earliestPageErrors'].append(error_record(error)))
        assert ('worker' if application_worker(page) else 'main')==runtime
        def wait(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n)
        def go(name):
            if native(page,AREA)!=name:travel_room(page,poll,tick,name)
            wait(25);tip()
        assert native(page,AREA)!='Arabia'
        setup=native(page,"R=>({mode:R.owners.world.getShlGlobals().field278,roster:R.owners.world.global66aa04})");assert setup['roster']==0;save('startup',setup=setup)
        save('armed',control=native(page,CONTROL,['arm',gift]));start_tick=tick();go('Arabia')
        def creation():
            c=native(page,CONTROL,['read']);assert c and not c['fault'],c
            assert tick()-start_tick<600,'Selected creation600update bound'
            return c if c['removed'] else None
        control=wait_until(creation,30,'Selected creation30s bound');g=selected(control);save('attached',control=control)
        observe_start=tick();deadline=time.monotonic()+120
        while True:
            assert not errors,errors
            status=page.evaluate('()=>entryModule.applicationSession.snapshot()');assert not status.get('error'),status
            proof=native(page,DELIVERY,['read'])
            if time.monotonic()>=deadline or tick()-observe_start>=2400:raise Incomplete('Native delivery observation bound')
            assert proof and not proof['fault'] and not proof['overflow'],proof
            if proof['skipped']:raise Incomplete('Original Goal42 phase0 chose direct departure; no reroll')
            if proof['lost']:raise Incomplete('Initial Goal42 episode was replaced before delivery')
            if proof['offered']:break
            page.wait_for_timeout(50)
        offered(proof);row=native(page,DELIVERY,['live']);assert row and row['sameOwner'] and row['registered'] and row['inArea'],row
        save('native-offer',delivery=proof,gift=row)
        left,top,right,bottom=row['rect'];assert right>left and bottom>top,row
        view=native(page,VIEW)['transform'];x=(left+right)/2;y=(top+bottom)/2
        page.mouse.move(view['left']+x*view['sx'],view['top']+y*view['sy']);page.mouse.down()
        try:
            wait(3);held=native(page,DELIVERY,['live']);pickup(held);save('player-pickup',held=held)
        finally:page.mouse.up()
        wait(3);save('player-released',released=native(page,DELIVERY,['live']))
        closed=[];close_observed(page,poll,lambda c:(strict_close(c),closed.append(c)));assert not errors,errors;save('accepted',status='passed',closed=closed,pageErrors=errors)
    except Exception as error:
        # Read the existing local report first, even with details collapsed. No upload.
        try:
            reports=page.locator('dialog.petz-crash-dialog textarea')
            if reports.count():
                report=reports.first.input_value(timeout=2000)
                (out/'crash-report.log').write_text(report,encoding='utf8')
                e['crashReportPath']='crash-report.log'
        except Exception as report_error:e['crashReportCaptureError']=error_record(report_error)
        e['pageErrors']=[error_record(x) if isinstance(x,BaseException) else x for x in errors]
        e['originalFailure']=error_record(error)
        try:e['delivery']=native(page,DELIVERY,['read'])
        except Exception as diagnostic:e['deliveryReadError']=error_record(diagnostic)
        try:e['failureDiagnostics']=json.loads(page.evaluate(SNAPSHOT))
        except Exception as diagnostic:e['diagnosticError']=error_record(diagnostic)
        try:page.screenshot(path=str(out/'failed.png'))
        except Exception as shot:e['screenshotError']=error_record(shot)
        failure_report(save,status='incomplete' if isinstance(error,Incomplete) else 'failed',error=error_record(error))
        try:
            page.mouse.up();e['controlCleanup']=native(page,CONTROL,['release']);tip();close_owned_panels(page,owned,lambda r:save('panel-close',panelClose=r));close_observed(page,poll,lambda c:(strict_close(c),save('failure-close',closed=c)))
        except Exception as cleanup:failure_report(save,status='incomplete' if isinstance(error,Incomplete) else 'failed',cleanupError=error_record(cleanup))
        raise
    finally:
        failing=sys.exc_info()[0] is not None
        try:context.close()
        except Exception as cleanup:
            save('context-cleanup-failed',contextCleanupError=str(cleanup))
            if not failing:raise
