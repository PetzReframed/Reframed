import test from 'node:test';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {makeHexedBreed} from './custom-breed-fixture.mjs';
import {openBundleBreeds} from '../../tools/petz/pet_picture/bundle.mjs';
import {collectRehomingFiles} from '../../web/petz/browser-rehoming-files.js';
import assert from 'node:assert/strict';
import {prepareRehomingInstall} from '../../web/petz/browser-rehoming-install.js';
import {localFileKey} from '../../web/petz/browser-local-files-store.js';
import {fixture,visitor} from './rehoming-install-fixture.mjs';

const bundleDir=join(process.env.PETZ_ASSETS_DIR||fileURLToPath(new URL('../../build/resources/petz/',import.meta.url)),'native-application');

test('a new breed travels from one File Manager to an empty one with its saved pet',
 {skip:!existsSync(join(bundleDir,'manifest.json'))&&'Requires the built native application bundle'},async()=>{
 const breed='Hexcat',name=breed+'.cat',pet=visitor(breed);
 const bundle=await openBundleBreeds(bundleDir),parent=await bundle.breedFor({species:'cat',breedName:'Calico'});
 const bytes=makeHexedBreed(bundle.reader.read(parent.id,{module:true}).module,{parentName:'Calico',name:breed,id:21001});
 const source=fixture(),recipient=fixture();
 const store=await source.open();
 try{await store.put({folder:'catz',name,bytes,stat:{ctime:1,mtime:1}});}finally{store.close();}
 const files=await collectRehomingFiles(pet,source);
 assert.deepEqual(files.map(f=>[f.folder,f.name]),[['catz',name]]);
 const install=await prepareRehomingInstall(pet,files,recipient);
 assert.equal(recipient.data.files.size,0);
 await install();
 assert.equal(recipient.mounted.length,1);
 const installed=await recipient.open();
 try{assert.deepEqual((await installed.read(localFileKey('catz',name))).bytes,bytes);}finally{installed.close();}
});
