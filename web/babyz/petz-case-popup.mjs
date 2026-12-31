// Classic Windows owner-draw popup menus for the Petz Reframed Carrying Case in Babyz Reframed:
// Pick A Pet (with 108x80 hover-expanded portraits, gender boxes, species silhouettes, and runaway stamp),
// Go To room navigation, and right-click Case button options.

import {createBrowserNativePopupLook} from "../shared/browser-classic-popup-look.js";

export function createBabyzCasePopups(doc, {getContainer, getRunawayBitmap}) {
  let activeMenu = null;
  let activeCleanup = null;

  const look = createBrowserNativePopupLook({
    doc,
    readBitmap: value => value ?? null,
    runawayBitmap: () => getRunawayBitmap?.() ?? null,
  });

  function closePopup() {
    if (!activeMenu) return;
    const teardown = activeCleanup;
    activeCleanup = null;
    activeMenu = null;
    teardown?.();
  }

  function mountPanel(panel, container, onClose) {
    closePopup();
    container.appendChild(panel);
    look.layout(panel);
    look.reveal(panel);
    activeMenu = panel;

    const state = () => look.state(panel);
    const selectableIndices = () => {
      const s = state();
      if (!s) return [];
      const out = [];
      s.rows.forEach((r, idx) => {
        if (r.kind !== "separator") out.push(idx);
      });
      return out;
    };

    const onPointerDown = event => {
      if (!activeMenu) return;
      if (look.contains(panel, event.target)) return;
      closePopup();
    };

    const onKeyDown = event => {
      if (!activeMenu) return;
      const indices = selectableIndices();
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closePopup();
        return;
      }
      if (!indices.length) return;
      const current = state()?.selected ?? -1;
      const pos = indices.indexOf(current);
      if (event.key === "ArrowDown") {
        event.preventDefault();
        event.stopPropagation();
        const next = pos < 0 ? indices[0] : indices[(pos + 1) % indices.length];
        look.keySelect(panel, next);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        event.stopPropagation();
        const next = pos <= 0 ? indices[indices.length - 1] : indices[pos - 1];
        look.keySelect(panel, next);
      } else if (event.key === "Home") {
        event.preventDefault();
        event.stopPropagation();
        look.keySelect(panel, indices[0]);
      } else if (event.key === "End") {
        event.preventDefault();
        event.stopPropagation();
        look.keySelect(panel, indices[indices.length - 1]);
      } else if (event.key === "Enter" || event.key === " ") {
        const chosenRow = state()?.rows?.[current];
        if (chosenRow && !chosenRow.el.disabled) {
          event.preventDefault();
          event.stopPropagation();
          chosenRow.el.click();
        }
      }
    };

    const onWindowBlur = () => closePopup();

    // Defer outside-click listener past the current pointer event turn.
    const timer = (doc.defaultView ?? globalThis).setTimeout(() => {
      doc.addEventListener("pointerdown", onPointerDown, true);
    }, 0);
    doc.addEventListener("keydown", onKeyDown, true);
    doc.defaultView?.addEventListener("blur", onWindowBlur);

    activeCleanup = () => {
      (doc.defaultView ?? globalThis).clearTimeout(timer);
      doc.removeEventListener("pointerdown", onPointerDown, true);
      doc.removeEventListener("keydown", onKeyDown, true);
      doc.defaultView?.removeEventListener("blur", onWindowBlur);
      look.closeSubmenu(panel);
      panel.remove();
      onClose?.();
    };
    return panel;
  }

  function openPickAPet({x, y, roster, speciesIcons, framework, slotIndex = 0, onAdmitted = null, onClose = null}) {
    const container = getContainer();
    if (!container) return null;
    const panel = look.panel("custom", container, Math.round(x), Math.round(y));
    panel.dataset.petzCasePopup = "pick-a-pet";

    if (!roster.length) {
      const emptyRow = look.row({
        id: 0,
        type: 0,
        state: 3,
        plain: true,
        text: "No Petz adopted in Petz Reframed",
      });
      emptyRow.setAttribute("aria-disabled", "true");
      panel.appendChild(emptyRow);
      return mountPanel(panel, container, onClose);
    }

    for (const pet of roster) {
      const canTake = Boolean(framework?.canTakePetOut?.(pet.key));
      const itemData = (pet.runaway ? 1 : 0) | (pet.female ? 2 : 0) | 4;
      const icon = speciesIcons?.[pet.species] ?? speciesIcons?.[pet.engineSpecies] ?? null;
      const source = {
        id: pet.id,
        type: 0x100,
        state: canTake ? 0 : 3,
        species: pet.species,
        itemData,
        uncheckedBitmap: icon,
        checkedBitmap: pet.portrait ?? null,
        alreadyTransparent: true,
        text: pet.label,
      };
      const button = look.row(source, pet.label);
      button.dataset.petKey = pet.key;
      button.dataset.petSpecies = pet.species;
      if (!canTake) button.setAttribute("aria-disabled", "true");
      button.addEventListener("click", () => {
        if (button.disabled || button.getAttribute("aria-disabled") === "true" || !framework?.canTakePetOut?.(pet.key)) {
          return;
        }
        closePopup();
        void Promise.resolve(framework.requestTakePetOut(pet.key, slotIndex)).then(outcome => {
          if (outcome?.admitted) onAdmitted?.(outcome);
        });
      });
      panel.appendChild(button);
    }

    return mountPanel(panel, container, onClose);
  }

  function openGoTo({x, y, rooms, currentRoom, roomIcons = null, onSelectRoom, onClose = null}) {
    const container = getContainer();
    if (!container) return null;
    const panel = look.panel("track", container, Math.round(x), Math.round(y));
    panel.dataset.petzCasePopup = "go-to";

    rooms.forEach(({room, label}, index) => {
      const isCurrent = room === currentRoom;
      const source = {
        id: 11000 + index,
        type: 0x100,
        state: isCurrent ? 3 : 0,
        checkedBitmap: roomIcons?.[room] ?? null,
        text: label,
      };
      const button = look.row(source, label);
      button.dataset.goToRoom = room;
      if (isCurrent) button.setAttribute("aria-disabled", "true");
      button.addEventListener("click", () => {
        if (button.disabled || isCurrent) return;
        closePopup();
        onSelectRoom?.(room);
      });
      panel.appendChild(button);
    });

    return mountPanel(panel, container, onClose);
  }

  function openContextMenu({x, y, items, onClose = null}) {
    const container = getContainer();
    if (!container || !items?.length) return null;
    const panel = look.panel("track", container, Math.round(x), Math.round(y));
    panel.dataset.petzCasePopup = "context";

    for (const item of items) {
      if (item.separator) {
        panel.appendChild(look.separator());
        continue;
      }
      const source = {
        id: 1,
        type: 0,
        state: (item.checked ? 8 : 0) | (item.disabled ? 3 : 0),
        plain: true,
        text: item.text,
      };
      const button = look.row(source, item.text);
      button.dataset.caseOption = item.key ?? "";
      button.addEventListener("click", () => {
        if (button.disabled) return;
        closePopup();
        item.toggle?.();
      });
      panel.appendChild(button);
    }

    return mountPanel(panel, container, onClose);
  }

  return {
    get activeMenu() {
      return activeMenu;
    },
    isOpen: () => Boolean(activeMenu),
    close: closePopup,
    openPickAPet,
    openGoTo,
    openContextMenu,
  };
}
