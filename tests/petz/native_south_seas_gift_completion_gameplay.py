import json,sys,time
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import menu
from tests.petz.check_browser_native_salon_towel import activated_start
from tests.petz.native_back_yard_blinds_travel import travel_room
from tests.petz.check_browser_native_goto import AREA
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.native_arabia_contained_public_setup import close_owned_panels
from tests.petz.native_south_seas_gift_completion_oracle import selected,exited,committed,restored
from tests.petz.native_arabia_host_gift_diagnostics import dumps,error_record,failure_report,SNAPSHOT
CONTROL="async(R,C,G,args)=>{const p=await import('/__arabiaGift/control.mjs');return p[args[0]](...(['arm','retirement'].includes(args[0])?[R,...args.slice(1)]:args.slice(1)));}"
PERSIST="async(R,C,G,args)=>{const p=await import('/__arabiaGift/persistence.mjs');return p[args[0]](...(['bind','current'].includes(args[0])?[R,...args.slice(1)]:args.slice(1)));}"

def run(browser,origin,runtime,out,gift):
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block');page=poll=None;errors=[];owned=set()
    e={'status':'running','runtime':runtime,'requestedGift':gift,'scope':f'One controlled host/gift gate and {gift} index after actual reached draws; later visits unforced. No natural delivery or player handoff claim.','tips':[]}
    def save(stage,**values):
        e.update(stage=stage,**values);(out/'evidence.json').write_text(dumps(e),encoding='utf8');print(stage,flush=True)
    def tip():
        dialogs=page.locator('[data-native-error-dialog="true"]:visible')
        assert not dialogs.count(),('Unexpected native dialog',dialogs.first.inner_text() if dialogs.count() else None)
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
        assert native(page,AREA)!='South Seas'
        setup=native(page,"R=>({mode:R.owners.world.getShlGlobals().field278,roster:R.owners.world.global66aa04})");assert setup['roster']==0;save('startup',setup=setup)
        save('armed',control=native(page,CONTROL,['arm',gift]));start_tick=tick();go('South Seas')
        def creation():
            c=native(page,CONTROL,['read']);assert c and not c['fault'],c
            assert tick()-start_tick<600,'Selected creation600update bound'
            return c if c['removed'] else None
        control=wait_until(creation,30,'Selected creation30s bound');g=selected(control);save('attached',control=control)
        native(page,PERSIST,['bind',g['giftToken']]);go('Family Room')
        control=native(page,CONTROL,['read']);exitrow=exited(control);save('exit-drop',control=control)
        def retired():
            c=native(page,CONTROL,['read']);assert not c['fault'],c
            r=native(page,CONTROL,['retirement']);return r if r and r['freed'] and not r['registered'] else None
        retirement=wait_until(retired,20,'Actual host retirement deadline');save('host-retired',retirement=retirement)
        go('South Seas')
        def captured():
            p=native(page,PERSIST,['read']);assert not p['fault'] and not p['overflow'],p
            c=p['commit'];return p if c and c['stored'] and c['gift']['host']==exitrow['currentArea'] else None
        wait_until(captured,30,'Committed gift deadline')
        menu(page,'^Debug Options');panel=page.locator('[data-browser-options=debug]');owned.add('debug');panel.get_by_role('button',name='Pause',exact=True).click();panel.get_by_role('button',name='Close window',exact=True).click();owned.discard('debug')
        wait_until(lambda:(lambda s:s if s['paused'] and not s['busy'] else None)(native(page,'R=>R.debugOptions.status()')),10,'Pause deadline')
        t=tick();page.wait_for_timeout(150);assert tick()==t
        proof=native(page,PERSIST,['read']);raw,namespace=committed(proof,g['giftToken'],exitrow['currentArea']);stored=proof['commit']['stored']
        assert page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")==stored
        (out/'checkpoint.json').write_text(stored,encoding='utf8');save('committed',commitProof=proof,raw=list(raw),namespace=namespace,pausedTick=t)
        epoch=page.evaluate('performance.timeOrigin');page.reload(wait_until='domcontentloaded');fresh_epoch=page.evaluate('performance.timeOrigin');assert fresh_epoch!=epoch
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}");poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        go('South Seas');assert native(page,CONTROL,['read']) is None,'Fresh runtime must have no control binding'
        proof=native(page,PERSIST,['read']);matches=[r for r in proof['rows'] if r['raw']==list(raw) and r['namespace']==namespace];assert len(matches)==1,matches
        token=matches[0]['afterParent']['token'];live=native(page,PERSIST,['current',[token]])[0];restored(proof,raw,namespace,live)
        save('restored',loadProof=proof,current=live,oldEpoch=epoch,freshEpoch=fresh_epoch)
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
        try:e['failureDiagnostics']=json.loads(page.evaluate(SNAPSHOT))
        except Exception as diagnostic:e['diagnosticError']=error_record(diagnostic)
        try:page.screenshot(path=str(out/'failed.png'))
        except Exception as shot:e['screenshotError']=error_record(shot)
        failure_report(save,status='failed',error=error_record(error))
        try:
            page.mouse.up();e['controlCleanup']=native(page,CONTROL,['release']);tip();close_owned_panels(page,owned,lambda r:save('panel-close',panelClose=r));close_observed(page,poll,lambda c:(strict_close(c),save('failure-close',closed=c)))
        except Exception as cleanup:failure_report(save,status='failed',cleanupError=error_record(cleanup))
        raise
    finally:
        failing=sys.exc_info()[0] is not None
        try:context.close()
        except Exception as cleanup:
            save('context-cleanup-failed',contextCleanupError=str(cleanup))
            if not failing:raise
