// Tools > Editor (port addition): the editor window's look, installed once per document as a constructed style sheet,
// as the page's other styles are (shared/browser-back-up-now.js). Every rule is under .pet-editor, the window's root,
// so nothing here reaches the game's page. The window covers the whole browser window above the page's own windows.
const installed = new WeakSet();
const CSS = `
.pet-editor{--ink:#293d38;--muted:#596b5e;--green:#286553;--cream:#f7f5ef;--line:#e3e6dc;position:fixed;inset:0;z-index:20000;
  display:flex;flex-direction:column;background:var(--cream);color:var(--ink);font:14px/1.5 "Segoe UI",sans-serif;overflow:hidden;color-scheme:light}
.pet-editor *{box-sizing:border-box}
.pet-editor button,.pet-editor input,.pet-editor select,.pet-editor textarea{font:inherit}
.pet-editor button,.pet-editor select,.pet-editor input{border:1px solid var(--line);border-radius:8px}
.pet-editor button{cursor:pointer;background:#fff;color:var(--ink);padding:10px 15px;font-weight:600}
.pet-editor button:hover:not(:disabled){background:#eef4eb}
.pet-editor button:disabled,.pet-editor select:disabled{opacity:.5;cursor:not-allowed}
.pet-editor button:focus-visible,.pet-editor input:focus-visible,.pet-editor select:focus-visible,.pet-editor canvas:focus-visible{outline:3px solid #c99257;outline-offset:3px}
.pet-editor select,.pet-editor input{padding:5px 7px;background:#fff;color:var(--ink);min-width:0}
.pet-editor input[type=range]{padding:0;accent-color:var(--green)}
.pet-editor h2{font:21px Georgia,serif;margin:0 0 12px}
.pet-editor .card{background:#fdfdf9;border:1px solid var(--line);border-radius:12px;padding:16px}
.pet-editor .card label{display:block;font-size:11px;margin:6px 0 3px}
.pet-editor .card select,.pet-editor .card input{width:100%;font-size:12px}
.pet-editor .badge{background:#efe8d8;border-radius:5px;padding:5px 9px;color:#8c7047;font-size:9px;letter-spacing:1px}
.pet-editor details summary{cursor:pointer;font-size:12px;font-weight:600;list-style:none;display:flex;justify-content:space-between}
.pet-editor-header{height:46px;flex-shrink:0;display:flex;align-items:center;gap:12px;padding:0 12px;border-bottom:1px solid var(--line);background:#fdfcf8}
.pet-editor-header h1{font:400 20px/1.2 Georgia,serif;margin:0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
.pet-editor-header button{padding:6px 12px}
.pet-editor .editor-main{flex:1;min-height:0;padding:8px;display:flex;flex-direction:column;gap:8px;overflow:hidden}
.pet-editor #editor-error{margin:0;padding:6px 12px;max-height:64px;overflow:auto;flex-shrink:0;background:#fff0e7;border:1px solid #ddac8a;color:#8b391d;border-radius:10px}
.pet-editor .visual-workspace{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:8px;min-height:0;flex:1}
.pet-editor .visual-stage,.pet-editor .visual-properties{min-width:0;min-height:0;padding:12px}
.pet-editor .visual-stage{display:flex;flex-direction:column;gap:6px;position:relative}
.pet-editor .visual-properties{display:block;overflow:auto;overscroll-behavior:contain}
.pet-editor .visual-heading{display:flex;justify-content:space-between;gap:10px;align-items:center}
.pet-editor .visual-heading h2{font-size:21px;margin:0}.pet-editor .visual-heading p{margin:0;font-size:11px}
.pet-editor .visual-heading select{max-width:260px}.pet-editor .visual-heading label{margin:0}
.pet-editor .visual-viewport{position:relative;flex:1;min-height:120px}
.pet-editor #visual-canvas{position:absolute;inset:0;display:block;width:100%;height:100%;border-radius:8px;
  background:radial-gradient(ellipse at 50% 60%,#fffaf0 0%,#f0eadb 70%);cursor:crosshair;touch-action:none}
.pet-editor .visual-tools{display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-size:11px}
.pet-editor .visual-tools label{display:flex;align-items:center;gap:4px;margin:0;font-size:11px}
.pet-editor .visual-tools select{width:auto;max-width:140px}.pet-editor .visual-tools button{padding:5px 8px;font-size:11px}
.pet-editor .visual-quick-tools{display:flex;gap:2px}
.pet-editor .visual-quick-tools button[aria-pressed=true]{background:#286553;color:#fff;border-color:#286553}
.pet-editor .visual-property-nav{position:sticky;top:-12px;z-index:2;display:flex;gap:3px;flex-wrap:wrap;
  background:#fffdf7;padding:6px 0;border-bottom:1px solid var(--line);margin-bottom:8px}
.pet-editor .visual-property-nav button{font-size:11px;padding:5px 7px;flex:1}
.pet-editor .visual-recovery{flex-basis:100%;display:flex;flex-wrap:wrap;gap:4px}
.pet-editor .visual-recovery output{flex-basis:100%}
.pet-editor .visual-part-list{max-height:230px;overflow:auto;overscroll-behavior:contain}
.pet-editor .visual-part-row{display:flex;gap:4px;align-items:center;margin:3px 0}
.pet-editor .visual-part-row button{font-size:11px;padding:5px}
.pet-editor .visual-part-row button:first-child{flex:1;text-align:left;min-width:0}
.pet-editor .visual-part-row button[aria-pressed=true]{background:#e1eee5;border-color:#286553}
.pet-editor #visual-view-state{display:block;font-size:11px;color:var(--muted)}
.pet-editor .visual-asset-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;max-height:210px;overflow:auto;margin:8px 0}
.pet-editor .visual-asset-list button{min-width:0;padding:5px;font-size:10px;overflow-wrap:anywhere}
.pet-editor .visual-asset-list canvas{display:block;width:44px;height:44px;margin:auto;image-rendering:pixelated}
.pet-editor .visual-asset-list button[aria-pressed=true]{outline:2px solid #286553;outline-offset:-2px}
.pet-editor #visual-asset-info{font-size:11px;overflow-wrap:anywhere}
.pet-editor .visual-shortcuts{font-size:11px;margin:6px 0;color:var(--muted)}
.pet-editor .visual-context-menu{position:fixed;z-index:50;width:260px;max-width:calc(100vw - 16px);
  max-height:calc(100dvh - 16px);overflow:auto;overscroll-behavior:contain;padding:5px;background:#fffdf7;
  border:1px solid #9caa9d;border-radius:8px;box-shadow:0 8px 28px #172e2933}
.pet-editor .visual-context-menu[hidden]{display:none}
.pet-editor .visual-context-menu button{display:block;width:100%;border:0;background:transparent;text-align:left;
  border-radius:4px;padding:6px 9px;font-size:12px;line-height:1.3}
.pet-editor .visual-context-menu button:hover:not(:disabled),.pet-editor .visual-context-menu button:focus-visible{background:#e1eee5;outline:2px solid #286553;outline-offset:-2px}
.pet-editor .visual-context-menu button:disabled{opacity:.55}
.pet-editor .visual-context-menu small{display:block;font-size:10px;font-weight:normal;margin-top:2px}
.pet-editor .visual-context-title{padding:5px 9px;font-size:12px;font-weight:700;color:#244b3d}
.pet-editor .visual-context-note{padding:2px 9px 7px;font-size:11px;color:var(--muted);border-bottom:1px solid var(--line);margin-bottom:4px}
.pet-editor .visual-context-menu hr{border:0;border-top:1px solid var(--line);margin:4px}
.pet-editor #visual-gesture-hint{flex:1;min-width:160px;height:33px;line-height:16.5px;overflow:auto;color:var(--muted)}
.pet-editor #visual-hover{font-size:11px;color:#286553;min-width:100px}
.pet-editor .visual-camera{display:grid;grid-template-columns:repeat(4,minmax(0,1fr)) auto;gap:8px}
.pet-editor .visual-camera label{font-size:11px;margin:0;display:flex;gap:6px;align-items:center}
.pet-editor .visual-camera input[type=range]{min-width:0;width:100%}
.pet-editor .visual-check,.pet-editor .card label.visual-check{display:flex;gap:6px;align-items:flex-start;font-size:11px}
.pet-editor .visual-check input[type=checkbox]{width:auto;margin-top:3px;flex-shrink:0}
.pet-editor .visual-connect{position:relative;flex-shrink:0}.pet-editor .visual-connect[open]{max-height:160px;overflow:auto}
.pet-editor .visual-connect select{width:auto;max-width:260px}
.pet-editor .visual-error{color:#8d321c;background:#fff0e7;padding:6px;border-radius:6px;margin:0;max-height:62px;overflow:auto;
  position:absolute;top:60px;left:12px;right:12px;z-index:1}
.pet-editor #visual-status{font-size:11px;margin:0;height:34px;flex-shrink:0;overflow:auto}
.pet-editor .visual-animation{display:flex;gap:8px;align-items:end}
.pet-editor .visual-animation label{margin:0;font-size:11px}.pet-editor .visual-animation select{padding:4px;max-width:260px}
.pet-editor .visual-animation button{padding:5px 12px;min-width:58px}.pet-editor .visual-scrub{flex:1;min-width:65px}
.pet-editor #visual-frame-label{font-size:11px;min-width:55px;padding-bottom:5px}
.pet-editor #visual-limitations{white-space:pre-wrap;font:12px/1.6 Consolas,monospace}
.pet-editor .visual-properties h2{font-size:17px;margin:0 0 8px}.pet-editor .visual-properties h3{margin:12px 0 6px;font-size:14px}
.pet-editor .visual-properties label{margin:6px 0 3px}
.pet-editor .visual-section{border-top:1px solid var(--line);padding-top:8px;margin-top:8px}
.pet-editor .visual-section>summary{margin-bottom:8px}.pet-editor .visual-section>summary::after{content:"+"}
.pet-editor .visual-section[open]>summary::after{content:"-"}
.pet-editor #visual-palette{display:grid;grid-template-columns:repeat(16,minmax(0,1fr));gap:2px;margin-bottom:8px}
.pet-editor #visual-palette button{padding:0;aspect-ratio:1;border:1px solid #0003;border-radius:3px;min-width:0}
.pet-editor #visual-palette button[aria-pressed=true]{outline:2px solid #e96b36;outline-offset:2px;z-index:1}
.pet-editor #visual-shapes label{display:grid;grid-template-columns:1fr 48px;gap:5px;font-size:12px;margin:12px 0}
.pet-editor #visual-shapes input{grid-column:1}.pet-editor #visual-shapes output{text-align:right;align-self:center;overflow-wrap:anywhere}
.pet-editor .visual-selection-tools{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0}
.pet-editor .visual-selection-tools button{font-size:11px;padding:5px 7px}
.pet-editor .visual-selection-tools input[type=number]{width:85px;flex:1}
.pet-editor .visual-position{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.pet-editor .visual-position input{width:100%;min-width:0}
.pet-editor #visual-selection-info{font-size:12px;overflow-wrap:anywhere;color:var(--muted)}
.pet-editor .editor-advanced{margin:0;flex-shrink:0}
.pet-editor .editor-advanced>summary{cursor:pointer;padding:5px 12px;border:1px solid var(--line);border-radius:6px;background:#f0f2e9;font-weight:600}
.pet-editor .editor-advanced[open]{height:40%;overflow:auto}
.pet-editor .editor-advanced[open]>summary{position:sticky;top:0;z-index:1}
.pet-editor .editor-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;padding:8px 12px;flex-shrink:0}
.pet-editor .editor-toolbar .editor-actions{margin:0}.pet-editor .editor-toolbar button{padding:5px 10px}
.pet-editor .editor-toolbar p{margin:0;font-size:11px}.pet-editor #editor-status{flex:1;min-width:150px}
.pet-editor #editor-notice{color:#783b20;font-weight:600}.pet-editor #editor-notice:empty{display:none}
.pet-editor .editor-history-details{position:relative;font-size:11px}
.pet-editor .editor-history-details[open] p{position:absolute;right:0;top:22px;width:260px;padding:12px;background:#fff;border:1px solid var(--line);z-index:5}
.pet-editor .editor-actions,.pet-editor .editor-text-tools,.pet-editor .editor-inline{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:12px 0}
.pet-editor .editor-workspace{display:grid;grid-template-columns:220px minmax(260px,1fr) minmax(430px,1fr);gap:16px;align-items:start}
.pet-editor .editor-workspace .card{min-width:0;padding:16px}
.pet-editor .editor-workspace h2{font-size:19px;overflow-wrap:anywhere}
.pet-editor .editor-workspace p,.pet-editor .editor-toolbar p{overflow-wrap:anywhere}
.pet-editor #editor-tree{max-height:620px;overflow:auto}
.pet-editor #editor-tree button{display:block;width:100%;text-align:left;margin:5px 0;padding:9px;font-size:12px;overflow-wrap:anywhere}
.pet-editor #editor-tree button[aria-pressed=true]{background:#e0eddb;border-color:var(--green)}
.pet-editor #editor-text{width:100%;height:480px;resize:vertical;min-height:180px;border:1px solid var(--line);border-radius:6px;
  padding:12px;font:13px/1.6 Consolas,monospace;color:var(--ink);background:#fff;tab-size:4}
.pet-editor .editor-text-tools select{width:auto;max-width:100%}.pet-editor .editor-text-tools label{margin:0}
.pet-editor .editor-inline label{margin:0;width:75px}.pet-editor .editor-inline input{width:150px;flex:1}
.pet-editor #editor-hex{overflow:auto;max-width:100%;padding:8px 0;background:#f4f6f0;border-radius:6px}
.pet-editor .hex-row{display:flex;align-items:center;gap:2px;font:11px/1.6 Consolas,monospace;width:max-content;padding:1px 6px}
.pet-editor .hex-address{width:65px;color:#617061;flex-shrink:0}
.pet-editor .hex-byte{font:11px/1.6 Consolas,monospace;border:0;border-radius:2px;padding:2px;width:22px;text-align:center;flex-shrink:0}
.pet-editor .hex-byte[aria-pressed=true]{background:#286553;color:#fff}
.pet-editor .hex-ascii{margin-left:6px;white-space:pre;color:#617061}
.pet-editor .editor-help{font-size:11px;color:var(--muted);margin:5px 0}
.pet-editor .editor-validation{margin:0;padding:6px 12px;display:flex;align-items:center;gap:16px;flex-shrink:0}
.pet-editor .editor-validation>details{position:relative;margin-right:auto}
.pet-editor .editor-validation>details[open]{position:absolute;bottom:52px;left:8px;max-width:min(600px,95vw);max-height:45vh;
  overflow:auto;padding:12px;background:#fff;border:1px solid var(--line);z-index:5}
.pet-editor .editor-validation pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.5 Consolas,monospace}
.pet-editor .editor-validation .editor-ack{display:flex;gap:6px;align-items:center;font-size:11px;margin:0}
.pet-editor .editor-validation button{padding:6px 12px}
.pet-editor .editor-ack input{width:auto;flex-shrink:0;margin-top:4px}
.pet-editor .editor-put-back{margin:0;padding:6px 12px;flex-shrink:0}.pet-editor .editor-put-back>summary{cursor:pointer;font-weight:600}
.pet-editor .editor-put-back[open]{max-height:45vh;overflow:auto}.pet-editor .editor-put-back .editor-ack{display:flex;gap:6px;align-items:center;font-size:11px}
.pet-editor[hidden],.pet-editor .editor-put-back [hidden]{display:none}
@media(max-width:1250px){.pet-editor .editor-workspace{grid-template-columns:210px minmax(0,1fr)}.pet-editor .editor-hex-panel{grid-column:2}}
@media(max-width:1000px){.pet-editor .visual-workspace{grid-template-columns:minmax(0,1fr) 260px}}
@media(max-width:760px){.pet-editor .editor-workspace{grid-template-columns:minmax(0,1fr)}.pet-editor .editor-hex-panel{grid-column:1}
  .pet-editor #editor-tree{max-height:220px}.pet-editor #editor-text{height:320px}
  .pet-editor .editor-main{overflow:auto}
  .pet-editor .visual-workspace{display:flex;flex-direction:column}.pet-editor .visual-stage{height:auto;min-height:0}
  .pet-editor .visual-viewport{flex:none;height:220px}.pet-editor .visual-camera{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pet-editor .visual-properties{max-height:60dvh}.pet-editor .visual-animation{flex-wrap:wrap;gap:5px}
  .pet-editor .visual-animation select{max-width:170px}
  .pet-editor .editor-validation{flex-wrap:wrap;gap:6px;position:sticky;bottom:0;z-index:3}
  .pet-editor .editor-validation>details[open]{position:fixed}.pet-editor .editor-advanced[open]{height:auto;max-height:60dvh}}
`;
export function installPetEditorStyle(doc) {
  const view = doc.defaultView;
  if (installed.has(doc) || typeof view?.CSSStyleSheet !== "function") return;
  installed.add(doc);
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync(CSS);
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
}
