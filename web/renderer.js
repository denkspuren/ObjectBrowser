'use strict';

// Rendering adapter: native Graphviz is the tested fallback; an optional local
// Viz.js package can render in the browser without installed dot/neato binaries.
const renderHeaders = {'Content-Type': 'application/octet-stream'};
let vizPromise;

const nativeRenderer = {
    name: 'Graphviz (nativ)',
    async measure(source) {
        const response = await fetch('/render?measure', {method: 'POST', headers: renderHeaders, body: source});
        if (!response.ok) throw Error(await response.text());
        return response.json();
    },
    async render(source, fixed) {
        const response = await fetch('/render' + (fixed ? '?fixed' : ''), {
            method: 'POST', headers: renderHeaders, body: source
        });
        const text = await response.text();
        if (!response.ok) throw Error(text);
        return text;
    }
};

function parsePlain(source) {
    const result = {};
    for (const line of source.split(/\r?\n/)) {
        if (!line.startsWith('node ')) continue;
        const [, id, x, y, w, h] = line.split(/\s+/, 6);
        result[id.replace(/^"|"$/g, '')] = {x: 72 * Number(x), y: 72 * Number(y),
            w: 72 * Number(w), h: 72 * Number(h)};
    }
    return result;
}

async function browserRenderer() {
    if (!vizPromise) {
        vizPromise = (async () => {
            const info = await (await fetch('/capabilities', {cache: 'no-store'})).json();
            if (!info.viz) throw Error('Viz.js fehlt; im Projektordner npm install --ignore-scripts ausführen.');
            const module = await import('/vendor/viz-standalone.mjs');
            const viz = await module.instance();
            // Verify fixed-position support instead of silently substituting
            // neato (which would move the specified points).
            let fixedSupported = false;
            try {
                const test = viz.renderString(
                    'digraph { a [pos="0,0!"]; b [pos="100,50!"]; a -> b; }',
                    {engine: 'nop2', format: 'plain'});
                const points = parsePlain(test);
                fixedSupported = Boolean(points.a && points.b &&
                    Math.abs(points.b.x - points.a.x - 100) <= 1 &&
                    Math.abs(points.b.y - points.a.y - 50) <= 1);
            } catch (error) {
                // Automatic dot layouts remain available without nop2.
            }
            return {
                name: 'Graphviz (Viz.js / WASM)',
                measure: async source => parsePlain(viz.renderString(source, {engine: 'dot', format: 'plain'})),
                async render(source, fixed) {
                    if (fixed && !fixedSupported) {
                        throw Error('Diese Viz.js-Version unterstützt das benötigte feste Layout nicht.');
                    }
                    return viz.renderString(source, {engine: fixed ? 'nop2' : 'dot', format: 'svg'});
                }
            };
        })();
    }
    return vizPromise;
}

async function renderGraph(model, direction, fixed, labels, backend) {
    const warnings = [];
    async function run(adapter) {
        const baseline = dot(model, direction, null, labels);
        let positions = null;
        if (fixed) positions = layout(model, await adapter.measure(baseline), direction);
        const source = positions ? dot(model, direction, positions, labels) : baseline;
        const svg = await adapter.render(source, !!positions);
        return {dot: source, svg, backend: adapter.name, warnings};
    }
    if (backend !== 'native') {
        try {
            return await run(await browserRenderer());
        } catch (error) {
            if (backend === 'browser') throw error;
            // Both the measurement and the final drawing must use the same
            // backend because fonts and dimensions can differ.
            // Missing optional package is normal; genuine errors are visible.
            if (!error.message.startsWith('Viz.js fehlt')) warnings.push('Viz.js: ' + error.message + ' – natives Graphviz verwendet.');
        }
    }
    return run(nativeRenderer);
}
