import { checkAppearance } from "./editor-pet-appearance.js";

const integer = (minimum, maximum) => ({ type: "integer", minimum, maximum });
const object = (properties, required = Object.keys(properties)) =>
  ({ type: "object", properties, required, additionalProperties: false });
const angle = integer(-128, 128), closure = integer(0, 100), offset = integer(-32767, 32767);

export const poseFields = {
  globalFrame: { ...integer(0, 65535), description: "Optional check against firstGlobalFrame + frame for this species." },
  angleUnits: { type: "string", enum: ["1/256 turn"], description: "Units for pose rotations. Top-level view angles stay in degrees." },
  pose: {
    ...object({
      actorRotation: object({ yaw: angle, pitch: angle, roll: angle, tilt: angle }),
      headRotation: { type: "array", items: angle, minItems: 3, maxItems: 3, description: "Turn, tilt and cock about the neck, in 1/256 turns." },
      gaze: { ...object({ mode: integer(0, 2), x: offset, y: offset }, ["mode"]),
        description: "0 follows the animation, 1 adds integer x and y offsets, 2 centers the pupils." },
      eyelids: object({ leftClosure: closure, rightClosure: closure, leftSlant: angle, rightSlant: angle }),
    }, []),
    description: "Set any combination of native body, head and eye controls. An empty object restores the ordinary pose.",
  },
  depthOrder: { type: "boolean", description: "Sort the pet's balls in native depth order. On by default." },
  shading: { type: "boolean", description: "Apply native depth shading to colors and textures. On by default." },
};

export function checkPose({ pose, depthOrder, shading }) {
  for (const [key, value] of Object.entries({ depthOrder, shading })) {
    if (value !== undefined && typeof value !== "boolean") throw Error("Expected a boolean for " + key + ".");
  }
  if (pose === undefined) return;
  checkAppearance(pose, poseFields.pose, "pose");
  if (pose.gaze?.mode === 1 && (pose.gaze.x === undefined || pose.gaze.y === undefined)) {
    throw Error("Pose gaze mode 1 needs x and y.");
  }
}
