// The native resolver reserves 260 bytes for an absolute ANSI path and its NUL.
const ROOT='C:\\Petz\\Adopted Petz\\',EXTENSION='.pet';
export const NATIVE_ADOPTED_PET_FILENAME_MAX=260-ROOT.length-1;
export const NATIVE_ADOPTED_PET_NAME_MAX=NATIVE_ADOPTED_PET_FILENAME_MAX-EXTENSION.length;
// Earlier browser stores accepted 240-byte leaves. The virtual loader can
// reopen those existing saves without relaxing the original limit for new names.
export const LEGACY_PET_STORAGE_FILENAME_MAX=240;
export const BROWSER_PET_REOPEN_PATH_BYTES=ROOT.length+LEGACY_PET_STORAGE_FILENAME_MAX+1;
