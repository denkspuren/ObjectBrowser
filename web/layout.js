'use strict';

// Layout in Graphviz points. The y axis increases towards north.
// First honour explicit constraints, then keep automatic objects close to their
// actual neighbours. The renderer is responsible for routing the final edges.
const NODE_GAP = 28;
const toRadians = degrees => degrees * Math.PI / 180;

function layout(model, measured, direction = 'TB') {
    const positions = new Map();
    const nodes = new Map(model.nodes.map(node => [node.id, node]));
    const ordered = [...model.nodes].sort((a, b) =>
        Number(!!a.variable) - Number(!!b.variable) ||
        a.id.localeCompare(b.id, 'en', {numeric: true}));
    const visibleEdges = model.edges.filter(edge => nodes.has(edge.from) && nodes.has(edge.to));
    const neighbours = new Map(ordered.map(node => [node.id, new Set()]));
    for (const edge of visibleEdges) {
        if (edge.from === edge.to) continue;
        neighbours.get(edge.from).add(edge.to);
        neighbours.get(edge.to).add(edge.from);
    }

    function dimensions(id) {
        const size = measured['o' + id];
        return {w: Math.max(20, size?.w || 90), h: Math.max(20, size?.h || 50)};
    }

    function automatic(id) {
        return measured['o' + id] || {x: 0, y: 0};
    }

    function rectangle(id, x, y) {
        return {id, x, y, ...dimensions(id)};
    }

    function overlaps(a, b) {
        return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + NODE_GAP - 0.01 &&
            Math.abs(a.y - b.y) < (a.h + b.h) / 2 + NODE_GAP - 0.01;
    }

    function free(boxes) {
        const occupied = [...positions.values()];
        return boxes.every((box, i) =>
            occupied.every(other => !overlaps(box, other)) &&
            boxes.slice(0, i).every(other => !overlaps(box, other)));
    }

    function commit(boxes) {
        for (const box of boxes) positions.set(box.id, box);
    }

    // Minimum centre-to-centre distance along a ray for two rectangles.
    function minimumDistance(id, anchor, dx, dy, gap = 1) {
        const size = dimensions(id);
        const margin = NODE_GAP * Math.max(1, gap);
        const x = Math.abs(dx) < 1e-8 ? Infinity : ((size.w + anchor.w) / 2 + margin) / Math.abs(dx);
        const y = Math.abs(dy) < 1e-8 ? Infinity : ((size.h + anchor.h) / 2 + margin) / Math.abs(dy);
        return Math.min(x, y);
    }

    function alongRay(id, anchor, theta, gap = 1) {
        const dx = Math.cos(theta), dy = Math.sin(theta);
        const start = minimumDistance(id, anchor, dx, dy, gap);
        // Bounded search. If there is no solution on this ray, the caller
        // reports the constraint and uses the automatic fallback.
        for (let i = 0; i < 400; i++) {
            const distance = start + i * 14;
            const box = rectangle(id, anchor.x + dx * distance, anchor.y + dy * distance);
            if (free([box])) return box;
        }
        return null;
    }

    // Preserve dot's relative coordinates for multiple independent roots.
    const centers = ordered.filter(node => /^center(?:\s|$)/.test(model.constraints.get(node.id)?.command || ''));
    const baseId = centers[0]?.id || ordered.find(node => !model.constraints.get(node.id)?.anchor)?.id;
    const base = automatic(baseId);
    const translated = id => ({x: automatic(id).x - base.x, y: automatic(id).y - base.y});

    function freeNear(id, x, y) {
        const initial = rectangle(id, x, y);
        if (free([initial])) return initial;
        for (let radius = 30; radius <= 12000; radius += 30) {
            for (let k = 0; k < 16; k++) {
                const theta = k * Math.PI / 8;
                const box = rectangle(id, x + radius * Math.cos(theta), y + radius * Math.sin(theta));
                if (free([box])) return box;
            }
        }
        // A position beyond the entire existing drawing is always free.
        const right = Math.max(0, ...[...positions.values()].map(box => box.x + box.w / 2));
        return rectangle(id, right + dimensions(id).w / 2 + NODE_GAP, y);
    }

    for (const node of centers) {
        const p = translated(node.id);
        commit([freeNear(node.id, p.x, p.y)]);
    }
    const anchorIds = new Set([...model.constraints.values()].map(rule => rule.anchor).filter(Boolean));
    for (const id of anchorIds) {
        if (nodes.has(id) && !positions.has(id) && !model.constraints.get(id)?.anchor) {
            const p = translated(id);
            commit([freeNear(id, p.x, p.y)]);
        }
    }

    // A group has a single anchor and its own independent sequence direction.
    function placeGroup(items, anchor, bridges) {
        items.sort((a, b) => Number(a.attributes.groupIndex) - Number(b.attributes.groupIndex));
        const attributes = items[0].attributes;
        const theta = items[0].theta;
        const dx = Math.cos(theta), dy = Math.sin(theta);
        const orientation = angle(attributes.direction || 'E');
        const ux = Math.cos(toRadians(Number.isFinite(orientation) ? orientation : 0));
        const uy = Math.sin(toRadians(Number.isFinite(orientation) ? orientation : 0));
        const sizes = items.map(item => dimensions(item.node.id));
        const lengths = sizes.map(size => Math.abs(ux) * size.w + Math.abs(uy) * size.h);
        const total = lengths.reduce((sum, length) => sum + length, 0) + NODE_GAP * (lengths.length - 1);
        let offset = -total / 2;
        const offsets = lengths.map(length => {
            const center = offset + length / 2;
            offset += length + NODE_GAP;
            return center;
        });
        // Entire group must lie on the requested side of the anchor.
        const extent = Math.max(...sizes.map((size, i) =>
            -offsets[i] * (ux * dx + uy * dy) + (Math.abs(dx) * size.w + Math.abs(dy) * size.h) / 2));
        let start = (Math.abs(dx) * anchor.w + Math.abs(dy) * anchor.h) / 2 + extent + NODE_GAP * items[0].gap;
        for (const bridge of bridges) {
            // Make room for the actual array between parent and its children.
            const front = (bridge.x - anchor.x) * dx + (bridge.y - anchor.y) * dy +
                (Math.abs(dx) * bridge.w + Math.abs(dy) * bridge.h) / 2;
            start = Math.max(start, front + extent + NODE_GAP * items[0].gap);
        }
        for (let i = 0; i < 400; i++) {
            const distance = start + i * 14;
            const boxes = items.map(({node}, j) => rectangle(node.id,
                anchor.x + dx * distance + ux * offsets[j],
                anchor.y + dy * distance + uy * offsets[j]));
            if (free(boxes)) {
                commit(boxes);
                return true;
            }
        }
        return false;
    }

    // A full ring of rays is often intentional. Small or one-sided groups
    // should not be pushed to a huge common radius by one large neighbour.
    function placeRays(items, anchor) {
        const angles = items.map(item => ((item.theta * 180 / Math.PI) % 360 + 360) % 360).sort((a, b) => a - b);
        const angularGaps = angles.map((value, i) => (angles[(i + 1) % angles.length] - value + 360) % 360);
        const ring = items.length >= 4 && Math.min(...angularGaps) > 0.01 && Math.max(...angularGaps) <= 180;
        if (ring) {
            const start = Math.max(...items.map(item => minimumDistance(item.node.id, anchor,
                Math.cos(item.theta), Math.sin(item.theta), item.gap) / item.gap));
            for (let i = 0; i < 400; i++) {
                const radius = start + i * 12;
                const boxes = items.map(item => rectangle(item.node.id,
                    anchor.x + radius * item.gap * Math.cos(item.theta),
                    anchor.y + radius * item.gap * Math.sin(item.theta)));
                if (free(boxes)) {
                    commit(boxes);
                    return true;
                }
            }
        }
        let changed = false;
        for (const item of items) {
            const box = alongRay(item.node.id, anchor, item.theta, item.gap);
            if (box) {
                commit([box]);
                changed = true;
            }
        }
        return changed;
    }

    // If a real array connects a parent to annotated children, reserve its
    // space before placing those children. Otherwise the array is forced
    // outside the completed tree or ring, creating many long crossing edges.
    function reserveBridgeArrays(items, anchor) {
        const targets = new Set(items.map(item => item.node.id));
        const bridges = [];
        for (const edge of visibleEdges) {
            if (edge.from !== anchor.id || !nodes.get(edge.to)?.array || targets.has(edge.to)) continue;
            const childEdges = visibleEdges.filter(candidate => candidate.from === edge.to && targets.has(candidate.to));
            if (!childEdges.length) continue;
            if (positions.has(edge.to)) {
                bridges.push(positions.get(edge.to));
                continue;
            }
            // An explicit placement of the array itself always takes priority.
            if (model.constraints.has(edge.to)) continue;
            const relevant = items.filter(item => childEdges.some(child => child.to === item.node.id));
            const x = relevant.reduce((sum, item) => sum + Math.cos(item.theta), 0);
            const y = relevant.reduce((sum, item) => sum + Math.sin(item.theta), 0);
            const fallback = toRadians({TB: -90, BT: 90, LR: 0, RL: 180}[direction] ?? -90);
            const theta = Math.hypot(x, y) < 0.1 ? fallback : Math.atan2(y, x);
            const box = alongRay(edge.to, anchor, theta);
            if (box) {
                commit([box]);
                bridges.push(box);
            }
        }
        return bridges;
    }

    // Resolve constraints in dependency order, preserving object identity.
    for (let pass = 0; pass < ordered.length; pass++) {
        const batches = new Map();
        for (const node of ordered) {
            if (positions.has(node.id)) continue;
            const rule = model.constraints.get(node.id);
            if (!rule?.anchor || !positions.has(rule.anchor)) continue;
            const degrees = angle(rule.command.split(/\s+/)[0]);
            if (!Number.isFinite(degrees)) continue;
            const attributes = attrs(rule.command);
            const key = rule.anchor + (attributes.group ? ':group:' + attributes.group : ':rays');
            if (!batches.has(key)) batches.set(key, []);
            batches.get(key).push({node, rule, attributes, theta: toRadians(degrees),
                gap: Math.min(20, Math.max(1, Number(attributes.gap) || 1))});
        }
        let changed = false;
        for (const items of batches.values()) {
            const anchor = positions.get(items[0].rule.anchor);
            const bridges = reserveBridgeArrays(items, anchor);
            const placed = items[0].attributes.group ? placeGroup(items, anchor, bridges) : placeRays(items, anchor);
            changed = placed || changed;
        }
        if (!changed) break;
    }

    // Geometric quality heuristics for the unannotated part of the graph.
    // These are only scores: Graphviz computes the real spline routes later.
    function crosses(a, b, c, d) {
        const side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
        return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
    }

    function hitsBox(a, b, box) {
        // Slab intersection with the interior of a rectangle.
        let low = 0, high = 1;
        for (const [axis, size] of [['x', 'w'], ['y', 'h']]) {
            const delta = b[axis] - a[axis];
            const min = box[axis] - box[size] / 2 - 5, max = box[axis] + box[size] / 2 + 5;
            if (Math.abs(delta) < 1e-8) {
                if (a[axis] < min || a[axis] > max) return false;
            } else {
                const t1 = (min - a[axis]) / delta, t2 = (max - a[axis]) / delta;
                low = Math.max(low, Math.min(t1, t2));
                high = Math.min(high, Math.max(t1, t2));
                if (low >= high) return false;
            }
        }
        return true;
    }

    function autoPlace(node, attached) {
        if (!attached.length) {
            const p = translated(node.id);
            return freeNear(node.id, p.x, p.y);
        }
        const primary = attached[0];
        const baseline = automatic(node.id), primaryBaseline = automatic(primary.id);
        const desired = {x: primary.x + baseline.x - primaryBaseline.x,
            y: primary.y + baseline.y - primaryBaseline.y};
        let preferredAngle = Math.atan2(desired.y - primary.y, desired.x - primary.x);
        if (node.variable) {
            preferredAngle = toRadians({TB: 90, BT: -90, LR: 180, RL: 0}[direction] ?? 90);
        } else if (node.array && neighbours.get(node.id).size === 1) {
            // A leaf array (including an empty array) belongs beside its owner,
            // not in a distant dot rank. With a radial owner, use the outer side.
            const ownerRule = model.constraints.get(primary.id);
            if (ownerRule?.anchor && positions.has(ownerRule.anchor)) {
                const parent = positions.get(ownerRule.anchor);
                preferredAngle = Math.atan2(primary.y - parent.y, primary.x - parent.x);
            }
        }
        const placed = [...positions.values()];
        const existingEdges = visibleEdges.filter(edge => positions.has(edge.from) && positions.has(edge.to));
        const relevant = attached.slice(0, 12);
        const candidates = [];
        function offer(x, y) {
            const candidate = rectangle(node.id, x, y);
            if (free([candidate])) candidates.push(candidate);
        }
        offer(desired.x, desired.y);
        const centroid = attached.reduce((p, b) => ({x: p.x + b.x / attached.length, y: p.y + b.y / attached.length}), {x: 0, y: 0});
        offer(centroid.x, centroid.y);
        for (const neighbor of relevant.slice(0, 4)) {
            for (let k = 0; k < 16; k++) {
                const theta = preferredAngle + k * Math.PI / 8;
                const dx = Math.cos(theta), dy = Math.sin(theta);
                const distance = minimumDistance(node.id, neighbor, dx, dy);
                for (const extra of [0, 30, 75, 140]) {
                    offer(neighbor.x + dx * (distance + extra), neighbor.y + dy * (distance + extra));
                }
            }
        }
        if (!candidates.length) return freeNear(node.id, desired.x, desired.y);
        function score(candidate) {
            let cost = 0.08 * Math.hypot(candidate.x - desired.x, candidate.y - desired.y);
            const theta = Math.atan2(candidate.y - primary.y, candidate.x - primary.x);
            cost += (node.variable || node.array ? 45 : 24) * (1 - Math.cos(theta - preferredAngle));
            for (const neighbor of relevant) {
                cost += Math.hypot(candidate.x - neighbor.x, candidate.y - neighbor.y) / relevant.length;
                for (const other of placed) {
                    if (other.id !== neighbor.id && hitsBox(candidate, neighbor, other)) cost += 300;
                }
                for (const edge of existingEdges) {
                    if (edge.from !== neighbor.id && edge.to !== neighbor.id &&
                        crosses(candidate, neighbor, positions.get(edge.from), positions.get(edge.to))) cost += 65;
                }
            }
            return cost;
        }
        // Cheap pre-ranking limits the more expensive obstacle checks on large graphs.
        candidates.sort((a, b) =>
            Math.hypot(a.x - centroid.x, a.y - centroid.y) - Math.hypot(b.x - centroid.x, b.y - centroid.y));
        let best = candidates[0], bestCost = Infinity;
        for (const candidate of candidates.slice(0, 80)) {
            const cost = score(candidate);
            if (cost < bestCost) {
                best = candidate;
                bestCost = cost;
            }
        }
        return best;
    }

    // Grow the remaining connected components around placed objects. A shared
    // array is positioned using all currently placed neighbours, not its ID.
    const pending = ordered.filter(node => !positions.has(node.id));
    while (pending.length) {
        pending.sort((a, b) => {
            const count = node => [...neighbours.get(node.id)].filter(id => positions.has(id)).length;
            return Number(!!a.variable) - Number(!!b.variable) || count(b) - count(a);
        });
        const node = pending.shift();
        if (model.constraints.get(node.id)?.anchor) {
            model.warnings.push('Unaufgelöste relative Platzierung: ' + node.title);
        }
        const attached = [...neighbours.get(node.id)].map(id => positions.get(id)).filter(Boolean);
        commit([autoPlace(node, attached)]);
    }
    return positions;
}
