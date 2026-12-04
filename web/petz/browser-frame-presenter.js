import {createBrowserFrameDisplay} from './browser-frame-display.js';
import {createBrowserFrameProducer} from './browser-frame-producer.js';

// Main-thread gameplay captures native drawings and presents them on the same page.
export function createBrowserFramePresenter(view,options){
 return createBrowserFrameDisplay(view,options,createBrowserFrameProducer,true);
}
