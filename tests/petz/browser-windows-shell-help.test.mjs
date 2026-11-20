import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserWindowsShellPlatform} from '../../web/petz/browser-windows-shell-platform.js';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));

test('WinHelpA hands DoHelpThing requests to the page help viewer and succeeds once delivered',()=>{
 const requests=[],shell=createBrowserWindowsShellPlatform({onHelp:r=>requests.push(r)}).hostServices;
 assert.equal(shell.winHelpA({hwnd:1},ansi('C:\\Petz\\petz5.hlp'),9,0),1);
 assert.equal(shell.winHelpA({hwnd:1},ansi('C:\\Petz\\petz5.hlp'),3,0),1);
 assert.equal(shell.winHelpA({hwnd:1},ansi('C:\\Petz\\petz5.hlp'),2,0),1);
 assert.deepEqual(requests,[{file:'C:\\Petz\\petz5.hlp',command:9,data:0},{file:'C:\\Petz\\petz5.hlp',command:3,data:0},{file:'C:\\Petz\\petz5.hlp',command:2,data:0}]);
 assert.throws(()=>shell.winHelpA(null,ansi('x.hlp'),1,5),/recovered WinHelp command/);
});

test('without a help viewer WinHelpA fails as when WinHelp cannot start',()=>{
 assert.equal(createBrowserWindowsShellPlatform().hostServices.winHelpA(null,ansi('C:\\petz5.hlp'),9,0),0);
});
