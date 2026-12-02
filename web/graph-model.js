'use strict';

// Convert immutable JDI snapshots into the display model and DOT.
const q = value => JSON.stringify(String(value));
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

function classRules(source) {
    const rules = [];
    let pending = [];
    for (const line of source.split('\n')) {
        const match = line.match(/^\s*\/\/\s*@viz\s+(.+)$/);
        if (match) {
            const text = match[1].trim();
            if (/^(?:[A-Z][\w$]*(?:\.[\w$]+)?)\s+/.test(text)) {
                const [target, ...rest] = text.split(/\s+/);
                rules.push({target: 'type:' + target, command: rest.join(' ')});
            } else {
                pending.push(text);
            }
            continue;
        }
        const declaration = line.match(/\b(?:class|record|interface)\s+([\w$]+)/);
        if (declaration) {
            for (const command of pending) {
                rules.push({target: 'type:' + declaration[1], command});
            }
            pending = [];
        } else if (line.trim() && !line.trim().startsWith('//')) {
            pending = [];
        }
    }
    return rules;
}

const short = type => type.split(/[.$]/).pop();

function attrs(text) {
    const attributes = {};
    for (const match of text.matchAll(/([\w]+)=("(?:\\.|[^"\\])*"|[^\s]+)/g)) {
        attributes[match[1]] = match[2].replace(/^"|"$/g, '');
    }
    return attributes;
}

function angle(text) {
    const compass = {E: 0, NE: 45, N: 90, NW: 135, W: 180, SW: -135, S: -90, SE: -45};
    return compass[text] ?? (/^[-+]?\d+(?:\.\d+)?°?$/.test(text) ? parseFloat(text) : NaN);
}

