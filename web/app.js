'use strict';

const $ = id => document.getElementById(id);
const code = $('code');
let data = {frames: [], source: ''};
let index = 0, revision = -1, lastRun = -1;
let zoom = 1, timer = null, renderToken = 0;
let dirty = false, saving = false, saveTimer;
let switching = false;
let fileDirectory = [];
let fileRequest = 0;
let editorSelection = null;
let lastDot = '', selected = null, proposal = '', markedLine = null;
let activeChanges = {created: [], removed: [], line: null};

// The editor uses a transparent textarea above a syntax-highlighted pre.
// A third, independent background layer marks the active source line.
function lineMetrics() {
    const style = getComputedStyle(code);
    return {padding: parseFloat(style.paddingTop), height: parseFloat(style.lineHeight)};
}

function markLine(line) {
    markedLine = !dirty && code.value === data.source && Number.isInteger(line) && line > 0 ? line : null;
    if (markedLine && document.activeElement !== code) {
        const metrics = lineMetrics();
        const top = metrics.padding + (markedLine - 1) * metrics.height;
        if (top < code.scrollTop + metrics.padding ||
            top + metrics.height > code.scrollTop + code.clientHeight - metrics.padding) {
            code.scrollTop = Math.max(0, top - code.clientHeight / 2);
            $('highlight').scrollTop = code.scrollTop;
        }
    }
    updateLineMarker();
}

function updateLineMarker() {
    const marker = $('current-line');
    marker.hidden = !markedLine;
    if (markedLine) {
        const metrics = lineMetrics();
        marker.style.top = (metrics.padding + (markedLine - 1) * metrics.height - code.scrollTop) + 'px';
        marker.style.height = metrics.height + 'px';
        marker.style.width = code.clientWidth + 'px';
    }
}

