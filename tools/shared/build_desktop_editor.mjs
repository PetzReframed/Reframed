// Keep the workbench out of the web release and the server image.
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const [payload]=process.argv.slice(2);
if(!payload)throw Error('Pass the Petz desktop payload directory.');
await build({
 entryPoints:[fileURLToPath(new URL('../../desktop/src/asset-editor.js',import.meta.url))],
 outfile:path.resolve(payload,'__desktop_editor/editor.js'),bundle:true,
 platform:'browser',format:'esm',target:'es2022',external:['node:fs/promises']
});
