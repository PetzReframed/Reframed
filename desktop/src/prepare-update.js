void (async () => {
  const saves = [];
  let ready = false;
  try {
    window.dispatchEvent(new CustomEvent('reframed-prepare-update', {
      detail: {waitUntil(save) { saves.push(Promise.resolve(save)); }},
    }));
    ready = saves.length > 0 && (await Promise.all(saves)).every(saved => saved === true);
  } catch {}
  location.assign(ready ? '/__desktop/update-ready' : '/__desktop/update-cancelled');
})();
