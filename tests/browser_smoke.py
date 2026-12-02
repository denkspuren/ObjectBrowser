"""Optional integration smoke test: pip install playwright; Chromium in PATH or Playwright installed."""
import json, os, re, shutil, subprocess, tempfile, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
PORT=18766
URL=f'http://127.0.0.1:{PORT}'

def await_data(predicate):
    until=time.monotonic()+25
    while time.monotonic()<until:
        try:
            with urllib.request.urlopen(URL+'/data', timeout=2) as response:
                data=json.load(response)
            if predicate(data): return data
        except (OSError,ValueError): pass
        time.sleep(.2)
    raise AssertionError('No matching publication')

def assert_line_marker(page, line):
    """The independent marker must match the source editor, not just its label."""
    page.wait_for_function("""line => {
        const code = document.getElementById('code');
        const marker = document.getElementById('current-line');
        const style = getComputedStyle(code);
        const top = parseFloat(style.paddingTop)+(line-1)*parseFloat(style.lineHeight)-code.scrollTop;
        return !marker.hidden && Math.abs(parseFloat(marker.style.top)-top)<1
            && Math.abs(marker.getBoundingClientRect().height-parseFloat(style.lineHeight))<1;
    }""", arg=line)


def assert_no_overlap(page):
    boxes = page.locator('#graph svg .node').evaluate_all("""nodes => nodes.map(n=>{
        const b=n.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height};
    })""")
    for i, a in enumerate(boxes):
        for b in boxes[:i]:
            assert (a['x']+a['w']<=b['x']+1 or b['x']+b['w']<=a['x']+1 or
                    a['y']+a['h']<=b['y']+1 or b['y']+b['h']<=a['y']+1), (a,b)


