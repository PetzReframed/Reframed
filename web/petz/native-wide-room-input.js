import {wideRoomActorProjection,wideRoomProjectPoint,wideRoomUnprojectPoint} from './wide-room-actor-projection.js';

// Per-actor input runs synchronously. Nested Hosts and drop targets must always
// start with the scene pointer, even when their caller has a different anchor.
const scenePoints = new WeakMap();
export function wideRoomInputPixel(projection, x, y) {
  if (!projection) return {x,y};
  const point = wideRoomUnprojectPoint(projection, x + 0.5, y + 0.5);
  return {x:Math.floor(point.x), y:Math.floor(point.y)};
}
export function enterWideRoomActorInput(world, actor) {
  if (!(world.wideRoomForegroundScale?.() < 1)) return null;
  const mouse = world.getShlGlobals();
  const outer = scenePoints.get(mouse);
  const projection = wideRoomActorProjection(world, actor);
  if (!outer && !projection) return null;
  const previous = {x:mouse.field2f8, y:mouse.field2fc, oldX:mouse.field300, oldY:mouse.field304};
  const scene = outer ?? previous;
  const {x,y} = wideRoomInputPixel(projection, scene.x, scene.y);
  scenePoints.set(mouse, scene);
  mouse.field2f8 = x;
  mouse.field2fc = y;
  // Throws and held toys travel by the actual change in the scene position.
  mouse.field300 = scene.oldX + (x - scene.x);
  mouse.field304 = scene.oldY + (y - scene.y);
  return () => {
    mouse.field2f8 = previous.x;
    mouse.field2fc = previous.y;
    mouse.field300 = previous.oldX;
    mouse.field304 = previous.oldY;
    if (!outer) scenePoints.delete(mouse);
  };
}

// USER32 receives a native POINT in the client coordinate system.
export function projectWideRoomPopupPoint(world, actor, bytes) {
  const projection = wideRoomActorProjection(world, actor);
  if (!projection) return bytes;
  const data = new DataView(bytes.buffer, bytes.byteOffset, 8);
  const point = wideRoomProjectPoint(projection, data.getInt32(0,true), data.getInt32(4,true));
  data.setInt32(0,Math.round(point.x),true);
  data.setInt32(4,Math.round(point.y),true);
  return bytes;
}
