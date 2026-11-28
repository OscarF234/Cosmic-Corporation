import { departmentById } from './data.js';
import { productArt, styleReferenceProducts } from './productArt.js';

const element = (tag, className, text = '') => {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
};

// Read-only art review. It has no simulation, upgrades, ownership or save access.
export function createArtPreview(parent) {
    parent.append(element('p', 'panel-note',
        'Six-item semi-flat reference set. This artwork preview does not unlock products or change progress. Includes a late-game sample.'));
    const preview = element('section', 'art-style-preview');
    preview.dataset.background = 'dark';
    const tools = element('div', 'art-preview-tools');
    tools.append(element('strong', '', 'Compare on'));
    for (const [value, label] of [['dark', 'Navy'], ['light', 'Light'], ['checker', 'Transparency']]) {
        const button = element('button', '', label);
        button.type = 'button';
        button.dataset.background = value;
        button.setAttribute('aria-pressed', String(value === 'dark'));
        button.addEventListener('click', () => {
            preview.dataset.background = value;
            for (const choice of tools.querySelectorAll('button')) {
                choice.setAttribute('aria-pressed', String(choice === button));
            }
        });
        tools.append(button);
    }
    preview.append(tools);
    for (const size of [160, 64]) {
        preview.append(element('h3', 'art-preview-scale',
            size === 160 ? '160 × 160 / Management-panel scale' : '64 × 64 / Collection scale'));
        const row = element('div', 'art-preview-row');
        for (const sample of styleReferenceProducts) {
            const department = departmentById[sample.department];
            const product = department.catalog.find(item => item.id === sample.id);
            const card = element('figure', 'art-preview-item');
            const backdrop = element('div', 'art-preview-backdrop');
            backdrop.style.height = `${size}px`;
            const image = element('img', '');
            image.src = productArt(product);
            image.alt = product.name;
            image.width = size;
            image.height = size;
            backdrop.append(image);
            const caption = element('figcaption', '');
            caption.append(element('strong', '', product.name), element('small', '', department.name));
            card.append(backdrop, caption);
            row.append(card);
        }
        preview.append(row);
    }
    preview.append(element('p', 'panel-note',
        'One lighting direction, dark navy contours, broad cel-shaded regions and restrained highlights. All files are transparent 512 × 512 PNGs; backdrops are UI only.'));
    parent.append(preview);
}
