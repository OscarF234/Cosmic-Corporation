const cached = new Map;

// One canvas-native illustration system for every planet. Product illustrations
// are separate generated PNG assets; these geometric worlds share lighting/scale.
export function drawPlanet(ctx, planet, size = 512) {
    ctx.save();
    ctx.scale(size / 512, size / 512);
    const [light, dark, rim] = planet.palette;
    const halo = ctx.createRadialGradient(256, 256, 165, 256, 256, 223);
    halo.addColorStop(0, `${rim}35`);
    halo.addColorStop(.65, `${rim}17`);
    halo.addColorStop(1, `${rim}00`);
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 512, 512);
    if (planet.kind === "ice") {
        ctx.strokeStyle = `${rim}77`;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.ellipse(256, 262, 228, 58, -.34, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 181, 0, Math.PI * 2);
    ctx.clip();
    const surface = ctx.createLinearGradient(110, 100, 405, 420);
    surface.addColorStop(0, light);
    surface.addColorStop(.5, light);
    surface.addColorStop(1, dark);
    ctx.fillStyle = surface;
    ctx.fillRect(65, 65, 382, 382);
    if (planet.kind === "earth") {
        ctx.fillStyle = "#80c38f";
        for (const points of [ [ [ 110, 167 ], [ 152, 115 ], [ 214, 130 ], [ 230, 169 ], [ 201, 192 ], [ 190, 229 ], [ 153, 214 ], [ 136, 187 ] ], [ [ 190, 247 ], [ 228, 258 ], [ 246, 294 ], [ 226, 327 ], [ 218, 370 ], [ 195, 351 ], [ 180, 307 ] ], [ [ 286, 154 ], [ 333, 127 ], [ 371, 158 ], [ 352, 190 ], [ 318, 195 ], [ 299, 222 ], [ 276, 198 ] ], [ [ 288, 218 ], [ 337, 221 ], [ 355, 254 ], [ 331, 306 ], [ 306, 308 ], [ 282, 266 ] ], [ [ 365, 318 ], [ 403, 323 ], [ 418, 350 ], [ 384, 362 ], [ 364, 342 ] ] ]) {
            ctx.beginPath();
            points.forEach((([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.closePath();
            ctx.fill();
        }
    } else if (planet.kind === "garden") {
        ctx.fillStyle = `${rim}65`;
        for (const [x, y, w, h] of [ [ 139, 186, 90, 30 ], [ 294, 138, 100, 32 ], [ 329, 280, 72, 47 ], [ 166, 329, 80, 26 ] ]) {
            ctx.beginPath();
            ctx.ellipse(x, y, w, h, -.22, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = "#245c6050";
        ctx.beginPath();
        ctx.ellipse(225, 270, 110, 28, -.3, 0, Math.PI * 2);
        ctx.fill();
    } else if (planet.kind === "desert") {
        ctx.fillStyle = "#713e4a38";
        for (const [x, y, r] of [ [ 147, 186, 39 ], [ 304, 292, 48 ], [ 345, 159, 24 ], [ 176, 346, 20 ] ]) {
            ctx.beginPath();
            ctx.ellipse(x, y, r, r * .55, -.25, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#ffd9ae32";
            ctx.lineWidth = 5;
            ctx.stroke();
        }
        ctx.fillStyle = "#fac39b30";
        ctx.beginPath();
        ctx.ellipse(236, 216, 145, 25, .3, 0, Math.PI * 2);
        ctx.fill();
    } else {
        ctx.strokeStyle = "#e8f5ff65";
        ctx.lineWidth = 8;
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.moveTo(120, 170 + i * 73);
            ctx.bezierCurveTo(180, 130 + i * 67, 290, 270 + i * 38, 420, 150 + i * 80);
            ctx.stroke();
        }
    }
    // Soft cloud ribbons with a common top-left key light and shaded terminator.
        ctx.strokeStyle = "#eefbff40";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(150, 146);
    ctx.bezierCurveTo(193, 122, 223, 143, 249, 143);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(286, 346);
    ctx.bezierCurveTo(331, 331, 365, 344, 387, 328);
    ctx.stroke();
    const shade = ctx.createRadialGradient(165, 155, 10, 273, 265, 234);
    shade.addColorStop(0, "#ffffff25");
    shade.addColorStop(.5, "#13234400");
    shade.addColorStop(1, "#071329b8");
    ctx.fillStyle = shade;
    ctx.fillRect(65, 65, 382, 382);
    ctx.restore();
    ctx.strokeStyle = "#11283c";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(256, 256, 181, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `${rim}a0`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(256, 256, 182, Math.PI * .95, Math.PI * 1.7);
    ctx.stroke();
    if (planet.kind === "earth") {
        ctx.save();
        ctx.translate(387, 346);
        ctx.rotate(-.3);
        ctx.fillStyle = "#142f44";
        ctx.fillRect(-42, -16, 85, 32);
        ctx.fillStyle = "#c5dadc";
        ctx.fillRect(-34, -10, 67, 20);
        ctx.fillStyle = "#72ddd2";
        ctx.fillRect(-23, -6, 34, 6);
        ctx.fillStyle = "#f0c676";
        ctx.fillRect(17, -7, 8, 14);
        ctx.restore();
    }
    ctx.restore();
}

export function planetPortrait(planet) {
    if (!cached.has(planet.id)) {
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 256;
        drawPlanet(canvas.getContext("2d"), planet, 256);
        cached.set(planet.id, canvas.toDataURL());
    }
    return cached.get(planet.id);
}

export function createPlanetTextures(scene, planets) {
    for (const planet of planets) {
        const texture = scene.textures.createCanvas(`planet-${planet.id}`, 512, 512);
        drawPlanet(texture.context, planet);
        texture.refresh();
    }
    const ship = scene.textures.createCanvas("cargo-ship", 80, 44), c = ship.context;
    c.fillStyle = "#10243c";
    c.beginPath();
    c.moveTo(70, 22);
    c.lineTo(39, 5);
    c.lineTo(12, 10);
    c.lineTo(18, 22);
    c.lineTo(12, 34);
    c.lineTo(39, 39);
    c.closePath();
    c.fill();
    c.fillStyle = "#c1dbe0";
    c.beginPath();
    c.moveTo(65, 22);
    c.lineTo(37, 10);
    c.lineTo(23, 14);
    c.lineTo(26, 22);
    c.lineTo(23, 30);
    c.lineTo(37, 34);
    c.closePath();
    c.fill();
    c.fillStyle = "#56d9d4";
    c.fillRect(38, 18, 15, 7);
    c.fillStyle = "#e9c17a";
    c.fillRect(25, 15, 8, 15);
    ship.refresh();
}
