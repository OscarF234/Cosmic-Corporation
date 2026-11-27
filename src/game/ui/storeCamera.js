// Fit the whole business below the fixed HUD. Inputs use canvas/world pixels;
// displayScale converts the HUD's CSS spacing for the high-resolution canvas.
export function fitStoreCamera(view, width, height, displayScale = 1) {
    const top = 68 / displayScale;
    const bottom = 16 / displayScale;
    const side = 16 / displayScale;
    const zoom = Math.min(Math.max(1, width - side * 2) / view.width,
        Math.max(1, height - top - bottom) / view.height);
    return {
        zoom,
        center: {
            x: view.x + view.width / 2,
            y: view.y + view.height / 2 - (top - bottom) / (2 * zoom)
        }
    };
}
