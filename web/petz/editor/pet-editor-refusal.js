import { createBrowserI18n } from "../../shared/browser-i18n.js";

// Tools > Editor (port addition): a refusal of an edit, said in the catalog's words. The modules that check an edit
// (ball-editor.js, lnz-fields.js, lnz-text.js, visual-editor.js, pet-editor.js) throw a PetEditorRefusal: its code
// names its sentence, petEditor.refusal.<code>, and values fill the sentence's placeholders. Its message stays the
// English catalog's sentence, so that a log reads the same in every language; the window's two error lines show it in
// the page's words (petEditorErrorText). Any other error is shown as its message.
const english = createBrowserI18n();

export class PetEditorRefusal extends Error {
  constructor(code, values = {}) {
    super(english.t(`petEditor.refusal.${code}`, values));
    this.name = "PetEditorRefusal";
    this.code = code;
    this.values = values;
  }
}

// t: the page catalog's lookup (browser-i18n.js t).
export function petEditorErrorText(cause, t) {
  if (cause instanceof PetEditorRefusal) return t(`petEditor.refusal.${cause.code}`, cause.values);
  return cause instanceof Error ? cause.message : String(cause);
}