function highlight() {
    const source = code.value;
    const pattern = /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|\b(?:class|interface|record|new|void|int|double|boolean|char|long|String|var|public|private|protected|static|final|abstract|return|if|else|for|while|extends|implements|instanceof|null|true|false|this|super|throw|throws|try|catch|finally|import|package|switch|case|default|break|continue)\b|\b\d+(?:\.\d+)?\b/g;
    let last = 0, output = '';
    for (const match of source.matchAll(pattern)) {
        output += esc(source.slice(last, match.index));
        const text = match[0];
        const style = text.startsWith('/') ? 'comment' : /^["']/.test(text) ? 'str'
            : /^\d/.test(text) ? 'num' : 'kw';
        output += `<span class="${style}">${esc(text)}</span>`;
        last = match.index + text.length;
    }
    $('highlight').innerHTML = output + esc(source.slice(last)) + '\n';
    syncScroll();
}

function syncScroll() {
    $('highlight').scrollTop = code.scrollTop;
    $('highlight').scrollLeft = code.scrollLeft;
    updateLineMarker();
    updateChangeArrows();
}

function frameChanges(frameIndex) {
    if (frameIndex < 1) return {created: [], removed: [], expiredRoots: [], line: null};
    const previous = data.frames[frameIndex - 1];
    const current = data.frames[frameIndex];
    const previousObjects = new Map(previous.objects.map(object => [object.id, object]));
    const currentIds = new Set(current.objects.map(object => object.id));
    const previousIds = new Set(previousObjects.keys());
    const rootKey = root => JSON.stringify([root.name, root.declaredType]);
    const currentRoots = new Set(current.roots.map(rootKey));
    return {
        created: current.objects.filter(object => !previousIds.has(object.id)),
        removed: previous.objects.filter(object => !currentIds.has(object.id)),
        expiredRoots: previous.roots.filter(root => !currentRoots.has(rootKey(root))),
        line: previous.line
    };
}

function describeChanges(changes, frameIndex) {
    if (frameIndex < 1) return 'Kein vorheriger Snapshot zum Vergleichen.';
    const entries = [
        ...changes.created.map(object => `Neu sichtbar: #${object.id} ${object.type}`),
        ...changes.removed.map(object => `Nicht mehr erreichbar: #${object.id} ${object.type}`),
        ...changes.expiredRoots.map(root => `Scope verlassen: ${root.name}`)
    ];
    return entries.length
        ? `Änderungen nach Zeile ${changes.line}: ${entries.join(' · ')}`
        : 'Keine Änderungen zwischen diesen Schritten.';
}

function sourceLineEnd(line) {
    const lines = code.value.split('\n');
    if (line < 1 || line > lines.length) return null;
    let lineStart = 0;
    for (let i = 0; i < line - 1; i++) lineStart += lines[i].length + 1;
    const lineEnd = lineStart + lines[line - 1].length;
    const walker = document.createTreeWalker($('highlight'), NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let nodeStart = 0, node;
    while ((node = walker.nextNode())) {
        const nodeEnd = nodeStart + node.textContent.length;
        if (lineEnd <= nodeEnd) {
            const offset = lineEnd - nodeStart;
            range.setStart(node, offset);
            range.collapse(true);
            let bounds = range.getBoundingClientRect();
            if (!bounds.height && lineEnd > lineStart) {
                range.setStart(node, offset - 1);
                range.setEnd(node, offset);
                bounds = range.getBoundingClientRect();
                return {x: bounds.right, y: bounds.top + bounds.height / 2};
            }
            if (bounds.height) return {x: bounds.left, y: bounds.top + bounds.height / 2};
            const style = getComputedStyle(code);
            return {
                x: code.getBoundingClientRect().left + parseFloat(style.paddingLeft) - code.scrollLeft,
                y: code.getBoundingClientRect().top + parseFloat(style.paddingTop) +
                    (line - 1) * lineMetrics().height - code.scrollTop + lineMetrics().height / 2
            };
        }
        nodeStart = nodeEnd;
    }
    return null;
}

function updateChangeArrows() {
    const overlay = $('change-arrows');
    overlay.replaceChildren();
    if (!$('object-changes').checked || dirty || code.value !== data.source ||
        activeChanges.line < 1 || (!activeChanges.created.length && !activeChanges.removed.length)) return;
    const main = document.querySelector('main');
    const bounds = main.getBoundingClientRect();
    overlay.setAttribute('viewBox', `0 0 ${main.clientWidth} ${main.clientHeight}`);
    const source = sourceLineEnd(activeChanges.line);
    if (!source) return;
    const sourceY = source.y;
    const sourceX = source.x;
    const editor = document.querySelector('.editor').getBoundingClientRect();
    if (sourceY < editor.top || sourceY > editor.bottom) return;

    const nodes = new Map([...document.querySelectorAll('#graph .node')]
        .map(node => [node.dataset.id, node]));
    const targets = [
        ...activeChanges.created.map(object => ({id: object.id, kind: 'created'})),
        ...activeChanges.removed.map(object => ({id: 'removed:' + object.id, kind: 'removed'}))
    ];
    const arrowColor = $('change-arrow-color').value;
    const namespace = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(namespace, 'defs');
    for (const kind of ['created', 'removed']) {
        const marker = document.createElementNS(namespace, 'marker');
        marker.setAttribute('id', kind + '-arrowhead');
        marker.setAttribute('viewBox', '0 0 10 10');
        marker.setAttribute('refX', '9');
        marker.setAttribute('refY', '5');
        marker.setAttribute('markerWidth', '7');
        marker.setAttribute('markerHeight', '7');
        marker.setAttribute('orient', 'auto-start-reverse');
        const head = document.createElementNS(namespace, 'path');
        head.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z');
        head.setAttribute('fill', arrowColor);
        marker.append(head);
        defs.append(marker);
    }
    overlay.append(defs);
    for (const target of targets) {
        const node = nodes.get(target.id);
        if (!node) continue;
        const nodeBounds = node.getBoundingClientRect();
        const centerX = nodeBounds.left + nodeBounds.width / 2;
        const centerY = nodeBounds.top + nodeBounds.height / 2;
        const dx = sourceX - centerX;
        const dy = sourceY - centerY;
        const scale = Math.min(
            nodeBounds.width / 2 / Math.max(Math.abs(dx), 0.01),
            nodeBounds.height / 2 / Math.max(Math.abs(dy), 0.01)
        );
        const endX = centerX + dx * scale;
        const endY = centerY + dy * scale;
        const startX = sourceX;
        const startY = sourceY;
        const controlX = (startX + endX) / 2;
        const path = document.createElementNS(namespace, 'path');
        path.classList.add(target.kind);
        path.dataset.kind = target.kind;
        path.style.stroke = arrowColor;
        path.setAttribute('d', `M ${startX - bounds.left} ${startY - bounds.top} ` +
            `C ${controlX - bounds.left} ${startY - bounds.top}, ` +
            `${controlX - bounds.left} ${endY - bounds.top}, ${endX - bounds.left} ${endY - bounds.top}`);
        overlay.append(path);
    }
}

function edit() {
    dirty = true;
    markLine(null);
    highlight();
    $('editstatus').textContent = 'Ungespeichert';
    clearTimeout(saveTimer);
    if ($('auto').checked) saveTimer = setTimeout(save, 850);
}

async function save() {
    if (!dirty || saving || switching || editorSelection !== data.selection) return;
    saving = true;
    const text = code.value;
    try {
        const response = await fetch('/save?' + editorSelection, {
            method: 'POST', headers: {'Content-Type': 'application/octet-stream'}, body: text
        });
        if (!response.ok) throw Error(await response.text());
        dirty = code.value !== text;
        $('editstatus').textContent = dirty ? 'Ungespeichert' : 'Gespeichert';
    } catch (error) {
        $('editstatus').textContent = error.message;
    } finally {
        saving = false;
        if (dirty && editorSelection === data.selection && $('auto').checked) saveTimer = setTimeout(save, 850);
    }
}

// Render a snapshot; a token prevents an older asynchronous rendering result
// from replacing the image of a newer timeline step.
async function render() {
    const token = ++renderToken;
    const frame = data.frames[index];
    const showChanges = $('object-changes').checked;
    activeChanges = showChanges
        ? frameChanges(index) : {created: [], removed: [], expiredRoots: [], line: null};
    $('changes').textContent = frame && showChanges ? describeChanges(activeChanges, index) : '';
    $('change-arrows').replaceChildren();
    $('step').textContent = frame ? `${index + 1}/${data.frames.length}` : '0/0';
    $('seek').max = Math.max(0, data.frames.length - 1);
    $('seek').value = index;
    markLine(frame?.line);
    $('line').textContent = frame
        ? `Zeile ${frame.line} · ${frame.note}\n${data.source.split('\n')[frame.line - 1] ?? ''}` : '';
    $('warning').textContent = '';
    $('layoutlog').textContent = data.frames.slice(0, index + 1)
        .filter(snapshot => snapshot.note.startsWith('@viz '))
        .map(snapshot => 'Z. ' + snapshot.line + '  ' + snapshot.note).join('\n');
    if (!frame) {
        lastDot = '';
        $('graph').textContent = data.status === 'Compilerfehler' ? data.output : data.status || 'Noch keine Aufzeichnung';
        return;
    }
    const graph = model(frame, data.source, $('implicit').checked, activeChanges);
    // A lone center directive does not change dot's layout. Only real relative
    // constraints need the second (fixed-position) Graphviz pass.
    const fixed = $('mode').value === 'hybrid' && [...graph.constraints.values()].some(rule => rule.anchor);
    try {
        const result = await renderGraph(graph, $('direction').value, fixed, $('labels').checked, $('backend').value);
        if (token !== renderToken) return;
        lastDot = result.dot;
        $('rendererstatus').textContent = result.backend;
        $('warning').textContent = [...new Set([
            ...graph.warnings, ...result.warnings, ...(frame.truncated ? ['Objekt-/Arraylimit erreicht'] : [])
        ])].join('\n');
        installSvg(result.svg);
    } catch (error) {
        if (token === renderToken) $('graph').textContent = 'Renderingfehler: ' + error.message;
    }
}

function installSvg(text) {
    const parsed = new DOMParser().parseFromString(text, 'image/svg+xml');
    const svg = parsed.documentElement;
    if (svg.tagName !== 'svg') throw Error('Kein SVG');
    // Only passive SVG is needed. Strip links and active/external elements.
    for (const node of svg.querySelectorAll('script,foreignObject,image,a')) {
        if (node.tagName === 'a') node.replaceWith(...node.childNodes);
        else node.remove();
    }
    for (const node of svg.querySelectorAll('*')) {
        for (const attribute of [...node.attributes]) {
            if (/^on/i.test(attribute.name) || /href$/i.test(attribute.name)) node.removeAttribute(attribute.name);
        }
    }
    $('graph').replaceChildren(document.importNode(svg, true));
    const actual = $('graph').querySelector('svg');
    const viewBox = actual.viewBox.baseVal;
    actual.dataset.w = viewBox.width;
    actual.dataset.h = viewBox.height;
    resizeGraph();
    for (const group of actual.querySelectorAll('.node')) {
        const id = group.querySelector('title')?.textContent?.slice(1);
        group.dataset.id = id;
        if (activeChanges.created.some(object => object.id === id)) group.classList.add('created');
        if (id?.startsWith('removed:')) group.classList.add('removed');
        if (id?.startsWith('expired-variable:')) group.classList.add('expired-variable');
        group.onclick = () => {
            if (!group.classList.contains('removed')) select(id);
        };
        if (id === selected) group.classList.add('selected');
    }
    installDrag(actual);
    updateChangeArrows();
}

function resizeGraph() {
    const svg = $('graph').querySelector('svg');
    if (svg) {
        svg.style.width = Number(svg.dataset.w) * zoom + 'px';
        svg.style.height = Number(svg.dataset.h) * zoom + 'px';
    }
    updateChangeArrows();
}

function go(step) {
    index = Math.max(0, Math.min(data.frames.length - 1, step));
    render();
}

function stop() {
    clearInterval(timer);
    timer = null;
}

function play(direction) {
    if (timer) {
        stop();
        return;
    }
    timer = setInterval(() => {
        const next = index + direction;
        if (next < 0 || next >= data.frames.length) stop();
        else go(next);
    }, 650);
}

// Find a short source-level path to each object using breadth-first search.
// The result is only a proposal; object identities remain the JDI IDs.
function paths(frame) {
    if (!frame) return new Map();
    const result = new Map();
    const byId = new Map(frame.objects.map(object => [object.id, object]));
    const pending = frame.roots.filter(root => root.value.ref).map(root => [root.value.ref, root.name]);
    while (pending.length) {
        const [id, path] = pending.shift();
        if (result.has(id)) continue;
        result.set(id, path);
        for (const field of byId.get(id)?.fields || []) {
            if (field.value.ref) {
                pending.push([field.value.ref, path + (field.name.startsWith('[') ? field.name : '.' + field.name)]);
            }
        }
    }
    return result;
}

function setProposal(text) {
    proposal = text;
    $('proposal').textContent = text;
    $('copy').disabled = $('insert').disabled = !text;
}

function select(id) {
    selected = id;
    const path = paths(data.frames[index]).get(id);
    $('selection').textContent = path || ('Objekt ' + id);
    $('style').disabled = !path;
    for (const group of document.querySelectorAll('.node')) {
        group.classList.toggle('selected', group.dataset.id === id);
    }
}

function center(element) {
    const bounds = element.getBoundingClientRect();
    return {id: element.dataset.id, x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2};
}

function installDrag(svg) {
    let start;
    svg.onpointerdown = event => {
        const group = event.target.closest('.node');
        if (!group || !paths(data.frames[index]).has(group.dataset.id)) return;
        start = {id: group.dataset.id, group, x: event.clientX, y: event.clientY};
        svg.setPointerCapture(event.pointerId);
    };
    svg.onpointermove = event => {
        if (!start) return;
        const dx = (event.clientX - start.x) / zoom;
        const dy = (event.clientY - start.y) / zoom;
        start.group.setAttribute('transform', `translate(${dx} ${dy})`);
    };
    svg.onpointercancel = () => {
        if (start) start.group.removeAttribute('transform');
        start = null;
    };
    svg.onpointerup = event => {
        if (!start) return;
        const drag = start;
        start = null;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        if (Math.hypot(dx, dy) >= 8) {
            const p = center(drag.group);
            const pathMap = paths(data.frames[index]);
            const other = [...svg.querySelectorAll('.node')]
                .filter(group => group !== drag.group && pathMap.has(group.dataset.id))
                .map(center)
                .sort((a, b) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(p.x - b.x, p.y - b.y))[0];
            if (other) {
                const degrees = Math.round(Math.atan2(other.y - p.y, p.x - other.x) * 180 / Math.PI);
                setProposal(`// @viz ${pathMap.get(drag.id)} ${degrees}° of ${pathMap.get(other.id)}`);
            }
        }
        drag.group.removeAttribute('transform');
        select(drag.id);
    };
}

function fitGraph() {
    const svg = $('graph').querySelector('svg');
    if (!svg) return;
    const viewport = $('viewport');
    zoom = Math.max(0.01, Math.min((viewport.clientWidth - 40) / svg.dataset.w,
        (viewport.clientHeight - 40) / svg.dataset.h));
    resizeGraph();
}

// Keep the editor and graph in the same grid; only the split percentage changes.
function bindSplitter() {
    const splitter = $('splitter');
    const main = document.querySelector('main');
    let percent = 40;
    function apply(value) {
        percent = Math.max(20, Math.min(80, value));
        main.style.setProperty('--split', percent + '%');
        splitter.setAttribute('aria-valuenow', Math.round(percent));
        updateLineMarker();
        updateChangeArrows();
    }
    function vertical() {
        return matchMedia('(max-width: 800px)').matches;
    }
    function orientation() {
        splitter.setAttribute('aria-orientation', vertical() ? 'horizontal' : 'vertical');
    }
    orientation();
    window.addEventListener('resize', orientation);
    splitter.onpointerdown = event => {
        splitter.setPointerCapture(event.pointerId);
    };
    splitter.onpointermove = event => {
        if (!splitter.hasPointerCapture(event.pointerId)) return;
        const box = main.getBoundingClientRect();
        apply(100 * (vertical() ? (event.clientY - box.top) / box.height
            : (event.clientX - box.left) / box.width));
    };
    splitter.onkeydown = event => {
        const delta = {ArrowLeft: -5, ArrowUp: -5, ArrowRight: 5, ArrowDown: 5}[event.key];
        if (delta) {
            event.preventDefault();
            apply(percent + delta);
        }
    };
    splitter.ondblclick = () => apply(40);
}

function fileLocation() {
    return $('file-root').value + ':' + fileDirectory.join('/');
}

async function listFiles() {
    const request = ++fileRequest;
    $('file-path').textContent = '/' + fileDirectory.join('/');
    $('file-up').disabled = fileDirectory.length === 0;
    $('file-error').textContent = '';
    $('file-list').replaceChildren();
    try {
        const response = await fetch('/files?' + encodeURIComponent(fileLocation()));
        if (!response.ok) throw Error(await response.text());
        const entries = await response.json();
        if (request !== fileRequest) return;
        entries.sort((a, b) => Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name));
        for (const entry of entries) {
            const button = document.createElement('button');
            button.textContent = (entry.directory ? '📁 ' : '☕ ') + entry.name;
            button.onclick = () => {
                if (entry.directory) {
                    fileDirectory.push(entry.name);
                    listFiles();
                } else openFile(entry.name);
            };
            $('file-list').append(button);
        }
        if (!entries.length) $('file-list').textContent = 'Keine Java-Dateien oder Unterverzeichnisse.';
    } catch (error) {
        if (request === fileRequest) $('file-error').textContent = error.message;
    }
}

async function openFile(name) {
    if (switching || saving) {
        $('file-error').textContent = 'Bitte laufenden Speichervorgang abwarten.';
        return;
    }
    if (dirty && !confirm('Ungespeicherte Änderungen verwerfen und andere Datei öffnen?')) return;
    switching = true;
    clearTimeout(saveTimer);
    stop();
    try {
        const target = $('file-root').value + ':' + [...fileDirectory, name].join('/');
        const response = await fetch('/open', {
            method: 'POST', headers: {'Content-Type': 'application/octet-stream'}, body: target
        });
        if (!response.ok) throw Error(await response.text());
        dirty = false;
        $('editstatus').textContent = '';
        // Refresh immediately, before enabling the editor for the new file.
        const next = await (await fetch('/data', {cache: 'no-store'})).json();
        acceptPublication(next);
        $('file-dialog').close();
    } catch (error) {
        $('file-error').textContent = error.message;
    } finally {
        switching = false;
        if (dirty && editorSelection === data.selection && $('auto').checked) saveTimer = setTimeout(save, 850);
    }
}

function bindFiles() {
    $('open-file').onclick = () => {
        $('file-dialog').showModal();
        listFiles();
    };
    $('file-close').onclick = () => { if (!switching) $('file-dialog').close(); };
    $('file-dialog').oncancel = event => { if (switching) event.preventDefault(); };
    $('file-root').onchange = () => { fileDirectory = []; listFiles(); };
    $('file-up').onclick = () => { fileDirectory.pop(); listFiles(); };
}

function bindControls() {
    bindSplitter();
    bindFiles();
    window.addEventListener('resize', updateLineMarker);
    window.addEventListener('resize', updateChangeArrows);
    code.onscroll = syncScroll;
    code.oninput = edit;
    code.onkeydown = event => {
        if (event.key === 'Tab') {
            event.preventDefault();
            code.setRangeText('    ', code.selectionStart, code.selectionEnd, 'end');
            edit();
        }
    };
    $('save').onclick = save;
    document.addEventListener('keydown', event => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
            event.preventDefault();
            save();
        }
    });
    $('style').onclick = () => {
        const path = paths(data.frames[index]).get(selected);
        if (path) setProposal(`// @viz ${path} color=${$('color').value} shape=${$('shape').value}`);
    };
    $('copy').onclick = () => navigator.clipboard.writeText(proposal);
    $('insert').onclick = () => {
        if (!proposal || dirty || code.value !== data.source) return;
        const line = data.frames[index]?.line || 1;
        const rows = code.value.split('\n');
        const indentation = rows[line - 1]?.match(/^\s*/)?.[0] || '';
        rows.splice(Math.max(0, line - 1), 0, indentation + proposal);
        code.value = rows.join('\n');
        edit();
        setProposal('');
    };
    $('first').onclick = () => { stop(); go(0); };
    $('last').onclick = () => { stop(); go(data.frames.length - 1); };
    $('prev').onclick = () => { stop(); go(index - 1); };
    $('next').onclick = () => { stop(); go(index + 1); };
    $('seek').oninput = event => { stop(); go(+event.target.value); };
    $('play').onclick = () => play(1);
    $('reverse').onclick = () => play(-1);
    for (const id of ['mode', 'direction', 'implicit', 'labels', 'object-changes', 'backend']) $(id).onchange = render;
    $('change-arrow-color').oninput = updateChangeArrows;
    $('minus').onclick = () => { zoom = Math.max(0.15, zoom / 1.2); resizeGraph(); };
    $('plus').onclick = () => { zoom = Math.min(5, zoom * 1.2); resizeGraph(); };
    $('fit').onclick = fitGraph;
    $('viewport').addEventListener('wheel', event => {
        if (event.ctrlKey || event.metaKey) {
            event.preventDefault();
            zoom = Math.max(0.15, Math.min(5, zoom * Math.exp(-event.deltaY * 0.002)));
            resizeGraph();
        }
    }, {passive: false});
    $('viewport').addEventListener('scroll', updateChangeArrows);
    $('dot').onclick = () => navigator.clipboard.writeText(lastDot);
}

