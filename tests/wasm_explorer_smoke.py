"""Browser test using the real bundled WASM module and a running Java server.

Start ObjectBrowser examples/Stack.java 18881 first. This bridge is needed only
in environments where Chromium cannot navigate directly to localhost.
Requires Python Playwright and Chromium (or its Playwright-managed browser).
"""
import base64
from pathlib import Path
import re
import shutil
import urllib.error
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://localhost:18881'


def bridge(path, options):
    body = options.get('body')
    request = urllib.request.Request(
        URL + path, data=body.encode() if body is not None else None,
        method=options.get('method', 'GET'), headers=options.get('headers', {}))
    try:
        response = urllib.request.urlopen(request, timeout=15)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        return {'status': response.status, 'body': response.read().decode()}


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=shutil.which('chromium') or None, args=['--no-sandbox'])
        page = browser.new_page(viewport={'width': 1500, 'height': 1000})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.expose_function('httpBridge', bridge)
        html = (ROOT / 'web/index.html').read_text(encoding='utf-8')
        html = re.sub(r'<script src="[^"]+"></script>', '', html)
        page.set_content(html.replace('<link rel="stylesheet" href="/style.css">', ''))
        page.add_style_tag(content=(ROOT / 'web/style.css').read_text(encoding='utf-8'))
        page.evaluate('''() => {
            window.fetch = async (path, options = {}) => {
                const result = await window.httpBridge(path, options);
                return new Response(result.body, {status: result.status});
            };
        }''')
        for script in ['graph-model.js', 'layout.js', 'renderer.js', 'app.js']:
            content = (ROOT / 'web' / script).read_text(encoding='utf-8')
            if script == 'renderer.js':
                module = (ROOT / 'web/vendor/viz-standalone.mjs').read_bytes()
                encoded = base64.b64encode(module).decode()
                # Substitute only transport, not the renderer or WASM implementation.
                content = content.replace('/vendor/viz-standalone.mjs',
                                          'data:text/javascript;base64,' + encoded)
            page.add_script_tag(content=content)
        page.select_option('#backend', 'browser')
        page.wait_for_selector('#graph svg .node', timeout=30000)
        page.click('#open-file')
        page.get_by_role('button', name='📁 examples', exact=True).click()
        page.get_by_role('button', name='☕ Radial.java', exact=True).click()
        page.wait_for_function("""document.getElementById('filename').textContent === 'Radial.java'
            && document.getElementById('status').textContent === 'Aufzeichnung vollständig'""",
                               timeout=30000)
        page.wait_for_function("document.querySelectorAll('#graph svg .node').length >= 19",
                               timeout=30000)
        assert 'WASM' in page.locator('#rendererstatus').inner_text()
        box = page.locator('#splitter').bounding_box()
        page.mouse.move(box['x'] + 5, box['y'] + 100)
        page.mouse.down()
        page.mouse.move(900, box['y'] + 100)
        page.mouse.up()
        assert int(page.locator('#splitter').get_attribute('aria-valuenow')) > 50
        page.click('#fit')
        page.screenshot(path=str(ROOT / 'tests/wasm-explorer.png'))
        assert not errors, errors
        print('Explorer, splitter and WASM fixed rendering passed')
        browser.close()


if __name__ == '__main__':
    main()