function model(frame, source, implicit, changes = {created: [], removed: [], expiredRoots: []}) {
    const rules = [...classRules(source), ...frame.rules];
    const nodes = [], edges = [], warnings = [];
    const byId = new Map(frame.objects.map(object => [object.id, object]));
    const styles = new Map(), constraints = new Map();
    for (const object of frame.objects) {
        const style = {};
        for (const rule of rules) {
            if (rule.target !== 'type:' + short(object.type) && rule.target !== object.id) continue;
            Object.assign(style, attrs(rule.command));
            if (/^hide(?:\s|$)/.test(rule.command)) style.hide = true;
            if (/^show(?:\s|$)/.test(rule.command)) style.hide = false;
            if (/^center(?:\s|$)/.test(rule.command) || rule.anchor) {
                constraints.set(object.id, rule);
            }
        }
        styles.set(object.id, style);
    }
    for (const rule of rules) {
        if (rule.target === 'warning') warnings.push(rule.command);
    }

    // Only collapse an array if it has exactly one incoming reference.
    // Shared arrays and primitive arrays retain their own object identities.
    const incoming = new Map();
    function count(value) {
        if (value.ref) incoming.set(value.ref, (incoming.get(value.ref) || 0) + 1);
    }
    for (const object of frame.objects) {
        for (const field of object.fields) count(field.value);
    }
    for (const root of frame.roots) count(root.value);
    const collapsed = new Set();
    for (const object of frame.objects) {
        for (const field of object.fields) {
            const array = byId.get(field.value.ref);
            if (array?.array && incoming.get(array.id) === 1 &&
                !constraints.has(array.id) && !styles.get(array.id)?.hide &&
                (implicit || styles.get(object.id)?.arrays === 'implicit') &&
                array.fields.every(entry => entry.value.ref || entry.value.text === 'null')) {
                collapsed.add(array.id);
            }
        }
    }

    function addEdge(from, port, to, label, type, field) {
        if (!to || !byId.has(to) || styles.get(to)?.hide) return;
        const style = {};
        for (const rule of rules) {
            if (rule.target === 'type:' + type + '.' + field ||
                rule.target === 'edge:' + from + ':' + field) {
                Object.assign(style, attrs(rule.command));
            }
        }
        edges.push({
            from, port, to,
            label: style.label ?? label,
            explicitLabel: style.label !== undefined,
            color: style.color || '#64748b',
            line: ['dashed', 'dotted', 'solid'].includes(style.line) ? style.line : 'solid'
        });
    }

    for (const object of frame.objects) {
        const style = styles.get(object.id);
        if (style.hide || collapsed.has(object.id)) continue;
        const fields = object.fields.filter(entry => !style.fields || style.fields.split(',').includes(entry.name));
        const rows = [];
        for (const entry of fields) {
            if (collapsed.has(entry.value.ref)) {
                for (const child of byId.get(entry.value.ref).fields) {
                    const port = 'p' + rows.length;
                    const name = entry.name + child.name;
                    rows.push({name, value: child.value, port});
                    addEdge(object.id, port, child.value.ref, name, short(object.type), entry.name);
                }
            } else {
                const port = 'p' + rows.length;
                rows.push({...entry, port});
                addEdge(object.id, port, entry.value.ref, entry.name, short(object.type), entry.name);
            }
        }
        const title = short(object.type) + ' #' + object.id + (object.array ? ' (' + object.length + ')' : '');
        nodes.push({id: object.id, title, rows, array: object.array, style});
    }
    for (const [i, root] of frame.roots.entries()) {
        const id = 'v' + i;
        nodes.push({
            id, title: root.name, declaredType: root.declaredType,
            rows: [{name: '', value: root.value, port: 'p0'}],
            style: {color: '#4676b2'}, variable: true
        });
        addEdge(id, 'p0', root.value.ref, '', '', '');
    }
    for (const [i, root] of (changes.expiredRoots || []).entries()) {
        nodes.push({
            id: 'expired-variable:' + i,
            title: root.name,
            declaredType: root.declaredType,
            rows: [{name: '', value: {ref: null, text: 'Scope beendet'}, port: 'p0'}],
            style: {color: '#c2413b'},
            variable: true,
            expired: true
        });
    }
    for (const object of changes.removed) {
        nodes.push({
            id: 'removed:' + object.id,
            title: 'Nicht mehr erreichbar #' + object.id + '\n' + short(object.type),
            rows: [],
            style: {},
            removed: true
        });
    }
    const visible = new Set(nodes.map(node => node.id));
    for (const node of nodes) {
        for (const row of node.rows) {
            if (row.value.ref && !visible.has(row.value.ref)) {
                const ref = row.value.ref;
                const text = styles.get(ref)?.hide ? '(ausgeblendet #' + ref + ')' : '… #' + ref;
                row.value = {ref: null, text};
            }
        }
    }
    // Hidden and collapsed objects are not geometric constraints.
    for (const id of constraints.keys()) {
        if (!visible.has(id)) constraints.delete(id);
    }
    return {nodes, edges: edges.filter(edge => visible.has(edge.from) && visible.has(edge.to)), warnings, constraints};
}

function color(value, fallback) {
    return /^#[0-9a-f]{6}$/i.test(value || '') || /^[a-zA-Z]+$/.test(value || '') ? value : fallback;
}

function displayValue(value) {
    return value.ref ? (value.text ? '… #' + value.ref : '•') : (value.text ?? 'null');
}

function compactRow(node) {
    return node.style.label && node.rows.find(row => row.name === node.style.label);
}

function isCompact(node) {
    return !!compactRow(node) || ['ellipse', 'circle'].includes(node.style.shape);
}

