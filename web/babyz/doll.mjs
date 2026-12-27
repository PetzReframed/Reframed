// The DOLL script keeps all six models' poses and transitions (babyz/toys.md#the-dolls).
import {playableDollFrame} from "./live-models.mjs";

// Each key is a pose's action, and the value the transition action to the pose at the column's head.
// There is no direct transition between the two held poses.
const TRANSITIONS = {
  3: {7: 21, 16: 18}, 4: {7: 6, 16: 14}, 9: {7: 24, 16: 20},
  7: {3: 22, 4: 11, 9: 23}, 16: {3: 19, 4: 15, 9: 17},
};

function controller({name, draw, normalizeAngle, aimStep}, render) {
  let state, before;
  function frame(roll = 0) {
    const {action, index, yaw} = state;
    return render({name, action, index, yaw, roll});
  }
  function play(pose, target) {
    state.action = TRANSITIONS[state.pose][pose] ?? pose;
    state.index = 0;
    state.pose = pose;
    state.target = normalizeAngle(target);
  }
  return {
    initial(saved) {
      const keep = [3, 4, 9].includes(saved?.pose) && Number.isInteger(saved.yaw) && Math.abs(saved.yaw) <= 20;
      const pose = keep ? saved.pose : 4, yaw = keep ? saved.yaw : 0;
      state = {pose, action: pose, index: 0, yaw, target: yaw, velocity: 0};
      return frame().frame;
    },
    grab() {
      before = {...state};
      // StateDollHeld aims at the current turn plus rand2(-64, 64) (VA 0x69ceff).
      play(7, state.yaw + draw(129) - 64);
    },
    cancel() {
      state = before;
    },
    baby() {
      // Sprite_Doll::RunUpdate uses action 16 for a doll held by a baby (VA 0x69cb64).
      play(16, state.pose === 7 ? draw(41) - 20 : state.yaw);
    },
    aim(turn) {
      if (state.target === turn) return false;
      state.target = turn;
      return true;
    },
    drop() {
      // ChooseRestingPose tests 25 percent twice, the second time only when the first draw misses (VA 0x69d103).
      play(draw(100) < 25 ? 3 : draw(100) < 25 ? 9 : 4, draw(41) - 20);
    },
    step(roll) {
      // SetDefaultAimRate(300, 2, 90, 0) on fudger 0 (VA 0x69c6e6).
      state.yaw = aimStep(state, state.yaw, 3, 1.5);
      const {frame: next, count} = frame(roll);
      const transition = state.action !== state.pose;
      if (transition && ++state.index === count) {
        state.index = 0;
        state.action = state.pose;
      }
      // All three frames of each pose are identical. Keep the last drawing until the next move.
      return {frame: next, more: transition || state.velocity !== 0 || state.yaw !== state.target};
    },
    record: () => ({pose: state.pose, yaw: state.yaw}),
  };
}

// One prepared set of poses serves every copy in the room. The hand module runs separately in each room and
// requests one controller synchronously when it binds a new toy, including on a reload.
export function bindDolls(doc, render = playableDollFrame) {
  const data = JSON.parse(doc.getElementById("movable-dolls").textContent);
  doc.addEventListener("babyz-doll", ({detail}) => {
    detail.doll = controller(detail, options => render(doc, data, options));
  });
}

if (typeof document !== "undefined") bindDolls(document);
