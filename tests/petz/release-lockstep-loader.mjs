// Module hooks for tests/shared/check-release-lockstep.mjs. A module URL tagged
// "?release", and everything it imports, loads as a separate module instance;
// files under web/ load from the release build instead. Untagged imports are
// unchanged, so one process holds the checked and the release game side by side.
let web = null, release = null;
export function initialize(data) { web = data.web; release = data.release; }
export async function resolve(specifier, context, next) {
  const tagged = specifier.endsWith('?release') || (context.parentURL ?? '').endsWith('?release');
  const resolved = await next(specifier, context);
  if (!tagged || !resolved.url.startsWith('file:')) return resolved;
  let base = resolved.url.split('?')[0];
  if (base.startsWith(web)) base = release + base.slice(web.length);
  return { ...resolved, url: base + '?release', shortCircuit: true };
}
