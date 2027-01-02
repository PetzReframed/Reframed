import {smallGameControlsMedia} from './browser-game-area.js';
// Classic Windows dialog presentation for browser-owned native dialogs and
// message boxes: the Windows 2000 "Windows Standard" colours (as the page's own
// settings dialog), 3D edges, push buttons, check boxes, radio buttons, group
// boxes, edits, list boxes and the caption with its close button. Port
// presentation only; colours are fixed because the browser's CSS system colours
// no longer report the Win32 3D colours.
import {browserCaptionDrag} from './browser-caption-drag.js';
import {browserWindowGrip,browserWindowOffset} from './browser-window-resize.js';
const FACE='#d4d0c8',HILIGHT='#fff',SHADOW='#808080',DARK='#404040',TEXT='#000',GRAY='#808080',SELECTED='#0a246a';
const CAPTION_FONT='700 11px Tahoma,"Microsoft Sans Serif",Arial,sans-serif';
export const CLASSIC_MESSAGE_FONT='400 11px Tahoma,"Microsoft Sans Serif",Arial,sans-serif';
const RAISED=`inset -1px -1px ${DARK},inset 1px 1px ${HILIGHT},inset -2px -2px ${SHADOW},inset 2px 2px ${FACE}`; //push buttons (BF_SOFT)
const WINDOW=`inset -1px -1px ${DARK},inset 1px 1px ${FACE},inset -2px -2px ${SHADOW},inset 2px 2px ${HILIGHT}`; //window frame
const SUNKEN=`inset 1px 1px ${SHADOW},inset -1px -1px ${HILIGHT},inset 2px 2px ${DARK},inset -2px -2px ${FACE}`; //WS_EX_CLIENTEDGE
const PRESSED=`inset 1px 1px ${DARK},inset -1px -1px ${HILIGHT},inset 2px 2px ${SHADOW},inset -2px -2px ${FACE}`;
function pixels(rows,colours){let rects='';rows.forEach((row,y)=>{for(let x=0;x<row.length;x++){const c=colours[row[x]];if(c)rects+=`<rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`;}});return `<svg xmlns="http://www.w3.org/2000/svg" width="${rows[0].length}" height="${rows.length}" shape-rendering="crispEdges">${rects}</svg>`;}
const svg=(size,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${body}</svg>`;
const CLOSE=['XX....XX','.XX..XX.','..XXXX..','...XX...','..XXXX..','.XX..XX.','XX....XX'];
const CHECK=['......X','.....XX','X...XXX','XX.XXX.','XXXXX..','.XXX...','..X....'];
const RADIO=['....GGGG....','..GGDDDDGG..','.GDDWWWWLLH.','.GDWWWWWWLH.','GDWWWWWWWWLH','GDWWWWWWWWLH','GDWWWWWWWWLH','GDWWWWWWWWLH','.GDWWWWWWLH.','.GLLWWWWLLH.','..HHLLLLHH..','....HHHH....'];
const DOT=['............','............','............','............','.....XX.....','....XXXX....','....XXXX....','.....XX.....'];
const UP=['...X...','..XXX..','.XXXXX.','XXXXXXX'],DOWN=[...UP].reverse();
const LEFT=['...X','..XX','.XXX','XXXX','.XXX','..XX','...X'],RIGHT=LEFT.map(row=>[...row].reverse().join(''));
// The size grip (DFCS_SCROLLSIZEGRIP): three diagonal lines, each a highlight and two shadow pixels wide.
const GRIP=['...........H','..........HS','.........HSS','........HSS.','.......HSS.H','......HSS.HS','.....HSS.HSS','....HSS.HSS.','...HSS.HSS.H','..HSS.HSS.HS','.HSS.HSS.HSS','HSS.HSS.HSS.'];
const mark=(rows,colour)=>pixels(rows,{X:colour});
// The 16x17 drop-down button of a classic combo box (raised edge, down arrow).
const comboButton=colour=>`<svg xmlns="http://www.w3.org/2000/svg" width="16" height="17" shape-rendering="crispEdges"><rect width="16" height="17" fill="${DARK}"/><rect width="15" height="16" fill="${FACE}"/><rect x="1" y="1" width="14" height="15" fill="${SHADOW}"/><rect x="1" y="1" width="13" height="14" fill="${HILIGHT}"/><rect x="2" y="2" width="12" height="13" fill="${FACE}"/>${DOWN.map((row,y)=>[...row].map((c,x)=>c==='X'?`<rect x="${4+x}" y="${7+y}" width="1" height="1" fill="${colour}"/>`:'').join('')).join('')}</svg>`;
const radio=fill=>pixels(RADIO,{G:SHADOW,D:DARK,W:fill,L:FACE,H:HILIGHT});
// MB_ICONHAND, MB_ICONQUESTION, MB_ICONEXCLAMATION and MB_ICONASTERISK drawn as
// simple 32x32 pictures; the system icons themselves are not in the assets.
const glyph=(c,text,colour)=>`<text x="${c}" y="23" text-anchor="middle" font-family="Times New Roman,serif" font-weight="700" font-size="22" fill="${colour}">${text}</text>`;
const ICONS=Object.freeze({
 1:svg(32,`<circle cx="16" cy="16" r="14" fill="#f00" stroke="#800000"/><path d="M10.5 10.5l11 11M21.5 10.5l-11 11" stroke="#fff" stroke-width="3"/>`),
 2:svg(32,`<circle cx="15" cy="14" r="13" fill="#fff" stroke="#000"/><path d="M9 25l-1 6 7-5" fill="#fff" stroke="#000"/>${glyph(15,'?','#00f')}`),
 3:svg(32,`<path d="M16 2L31 29H1Z" fill="#ff0" stroke="#000"/><path d="M16 10v11M16 23.5v3" stroke="#000" stroke-width="3"/>`),
 4:svg(32,`<circle cx="15" cy="14" r="13" fill="#fff" stroke="#000"/><path d="M9 25l-1 6 7-5" fill="#fff" stroke="#000"/>${glyph(15,'i','#00f')}`),
});
const W='.nd-window';
const css=image=>`
${W}{box-sizing:border-box;overflow:hidden;background:${FACE};color:${TEXT};text-align:left;cursor:default;user-select:none;-webkit-user-select:none}
${W} :is(input,textarea,[contenteditable=true],.nd-selectable,.nd-msg-text){user-select:text;-webkit-user-select:text}
${W}.nd-frame3{box-shadow:${WINDOW}}
${W}.nd-frame1{border:1px solid ${TEXT}}
${W} .nd-caption{box-sizing:border-box;height:18px;margin:0;padding:0 2px 0 3px;background:linear-gradient(90deg,#0a246a,#a6caf0);color:#fff;font:${CAPTION_FONT};line-height:18px;white-space:pre;overflow:hidden;text-overflow:ellipsis;user-select:none;-webkit-user-select:none}
${W} .nd-caption.nd-has-close{padding-right:21px}
${W} .nd-close,${W} .nd-close:hover:not(:disabled){position:absolute;top:2px;right:2px;width:16px;height:14px;min-height:0;margin:0;padding:0;border:0;border-radius:0;background:${FACE} ${image(mark(CLOSE,TEXT))} no-repeat 4px 3px;box-shadow:${RAISED};font-size:0;color:transparent;cursor:default;transition:none;outline:none}
${W} .nd-close:active:not(:disabled){box-shadow:${PRESSED};background-position:5px 4px}
${W} .nd-close:disabled{opacity:1;background-image:${image(mark(CLOSE,GRAY))}}
${W} .nd-close:focus-visible{outline:none}
${W} .nd-sunken{box-shadow:${SUNKEN}}
${W} .nd-static-sunken{box-shadow:inset 1px 1px ${SHADOW},inset -1px -1px ${HILIGHT}}
${W} .nd-push,${W} .nd-push:hover:not(:disabled){letter-spacing:inherit;box-sizing:border-box;min-height:0;margin:0;padding:0 1px;border:0;border-radius:0;background:${FACE};color:${TEXT};font:inherit;font-weight:inherit;text-align:center;white-space:pre;overflow:hidden;box-shadow:${RAISED};cursor:default;transition:none;outline:none;user-select:none;-webkit-user-select:none}
${W} .nd-push.nd-default,${W} .nd-push.nd-default:hover:not(:disabled){box-shadow:inset 0 0 0 1px ${TEXT},inset -2px -2px ${TEXT},inset 2px 2px ${HILIGHT},inset -3px -3px ${SHADOW},inset 3px 3px ${FACE}}
${W} .nd-push:active:not(:disabled){box-shadow:inset 0 0 0 1px ${TEXT},inset 0 0 0 2px ${SHADOW};padding:2px 0 0 2px}
${W} .nd-push:focus-visible{outline:1px dotted ${TEXT};outline-offset:-4px}
${W} .nd-push:disabled,${W} .nd-check:disabled,${W} .nd-disabled{opacity:1;color:${GRAY};text-shadow:1px 1px ${HILIGHT};cursor:default}
${W} .nd-check,${W} .nd-check:hover:not(:disabled){letter-spacing:inherit;display:flex;align-items:center;box-sizing:border-box;min-height:0;margin:0;padding:0;border:0;border-radius:0;background:transparent;color:${TEXT};font:inherit;font-weight:inherit;text-align:left;white-space:pre;overflow:hidden;box-shadow:none;cursor:default;transition:none;outline:none}
${W} .nd-check:disabled{color:${GRAY}}
${W} .nd-check:focus-visible{outline:none}
${W} .nd-check:focus-visible .nd-text{outline:1px dotted ${TEXT}}
${W} .nd-box{flex:none;width:13px;height:13px;margin-right:4px;background:#fff;box-shadow:${SUNKEN}}
${W} .nd-check[aria-checked=true] .nd-box{background:#fff ${image(mark(CHECK,TEXT))} no-repeat 3px 3px}
${W} .nd-check:disabled .nd-box{background-color:${FACE}}
${W} .nd-check:disabled[aria-checked=true] .nd-box{background-image:${image(mark(CHECK,GRAY))}}
${W} .nd-radio .nd-box,${W} .nd-radio:disabled .nd-box{width:12px;height:12px;box-shadow:none;background:${image(radio('#fff'))}}
${W} .nd-radio[aria-checked=true] .nd-box{background:${image(mark(DOT,TEXT))},${image(radio('#fff'))}}
${W} .nd-radio:disabled .nd-box{background:${image(radio(FACE))}}
${W} .nd-radio:disabled[aria-checked=true] .nd-box{background:${image(mark(DOT,GRAY))},${image(radio(FACE))}}
${W} .nd-text{padding:0 1px}
${W} .nd-group{overflow:visible}
${W} .nd-group>.nd-frame{position:absolute;left:0;top:5px;right:0;bottom:0;box-sizing:border-box;border:1px solid;border-color:${SHADOW} ${HILIGHT} ${HILIGHT} ${SHADOW};box-shadow:inset 1px 1px ${HILIGHT},inset -1px -1px ${SHADOW}}
${W} .nd-group>.nd-label{position:absolute;left:6px;top:0;padding:0 1px;background:${FACE};white-space:pre}
${W} .nd-static{white-space:pre-wrap;overflow-wrap:normal}
${W} .nd-edit,${W} .nd-edit:focus-visible{letter-spacing:inherit;box-sizing:border-box;margin:0;padding:1px 2px;border:0;border-radius:0;background:#fff;color:${TEXT};font:inherit;outline:none;resize:none;min-width:0}
${W} .nd-edit.nd-sunken{padding:3px 3px 2px}
${W} .nd-edit:read-only,${W} .nd-edit:disabled{background:${FACE}}
${W} .nd-edit:disabled{color:${GRAY}}
${W} .nd-list{background:#fff;color:${TEXT};cursor:default}
${W} .nd-list.nd-sunken{padding:2px}
${W} .nd-list>[role=option]{padding:0 2px;white-space:pre;overflow:hidden}
${W} .nd-list>[aria-selected=true]{background:${SELECTED};color:#fff}
${W} .nd-scroll::-webkit-scrollbar{width:16px;height:16px}
${W} .nd-scroll::-webkit-scrollbar-track{background:repeating-conic-gradient(${FACE} 0 25%,${HILIGHT} 0 50%) 0 0/2px 2px}
${W} .nd-scroll::-webkit-scrollbar-thumb{background:${FACE};box-shadow:${WINDOW}}
${W} .nd-scroll::-webkit-scrollbar-button:single-button{display:block;width:16px;height:16px;background:${FACE} no-repeat 4px 6px;box-shadow:${WINDOW}}
${W} .nd-scroll::-webkit-scrollbar-button:single-button:vertical:decrement{background-image:${image(mark(UP,TEXT))};background-position:4px 5px}
${W} .nd-scroll::-webkit-scrollbar-button:single-button:vertical:increment{background-image:${image(mark(DOWN,TEXT))}}
${W} .nd-scroll::-webkit-scrollbar-button:single-button:active{box-shadow:inset 0 0 0 1px ${SHADOW}}
${W} .nd-scrollbar{background:repeating-conic-gradient(${FACE} 0 25%,${HILIGHT} 0 50%) 0 0/2px 2px}
${W} div.nd-scrollbar:focus{outline:none}
${W} .nd-sb-part{position:absolute;box-sizing:border-box;pointer-events:none}
${W} .nd-sb-left,${W} .nd-sb-right,${W} .nd-sb-up,${W} .nd-sb-down,${W} .nd-sb-thumb{background:${FACE} no-repeat center;box-shadow:${WINDOW}}
${W} .nd-sb-left{background-image:${image(mark(LEFT,TEXT))}}
${W} .nd-sb-right{background-image:${image(mark(RIGHT,TEXT))}}
${W} .nd-sb-up{background-image:${image(mark(UP,TEXT))}}
${W} .nd-sb-down{background-image:${image(mark(DOWN,TEXT))}}
${W} .nd-sb-pressed{box-shadow:inset 0 0 0 1px ${SHADOW};background-position:calc(50% + 1px) calc(50% + 1px)}
${W} .nd-sb-page{background:repeating-conic-gradient(#2b2f37 0 25%,#000 0 50%) 0 0/2px 2px}
${W} .nd-scrollbar:focus-visible>.nd-sb-thumb{outline:1px dotted ${TEXT};outline-offset:-3px}
${[['left',LEFT],['right',RIGHT],['up',UP],['down',DOWN]].map(([name,rows])=>`${W} .nd-scrollbar[aria-disabled=true]>.nd-sb-${name}{background-image:${image(mark(rows,SHADOW))},${image(mark(rows,HILIGHT))};background-position:center,calc(50% + 1px) calc(50% + 1px)}`).join('\n')}
${W} fieldset{margin:0;padding:4px 8px 6px;min-width:0;border:1px solid;border-color:${SHADOW} ${HILIGHT} ${HILIGHT} ${SHADOW};border-radius:0;box-shadow:inset 1px 1px ${HILIGHT},inset -1px -1px ${SHADOW}}
${W} legend{margin-left:-2px;padding:0 1px;background:${FACE}}
${W} input[type=checkbox]{appearance:none;flex:none;box-sizing:border-box;width:13px;height:13px;margin:0;padding:0;border:0;border-radius:0;background:#fff;box-shadow:${SUNKEN};outline:none}
${W} input[type=checkbox]:checked{background:#fff ${image(mark(CHECK,TEXT))} no-repeat 3px 3px}
${W} input[type=checkbox]:disabled{background-color:${FACE}}
${W} input[type=checkbox]:disabled:checked{background-image:${image(mark(CHECK,GRAY))}}
${W} input[type=checkbox]:disabled+span,${W} label:has(>select.nd-combo:disabled){color:${GRAY};text-shadow:1px 1px ${HILIGHT}}
${W} input[type=checkbox]:focus-visible{outline:1px dotted ${TEXT};outline-offset:1px}
${W} input[type=range]{appearance:none;height:21px;margin:0;padding:0;background:transparent;outline:none}
${W} input[type=range]::-webkit-slider-runnable-track{height:4px;background:${FACE};box-shadow:${SUNKEN}}
${W} input[type=range]::-webkit-slider-thumb{appearance:none;width:11px;height:21px;margin-top:-9px;background:${FACE};box-shadow:${WINDOW}}
${W} input[type=range]::-moz-range-track{height:4px;background:${FACE};box-shadow:${SUNKEN}}
${W} input[type=range]::-moz-range-thumb{box-sizing:border-box;width:11px;height:21px;border:0;border-radius:0;background:${FACE};box-shadow:${WINDOW}}
${W} input[type=range].nd-vert::-moz-range-track{width:4px;height:auto}
${W} input[type=range].nd-vert::-moz-range-thumb{width:21px;height:11px}
${W} input[type=range]:focus-visible{outline:1px dotted ${TEXT}}
${W} input[type=range].nd-vert::-webkit-slider-runnable-track{width:4px;height:auto}
${W} input[type=range].nd-vert::-webkit-slider-thumb{width:21px;height:11px;margin:0 0 0 -9px}
${W} .nd-tics{position:absolute;inset:0;pointer-events:none;color:${DARK}}
${W} select.nd-combo{appearance:none;box-sizing:border-box;height:21px;margin:0;padding:2px 20px 2px 3px;border:0;border-radius:0;color:${TEXT};font:inherit;letter-spacing:inherit;outline:none;background:#fff ${image(comboButton(TEXT))} no-repeat right 2px top 2px;box-shadow:${SUNKEN}}
${W} select.nd-combo:disabled{color:${GRAY};text-shadow:none;background:${FACE} ${image(comboButton(GRAY))} no-repeat right 2px top 2px}
${W} select.nd-combo>option{background:#fff;color:${TEXT}}
${W} meter{appearance:none;height:13px;box-shadow:${SUNKEN};background:#fff}
${W} meter::-webkit-meter-bar{height:13px;border:0;border-radius:0;background:#fff;box-shadow:${SUNKEN}}
${W} meter::-webkit-meter-optimum-value,${W} meter::-webkit-meter-suboptimum-value,${W} meter::-webkit-meter-even-less-good-value{background:${SELECTED};border-radius:0}
dialog${W}{position:fixed;margin:auto;padding:3px;border:0;font:${CLASSIC_MESSAGE_FONT}}
dialog${W}::backdrop{background:transparent}
${W} .nd-msg-body{display:flex;align-items:flex-start;gap:12px;margin:0;padding:11px 18px 0 11px;max-width:600px}
${W} .nd-msg-icon{flex:none;width:32px;height:32px;background:no-repeat}
${Object.entries(ICONS).map(([n,icon])=>`${W} .nd-msg-icon.nd-icon${n}{background-image:${image(icon)}}`).join('\n')}
${W} .nd-msg-text{margin:0;padding-top:1px;line-height:13px;white-space:pre-wrap;align-self:center}
${W} .nd-msg-checks{display:flex;flex-direction:column;gap:5px;padding:10px 18px 0 55px}
${W} .nd-msg-checks[data-no-icon]{padding-left:11px}
${W} .nd-msg-check{display:flex;align-items:center;gap:6px;line-height:13px}
${W} .nd-msg-buttons{display:flex;justify-content:center;gap:6px;padding:15px 11px 9px}
${W} .nd-msg-buttons .nd-push{width:75px;height:23px}
${W}[data-file-manager]{container-type:inline-size}
${W} [data-file-tools]{padding:3px 4px;background:linear-gradient(#faf9f5,#e8e6d9);border-top:1px solid #fff;border-bottom:1px solid #aca899}
${W} [data-file-tools] .nd-push{border:1px solid transparent;box-shadow:none;background:transparent}
${W} [data-file-tools] .nd-push:hover:not(:disabled){border:1px solid #316ac5;box-shadow:none;background:#c1d2ee}
${W} [data-file-nav]::before{font:bold 14px/15px Arial;vertical-align:middle;margin-right:4px;color:#14733a}
${W} [data-file-nav]:disabled::before{color:#808080}
${W} [data-file-nav=back]::before{content:"←"}
${W} [data-file-nav=forward]::before{content:"→"}
${W} [data-file-nav=up]::before{content:"↑"}
${W} [data-file-nav=refresh]::before{content:"↻"}
${W} [data-file-crumb],${W} [data-file-shortcut],${W} [data-file-menu] button{font:inherit;letter-spacing:inherit;color:#000;background:transparent;box-shadow:none;border:0;border-radius:0;padding:3px 6px;margin:0;min-height:0;cursor:default;text-align:left;white-space:nowrap;flex:none}
${W} [data-file-crumb]+[data-file-crumb]::before{content:"›";font-weight:bold;color:#586b83;margin-right:9px}
${W} [data-file-crumb][aria-current]{font-weight:bold}
${W} [data-file-sidebar]{padding:6px;background:linear-gradient(#7b9ee3,#6175ce);box-sizing:border-box}
${W} [data-file-sidebar]>:first-child{padding:4px 7px;background:linear-gradient(90deg,#fff,#c7d9f8);color:#1649a1;font-weight:bold;border-radius:4px 4px 0 0}
${W} [data-file-sidebar] [data-local-files-folders]{background:#e5edff;box-shadow:none;padding:3px}
${W} [data-local-files-folder],${W} [data-file-home]{min-height:19px!important;background:transparent!important;color:#163d86!important}
${W} [data-file-home]{font-weight:bold!important}
${W} [data-local-files-folder]{padding-left:13px!important}
${W} [data-local-files-folder]::before,${W} [data-file-directory] [data-column=name]::before,${W} [data-file-shortcut]::before,${W} [data-file-tools] [data-file-nav=newFolder]::before{content:"";display:inline-block;width:13px;height:9px;vertical-align:middle;margin-right:5px;border:1px solid #b3872e;background:linear-gradient(#fff8c6,#ffd56b 45%,#efb637);box-shadow:-2px -3px 0 -1px #e5a536;border-radius:1px}
${W} [data-file-shortcut]{min-width:0;overflow:hidden;text-overflow:ellipsis;padding:9px 7px}
${W} [data-local-files-row]{min-height:18px!important}
${W} [data-local-files-header]{padding:4px 3px!important;background:linear-gradient(#fff,#ebe9da)!important;box-shadow:inset 0 -1px #b2afa0!important}
${W} [data-local-files-header] [data-column]{border-right:1px solid #c3c0b7;padding-right:2px;box-sizing:border-box}
${W} [data-file-menu]{position:absolute;z-index:100;display:flex;flex-direction:column;padding:2px;max-width:100%;max-height:100%;min-width:min(148px,100%);overflow:auto;box-sizing:border-box;background:#fff;border:1px solid #7f9db9;box-shadow:2px 2px 3px #0005}
${W} [data-file-menu] button{padding:5px 20px}
${W} [data-file-menu] button:is(:focus,:hover),${W} [data-file-crumb]:hover,${W} [data-file-shortcut]:hover,${W} [data-file-sidebar] [aria-selected=true],${W} [data-file-target]{color:#fff!important;background:#316ac5!important}
${W} [data-file-sidebar] button[aria-selected=false]:hover,${W} [data-local-files-row]:not([aria-selected=true],[aria-pressed=true]):hover{background:#dae8ff!important}
@media (max-height:740px){
 ${W} [data-local-files-results]{height:2lh!important}
 ${W} [data-file-sidebar] [data-local-files-folders]{height:170px!important}
 ${W} [data-local-files-list]{height:193px!important}
}
${W} [data-file-toggle]{display:none}
@container (max-width:500px){
 ${W}[data-file-manager]>.nd-scroll{display:flex;flex-direction:column;padding:4px 6px 8px!important;touch-action:pan-x pan-y pinch-zoom!important}
 ${W}[data-file-manager]>.nd-scroll>*{flex:none;min-width:0}
 ${W} [data-file-tools]{order:-1;margin:0 0 4px!important;gap:2px!important;padding:2px}
 ${W} [data-local-files-toolbar]{display:contents!important}
 ${W} [data-file-toggle],${W} [data-file-upload]{display:block;flex:1 1 0}
 ${W} [data-file-toggle=actions]{flex-grow:1.3}
 ${W} [data-file-toggle]::after{content:" ▾";color:#1649a1}
 ${W} [data-file-toggle][aria-expanded=true]{background:#c1d2ee;border-color:#316ac5}
 ${W} [data-file-toggle][aria-expanded=true]::after{content:" ▴"}
 ${W} [data-file-navigation]{order:1;flex-basis:100%;gap:0!important;justify-content:space-between}
 ${W} [data-local-files-toolbar]>:not([data-file-upload]){order:2;flex:auto}
 ${W}:not([data-file-drawer=actions]) [data-file-navigation],
 ${W}:not([data-file-drawer=actions]) [data-local-files-toolbar]>:not([data-file-upload]),
 ${W}:not([data-file-drawer=actions]) [data-file-info][data-file-pending=false],
 ${W}:not([data-file-drawer=actions]) [data-file-info]>[data-export-target],
 ${W}:not([data-file-drawer=folders]) [data-file-sidebar],
 ${W} [data-file-path]>:first-child{display:none!important}
 ${W} [data-local-files-rename]>:is(span,input,select){flex-basis:100%!important}
 ${W} [data-local-files-rename] button{flex:1}
 ${W} [data-file-info]{font-size:14px;line-height:19px}
 ${W} [data-file-info] [data-export-target]{flex:1 1 100%;flex-direction:row!important;align-items:center!important}
 ${W} [data-file-info] select{flex:1}
 ${W} [data-file-path]{flex-wrap:nowrap!important;font-size:14px}
 ${W} [data-file-path]>:last-child{max-width:35%;overflow-wrap:anywhere}
 ${W}[data-file-manager] [data-window-footer]{padding:4px 6px!important;gap:4px!important}
 ${W}[data-file-manager] [data-window-footer] button{min-width:60px!important;padding:4px 9px!important;font-size:14px!important}
 ${W} [data-local-files-reload-reason]{order:1;flex-basis:100%!important;font-size:13px;line-height:16px}
 ${W} [data-local-files-reload-reason]:empty{display:none}
 ${W} [data-file-sidebar]{flex-basis:100%!important}
 ${W} [data-file-sidebar] [data-local-files-folders]{height:226px!important;scrollbar-width:thin}
 ${W}[data-file-manager] [data-local-files-list]{height:224px!important}
 ${W} [data-file-info][data-file-pending=true] p{display:none}
 ${W} [data-file-info][data-file-pending=false] [data-local-files-banner]{display:none}
 ${W}[data-file-manager] [data-window-footer] button,${W}[data-file-manager] .nd-combo{min-height:44px!important;background-position:right 2px center!important}
 ${W}[data-file-manager] [data-file-tools] .nd-push{min-width:44px!important;padding:4px 6px!important;font-size:14px!important}
 ${W}[data-file-manager] [data-file-crumb]{min-width:44px!important;padding:4px 6px!important;white-space:nowrap!important;max-width:none!important}
 ${W}[data-file-manager] [data-local-files-header]{display:none!important}
 ${W}[data-file-manager] [data-local-files-row]{display:grid!important;grid-template-columns:18px minmax(0,1fr) minmax(0,1fr) 60px;grid-template-rows:21px 17px;align-items:center;box-sizing:border-box;height:44px!important;padding:3px 5px!important;gap:0 4px!important}
 ${W} [data-local-files-row] [data-column=check]{grid-row:1/3}
 ${W} [data-local-files-row] [data-column=name]{grid-column:2/4;font-size:15px}
 ${W} [data-local-files-row] [data-column=type]{grid-column:2;grid-row:2}
 ${W} [data-local-files-row] [data-column=status]{grid-column:3/5;grid-row:2;text-align:right!important}
 ${W} [data-local-files-row] [data-column=size]{grid-column:4;grid-row:1}
 ${W} [data-local-files-row] :is([data-column=size],[data-column=type],[data-column=status]){font-size:13px;line-height:17px}
 ${W}[data-file-manager] [data-file-sidebar] button{min-height:44px!important}
 ${W} [data-file-tools] .nd-push,${W} [data-file-menu] button,${W} [data-file-crumb],${W} [data-file-sidebar] button,${W} [data-local-files-row]{min-height:44px!important}
}
@media (max-height:480px){
 @container (425px <= width <= 500px){
  ${W}[data-file-manager]:not([data-file-drawer=actions])>.nd-scroll{display:grid;grid-template-columns:minmax(0,1fr) 34%;align-content:start}
  ${W}[data-file-manager]>.nd-scroll>*{grid-column:1/-1}
  ${W}[data-file-manager] [data-file-tools]{grid-column:1}
  ${W}[data-file-manager] [data-file-path]{grid-column:2;order:-1;margin:0 0 4px!important}
  ${W} [data-file-path]>:last-child,${W} [data-file-sidebar]>:first-child{display:none}
  ${W} [data-file-sidebar] [data-local-files-folders]{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start}
  ${W} [data-local-files-folder],${W} [data-file-home]{white-space:nowrap!important;padding:4px 6px!important}
  ${W} [data-local-files-rename]>span{flex-basis:auto!important}
  ${W} [data-local-files-rename]>:is(input,select){flex-basis:45%!important}
 }
}
${W} .nd-grip{position:absolute;right:3px;bottom:3px;z-index:3;width:12px;height:12px;background:${image(pixels(GRIP,{H:HILIGHT,S:SHADOW}))} no-repeat;cursor:nwse-resize;touch-action:none;user-select:none}
@media(max-width:1055.98px){${W} .nd-grip{display:none}}
`;
// The page's Content-Security-Policy (style-src 'self', img-src 'self' blob:)
// blocks <style> elements and data: images, so the rules are a constructed
// sheet adopted once per document and the glyphs are blob: URLs (made in the
// runtime's own realm; a worker's blob: URLs load in its same-origin page).
const filePickerDocuments=new WeakSet();
// The page-owned native file/picture pickers share readable phone controls.
// Scope every rule to these pickers; archive panels and resource dialogs keep their own styles.
export function installFilePickerStyle(doc){
 installClassicDialogStyle(doc);if(filePickerDocuments.has(doc))return;
 const sheet=new doc.defaultView.CSSStyleSheet();sheet.replaceSync(`${smallGameControlsMedia(doc.defaultView)}{
 dialog[data-native-file-picker]{box-sizing:border-box;width:480px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 24px);overflow:auto;font-size:16px;line-height:22px}
 dialog[data-native-file-picker] .nd-caption{height:auto;min-height:40px;padding:8px;font-size:16px;line-height:22px;white-space:normal;overflow-wrap:anywhere}
 dialog[data-native-file-picker] .nd-msg-body{max-width:none;padding:12px}
 dialog[data-native-file-picker] p,dialog[data-native-file-picker] label{font:inherit;overflow-wrap:anywhere}
 dialog[data-native-file-picker] label{display:block}
 dialog[data-native-file-picker] input[type=file]{display:block;box-sizing:border-box;width:100%;min-width:0;min-height:44px;font:inherit}
 dialog[data-native-file-picker] input::file-selector-button{min-height:44px;font:inherit;white-space:normal}
 dialog[data-native-file-picker] select{display:block;box-sizing:border-box;width:100%;height:44px;font:inherit;background-position:right 2px center}
 dialog[data-native-file-picker] .nd-msg-buttons{flex-wrap:wrap;padding:12px;gap:8px}
 dialog[data-native-file-picker] .nd-push,dialog[data-native-file-picker] .nd-push:hover:not(:disabled){font:inherit;line-height:22px;min-height:44px;height:auto;min-width:96px;max-width:100%;padding:10px 12px;white-space:normal}
 dialog[data-native-file-picker] .nd-msg-buttons .nd-push{flex:1 1 96px;width:auto;height:auto}
 }`);doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];filePickerDocuments.add(doc);
}
const sheets=new WeakMap();
export function classicDialogSheet(doc){
 if(sheets.has(doc))return sheets.get(doc);
 const view=doc.defaultView,urls=new Map(),sheet=new view.CSSStyleSheet();
 const image=svgText=>{if(!urls.has(svgText))urls.set(svgText,URL.createObjectURL(new Blob([svgText],{type:'image/svg+xml'})));return `url("${urls.get(svgText)}")`;};
 sheet.replaceSync(css(image));sheets.set(doc,sheet);
 return sheet;
}
export function installClassicDialogStyle(doc){
 const sheet=classicDialogSheet(doc);
 if(!doc.adoptedStyleSheets.includes(sheet))doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];
}
// MB_ICONMASK values 1 to 4 have a picture (class nd-icon1 to nd-icon4).
export const classicMessageIcon=flags=>ICONS[(flags>>4)&15]?`nd-msg-icon nd-icon${(flags>>4)&15}`:null;
// Non-client metrics of a classic dialog (Windows 2000, 96 DPI): a fixed
// 3-pixel frame for DS_MODALFRAME, WS_DLGFRAME and WS_THICKFRAME (1 pixel for a
// bare WS_BORDER), an 18-pixel caption plus its 1-pixel border line for
// WS_CAPTION, and 2 pixels more on each side for WS_EX_CLIENTEDGE.
export function classicDialogFrame(style,exStyle){
 const caption=(style&0xc00000)===0xc00000,border=caption||style&0x80||style&0x400000||style&0x40000?3:style&0x800000?1:0,edge=exStyle&0x200?2:0;
 return Object.freeze({caption,border,edge,close:caption&&Boolean(style&0x80000),left:border+edge,top:border+(caption?19:0)+edge,right:border+edge,bottom:border+edge});
}
// Dialog base units: MS Sans Serif 8 (and MS Shell Dlg 8) has the classic 6x13
// base units and 13-pixel lines; it is drawn with Microsoft Sans Serif, its
// TrueType counterpart, 0.25 pixel tighter per glyph: at 11 pixels it is wider
// than the raster font, and the original texts (such as "Turn All Warnings &&
// Confirmations On" in 119 units) must fit their Statics on one line. Other
// faces return null base units and are measured by the caller.
export function classicDialogFont(font){
 const f=font??{face:'MS Sans Serif',size:8,weight:400,italic:0},px=Math.round(f.size*96/72),face=String(f.face).toLowerCase();
 const family=face==='ms sans serif'||face==='ms shell dlg'?'"MS Sans Serif","Microsoft Sans Serif",Tahoma,Arial,sans-serif':`"${f.face}","Microsoft Sans Serif",Arial,sans-serif`;
 const css=`${f.italic?'italic ':''}${f.weight||400} ${px}px ${family}`;
 const classic=(face==='ms sans serif'||face==='ms shell dlg')&&f.size===8;
 return{css,classic:classic?{x:6,y:13}:null,spacing:classic?'-0.25px':'normal'};
}
// Port settings panels (Options > Sound, Debug and Cheat Options, Voice
// Commands): the same classic window as the original dialogs, in their font
// (MS Sans Serif 8), with a 3-pixel frame and an 18-pixel caption with its close
// button. The caller adds the role, the controls and what Close does. The
// caption moves the window inside its overlay, the game area
// (browserCaptionMove); where the overlay placed it is the starting place.
// The window is marked data-port-panel: while the game has a modal dialog open it lies under it, unavailable (browser-port-window-stacking.js).
// resizable: the size grip in its bottom-right corner resizes it inside its overlay (browser-window-resize.js), down to
// its opening size or minimum() when given; a message-like window passes false, as Windows message boxes do not resize.
export function classicPortPanel(doc,title,close,closeLabel='Close window',{resizable=true,minimum=null}={}){
 installClassicDialogStyle(doc);const f=classicDialogFont(),dialog=doc.createElement('section'),caption=doc.createElement('div'),button=doc.createElement('button'),body=doc.createElement('div');
 dialog.className='nd-window nd-frame3';dialog.dataset.portPanel='true';Object.assign(dialog.style,{position:'relative',display:'flex',flexDirection:'column',width:'480px',maxWidth:'100%',maxHeight:'100%',padding:'3px',font:f.css,letterSpacing:f.spacing,lineHeight:'13px'});
 caption.className='nd-caption nd-has-close';caption.textContent=title;Object.assign(caption.style,{position:'relative',flex:'none',marginBottom:'1px'});
 button.type='button';button.className='nd-close';button.tabIndex=-1;button.setAttribute('aria-label',closeLabel);button.addEventListener('click',close);caption.appendChild(button);
 body.className='nd-scroll';Object.assign(body.style,{flex:'1 1 auto',minHeight:'0',overflow:'auto',padding:'7px 10px 10px'});
 dialog.appendChild(caption);dialog.appendChild(body);browserCaptionMove(caption,dialog,{area:()=>dialog.parentElement,buttons:[button]});
 if(resizable)browserWindowGrip(dialog,{area:()=>dialog.parentElement,minimum});return{dialog,body};
}
// A browser-owned classic window (port panel, message box, picker) moved by its
// caption (browser-caption-drag.js): the window is drawn offset from the place
// its layout gives it, so a centred window keeps its centring as the start. Each
// move starts from the offset the window has (a resize by its grip changes it too).
export function browserCaptionMove(caption,windowElement,{area,buttons=[]}){
 let from=null;
 browserCaptionDrag(caption,{area,parts:()=>[windowElement],buttons,begin:()=>{from=browserWindowOffset(windowElement);},move:(dx,dy)=>{windowElement.style.translate=`${from[0]+dx}px ${from[1]+dy}px`;}});
}
// The game area of a page-owned <dialog>: area() while it is shown, else the whole page (no game area yet, or a caller
// without one), so that its caption can always move it.
export const browserDialogArea=(doc,area)=>{const game=area?.();return game?.getBoundingClientRect?.().width>0?game:doc.documentElement;};
// A page-owned <dialog> (Backup, Restore, the Open and picture boxes, the game's message boxes, a cheat's question) is
// placed by the browser: in the middle of the browser window. This puts it in the middle of the shown game area
// instead, as the port panels are (browser-options-panels.js). The dialog keeps its automatic margins and is given the
// game area's edges (from the game view's top down, and no further than the browser window), so it stays centred when
// its text grows; the caption then moves it from there (browserCaptionMove). Called each time the dialog is shown, and
// again when the browser window changes size by a dialog that stays open (Backup, Restore).
// Left as the browser places it: a small screen (below 1056 pixels, where the game is fitted to the screen and these
// dialogs take its width), and a page whose game area is not shown; edges given earlier are then taken away.
export function browserDialogInGameArea(dialog,area){
 const view=dialog.ownerDocument?.defaultView,game=view?.innerWidth>=1056?area?.():null,g=game?.getBoundingClientRect?.();let edges=null;
 if(g?.width>0&&g.height>0){
  const top=Math.max(0,g.top,game.closest?.('[data-game-view]')?.getBoundingClientRect().top??g.top),left=Math.max(0,g.left),right=Math.max(0,view.innerWidth-g.right),bottom=Math.max(0,view.innerHeight-g.bottom);
  if(left+right<view.innerWidth&&top+bottom<view.innerHeight)edges={left:left+'px',top:top+'px',right:right+'px',bottom:bottom+'px'};
 }
 if(edges)Object.assign(dialog.style,edges);else if(dialog.style?.right)Object.assign(dialog.style,{left:'',top:'',right:'',bottom:''});
 return edges!==null;
}
// A classic push button of a port panel: at least 75 by 23 pixels.
export function classicPushButton(doc,text){const b=doc.createElement('button');b.type='button';b.className='nd-push';b.textContent=text;Object.assign(b.style,{height:'23px',minWidth:'75px',padding:'0 8px'});return b;}

// Match the original dialog's command order. Only settings with a rollback
// have OK and Cancel. Keep any panel-specific actions at the other end.
export function classicOptionsFooter(doc,t,{keep,cancel=null,cancelLabel,closeLabel,help=null,page,hint,row=doc.createElement('div')}){
 row.dataset.windowFooter='true';
 Object.assign(row.style,{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'flex-end',gap:'6px',marginTop:'10px'});
 const add=(label,action)=>{
  const button=classicPushButton(doc,label);
  button.addEventListener('click',action);row.appendChild(button);return button;
 };
 const leading=row.children.length;
 const primary=add(cancel?t('messageBox.ok'):closeLabel??t('dialog.close'),keep);
 if(leading)primary.style.marginLeft='auto';
 if(cancel)add(cancelLabel,cancel);
 if(help)add(t('dialog.help'),help).dataset.windowHelp=page;
 else if(hint){
  // Some settings are available before the game's Help viewer loads.
  const note=doc.createElement('div');note.hidden=true;note.textContent=t(hint);note.style.flexBasis='100%';
  const toggle=add(t('dialog.help'),()=>{note.hidden=!note.hidden;toggle.setAttribute('aria-expanded',String(!note.hidden));});
  toggle.setAttribute('aria-expanded','false');row.appendChild(note);
 }
 return row;
}

// The mark of a line that only this port has, beside original ones (the catalog's dialog.reframed, "(Reframed)"):
// smaller grey text, neither a button nor focusable, no taller than the line. node(tag, text) is the panel's element
// maker, id the mark's own id; the line's control names it in aria-describedby, so assistive technology reads it as
// the line's description and the line keeps its name.
export function classicReframedMark(node,text,id){const mark=node('span',text);mark.id=id;mark.dataset.reframed='true';Object.assign(mark.style,{flex:'none',color:'#808080',fontSize:'10px',lineHeight:'inherit',whiteSpace:'nowrap',marginLeft:'auto'});return mark;}
// Breed and Behavior Options use a tablist of push buttons above their tab panels.
// The arrow keys, Home and End move between the tabs. node(tag, text) creates elements.
// name prefixes the ids and data attributes (breed-tab-<key>, breed-panel-<key>,
// data-breed-tab and data-breed-panel). text(key) supplies the tab's caption.
// Nothing is selected until select(key) is called.
export function classicTabs(node,parent,{name,label,keys,text}){
 const tabs=node('div'),panels={},buttons={};tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',label);Object.assign(tabs.style,{display:'flex',gap:'3px',margin:'8px 0'});parent.appendChild(tabs);
 const select=key=>{for(const each of Object.keys(panels)){const active=each===key;panels[each].hidden=!active;panels[each].style.display=active?'block':'none';buttons[each].setAttribute('aria-selected',String(active));buttons[each].tabIndex=active?0:-1;buttons[each].style.fontWeight=active?'bold':'normal';}};
 for(const key of keys){
  const tab=node('button',text(key)),panel=node('div');tab.type='button';tab.className='nd-push';tab.id=name+'-tab-'+key;tab.dataset[name+'Tab']=key;tab.setAttribute('role','tab');tab.setAttribute('aria-controls',name+'-panel-'+key);Object.assign(tab.style,{minWidth:'75px',height:'23px'});
  panel.id=name+'-panel-'+key;panel.dataset[name+'Panel']=key;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',tab.id);tabs.appendChild(tab);parent.appendChild(panel);panels[key]=panel;buttons[key]=tab;
  tab.addEventListener('click',()=>select(key));tab.addEventListener('keydown',event=>{const all=Object.keys(panels),index=all.indexOf(key),next=event.key==='ArrowRight'?all[(index+1)%all.length]:event.key==='ArrowLeft'?all[(index+all.length-1)%all.length]:event.key==='Home'?all[0]:event.key==='End'?all.at(-1):null;if(next){event.preventDefault();select(next);buttons[next].focus();}});
 }
 return{tabs,panels,buttons,select};
}
// The text Windows draws for a Button or a Static without SS_NOPREFIX: "&x"
// marks a mnemonic (its underline is hidden until the keyboard is used) and
// "&&" draws "&".
export const classicLabel=text=>text.replace(/&(&?)/g,'$1');
