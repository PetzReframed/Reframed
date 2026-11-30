import {createBrowserI18n} from './browser-i18n.js';
// A refusal said in the catalog's words (port addition), for a check whose sentence a window shows the player: the
// checks of a backup archive (backup.check.*, restore.check.*), the stores' sentences (store.*: those behind a backup
// and the picture and photo stores' own) and the checks of a pet file (petFile.*). A BrowserRefusal names its sentence
// by its catalog key (web/content/ui-en.json), and its values fill the sentence's placeholders. A value that is itself
// an error is said as its message, a refusal in the same words. Its message is the English catalog's sentence and its
// name stays Error, so that a log, a crash report and a test read the same in every language. The window that shows it
// says it in the page's words (browserRefusalText); any other error is shown as its message. Its stack begins where the
// check refused, as an Error made there would, where the engine can say so: a recovered error's kind and a crash report
// name that place (browser-recovered-errors.js), not this constructor.
const english=createBrowserI18n();
const filled=(values,t)=>Object.fromEntries(Object.entries(values).map(([name,value])=>[name,value instanceof BrowserRefusal?t(value.key,filled(value.values,t)):value instanceof Error?value.message:value]));
export class BrowserRefusal extends Error{
 constructor(key,values={}){super(english.t(key,filled(values,english.t)));this.key=key;this.values=values;Error.captureStackTrace?.(this,BrowserRefusal);}
}
// t: the page catalog's lookup (browser-i18n.js t).
export const browserRefusalText=(cause,t)=>cause instanceof BrowserRefusal?t(cause.key,filled(cause.values,t)):String(cause?.message??cause);
