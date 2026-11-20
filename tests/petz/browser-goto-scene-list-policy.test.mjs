import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserGotoSceneListPolicy} from '../../web/petz/browser-goto-scene-list-policy.js';

const row=(text,param=0x2cea)=>({dialogId:215,controlId:1256,param,text});
test('overflow lists retain popup label keys and inherit deployment restrictions',()=>{
 const apply=createBrowserGotoSceneListPolicy({hidden:['goto.family_room'],disabled:['goto.asiantemple','goto.custom_scenes']});
 assert.deepEqual(apply(row('Family Room')),{key:'goto.family_room',hidden:true,disabled:true});
 assert.deepEqual(apply(row('AsianTemple',0x2ede)),{key:'goto.asiantemple',hidden:false,disabled:true});
 assert.deepEqual(apply(row('Snow Scene',0x2ede)),{key:'goto.snow_scene',hidden:false,disabled:false});
 assert.deepEqual(apply(row('My Scene',0x36ae)),{key:'goto.custom_scenes.my_scene',hidden:false,disabled:true});
 assert.equal(createBrowserGotoSceneListPolicy({hidden:['goto']})(row('Kitchen')).hidden,true);
});
test('scene policy leaves every unrelated dialog, control and category unchanged',()=>{
 const apply=createBrowserGotoSceneListPolicy({hidden:['goto']});
 for(const change of[{dialogId:129},{controlId:1102},{param:0}])assert.equal(apply({...row('Kitchen'),...change}),null);
 assert.deepEqual(createBrowserGotoSceneListPolicy()(row('&Back Yard')),{key:'goto.back_yard',hidden:false,disabled:false});
});
