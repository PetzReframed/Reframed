import { runTrace } from "./script-vm.js";

async function json(url, options) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `Script request failed (${response.status})`);
  return result;
}

export async function traceAction(detail, actions, {
  breedId, source, seed = 1, transition = null, defaultGlueBall, resolveCallback = null, signal,
}) {
  signal?.throwIfAborted();
  const cache = new Map([[`${detail.action.id}:${detail.scriptIndex}`, detail]]);
  const resolve = async (id, variant) => {
    signal?.throwIfAborted();
    const key = `${id}:${variant}`;
    if (!cache.has(key)) {
      const query = new URLSearchParams({ source, action: id, script: variant });
      cache.set(key, await json(`/api/scripts/${encodeURIComponent(breedId)}?${query}`, signal ? { signal } : undefined));
    }
    return cache.get(key);
  };
  const glueCache = new Map();
  const resolveGlue = async frameIds => {
    signal?.throwIfAborted();
    const key = frameIds.join(":");
    if (!glueCache.has(key)) {
      const next = await json(`/api/frames/${encodeURIComponent(breedId)}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ frameIds }), signal,
      });
      glueCache.set(key, {
        frameIds: next.frameIds, frameHeadings: next.frameHeadings, baseBallCount: next.baseBallCount,
        defaultGlueBall: defaultGlueBall === undefined ? next.defaultGlueBall : defaultGlueBall,
      });
    }
    return glueCache.get(key);
  };
  const trace = await runTrace(detail, actions, resolve, seed, transition, resolveGlue, resolveCallback);
  signal?.throwIfAborted();
  return trace;
}