def run():
    with tempfile.TemporaryDirectory() as temp:
        tmp=Path(temp); source=tmp/'Radial.java';shutil.copy(ROOT/'examples/Radial.java',source)
        subprocess.run(['javac','-encoding','UTF-8','-d',str(tmp),*[str(p) for p in ROOT.glob('*.java')]],check=True,cwd=ROOT)
        server=subprocess.Popen(['java','-cp',str(tmp),'ObjectBrowser',str(source),str(PORT)],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
        try:
            d=await_data(lambda d:d.get('status')=='Aufzeichnung vollständig')
            end=d['frames'][-1]; rules=end['rules']; assert sum(r['anchor'] is not None for r in rules)==8, rules
            assert 'Fertig!' in d['output'] and '45.0°' in d['output'],d['output']
            assert sum(o['type'].endswith('$Node') or o['type']=='Node' for o in end['objects'])==9
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=shutil.which('chromium') or None,args=['--no-sandbox'])
                page=browser.new_page(viewport={'width':1500,'height':1000});errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
                # Sandboxed Chromium may block loopback. In bridge mode only transport is
                # substituted: all HTTP requests still go to the real Java server.
                if os.environ.get('OBJECTBROWSER_HTTP_BRIDGE')=='1':
                    def bridge(path, options):
                        body=options.get('body'); request=urllib.request.Request(URL+path,data=body.encode('utf-8') if body is not None else None,method=options.get('method','GET'),headers=options.get('headers',{}))
                        try: response=urllib.request.urlopen(request,timeout=10)
                        except urllib.error.HTTPError as ex: response=ex
                        with response: return {'status':response.status,'body':response.read().decode('utf-8')}
                    page.expose_function('httpBridge',bridge)
                    page.set_content(re.sub(r'<script src="[^"]+"></script>', '', (ROOT/'web/index.html').read_text(encoding='utf-8')).replace('<link rel="stylesheet" href="/style.css">',''))
                    page.add_style_tag(content=(ROOT/'web/style.css').read_text(encoding='utf-8'))
                    page.evaluate("() => { window.fetch=async (path,options={})=>{let r=await window.httpBridge(path,options);return new Response(r.body,{status:r.status})} }")
                    for script in ['graph-model.js', 'layout.js', 'renderer.js', 'app.js']:
                        page.add_script_tag(content=(ROOT/'web'/script).read_text(encoding='utf-8'))
                else: page.goto(URL)
                page.wait_for_selector('#graph svg .node',timeout=20000)
                page.wait_for_function("document.querySelectorAll('#graph svg .node').length >= 19")
                assert page.locator('#graph .edge').count()>=17
                radial=(ROOT/'examples/Radial.java').read_text(encoding='utf-8')
                changes_source='''class Marker {}
void main() {
    for (int i = 0; i < 1; i++) {
        Marker object = new Marker();
        object = null;
    }
    int after = 1;
}
'''
                source.write_text(changes_source,encoding='utf-8')
                changes_data=await_data(lambda d:d.get('source','').replace('\r\n','\n')==changes_source
                    and d.get('status')=='Aufzeichnung vollständig')
                created_index=removed_index=None
                for i in range(1,len(changes_data['frames'])):
                    before={o['id'] for o in changes_data['frames'][i-1]['objects']}
                    after={o['id'] for o in changes_data['frames'][i]['objects']}
                    if after-before: created_index=i
                    if before-after: removed_index=i
                assert created_index is not None and removed_index is not None,changes_data['frames']
                page.wait_for_function("document.getElementById('code').value.includes('Marker object')")
                page.wait_for_function("step => document.getElementById('step').textContent === step",
                    arg=f"{len(changes_data['frames'])}/{len(changes_data['frames'])}")
                def navigate(frame_index):
                    page.evaluate("""index => {
                        const seek=document.getElementById('seek');
                        seek.value=index;
                        seek.dispatchEvent(new Event('input',{bubbles:true}));
                    }""",frame_index)
                navigate(created_index)
                page.wait_for_selector('#graph .node.created')
                page.wait_for_function("document.querySelector('#change-arrows path[data-kind=\"created\"]')")
                page.wait_for_function("""() => {
                    const source = document.getElementById('code').value;
                    const lines = source.split('\\n');
                    const lineStart = lines.slice(0, 3).reduce((sum, line) => sum + line.length + 1, 0);
                    const lineEnd = lineStart + lines[3].length;
                    const walker = document.createTreeWalker(
                        document.getElementById('highlight'), NodeFilter.SHOW_TEXT);
                    let start = 0, node, endpoint;
                    while ((node = walker.nextNode())) {
                        const end = start + node.textContent.length;
                        if (lineEnd <= end) {
                            const range = document.createRange();
                            range.setStart(node, lineEnd - start - 1);
                            range.setEnd(node, lineEnd - start);
                            endpoint = range.getBoundingClientRect().right;
                            break;
                        }
                        start = end;
                    }
                    const main = document.querySelector('main').getBoundingClientRect();
                    const d = document.querySelector('#change-arrows path[data-kind="created"]').getAttribute('d');
                    return Math.abs(Number(d.match(/^M\\s+([-\\d.]+)/)[1]) - (endpoint - main.left)) < 1;
                }""")
                assert 'Änderungen nach Zeile 4' in page.locator('#changes').inner_text()
                assert any(any(root['name']=='i' for root in frame['roots'])
                    for frame in changes_data['frames']),changes_data['frames']
                scope_exit_index=next((i for i in range(1,len(changes_data['frames']))
                    if any(root['name']=='i' for root in changes_data['frames'][i-1]['roots'])
                    and not any(root['name']=='i' for root in changes_data['frames'][i]['roots'])),None)
                assert scope_exit_index is not None,changes_data['frames']
                page.wait_for_function("[...document.querySelectorAll('#graph svg text')].some(" +
                    "node=>node.textContent.includes('int i'))")
                page.locator('#change-arrow-color').evaluate("""input => {
                    input.value = '#123456';
                    input.dispatchEvent(new Event('input', {bubbles: true}));
                }""")
                page.wait_for_function("""() => [...document.querySelectorAll('#change-arrows path')]
                    .some(path => getComputedStyle(path).stroke === 'rgb(18, 52, 86)')""")
                page.locator('#change-arrow-color').evaluate("""input => {
                    input.value = '#64748b';
                    input.dispatchEvent(new Event('input', {bubbles: true}));
                }""")
                navigate(removed_index)
                page.wait_for_selector('#graph .node.removed')
                page.wait_for_function("document.querySelector('#change-arrows path[data-kind=\"removed\"]')")
                assert 'Nicht mehr erreichbar:' in page.locator('#changes').inner_text()
                page.uncheck('#object-changes')
                page.wait_for_function("!document.querySelector('#graph .node.removed') && " +
                    "!document.querySelector('#change-arrows path') && !document.getElementById('changes').textContent")
                page.check('#object-changes')
                navigate(scope_exit_index)
                page.wait_for_selector('#graph .node.expired-variable')
                assert 'Scope verlassen: i' in page.locator('#changes').inner_text()
                decorations=page.locator('#graph .node.expired-variable text').evaluate_all(
                    "nodes => nodes.map(node => getComputedStyle(node).textDecorationLine)")
                assert decorations and all('line-through' in value for value in decorations),decorations
                navigate(scope_exit_index+1)
                page.wait_for_function("!document.querySelector('#graph .node.expired-variable')")
                source.write_text(radial,encoding='utf-8')
                d=await_data(lambda d:d.get('source','').replace('\r\n','\n')==radial
                    and d.get('status')=='Aufzeichnung vollständig')
                page.wait_for_function("source => document.getElementById('code').value === source",arg=radial)
                page.wait_for_function("document.getElementById('step').textContent === " +
                    json.dumps(f"{len(d['frames'])}/{len(d['frames'])}"))
                page.wait_for_function("document.querySelectorAll('#graph svg .node').length >= 19")
                page.click('#fit');page.screenshot(path=str(ROOT/'tests/radial.png'))
                assert_line_marker(page, end['line'])
                assert_no_overlap(page)
                print('Radial:',len(d['frames']),'frames;',page.locator('#graph .node').count(),'SVG nodes;',page.locator('#graph .edge').count(),'edges')
                page.click('#first');page.wait_for_function("document.getElementById('step').textContent.startsWith('1/')");page.click('#last');page.wait_for_selector('#graph svg .node')
                page.check('#implicit');page.wait_for_function("document.querySelectorAll('#graph svg .node').length < 19 && document.querySelectorAll('#graph svg .node').length >= 10")
                page.click('#fit');page.screenshot(path=str(ROOT/'tests/radial-implicit.png'))
                assert_no_overlap(page)
                # External source change then browser edit / save / compile error
                alias=(ROOT/'examples/Aliasing.java').read_text(encoding='utf-8');source.write_text(alias, encoding='utf-8')
                d2=await_data(lambda d:d.get('source','').replace('\r\n','\n')==alias
                    and d.get('status')=='Aufzeichnung vollständig')
                page.wait_for_function("document.getElementById('code').value.includes('Person a =')")
                page.uncheck('#implicit');page.wait_for_function("[...document.querySelectorAll('#graph svg text')].some(x=>x.textContent.includes('Anna'))")
                page.click('#fit');page.screenshot(path=str(ROOT/'tests/aliasing.png'))
                assert len([o for o in d2['frames'][-1]['objects'] if o['type'].endswith('Person')])==2
                # Validate aliasing and cycle
                final=d2['frames'][-1];root={r['name']:r['value']['ref'] for r in final['roots']};assert root['a']==root['b']!=root['c']
                # Group constraints and actual SVG geometry.
                group=(ROOT/'examples/Group.java').read_text(encoding='utf-8');source.write_text(group, encoding='utf-8')
                d3=await_data(lambda d:d.get('source','').replace('\r\n','\n')==group
                    and d.get('status')=='Aufzeichnung vollständig')
                f3=d3['frames'][-1]; gRules=[r for r in f3['rules'] if 'groupIndex=' in r['command']]
                assert len(gRules)==8,gRules
                page.wait_for_function("document.getElementById('code').value.includes('Acht Nachfolger als Gruppe')")
                page.wait_for_function("document.querySelectorAll('#graph svg .node').length===10")
                page.click('#fit');page.screenshot(path=str(ROOT/'tests/group.png'))
                assert not page.locator('#warning').inner_text(),page.locator('#warning').inner_text()
                ids=[r['target'] for r in gRules]; boxes=[page.locator(f'#graph .node[data-id="{i}"]').bounding_box() for i in ids]
                assert all(a['x']+a['width']<b['x']+0.1 for a,b in zip(boxes,boxes[1:])),boxes
                assert max(b['y']+b['height']/2 for b in boxes)-min(b['y']+b['height']/2 for b in boxes)<1.5,boxes
                # The mouse and style editor generate a valid source-level proposal.
                page.locator(f'#graph .node[data-id="{ids[0]}"]').click();page.click('#style')
                assert '@viz a.links[0] color=' in page.locator('#proposal').inner_text()
                first=boxes[0];page.mouse.move(first['x']+first['width']/2,first['y']+first['height']/2);page.mouse.down();page.mouse.move(first['x']+first['width']/2+20,first['y']+first['height']/2-35,steps=6);page.mouse.up()
                assert '° of ' in page.locator('#proposal').inner_text()
                print('Group: 8 distinct nodes, ordered horizontally, mouse and style proposals verified')
                # Exercise the new examples with genuine JDI recordings.
                for name, expected in [('Tree.java', 'Cursor'), ('DoublyLinkedList.java', 'Link'), ('Inheritance.java', 'Tutor'), ('SharedArrays.java', 'int[]')]:
                    text=(ROOT/'examples'/name).read_text(encoding='utf-8')
                    # Windows-style CRLF also exercises source-marker normalisation.
                    source.write_bytes(text.replace('\n','\r\n').encode('utf-8'))
                    recorded=await_data(lambda d:d.get('source','').replace('\r\n','\n')==text and d.get('status')=='Aufzeichnung vollständig')
                    page.wait_for_function("document.getElementById('code').value=== " + json.dumps(text), timeout=20000)
                    frame=recorded['frames'][-1]
                    assert any(o['type'].endswith(expected) for o in frame['objects']), (name, frame)
                    page.wait_for_function("[...document.querySelectorAll('#graph svg text')].some(x=>x.textContent.includes("+json.dumps(expected)+"))",timeout=20000)
                    page.wait_for_function("document.getElementById('step').textContent==="+json.dumps(f"{len(recorded['frames'])}/{len(recorded['frames'])}"))
                    page.click('#fit')
                    assert_line_marker(page,frame['line'])
                    assert_no_overlap(page)
                    if name=='Inheritance.java':
                        tutor=next(o for o in frame['objects'] if o['type'].endswith('Tutor'))
                        assert {'name','age','semester','hours','mentee','partner'}<={f['name'] for f in tutor['fields']},tutor
                        # Explicitly navigate and verify that the marker follows.
                        page.click('#first')
                        assert_line_marker(page,recorded['frames'][0]['line'])
                        page.click('#last')
                        assert_line_marker(page,frame['line'])
                        page.wait_for_function("[...document.querySelectorAll('#graph svg text')].some(x=>x.textContent.includes('Tutor'))")
                    if name=='SharedArrays.java':
                        roots={r['name']:r['value']['ref'] for r in frame['roots']}
                        assert roots['alias']==roots['row']
                        matrix=next(o for o in frame['objects'] if o['id']==roots['matrix'])
                        assert matrix['fields'][0]['value']['ref']==roots['row']!=matrix['fields'][2]['value']['ref']
                    page.screenshot(path=str(ROOT/'tests'/(name.removesuffix('.java')+'.png')))
                    print(name,':',len(recorded['frames']),'frames; no overlapping SVG object boxes')
                # Native adapter / optional browser adapter selection.
                if not json.load(urllib.request.urlopen(URL+'/capabilities'))['viz']:
                    page.select_option('#backend','browser')
                    page.wait_for_function("document.getElementById('graph').textContent.includes('Viz.js fehlt')")
                    page.select_option('#backend','auto')
                    page.wait_for_selector('#graph svg .node')
                    assert 'nativ' in page.locator('#rendererstatus').inner_text()
                page.uncheck('#auto');page.locator('#code').fill('void main() { broken syntax; }');
                assert page.locator('#current-line').is_hidden()
                page.click('#save')
                await_data(lambda d:d.get('status')=='Compilerfehler');page.wait_for_function("document.getElementById('graph').textContent.includes('error:')")
                assert not errors,errors;browser.close()
            print('PASS: generic JDI, dynamic @viz, UTF-8 output, SVG, navigation, explicit/implicit arrays, external changes, browser save, compiler errors, aliasing')
        finally:
            server.terminate()
            try:server.wait(timeout=3)
            except subprocess.TimeoutExpired:server.kill()
if __name__=='__main__':run()
