import { validateSave } from '../simulation/saveGame.js';

export function createSaveControls({ getSave, saveGame, resetGame, importGame }) {
    const status = document.getElementById('save-status');
    const exportButton = document.getElementById('save-export');
    const importButton = document.getElementById('save-import');
    const input = document.getElementById('save-file');
    const resetButton = document.getElementById('save-reset');
    let destroyed = false;
    const message = text => { status.textContent = text; };

    const download = () => {
        saveGame();
        const file = new Blob([JSON.stringify(getSave(), null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'idle-empire-save.json';
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        message('Save file downloaded.');
    };
    const chooseFile = () => input.click();
    const upload = async () => {
        const file = input.files?.[0];
        if (!file) return;
        try {
            if (file.size > 5_000_000) throw new Error('This file is too large for a game save.');
            const data = validateSave(JSON.parse(await file.text()));
            if (destroyed) return;
            if (window.confirm('Replace your current shop with this save?')) importGame(data);
        } catch {
            if (!destroyed) message('Could not import this save. Your current progress is safe.');
        } finally { input.value = ''; }
    };
    const reset = () => {
        if (window.confirm('Reset your save? All money, upgrades, and built stalls will be cleared.')) resetGame();
    };
    exportButton.addEventListener('click', download);
    importButton.addEventListener('click', chooseFile);
    input.addEventListener('change', upload);
    resetButton.addEventListener('click', reset);
    return {
        message,
        destroy() {
            destroyed = true;
            exportButton.removeEventListener('click', download);
            importButton.removeEventListener('click', chooseFile);
            input.removeEventListener('change', upload);
            resetButton.removeEventListener('click', reset);
        }
    };
}
