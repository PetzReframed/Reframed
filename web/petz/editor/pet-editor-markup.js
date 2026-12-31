// Tools > Editor (port addition): the editor window's elements. Every label comes from the page's catalog
// (petEditor.*); the text is escaped, and the markup holds no style or script of its own (the page's policy allows
// neither inline). The ids are those pet-editor.js (editor-*) and visual-editor.js (visual-*) look up under the root.
import {NATIVE_ADOPTED_PET_NAME_MAX} from '../native-pet-save-path.js';
const escape = text => String(text).replace(/[&<>"']/g, character =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]);

export function petEditorMarkup(t) {
  const h = (key, values) => escape(t(key, values));
  const options = (prefix, values) => values.map(value => `<option value="${value}">${h(`${prefix}.${value}`)}</option>`).join("");
  return `
<header class="pet-editor-header">
  <h1 id="editor-frame-title">${h("petEditor.title")}</h1>
  <span class="badge">${h("petEditor.copyBadge")}</span>
  <button type="button" id="editor-back">${h("petEditor.back")}</button>
</header>
<main class="editor-main">
  <div id="editor-error" role="alert" hidden></div>
  <section class="card editor-toolbar" aria-label="${h("petEditor.doc.controls")}">
    <div class="editor-actions">
      <button type="button" id="editor-undo" aria-keyshortcuts="Control+Z Meta+Z" disabled>${h("petEditor.doc.undo")}</button>
      <button type="button" id="editor-redo" aria-keyshortcuts="Control+Y Control+Shift+Z Meta+Shift+Z" disabled>${h("petEditor.doc.redo")}</button>
      <button type="button" id="editor-reset" disabled>${h("petEditor.doc.reset")}</button>
    </div>
    <p id="editor-status" role="status"></p>
    <details class="editor-history-details"><summary>${h("petEditor.doc.history")}</summary><p id="editor-history"></p></details>
    <p id="editor-notice" role="status"></p>
  </section>
  <section class="visual-workspace" aria-label="${h("petEditor.view.workspace")}">
    <div class="card visual-stage">
      <div class="visual-heading"><div><h2 id="visual-title"></h2><p id="visual-resource"></p></div>
        <div><label for="editor-definition">${h("petEditor.view.definition")}</label><select id="editor-definition" disabled></select></div>
      </div>
      <div class="visual-tools" aria-label="${h("petEditor.view.tools")}">
        <div id="visual-quick-tools" class="visual-quick-tools" role="group" aria-label="${h("petEditor.view.quickTools")}">
          <button type="button" data-tool="select" title="${h("petEditor.quick.select.title")}" aria-pressed="true" disabled>${h("petEditor.quick.select")}</button>
          <button type="button" data-tool="move" title="${h("petEditor.quick.move.title")}" aria-pressed="false" disabled>${h("petEditor.quick.move")}</button>
          <button type="button" data-tool="resize" title="${h("petEditor.quick.resize.title")}" aria-pressed="false" disabled>${h("petEditor.quick.resize")}</button>
          <button type="button" data-tool="line" title="${h("petEditor.quick.line.title")}" aria-pressed="false" disabled>${h("petEditor.quick.line")}</button>
          <button type="button" data-tool="rotate" title="${h("petEditor.quick.rotate.title")}" aria-pressed="false" disabled>${h("petEditor.quick.rotate")}</button>
        </div>
        <label>${h("petEditor.view.tool")} <select id="visual-tool" disabled>${options("petEditor.tool", ["select", "move", "resize", "rotate", "pan", "line", "group-rotate", "group-scale"])}</select></label>
        <label>${h("petEditor.view.axis")} <select id="visual-axis" disabled>${options("petEditor.axis", ["screen", "x", "y", "z"])}</select></label>
        <button type="button" id="visual-fit" disabled>${h("petEditor.view.fit")}</button>
        <label>${h("petEditor.view.view")} <select id="visual-view" disabled>${options("petEditor.preset", ["front", "back", "left", "right", "three-quarter"])}<option value="custom" disabled>${h("petEditor.preset.custom")}</option></select></label>
        <span id="visual-gesture-hint"></span>
        <output id="visual-hover" aria-live="off"></output>
      </div>
      <div class="visual-viewport"><canvas id="visual-canvas" width="900" height="560" tabindex="0" aria-haspopup="menu" aria-controls="visual-context-menu" aria-label="${h("petEditor.view.canvas")}"></canvas></div>
      <div id="visual-context-menu" class="visual-context-menu" role="menu" aria-label="${h("petEditor.view.contextMenu")}" hidden></div>
      <div class="visual-camera">
        <label>${h("petEditor.view.yaw")} <input id="visual-angle" type="range" min="-180" max="180" value="0" disabled></label>
        <label>${h("petEditor.view.pitch")} <input id="visual-pitch" type="range" min="-180" max="180" value="0" disabled></label>
        <label>${h("petEditor.view.roll")} <input id="visual-roll" type="range" min="-180" max="180" value="0" disabled></label>
        <label>${h("petEditor.view.zoom")} <input id="visual-zoom" type="range" min=".5" max="1.5" step=".05" value="1" disabled></label>
        <label class="visual-check"><input id="visual-textures" type="checkbox" checked disabled>${h("petEditor.view.textures")}</label>
      </div>
      <div class="visual-animation" aria-label="${h("petEditor.view.playback")}">
        <label>${h("petEditor.view.animation")} <select id="visual-animation" disabled></select></label>
        <button type="button" id="visual-play" aria-pressed="false" disabled>${h("petEditor.view.play")}</button>
        <label>${h("petEditor.view.speed")} <select id="visual-speed" disabled><option value=".5">0.5x</option><option value="1" selected>1x</option><option value="2">2x</option></select></label>
        <label class="visual-scrub">${h("petEditor.view.frame")} <input id="visual-frame" type="range" min="0" max="0" value="0" disabled></label>
        <output id="visual-frame-label">0 / 0</output>
      </div>
      <p id="visual-status" role="status"></p>
      <p id="visual-error" class="visual-error" role="alert" hidden></p>
      <details class="visual-connect">
        <summary>${h("petEditor.view.settings")}</summary>
        <label class="visual-check"><input id="visual-consent" type="checkbox" checked disabled>${h("petEditor.view.consent")}</label>
        <div class="editor-actions">
          <label for="visual-breed">${h("petEditor.view.breed")}</label>
          <select id="visual-breed" disabled><option value="">${h("petEditor.view.breedMatch")}</option></select>
          <button type="button" id="visual-load" disabled>${h("petEditor.view.retry")}</button>
        </div>
        <p class="editor-help">${h("petEditor.view.settingsHelp")}</p>
        <details><summary>${h("petEditor.view.accuracy")}</summary><pre id="visual-limitations"></pre></details>
      </details>
    </div>
    <aside class="card visual-properties">
      <nav class="visual-property-nav" aria-label="${h("petEditor.nav.label")}">
        ${["inventory", "coat", "shape", "ball", "line", "layout"].map(panel =>
          `<button type="button" data-panel="${panel}-tools">${h(`petEditor.nav.${panel}`)}</button>`).join("")}
        <div class="visual-recovery" aria-label="${h("petEditor.nav.recovery")}">
          <button type="button" id="visual-show-all" disabled>${h("petEditor.view.showAll")}</button>
          <button type="button" id="visual-unlock-all" disabled>${h("petEditor.view.unlockAll")}</button>
          <output id="visual-view-state" aria-live="polite"></output>
        </div>
      </nav>
      <label for="visual-age-mode">${h("petEditor.view.ageMode")}</label>
      <select id="visual-age-mode" aria-describedby="visual-age-note" disabled>${options("petEditor.ageMode", ["saved", "definition"])}</select>
      <p id="visual-age-note" class="editor-help"></p>
      <h2 id="visual-part-name"></h2>
      <label for="visual-parts">${h("petEditor.view.parts")}</label>
      <select id="visual-parts" disabled></select>
      <label class="visual-check"><input id="visual-add-selection" type="checkbox" disabled>${h("petEditor.view.addSelection")}</label>
      <details class="visual-shortcuts"><summary>${h("petEditor.view.shortcuts")}</summary>
        <p class="editor-help">${h("petEditor.view.shortcutsHelp")}</p></details>
      <div class="visual-selection-tools" aria-label="${h("petEditor.view.groups")}">
        <button type="button" id="visual-select-head" disabled>${h("petEditor.view.selectHead")}</button>
        <button type="button" id="visual-select-paws" disabled>${h("petEditor.view.selectPaws")}</button>
        <button type="button" id="visual-select-visible" disabled>${h("petEditor.view.selectVisible")}</button>
        <button type="button" id="visual-select-clear" disabled>${h("petEditor.view.selectClear")}</button>
      </div>
      <p id="visual-selection-info" role="status"></p>
      <details class="visual-section" id="visual-inventory-tools"><summary>${h("petEditor.inventory.title")}</summary>
        <label for="visual-part-search">${h("petEditor.inventory.search")}</label>
        <input id="visual-part-search" type="search" placeholder="${h("petEditor.inventory.searchHint")}" disabled>
        <label for="visual-part-filter">${h("petEditor.inventory.filter")}</label>
        <select id="visual-part-filter" disabled>${options("petEditor.filter", ["all", "base", "added", "selected", "omitted", "hidden", "locked"])}</select>
        <p id="visual-part-count" class="editor-help"></p>
        <div id="visual-part-list" class="visual-part-list" aria-label="${h("petEditor.inventory.list")}"></div>
        <div class="visual-selection-tools">
          <button type="button" id="visual-view-hide" disabled>${h("petEditor.inventory.hide")}</button>
          <button type="button" id="visual-isolate" disabled>${h("petEditor.inventory.isolate")}</button>
          <button type="button" id="visual-lock" disabled>${h("petEditor.inventory.lock")}</button>
        </div>
        <label for="visual-source-record">${h("petEditor.inventory.record")}</label>
        <select id="visual-source-record" disabled></select>
        <button type="button" id="visual-source" disabled>${h("petEditor.inventory.source")}</button>
        <p class="editor-help">${h("petEditor.inventory.help")}</p>
      </details>
      <details class="visual-section" id="visual-layout-tools"><summary>${h("petEditor.layout.title")}</summary>
        <label for="visual-pivot">${h("petEditor.layout.pivot")}</label>
        <select id="visual-pivot" disabled>${options("petEditor.pivot", ["center", "active", "origin"])}</select>
        <p id="visual-pivot-note" class="editor-help"></p>
        <div class="visual-selection-tools">
          <label for="visual-rotation-degrees">${h("petEditor.layout.degrees")}</label>
          <input id="visual-rotation-degrees" type="number" step="1" value="15" disabled>
          <button type="button" id="visual-rotate-layout" disabled>${h("petEditor.layout.rotate")}</button>
        </div>
        <div class="visual-selection-tools">
          <label for="visual-layout-percent">${h("petEditor.layout.spacing")}</label>
          <input id="visual-layout-percent" type="number" min="0.01" step="1" value="110" disabled>
          <button type="button" id="visual-scale-layout" disabled>${h("petEditor.layout.scale")}</button>
        </div>
        <div class="visual-selection-tools">
          ${["x", "y", "z"].map(axis => `<button type="button" id="visual-mirror-${axis}" disabled>${h(`petEditor.layout.mirror.${axis}`)}</button>`).join("")}
        </div>
        <p class="editor-help">${h("petEditor.layout.help")}</p>
      </details>
      <details class="visual-section" id="visual-line-tools"><summary>${h("petEditor.line.title")}</summary>
        <p id="visual-line-note" class="editor-help"></p>
        <label for="visual-lines">${h("petEditor.line.row")}</label>
        <select id="visual-lines" disabled></select>
        <div class="visual-position">
          <label>${h("petEditor.line.start")} <input id="visual-line-start" type="number" min="0" step="1" disabled></label>
          <label>${h("petEditor.line.end")} <input id="visual-line-end" type="number" min="0" step="1" disabled></label>
          <label>${h("petEditor.line.fuzz")} <input id="visual-line-fuzz" type="number" step="1" value="0" disabled></label>
        </div>
        <div class="visual-position">
          <label>${h("petEditor.line.color")} <input id="visual-line-color" type="number" min="-1" max="255" step="1" value="-1" disabled></label>
          <label>${h("petEditor.line.left")} <input id="visual-line-left" type="number" min="-1" max="255" step="1" value="-1" disabled></label>
          <label>${h("petEditor.line.right")} <input id="visual-line-right" type="number" min="-1" max="255" step="1" value="-1" disabled></label>
        </div>
        <div class="visual-position">
          <label>${h("petEditor.line.startWidth")} <input id="visual-line-start-width" type="number" min="0" step="1" value="100" disabled></label>
          <label>${h("petEditor.line.endWidth")} <input id="visual-line-end-width" type="number" min="0" step="1" value="100" disabled></label>
        </div>
        <div class="visual-selection-tools">
          <button type="button" id="visual-connect-line" disabled>${h("petEditor.line.connect")}</button>
          <button type="button" id="visual-connect-selection" disabled>${h("petEditor.line.connectSelection")}</button>
          <button type="button" id="visual-update-line" disabled>${h("petEditor.line.apply")}</button>
          <button type="button" id="visual-remove-line" disabled>${h("petEditor.line.remove")}</button>
        </div>
        <p class="editor-help">${h("petEditor.line.help")}</p>
      </details>
      <details class="visual-section" id="visual-coat-tools" open><summary>${h("petEditor.coat.title")}</summary>
        <p class="editor-help">${h("petEditor.coat.palette")}</p>
        <div id="visual-palette" aria-label="${h("petEditor.coat.paletteLabel")}"></div>
        <label for="visual-color">${h("petEditor.coat.color")}</label>
        <input id="visual-color" type="number" min="0" max="255" step="1" disabled>
        <label for="visual-texture">${h("petEditor.coat.texture")}</label>
        <select id="visual-texture" disabled></select>
        <details id="visual-asset-tools"><summary>${h("petEditor.asset.title")}</summary>
          <label for="visual-asset-kind">${h("petEditor.asset.kind")}</label>
          <select id="visual-asset-kind">${options("petEditor.asset.kind", ["texture", "color"])}</select>
          <label for="visual-asset-search">${h("petEditor.asset.search")}</label>
          <input id="visual-asset-search" type="search">
          <div id="visual-asset-list" class="visual-asset-list" aria-label="${h("petEditor.asset.list")}"></div>
          <p id="visual-asset-info" role="status"></p>
          <button type="button" id="visual-asset-apply" disabled>${h("petEditor.asset.apply")}</button>
        </details>
        <p class="editor-help">${h("petEditor.coat.help")}</p>
      </details>
      <details class="visual-section" id="visual-shape-tools"><summary>${h("petEditor.shape.title")}</summary>
        <label for="visual-size">${h("petEditor.shape.size")}</label>
        <input id="visual-size" type="number" step="1" disabled>
        <label for="visual-size-delta">${h("petEditor.shape.delta")}</label>
        <div class="visual-selection-tools">
          <input id="visual-size-delta" type="number" step="1" value="1" disabled>
          <button type="button" id="visual-resize-selection" disabled>${h("petEditor.shape.resize")}</button>
        </div>
        <p class="editor-help">${h("petEditor.shape.help")}</p>
        <h3>${h("petEditor.shape.whole")}</h3><div id="visual-shapes"></div>
        <p class="editor-help">${h("petEditor.shape.wholeHelp")}</p>
      </details>
      <details class="visual-section" id="visual-ball-tools"><summary>${h("petEditor.ball.title")}</summary>
        <p id="visual-ball-note" class="editor-help"></p>
        <div class="visual-selection-tools">
          <button type="button" id="visual-add-ball" disabled>${h("petEditor.ball.add")}</button>
          <button type="button" id="visual-add-ball-line" disabled>${h("petEditor.ball.addLine")}</button>
          <button type="button" id="visual-hide-balls" title="${h("petEditor.ball.omit.title")}" disabled>${h("petEditor.ball.omit")}</button>
          <button type="button" id="visual-restore-balls" disabled>${h("petEditor.ball.restore")}</button>
        </div>
        <label for="visual-parent">${h("petEditor.ball.parent")}</label>
        <input id="visual-parent" type="number" min="0" step="1" disabled>
        <div class="visual-position">
          ${["x", "y", "z"].map(axis => `<label>${axis.toUpperCase()} <input id="visual-offset-${axis}" type="number" min="-32768" max="32767" step="1" disabled></label>`).join("")}
        </div>
        <button type="button" id="visual-position-ball" disabled>${h("petEditor.ball.position")}</button>
        <div id="visual-nudges" class="visual-selection-tools" aria-label="${h("petEditor.ball.nudges")}"></div>
        <p class="editor-help">${h("petEditor.ball.help")}</p>
      </details>
      <details class="visual-section" open><summary>${h("petEditor.expression.title")}</summary>
        <label for="visual-expression">${h("petEditor.expression.label")}</label>
        <select id="visual-expression" disabled>${options("petEditor.expression", ["normal", "wide", "pleased", "sad", "mean", "tired", "closed"])}</select>
        <p class="editor-help">${h("petEditor.expression.help")}</p>
      </details>
    </aside>
  </section>
  <details id="editor-advanced" class="editor-advanced">
    <summary>${h("petEditor.doc.advanced")}</summary>
    <div class="editor-workspace">
      <section class="card editor-resources" aria-label="${h("petEditor.doc.resources")}">
        <h2>${h("petEditor.doc.contents")}</h2>
        <label for="editor-filter">${h("petEditor.doc.filter")}</label>
        <input id="editor-filter" type="search" disabled>
        <p id="editor-resource-count"></p>
        <div id="editor-tree"></div>
      </section>
      <section class="card editor-text-panel" aria-label="${h("petEditor.doc.textPanel")}">
        <h2 id="editor-resource-title"></h2>
        <p id="editor-resource-info"></p>
        <label for="editor-text">${h("petEditor.doc.text")}</label>
        <textarea id="editor-text" spellcheck="false" wrap="off" disabled></textarea>
        <div class="editor-text-tools">
          <label for="editor-line-endings">${h("petEditor.doc.lineEndings")}</label>
          <select id="editor-line-endings" disabled>${options("petEditor.ending", ["source", "crlf", "lf", "cr"])}</select>
          <button type="button" id="editor-apply" disabled>${h("petEditor.doc.apply")}</button>
          <button type="button" id="editor-discard" disabled>${h("petEditor.doc.discard")}</button>
          <button type="button" id="editor-show-viewport" disabled>${h("petEditor.doc.showViewport")}</button>
        </div>
        <p id="editor-draft" role="status"></p>
        <p class="editor-help">${h("petEditor.doc.textHelp")}</p>
      </section>
      <section class="card editor-hex-panel" aria-label="${h("petEditor.doc.hexPanel")}">
        <h2>${h("petEditor.doc.hex")} <span class="badge">${h("petEditor.doc.readOnly")}</span></h2>
        <label for="editor-hex-source">${h("petEditor.doc.hexSource")}</label>
        <select id="editor-hex-source" disabled>${options("petEditor.hexSource", ["current", "original"])}</select>
        <form id="editor-offset-form" class="editor-inline">
          <label for="editor-offset">${h("petEditor.doc.offset")}</label>
          <input id="editor-offset" value="0x0" disabled>
          <button id="editor-go" disabled>${h("petEditor.doc.go")}</button>
        </form>
        <form id="editor-search-form" class="editor-inline">
          <label for="editor-hex-search">${h("petEditor.doc.hexSearch")}</label>
          <input id="editor-hex-search" placeholder="5B 42 61 6C 6C" maxlength="192" disabled>
          <button id="editor-find" disabled>${h("petEditor.doc.find")}</button>
        </form>
        <p id="editor-hex-range"></p>
        <div id="editor-hex" tabindex="0" aria-label="${h("petEditor.doc.hexBytes")}"></div>
        <div class="editor-actions"><button type="button" id="editor-previous" disabled>${h("petEditor.doc.previous")}</button>
          <button type="button" id="editor-next" disabled>${h("petEditor.doc.next")}</button></div>
        <p id="editor-hex-note"></p>
      </section>
    </div>
  </details>
  <details id="editor-put-back-panel" class="card editor-put-back">
    <summary>${h("petEditor.putBack.title")}</summary>
    <p id="editor-put-back-help" class="editor-help"></p>
    <div id="editor-put-back-naming" class="editor-inline" hidden>
      <label for="editor-put-back-name">${h("petEditor.putBack.name")}</label>
      <input id="editor-put-back-name" maxlength="${NATIVE_ADOPTED_PET_NAME_MAX}" autocomplete="off" spellcheck="false" disabled>
    </div>
    <label id="editor-put-back-keeping" class="editor-ack" hidden><input id="editor-put-back-keep" type="checkbox" checked disabled><span id="editor-put-back-keep-label"></span></label>
    <div class="editor-actions">
      <button type="button" id="editor-put-back" disabled>${h("petEditor.putBack.go")}</button>
      <button type="button" id="editor-put-back-open" disabled>${h("petEditor.putBack.open")}</button>
      <input id="editor-put-back-file" type="file" accept=".pet,.json" hidden>
    </div>
    <p class="editor-help">${h("petEditor.putBack.openHelp")}</p>
  </details>
  <section class="card editor-validation" aria-label="${h("petEditor.doc.exportPanel")}">
    <details><summary>${h("petEditor.doc.validation")}</summary>
      <pre id="editor-validation"></pre>
      <p class="editor-help">${h("petEditor.doc.exportHelp")}</p></details>
    <label class="editor-ack"><input id="editor-export-ack" type="checkbox" disabled>${h("petEditor.doc.exportAck")}</label>
    <div class="editor-actions">
      <button type="button" id="editor-export" disabled>${h("petEditor.doc.export")}</button>
      <button type="button" id="editor-export-json" disabled>${h("petEditor.doc.exportJson")}</button>
    </div>
  </section>
</main>`;
}
