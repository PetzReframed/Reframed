import {readFileSync} from 'node:fs';

// The automatic-stack providers (getNative<Name>StackBytes) the production page gives its world in
// web/petz/browser-native-application.js, read from its source in both forms the page uses: loops over a list of names
// (for(const name of [...])world['getNative'+name+'StackBytes']=...) and providers given one by one
// (world.getNative<Name>StackBytes=..., or a getNative<Name>StackBytes property of the services the world takes on).
// Component tests give their world a stand-in for each one it lacks; each provider takes its size last.
// tests/petz/native-stack-provider-registration.test.mjs reads the same two forms to check the registration.
const application=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
export const productionStackNames=[...new Set([
 ...[...application.matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1))),
 ...[...application.matchAll(/\bgetNative(\w+)StackBytes\s*(?::|=(?!=))/g)].map(m=>m[1])])];
