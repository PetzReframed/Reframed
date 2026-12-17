// The looks that the playback asks of the baby (babyz/live-drawing.md#the-turn-of-the-head), as the document of a test
// page hears them.
export function lookList() {
  const heard = [];
  return {
    hear(event) { if (event.type === "babyz-baby-look") heard.push(event.detail); },
    // The looks since the last call: the kind alone, with the point it aims at or follows now, with the aims of a
    // cocked ear, or with the fudger of the head and its target.
    looks: () => heard.splice(0).map(({kind, at, aims, fudger, target}) => {
      const rest = kind === "aim" ? [fudger, target] : at ? [typeof at === "function" ? at() : at] : aims ? [aims] : [];
      return [kind, ...rest];
    }),
  };
}

// A baby's state (createBabyState) that never takes the player for unnoticed, so that a test of something else has
// none of the glances the baby makes by itself, nor their draws (babyz/live-drawing.md#the-glance).
export function unmindful(state) {
  state.attention.noticed.set("player", Infinity);
  return state;
}

// A baby's state that keeps no emotions, as on a page that shows no face, so that a test of something else has neither
// their draws nor the layers and the eyes of its expression (babyz/live-drawing.md#the-emotions).
export function unfeeling(state) {
  state.emotions = null;
  return state;
}
