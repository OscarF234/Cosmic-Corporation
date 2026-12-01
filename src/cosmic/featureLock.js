export function createFeatureLock(requirement) {
    const panel = document.createElement('section');
    panel.className = 'feature-lock';
    const heading = document.createElement('h3');
    heading.textContent = 'LOCKED';
    const detail = document.createElement('p');
    detail.className = 'feature-lock-requirement';
    detail.textContent = requirement;
    panel.append(heading, detail);
    return panel;
}
