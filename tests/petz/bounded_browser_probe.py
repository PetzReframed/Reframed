"""Test-only deadlines around sync Playwright operations without timeout options.

Playwright's installed sync facade already drives these same implementation
coroutines via _sync. asyncio.wait_for adds cancellation when a renderer stops
answering; this adapter does not evaluate game code or change callbacks.
"""
import asyncio,json,os,subprocess,sys

class BoundedBrowserProbe:
 def __init__(self,page,seconds=15):
  self.page=page;self.seconds=seconds;self.failure=None;self.browser_identity=None
 def unavailable(self,reason):
  if self.failure is None:self.failure=str(reason)
 def evaluate(self,expression,arg=None):
  if self.failure is not None:raise RuntimeError('Browser probe unavailable: '+self.failure)
  async def invoke():
   return await asyncio.wait_for(self.page._impl_obj.evaluate(expression,arg),timeout=self.seconds)
  try:return self.page._sync(invoke())
  except BaseException as error:
   self.unavailable(type(error).__name__+': '+str(error))
   raise
 def capture_browser(self,browser):
  if sys.platform!='win32':return
  # The browser's parent is Playwright's driver, the node process this Python process started. Playwright 1.65
  # keeps the driver's pipe on its client object, not on the browser's connection, so the driver is found as this
  # process's node child.
  script=(f"$drivers=@(Get-CimInstance Win32_Process | Where-Object {{ $_.ParentProcessId -eq {os.getpid()} -and $_.Name -eq 'node.exe' }} | ForEach-Object {{ $_.ProcessId }}); "
          "Get-CimInstance Win32_Process | Where-Object { $drivers -contains $_.ParentProcessId -and $_.Name -eq 'msedge.exe' } | Select-Object ProcessId,ParentProcessId,CreationDate,CommandLine | ConvertTo-Json -Compress")
  output=subprocess.run(['powershell','-NoProfile','-Command',script],capture_output=True,text=True,timeout=15,check=True).stdout.strip()
  rows=json.loads(output) if output else [];rows=rows if isinstance(rows,list) else [rows]
  candidates=[row for row in rows if '--headless' in row['CommandLine'] and 'playwright_chromiumdev_profile-' in row['CommandLine'] and '--remote-debugging-pipe' in row['CommandLine']]
  if len(candidates)!=1:raise RuntimeError('Cannot identify sole owned diagnostic browser')
  self.browser_identity=candidates[0]
 def force_close_owned_browser(self):
  original=self.browser_identity
  if original is None:raise RuntimeError('No verified owned browser identity for fallback')
  pid=int(original['ProcessId'])
  script=f"Get-CimInstance Win32_Process -Filter 'ProcessId = {pid}' | Select-Object ProcessId,ParentProcessId,CreationDate,CommandLine | ConvertTo-Json -Compress"
  output=subprocess.run(['powershell','-NoProfile','-Command',script],capture_output=True,text=True,timeout=5,check=True).stdout.strip()
  if not output:return
  if json.loads(output)!=original:raise RuntimeError('Owned diagnostic browser identity changed')
  subprocess.run(['powershell','-NoProfile','-Command',f'Stop-Process -Id {pid}'],capture_output=True,text=True,timeout=5,check=True)
 def close(self,browser):
  async def invoke():
   return await asyncio.wait_for(browser._impl_obj.close(None),timeout=self.seconds)  # Playwright 1.65: close(reason)
  try:return browser._sync(invoke())
  except TimeoutError:
   if self.browser_identity is not None:self.force_close_owned_browser()
   raise
