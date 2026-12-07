"""Public General/Hosts checks to run after timing; never called inside the save window."""
import time
from tests.petz.check_browser_native_options import open_general,DIALOG,menu
from tests.petz.native_application_context import native

def poll(read,predicate,seconds=15):
 end=time.monotonic()+seconds
 while time.monotonic()<end:
  value=read()
  if predicate(value):return value
  time.sleep(.05)
 raise AssertionError({'settingsUpdateTimeout':value})

def check_ui(s,out):
 page=s.page;result={}
 auto=lambda:page.evaluate("()=>entryModule.applicationSession.snapshot().application.autosave")
 result['languageOpening']=page.evaluate("localStorage.getItem('petz-port.language')")
 assert result['languageOpening'] is None,'fresh profile required'
 open_general(page);language=page.locator('[data-port-general-options] select[aria-label=Language]');assert language.input_value()=='en';assert language.locator('option').all_text_contents()==['English'];language.select_option('en');poll(lambda:page.evaluate("localStorage.getItem('petz-port.language')"),lambda v:v=='en');page.screenshot(path=str(out/'general-language.png'));page.locator(DIALOG+' [data-native-control-id="2"]').click();page.locator(DIALOG).wait_for(state='detached');assert page.evaluate("localStorage.getItem('petz-port.language')")=='en'
 open_general(page);language=page.locator('[data-port-general-options] select[aria-label=Language]');assert language.input_value()=='en';language.select_option('en');page.locator(DIALOG).get_by_label('Close window',exact=True).click();page.locator(DIALOG).wait_for(state='detached');result['languageCommitted']=page.evaluate("localStorage.getItem('petz-port.language')");assert result['languageCommitted']=='en'
 opening=auto();result['autosaveOpening']=opening
 open_general(page);panel=page.locator('[data-port-general-options]');enabled=panel.get_by_label('Automatically Save Active Pets',exact=True);interval=panel.get_by_label('Save Every',exact=True)
 assert enabled.is_checked()==opening['enabled'] and interval.input_value()==str(opening['intervalSeconds'])
 enabled.uncheck();poll(auto,lambda v:not v['enabled']);assert interval.is_disabled()
 enabled.check();interval.select_option('120');poll(auto,lambda v:v['enabled']and v['intervalSeconds']==120)
 page.screenshot(path=str(out/'general-autosave-preview.png'))
 page.locator(DIALOG+' [data-native-control-id="2"]').click();page.locator(DIALOG).wait_for(state='detached')
 result['autosaveCancel']=poll(auto,lambda v:v['enabled']==opening['enabled']and v['intervalSeconds']==opening['intervalSeconds'])
 # A committed public choice then restoration: no manual native settings writes.
 open_general(page);page.locator('[data-port-general-options]').get_by_label('Save Every',exact=True).select_option('120');page.locator(DIALOG).get_by_label('Close window',exact=True).click();page.locator(DIALOG).wait_for(state='detached');result['autosaveOK']=poll(auto,lambda v:v['intervalSeconds']==120)
 open_general(page);page.locator('[data-port-general-options]').get_by_label('Save Every',exact=True).select_option(str(opening['intervalSeconds']));page.locator(DIALOG).get_by_label('Close window',exact=True).click();page.locator(DIALOG).wait_for(state='detached')
 host=lambda:native(page,"R=>({stored:R.owners.world.nativeHostOptions.snapshot(),effective:R.owners.world.nativeHostOptions.get('wildWest')})")
 host_open=host();result['hostsOpening']=host_open
 menu(page,r'^Hosts Options');p=page.locator('[data-browser-options=hosts]');p.wait_for(state='visible');room=p.locator('[data-host-room=wildWest]');box=p.get_by_label('Disable All Hosts',exact=True)
 room.select_option('all');poll(host,lambda v:v['stored']['wildWest']=='all')
 box.check();over=poll(host,lambda v:v['stored']['disableAll']and v['effective']=='none');assert over['stored']['wildWest']=='all'
 assert box.evaluate("e=>e.closest('label').previousElementSibling.classList.contains('nd-scroll')"),'Override must be below the scrollable room list'
 page.screenshot(path=str(out/'hosts-disable-all-preview.png'))
 box.uncheck();restored=poll(host,lambda v:not v['stored']['disableAll']and v['effective']=='all');assert restored['stored']['wildWest']=='all'
 box.check();poll(host,lambda v:v['effective']=='none')
 # Hosts Options applies each change at once and has no Cancel: both are set back in the window, then Close closes it.
 box.set_checked(host_open['stored']['disableAll']);room.select_option(host_open['stored']['wildWest']);p.get_by_role('button',name='Close',exact=True).click();p.wait_for(state='detached')
 result['hostsSetBack']=poll(host,lambda v:v==host_open)
 # Commit both independent browser settings, then inspect a fresh panel.
 open_general(page);page.locator('[data-port-general-options]').get_by_label('Save Every',exact=True).select_option('120');page.locator(DIALOG).get_by_label('Close window',exact=True).click();page.locator(DIALOG).wait_for(state='detached')
 result['autosaveCommitted']=poll(auto,lambda v:v['enabled']and v['intervalSeconds']==120)
 menu(page,r'^Hosts Options');p=page.locator('[data-browser-options=hosts]');p.wait_for(state='visible');p.locator('[data-host-room=wildWest]').select_option('all');p.get_by_label('Disable All Hosts',exact=True).check();poll(host,lambda v:v['stored']['disableAll']and v['effective']=='none')
 p.get_by_role('button',name='Close',exact=True).click();p.wait_for(state='detached');result['hostsCommitted']=host()
 menu(page,r'^Hosts Options');p=page.locator('[data-browser-options=hosts]');p.wait_for(state='visible');box=p.get_by_label('Disable All Hosts',exact=True);poll(lambda:box.is_enabled(),bool);result['hostsReopenedStored']=host();assert box.is_checked();assert p.locator('[data-host-room=wildWest]').input_value()=='all'
 page.screenshot(path=str(out/'hosts-disable-all-reopened.png'));p.get_by_role('button',name='Close',exact=True).click();p.wait_for(state='detached')
 assert not s.errors;s.check();return result
