const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Keep readable waypoints, but soften their corners with small quadratic curves.
export function setWalkingRoute(person, points, cornerRadius = 3) {
    person.route = points;
    person.pathIndex = 0;
    const nodes = [{ x: person.x, y: person.y }];
    for (const point of points) {
        if (distance(nodes.at(-1), point) > 0.001) nodes.push(point);
    }
    person.path = [];
    for (let index = 1; index < nodes.length - 1; index++) {
        const previous = nodes[index - 1];
        const corner = nodes[index];
        const next = nodes[index + 1];
        const beforeLength = distance(previous, corner);
        const afterLength = distance(corner, next);
        const cross = (corner.x - previous.x) * (next.y - corner.y)
            - (corner.y - previous.y) * (next.x - corner.x);
        if (Math.abs(cross) < 0.001) {
            person.path.push(corner);
            continue;
        }
        const radius = Math.min(cornerRadius, beforeLength / 3, afterLength / 3);
        const before = { x: corner.x + (previous.x - corner.x) * radius / beforeLength,
            y: corner.y + (previous.y - corner.y) * radius / beforeLength };
        const after = { x: corner.x + (next.x - corner.x) * radius / afterLength,
            y: corner.y + (next.y - corner.y) * radius / afterLength };
        person.path.push(before);
        for (let sample = 1; sample <= 4; sample++) {
            const t = sample / 4;
            person.path.push({
                x: (1 - t) ** 2 * before.x + 2 * (1 - t) * t * corner.x + t ** 2 * after.x,
                y: (1 - t) ** 2 * before.y + 2 * (1 - t) * t * corner.y + t ** 2 * after.y
            });
        }
    }
    if (nodes.length > 1) person.path.push(nodes.at(-1));
}

export function movePerson(person, target, seconds, brake = true) {
    const remaining = distance(person, target);
    person.lastMoveTime = 0;
    if (remaining < 0.001) {
        if (brake) person.currentSpeed = 0;
        return true;
    }
    const acceleration = 280;
    const desiredSpeed = brake ? Math.min(person.speed, Math.sqrt(2 * acceleration * remaining)) : person.speed;
    const oldSpeed = person.currentSpeed ?? 0;
    person.currentSpeed = oldSpeed < desiredSpeed
        ? Math.min(desiredSpeed, oldSpeed + acceleration * seconds)
        : Math.max(desiredSpeed, oldSpeed - acceleration * seconds);
    const step = Math.min(remaining, person.currentSpeed * seconds);
    const directionX = (target.x - person.x) / remaining;
    const directionY = (target.y - person.y) / remaining;
    const turn = 1 - Math.exp(-12 * seconds);
    person.headingX += (directionX - person.headingX) * turn;
    person.headingY += (directionY - person.headingY) * turn;
    person.x += directionX * step;
    person.y += directionY * step;
    person.walking = step > 0;
    person.lastMoveTime = person.currentSpeed ? step / person.currentSpeed : seconds;
    person.walkTime += person.lastMoveTime;
    if (step >= remaining && brake) person.currentSpeed = 0;
    return step >= remaining;
}

export function followWalkingRoute(person, seconds) {
    while (person.pathIndex < person.path.length) {
        const last = person.pathIndex === person.path.length - 1;
        if (!movePerson(person, person.path[person.pathIndex], seconds, last)) return false;
        person.pathIndex++;
        seconds -= person.lastMoveTime;
        if (seconds <= 0) break;
    }
    return person.pathIndex === person.path.length;
}