function nodeDot(node, position) {
    const tint = color(node.style.color, node.array ? '#758397' : '#438266');
    const extra = position ? `,pos="${position.x},${position.y}!"` : '';
    const shape = node.style.shape;
    const id = q('o' + node.id);
    if (node.removed) {
        return `${id} [shape=box,style="dashed,filled",color="#c2413b",fontcolor="#9f2d27",` +
            `fillcolor="#fff1f2",label=${q(node.title)}${extra}];`;
    }
    if (node.variable) {
        // A variable is a named reference/value, not another heap object.
        const textColor = node.expired ? '#9f2d27' : '#315985';
        const background = node.expired ? '#fff1f2' : '#e4edf9';
        const label = `<<TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="5" ` +
            `COLOR="${esc(tint)}" BGCOLOR="${background}"><TR>` +
            `<TD PORT="p0L"><FONT COLOR="${textColor}"><B>${esc(node.declaredType ? short(node.declaredType) + " " + node.title : node.title)}</B></FONT></TD>` +
            `<TD PORT="p0">${esc(displayValue(node.rows[0].value))}</TD></TR></TABLE>>`;
        return `${id} [label=${label}${extra}];`;
    }
    if (isCompact(node)) {
        const row = compactRow(node);
        const body = row ? displayValue(row.value)
            : node.rows.map(entry => entry.name + ' = ' + displayValue(entry.value)).join('\n');
        const form = shape === 'circle' ? 'circle' : shape === 'ellipse' ? 'ellipse' : 'box';
        const style = shape === 'rounded' ? 'rounded,filled' : 'filled';
        return `${id} [shape=${form},style="${style}",color=${q(tint)},fillcolor="#f4f7fa",` +
            `label=${q(node.title + '\n' + body)}${extra}];`;
    }

    let rows = node.rows;
    if (node.array && ['W', 'N'].includes(node.style.direction)) rows = [...rows].reverse();
    const horizontal = node.array && rows.length && !['S', 'N'].includes(node.style.direction);
    const columns = horizontal ? rows.length : 2;
    const header = `<TR><TD COLSPAN="${columns}" BGCOLOR="${esc(tint)}">` +
        `<FONT COLOR="white"><B>${esc(node.title)}</B></FONT></TD></TR>`;
    const cell = row => `<TD PORT="${row.port}">${esc(displayValue(row.value))}</TD>`;
    let table;
    if (horizontal) {
        table = `<TR>${rows.map(row => `<TD>${esc(row.name)}</TD>`).join('')}</TR>` +
            `<TR>${rows.map(cell).join('')}</TR>`;
    } else {
        table = rows.map(row => `<TR><TD PORT="${row.port}L" ALIGN="LEFT">${esc(row.name)}</TD>${cell(row)}</TR>`).join('');
    }
    if (!table) table = `<TR><TD COLSPAN="2">${node.array ? 'leer' : 'keine sichtbaren Felder'}</TD></TR>`;
    const rounded = shape === 'rounded' ? ' STYLE="ROUNDED"' : '';
    const label = `<<TABLE BORDER="1" CELLBORDER="1" CELLSPACING="0" CELLPADDING="6" ` +
        `COLOR="${esc(tint)}" BGCOLOR="#f4f7fa"${rounded}>${header}${table}</TABLE>>`;
    return `${id} [label=${label}${extra}];`;
}

function dot(model, direction, fixedPositions = null, showLabels = false) {
    const lines = [
        'digraph G {',
        'graph [bgcolor="transparent", splines=true, overlap=false, nodesep=0.45, ranksep=0.65, rankdir=' + direction + '];',
        'node [shape=plain,fontname="Helvetica",fontsize=11];',
        'edge [fontname="Helvetica",fontsize=9,arrowsize=0.7];'
    ];
    const nodes = new Map(model.nodes.map(node => [node.id, node]));
    for (const node of model.nodes) lines.push(nodeDot(node, fixedPositions?.get(node.id)));
    for (const edge of model.edges) {
        const node = nodes.get(edge.from);
        if (!node || !nodes.has(edge.to)) continue;
        // Ports already name their field. Repeat that name only on compact
        // objects or on request. Explicit labels always remain visible.
        const compact = isCompact(node);
        const label = edge.explicitLabel || showLabels || compact ? edge.label : '';
        const labelAttr = label ? `,${fixedPositions ? 'xlabel' : 'label'}=${q(label)}` : '';
        // For fixed geometry, use the outer side of the actual field row
        // that faces the target. Forcing every reference out of the value
        // column on the right creates unnecessary loops around the object.
        let port = compact ? '' : ':' + edge.port;
        const source = fixedPositions?.get(edge.from);
        const target = fixedPositions?.get(edge.to);
        const horizontalArray = node.array && !['S', 'N'].includes(node.style.direction);
        if (port && source && target && !horizontalArray && edge.from !== edge.to) {
            if (target.x < source.x - 1) port = ':' + edge.port + 'L:w';
            else if (target.x > source.x + 1) port = ':' + edge.port + ':e';
        }
        const from = q('o' + edge.from) + port;
        lines.push(`${from} -> ${q('o' + edge.to)} [color=${q(color(edge.color, '#64748b'))},` +
            `style=${edge.line}${labelAttr}];`);
    }
    return lines.concat('}').join('\n');
}