function acceptPublication(next) {
    if (next.revision === undefined || next.revision <= revision) return;
    revision = next.revision;
    stop();
    if (next.run !== lastRun) {
        selected = null;
        lastRun = next.run;
        setProposal('');
        $('style').disabled = true;
        $('selection').textContent = 'Objekt anklicken oder ziehen';
    }
    // The textarea normalises line endings, including Windows CRLF.
    next.source = next.source.replace(/\r\n?/g, '\n');
    data = next;
    index = Math.max(0, next.frames.length - 1);
    $('filename').textContent = next.name;
    $('status').textContent = next.status;
    $('output').textContent = next.output;
    if (!dirty && !saving) {
        editorSelection = next.selection;
        if (code.value !== next.source) {
            code.value = next.source;
            highlight();
        }
    } else if (editorSelection !== next.selection) {
        $('editstatus').textContent = 'Datei in anderem Tab gewechselt; Änderungen kopieren oder Datei erneut öffnen.';
    }
    render();
}

async function refresh() {
    try {
        const response = await fetch('/data', {cache: 'no-store'});
        const next = await response.json();
        if (!switching) acceptPublication(next);
    } catch (error) {
        $('status').textContent = 'Verbindung: ' + error.message;
    } finally {
        setTimeout(refresh, 400);
    }
}

bindControls();
refresh();
