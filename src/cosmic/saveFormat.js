// File envelope versions are independent of gameplay/balance versions. Never
// change the storage key when adding a migration: existing players must be found.
export const SAVE_FORMAT = Object.freeze({code:'COSMIC-CORPORATION', formatVersion:1, schemaVersion:1});

// Stable across JSON indentation and object-key ordering. This is an accidental
// damage check, not encryption or an anti-cheat signature.
const canonical = value => JSON.stringify(value, (_key, item) => {
    if (item && typeof item === 'object' && !Array.isArray(item))
        return Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]));
    return item;
});
export function saveFingerprint(value) {
    const text = canonical(value);
    let hash = 2166136261;
    for (let i=0; i<text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    return `fnv1a32:${(hash>>>0).toString(16).padStart(8,'0')}`;
}
const payload = save => {
    const {checksum, ...header} = save.header;
    return {...save, header};
};
export function sealCosmicSave(save) {
    if (!save.header) throw new Error('The save must be migrated before export.');
    const unsigned = payload(save);
    return {...unsigned, header:{...unsigned.header, checksum:saveFingerprint(unsigned)}};
}
export function readSaveEnvelope(input) {
    const header = input?.header;
    if (header !== undefined) {
        if (!header || header.code !== SAVE_FORMAT.code || !Number.isInteger(header.formatVersion)
            || !Number.isInteger(header.schemaVersion) || header.formatVersion<1 || header.schemaVersion<0)
            throw new Error('The save file header is invalid. The original file has not been changed.');
        if (header.formatVersion>SAVE_FORMAT.formatVersion || header.schemaVersion>SAVE_FORMAT.schemaVersion) {
            const error = new Error('This save needs a newer game version. Update the game to load it; your original save is preserved.');
            error.code = 'SAVE_NEWER_VERSION';
            throw error;
        }
        if (header.checksum !== undefined && header.checksum !== saveFingerprint(payload(input)))
            throw new Error('The save checksum does not match. This file may be damaged; its original data is preserved.');
    }
    return input;
}
export const sameSaveData = (a,b) => canonical(a) === canonical(b);
