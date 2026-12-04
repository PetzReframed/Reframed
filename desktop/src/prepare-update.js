void (async () => {
  const saves = [];
  let outcome = 'cancelled';
  try {
    window.dispatchEvent(new CustomEvent('reframed-prepare-update', {
      detail: {waitUntil(save) { saves.push(Promise.resolve(save)); }},
    }));
    const replies = await Promise.all(saves);
    if (replies.length && replies.every(reply => reply === true)) outcome = 'ready';
    else if (replies.every(reply => reply === true || reply === 'deferred')) outcome = 'deferred';
  } catch {}
  location.assign('/__desktop/update-' + outcome);
})();
