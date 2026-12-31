// Lobby vector icons. The pointing finger, pinch and open hand follow the
// poses of the game's 32-pixel cursors. The contact point is local (0, 0).
const hands = {
  point: {
    tip: [4, 3],
    outline: "M4 3 Q5 2 7 4 L11 7 Q13 5 16 7 Q19 6 21 8 Q23 7 25 10 L30 23 L25 30 Q16 29 12 23 L7 17 Q6 14 9 16 L14 20 L13 15 L4 6 Q2 4 4 3 Z",
    folds: "M11 7 L16 12 M16 7 L20 11 M21 8 L23 11 M14 20 L14 22",
  },
  hold: {
    tip: [12, 22],
    outline: "M12 22 Q9 24 5 20 Q3 18 6 15 L11 10 Q14 7 21 9 L31 10 L29 18 Q27 20 20 20 L14 23 Z M12 20 L15 17 L11 14 L8 17 Z",
    folds: "M12 20 L12 22 M11 14 L10 16 M15 17 L14 15",
  },
  pet: {
    tip: [8, 24],
    outline: "M30 5 L31 14 Q28 18 23 18 L21 23 Q20 25 18 23 L19 18 L17 18 L15 24 Q13 26 12 23 L13 19 L11 19 L10 23 Q9 26 7 24 L7 19 L10 14 L6 16 L4 20 Q1 22 2 18 Q5 9 15 8 L26 7 Z",
    folds: "M10 14 L12 12 M7 19 L13 19 L16 17 L23 18 M23 18 L27 14",
  },
};

// Cache only the fixed icon paths, independent of the number of players and their colors.
const paths = new Map();
function path(data) {
  if (!paths.has(data)) paths.set(data, new Path2D(data));
  return paths.get(data);
}

export function drawHand(ctx, x, y, color, action) {
  const hand = hands[action] ?? hands.point;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.25, 1.25);
  ctx.translate(-hand.tip[0], -hand.tip[1]);
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.strokeStyle = "#191413";
  ctx.lineWidth = 1.25;
  ctx.fillStyle = color;
  ctx.fill(path(hand.outline), "evenodd");
  ctx.stroke(path(hand.outline));
  ctx.stroke(path(hand.folds));
  ctx.restore();
}

// Beach ball panels meet at an off-centre green valve. The green panel is the base.
const panels = [
  ["#fffde9", "M11 12 Q-18 7 -36 -10 V-36 H-9 Q7 -16 11 12 Z"],
  ["#f32b14", "M11 12 Q7 -16 -9 -36 H36 V-17 Q28 5 11 12 Z"],
  ["#ffdf16", "M11 12 Q28 5 36 -17 V15 Q23 18 11 12 Z"],
  ["#1545d0", "M11 12 Q23 18 36 15 V36 H11 Q16 25 11 12 Z"],
  ["#f79012", "M11 12 Q16 25 11 36 H-25 V27 Q3 22 11 12 Z"],
];

export function drawToy(ctx, kind, x, y, angle) {
  const beach = kind === "beach", r = beach ? 32 : 17;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 2 * Math.PI);
  ctx.clip();
  ctx.fillStyle = beach ? "#17be22" : "#ffcc0e";
  ctx.fill();
  ctx.save();
  ctx.rotate(angle);
  if (beach) {
    for (const [color, data] of panels) {
      ctx.fillStyle = color;
      ctx.fill(path(data));
    }
    ctx.fillStyle = "#13b595";
    ctx.fill(path("M4 12 A7 7 0 1 0 18 12 A7 7 0 1 0 4 12"));
  } else {
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "#fffbe5";
    ctx.stroke(path("M-9 -17 C-6 -6 6 6 17 9 M-17 -8 C-8 -6 5 7 8 17"));
  }
  ctx.restore();
  // The markings rotate under a fixed light from the top left.
  const light = ctx.createRadialGradient(-r * .38, -r * .45, 0, 0, 0, r);
  light.addColorStop(0, "rgba(255,255,255,.52)");
  light.addColorStop(.52, "rgba(255,255,255,0)");
  light.addColorStop(.9, "rgba(53,20,0,.23)");
  light.addColorStop(1, "rgba(31,12,0,.52)");
  ctx.fillStyle = light;
  ctx.fill();
  ctx.restore();
}
