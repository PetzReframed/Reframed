"""A start must not hold much more memory than the running game does (--runtime main|worker).

A phone's browser ends a page whose process grows past its limit (about 1.5 GB on an iPhone) and loads it again, so
the most the page's process ever held while starting matters as much as what it holds afterwards. Before 2026-11-12
a start held the downloaded byte table, the arrays copied out of it, two more copies of every file and the copies the
resource readers take, all at once: 2.08 GB at the worst moment against 1.07 GB when settled (ratio 1.94).

The check starts headless Edge from its command line and nothing talks to it: no DevTools client. A client that
enables the Network domain (Playwright does, on the page and on the worker) makes the renderer keep every response
body of up to 10 MB for the inspector, 100 MB per agent: memory a player's browser never holds, and up to about
190 MB with a bundle of many small files, so figures taken that way cannot be compared between bundles. The check's
own server appends one statement to the app.js it serves (in memory; the file is not touched) that fetches
/__startup-memory at the game's first update, which is how the check knows the game began. It then reads the renderer
process's own counters from Windows: its peak private commit since it started, and its private commit 15 seconds
after the game began. The peak may be at most 1.5 times the settled figure. Chromium figures: WebKit accounts
differently, so this guards the shape of the start, not an iPhone's exact numbers. Installed Edge may start the
browser again in a process of its own and end the process the check started, so the check follows the browser by its
profile folder (--user-data-dir, in the output folder) and ends every process that uses that folder when it finishes
or fails, and before it starts. Windows only (the counters come from psapi, the browser is Edge at its usual place);
elsewhere it skips.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,json,os,shutil,subprocess,threading,time
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
MB=1048576;LIMIT=1.5
# Edge's usual place under either program folder Windows names.
EDGES=tuple(Path(os.environ[name])/'Microsoft'/'Edge'/'Application'/'msedge.exe' for name in ('ProgramFiles(x86)','ProgramFiles') if os.environ.get(name))
# Appended to the served app.js: tells the check's server when the game plays (or that it failed to start).
BEACON="\n{const startupMemoryTimer=setInterval(()=>{try{const s=applicationSession?.snapshot?.();if(s?.phase==='failed'){clearInterval(startupMemoryTimer);fetch('/__startup-memory?failed='+encodeURIComponent(String(s.error?.message??s.error).slice(0,300))).catch(()=>{});}else if(s?.phase==='playing'&&(s.application?.tick??0)>=1){clearInterval(startupMemoryTimer);fetch('/__startup-memory?tick='+s.application.tick).catch(()=>{});}}catch{}},50);}\n"

def counters(pid):
 import ctypes
 from ctypes import wintypes
 class PMC(ctypes.Structure):
  _fields_=[('cb',wintypes.DWORD),('PageFaultCount',wintypes.DWORD),('PeakWorkingSetSize',ctypes.c_size_t),('WorkingSetSize',ctypes.c_size_t),('QuotaPeakPagedPoolUsage',ctypes.c_size_t),('QuotaPagedPoolUsage',ctypes.c_size_t),('QuotaPeakNonPagedPoolUsage',ctypes.c_size_t),('QuotaNonPagedPoolUsage',ctypes.c_size_t),('PagefileUsage',ctypes.c_size_t),('PeakPagefileUsage',ctypes.c_size_t),('PrivateUsage',ctypes.c_size_t)]
 k32=ctypes.WinDLL('kernel32',use_last_error=True);psapi=ctypes.WinDLL('psapi',use_last_error=True)
 k32.OpenProcess.restype=wintypes.HANDLE;k32.OpenProcess.argtypes=[wintypes.DWORD,wintypes.BOOL,wintypes.DWORD];k32.CloseHandle.argtypes=[wintypes.HANDLE]
 psapi.GetProcessMemoryInfo.argtypes=[wintypes.HANDLE,ctypes.POINTER(PMC),wintypes.DWORD]
 handle=k32.OpenProcess(0x1000,False,pid)
 if not handle:return None
 try:
  c=PMC();c.cb=ctypes.sizeof(PMC)
  return {'private':c.PrivateUsage,'peak':c.PeakPagefileUsage} if psapi.GetProcessMemoryInfo(handle,ctypes.byref(c),c.cb) else None
 finally:k32.CloseHandle(handle)

def browser_processes(profile):
 """(id, command line) of every msedge.exe process that uses this profile folder (from their command lines): the
 browser the check started, the one installed Edge may start again in a process of its own, and their children."""
 script="Get-CimInstance Win32_Process -Filter \"Name='msedge.exe'\" | ForEach-Object { \"$($_.ProcessId)`t$($_.CommandLine)\" }"
 text=subprocess.run(['powershell','-NoProfile','-Command',script],capture_output=True,text=True).stdout;key=str(profile).lower()
 return [(int(pid),line) for pid,line in (row.split('\t',1) for row in text.splitlines() if '\t' in row) if key in line.lower()]

def renderers(profile):
 """Process ids of the renderer processes of the browser that uses this profile folder."""
 return [pid for pid,line in browser_processes(profile) if '--type=renderer' in line]

def end_browser(profile,seconds=30):
 """Ends every process that uses this profile folder; returns the ids of those still running after that many seconds."""
 until=time.monotonic()+seconds
 while left:=browser_processes(profile):
  if time.monotonic()>until:return [pid for pid,_ in left]
  for pid,_ in left:subprocess.run(['taskkill','/F','/T','/PID',str(pid)],capture_output=True)
  time.sleep(1)
 return []

def main():
 parser=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path)
 args=parser.parse_args();out=(args.out or Path('local/startup-memory')/args.runtime).resolve();out.mkdir(parents=True,exist_ok=True)
 result={'runtime':args.runtime,'scope':'headless Edge renderer process, Windows private commit, no DevTools client; not WebKit','limit':LIMIT,'status':'running'}
 edge=next((path for path in EDGES if path.exists()),None)
 if sys.platform!='win32' or edge is None:
  result.update(status='skipped',reason='the process counters are read through Windows psapi and the browser is Edge at its usual place');(out/'evidence.json').write_text(json.dumps(result,indent=1),encoding='utf-8');print('SKIPPED: '+result['reason']);return
 from urllib.parse import urlsplit,parse_qs
 from server.petz.import_assets import load_project_assets
 from server.shared.server import handler_for,PetzHTTPServer
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True});began={}
 instrumented_app=(ROOT/'web/petz/app.js').read_bytes()+BEACON.encode('utf-8')
 class Handler(base):
  def log_message(self,*a):pass
  def do_GET(self):
   parsed=urlsplit(self.path)
   if parsed.path=='/__startup-memory':
    if 'at' not in began:began.update(query=parse_qs(parsed.query),at=time.monotonic())
    self.send_data(200,b'{}','application/json');return
   super().do_GET()
  def send_file(self,path,content_type):
   if urlsplit(self.path).path=='/petz/app.js':self.send_data(200,instrumented_app,content_type);return
   super().send_file(path,content_type)
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 profile=out/'profile'
 try:
  # A browser an earlier run left on this profile folder would be taken for this run's.
  stale=end_browser(profile);assert not stale,f'processes of an earlier run still use the profile folder: {stale}'
  shutil.rmtree(profile,ignore_errors=True)
  # Never the real GPU; a debugging port nobody connects to keeps a headless browser running.
  process=subprocess.Popen([str(edge),'--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--autoplay-policy=no-user-gesture-required','--remote-debugging-port=0','--window-size=390,844',f'--user-data-dir={profile}',f'http://127.0.0.1:{server.server_port}/petz/'+('?runtime=main' if args.runtime=='main' else '')],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  until=time.monotonic()+240;alone=None
  while 'at' not in began:
   assert time.monotonic()<until,'the game did not begin within 240 seconds'
   # Installed Edge may start the browser again in a process of its own and end the one started here, so the browser
   # is followed by its profile folder: it has ended when no process has used the folder for 5 seconds.
   if process.poll() is not None:
    if browser_processes(profile):alone=None
    else:
     alone=alone or time.monotonic()
     assert time.monotonic()-alone<5,'the browser ended before the game began'
   time.sleep(.2)
  if 'failed' in began['query']:raise RuntimeError('the game failed to start: '+began['query']['failed'][0])
  time.sleep(max(0,began['at']+15-time.monotonic()));rows=[(pid,counters(pid)) for pid in renderers(profile)];rows=[(pid,c) for pid,c in rows if c]
  assert rows,'no renderer process of the browser was found'
  pid,c=max(rows,key=lambda row:row[1]['peak']);result.update(renderers=len(rows),peakMB=round(c['peak']/MB,1),settledMB=round(c['private']/MB,1),ratio=round(c['peak']/c['private'],3),tick=int(began['query']['tick'][0]))
  assert result['settledMB']>300,result  # the game's own process, not a spare one
  assert result['ratio']<=LIMIT,f"the start held {result['peakMB']} MB at its peak against {result['settledMB']} MB settled (ratio {result['ratio']}, limit {LIMIT})"
  result['status']='passed'
 except BaseException as error:
  result.update(status='failed',error=repr(error));raise
 finally:
  # No process of the browser outlives the check, whichever process Edge ran it in.
  left=end_browser(profile)
  if left:result.update(status='failed',browserLeftRunning=left)
  server.shutdown();server.server_close();shutil.rmtree(profile,ignore_errors=True);(out/'evidence.json').write_text(json.dumps(result,indent=1,default=str),encoding='utf-8')
  if left and sys.exc_info()[0] is None:raise AssertionError(f'browser processes still use the profile folder: {left}')
 print(json.dumps(result))
if __name__=='__main__':main()
