import {NATIVE_INTRO_RESOURCE_INVENTORY as inventory} from './native-intro-resource-inventory.js';
import {createNativeToyModulePlatform} from './native-starter-toy-module-platform.js';
// The original DLL exports only GetDLLVersion (10001010..10001016), which
// reads the constant DWORD10003010. Acquisition retains the real resource owner.
export function createNativeIntroModulePlatform({provider,resourceRoot}){
 const module=provider?.modules?.[0],expected=inventory[0];if(module?.container!==expected.container||module.size!==expected.size||module.sha256!==expected.sha256)throw Error('Native Intro requires verified original module.');
 const entry=Object.freeze({module,name:'GetDLLVersion',address:0x10001010}),factory={getProcAddress:(owner,name)=>owner===module&&name==='GetDLLVersion'?entry:null,invokeExport(owner,address){if(owner!==module||address!==entry)throw Error('Native Intro requires canonical version export.');return 0x44000004;}};
 return createNativeToyModulePlatform({provider,resourceRoot,factory},inventory);
}
