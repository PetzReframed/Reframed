import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// CodeQL's JavaScript extractor leaves out a script whose average line, its characters divided by its line terminators
// and rounded down, is longer than 200 characters: it takes the file for minified. web/petz/browser-native-application.js,
// the module that connects the page and the game worker to the native runtime, stays left out. With it extracted, the
// data flow of the default queries js/prototype-polluting-assignment and js/unvalidated-dynamic-method-call does not
// finish (docs setup/ci.md, "Code scanning"). The text is measured with LF line endings, as a checkout has it
// (.gitattributes).
test('browser-native-application.js keeps an average line longer than 200 characters',()=>{
 const source=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').replace(/\r\n?/g,'\n');
 const terminators=source.split('\n').length-1,average=Math.floor(source.length/terminators);
 assert.ok(average>200,`browser-native-application.js averages ${average} characters a line. Join a short line, a comment or a blank line into its neighbour.`);
});
