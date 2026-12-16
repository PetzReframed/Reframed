import {createNativeBallzDrawing as createDrawing} from './native-ballz-drawing-core.js';
import {createNativeWorldFrameActorDrawing,isNativeFrameActorTable} from './native-world-frame-actor-drawing.js';

// Only the game draws held sprites. The pose replica supplies its own
// virtual dispatch and never needs the world frame's actor implementations.
export function createNativeBallzDrawing(world,beforeStacked){
 return createDrawing(world,beforeStacked,isNativeFrameActorTable,createNativeWorldFrameActorDrawing);
}
