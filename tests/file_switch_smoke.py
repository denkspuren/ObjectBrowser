"""Exercise the local explorer, file selection and stale-save protection.

Run from any directory with Python 3 and a JDK on PATH. No browser required.
"""
import json
from pathlib import Path
import subprocess
import tempfile
import time
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://localhost:18882'


def get(path):
    with urllib.request.urlopen(URL + path, timeout=3) as response:
        return json.load(response)


def post(path, text):
    request = urllib.request.Request(URL + path, data=text.encode('utf-8'),
                                     headers={'Content-Type': 'application/octet-stream'})
    with urllib.request.urlopen(request, timeout=3) as response:
        return response.read()


def wait_for(name):
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        try:
            data = get('/data')
            if data.get('name') == name and data.get('status') == 'Aufzeichnung vollständig':
                return data
        except (OSError, ValueError):
            pass
        time.sleep(0.15)
    raise AssertionError('No completed recording for ' + name)


def main():
    with tempfile.TemporaryDirectory() as directory:
        classes = Path(directory)
        subprocess.run(['javac', '-encoding', 'UTF-8', '-d', str(classes),
                        *map(str, ROOT.glob('*.java'))], check=True, cwd=ROOT)
        server = subprocess.Popen(['java', '-cp', str(classes), 'ObjectBrowser',
                                   'examples/Stack.java', '18882'], cwd=ROOT)
        try:
            first = wait_for('Stack.java')
            files = get('/files?project%3Aexamples')
            assert any(entry['name'] == 'FieldHiding.java' for entry in files)
            post('/open', 'project:examples/FieldHiding.java')
            second = wait_for('FieldHiding.java')
            assert first['selection'] != second['selection']
            fields = [field['name'] for obj in second['frames'][-1]['objects']
                      for field in obj['fields']]
            assert 'Base.value' in fields and 'Derived.value' in fields, fields
            try:
                post('/save?' + str(first['selection']), 'must not be written')
                raise AssertionError('Stale save accepted')
            except urllib.error.HTTPError as error:
                assert error.code == 409, error.code
            try:
                post('/open', 'project:../ObjectBrowser.java')
                raise AssertionError('Out-of-workspace path accepted')
            except urllib.error.HTTPError as error:
                assert error.code == 400, error.code
            for file in sorted((ROOT / 'examples').glob('*.java')):
                post('/open', 'project:examples/' + file.name)
                data = wait_for(file.name)
                assert data['frames'], file.name
                print(file.name, len(data['frames']), 'snapshots', flush=True)
        finally:
            server.terminate()
            server.wait(timeout=10)


if __name__ == '__main__':
    main()
