// Generated schema snapshot source: PetzReframed/Reframed-Mods,
// schemas/manifest-v1.schema.json. This test prevents a divergent second schema.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';import {createHash} from 'node:crypto';import {resolve} from 'node:path';
// Authoritative raw CRLF SHA256:0e6414b828d6709efb12d5907d8995734f85bd28ff9f745570b73290df773cc1
const expected='251eb603fc4b0f5cdf9fbfa7c8853026efa8dcece7ac6fda75faba09dc56a4db';
test('generated manifest schema matches exact authoritative v1 snapshot and available Mods checkout',()=>{
 const module=readFileSync(new URL('../../web/petz/browser-mod-manifest-schema.js',import.meta.url),'utf8').replaceAll('\r\n','\n'),match=/^export default ([\s\S]+);\n$/.exec(module);assert(match);const bytes=Buffer.from(match[1]);assert.equal(createHash('sha256').update(bytes).digest('hex'),expected);assert.doesNotThrow(()=>JSON.parse(match[1]));
 // The Mods checkout is compared only when PETZ_MODS_REPOSITORY names it; the pinned snapshot above is always checked.
 if(process.env.PETZ_MODS_REPOSITORY){const schema=resolve(process.env.PETZ_MODS_REPOSITORY,'schemas/manifest-v1.schema.json');assert.ok(existsSync(schema),'PETZ_MODS_REPOSITORY names a Mods checkout with schemas/manifest-v1.schema.json');assert.equal(readFileSync(schema,'utf8').replaceAll('\r\n','\n'),match[1]);}
});
