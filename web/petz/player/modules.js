// Only the shipped player and its static imports enter the executable
// payload. The reader, pet selection and media never supply a module URL.
export async function playerProgram() {
  const entry = new URL("./player.js", import.meta.url);
  const web = new URL("../../", entry);
  const files = new Map();
  // The player uses relative JS imports and re-exports. The graph test
  // compares these positions with the JavaScript parser for every module.
  const statement = /^[ \t]*(?:import|export)\s*(?:(?:\{[^{}]*\}|\*(?:\s+as\s+\w+)?|\w+)\s*from\s*)?["']([^"'\r\n]+)["']/gm;
  async function read(url) {
    if (files.has(url.href)) return;
    files.set(url.href, null);
    const response = await fetch(url, { mode: "same-origin", redirect: "error" });
    if (!response.ok) throw new Error("Could not load the player program.");
    const source = await response.text(), imports = [];
    for (const match of source.matchAll(statement)) {
      const specifier = match[1], target = new URL(specifier, url);
      if (!/^(?:\.\.?\/)+[\w/-]+\.js$/.test(specifier) || !target.href.startsWith(web.href) ||
          !/^(petz|shared)\//.test(target.href.slice(web.href.length))) {
        throw new Error("Unexpected player module.");
      }
      const end = match.index + match[0].length - 1;
      imports.push({ target, start: end - specifier.length, end });
    }
    files.set(url.href, { source, imports });
    await Promise.all(imports.map(({ target }) => read(target)));
  }
  await read(entry);

  // Store each dependency once, before every module that uses it. Only
  // the specifier text inside quotes is replaced by a module index.
  const modules = [];
  function pack(url) {
    const file = files.get(url.href);
    if (file.index === -1) throw new Error("Circular player import.");
    if (file.index !== undefined) return file.index;
    file.index = -1;
    const parts = [];
    let at = 0;
    for (const { target, start, end } of file.imports) {
      parts.push(file.source.slice(at, start), pack(target));
      at = end;
    }
    parts.push(file.source.slice(at));
    file.index = modules.push(parts) - 1;
    return file.index;
  }
  pack(entry);
  const gzip = new Blob([JSON.stringify(modules)]).stream().pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(gzip).arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(binary);
}

// Serialized into the standalone page. Native modules share dependencies
// by URL and all imports have finished before the first frame is drawn.
export async function launch(root, program, media) {
  const binary = atob(program), bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  const modules = await new Response(stream).json(), urls = [];
  try {
    for (const parts of modules) {
      const source = parts.map(part => typeof part === "number" ? urls[part] : part);
      urls.push(URL.createObjectURL(new Blob(source, { type: "text/javascript" })));
    }
    const { play, createPlayerFrame } = await import(urls.at(-1));
    const frame = createPlayerFrame(root);
    frame.update(media.design, media.wallpaper, media.size);
    const host = document.createElement("div");
    frame.pen.append(host);
    return play(host, media, frame);
  } finally {
    for (const url of urls) URL.revokeObjectURL(url);
  }
}
