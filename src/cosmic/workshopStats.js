// Presentation only: callers supply the live simulation values.
export function createWorkshopStats(entries) {
    const element = document.createElement('div');
    element.className = 'workshop-stats';
    const values = entries.map(([label, read]) => {
        const card = document.createElement('div');
        card.className = 'workshop-stat';
        const name = document.createElement('span');
        name.textContent = label;
        const value = document.createElement('strong');
        card.append(name, value);
        element.append(card);
        return {value, read};
    });
    const refresh = () => values.forEach(({value, read}) => { value.textContent = read(); });
    refresh();
    return {element, refresh};
}
