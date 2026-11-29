"""Exercise club permissions through real QA password sessions. Run from the repo root."""
import json
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

accounts = json.loads(Path('club-qa-credentials.local').read_text())
env = dict(line.split('=', 1) for line in Path('.env.qa.local').read_text().splitlines() if '=' in line)
url = env['VITE_SUPABASE_URL']
assert url == 'https://mmapfmcnduvqfalmnehx.supabase.co', 'QA only'
key = env['VITE_SUPABASE_PUBLISHABLE_KEY']
tokens = {}


def request(path, role=None, body=None, expected=(200, 201, 204), method=None):
    headers = {'apikey': key, 'Content-Type': 'application/json'}
    if role:
        headers['Authorization'] = 'Bearer ' + tokens[role]
    req = Request(url + path, data=json.dumps(body).encode() if body is not None else None, headers=headers, method=method)
    try:
        response = urlopen(req, timeout=30)
    except HTTPError as err:
        response = err
    with response:
        data = response.read()
        if response.status not in expected:
            raise RuntimeError(f'{role or "visitor"} {path}: {response.status} {data[:300]!r}')
        return json.loads(data) if data else None


def rpc(name, actor, args, expected=(200, 204)):
    return request('/rest/v1/rpc/' + name, actor, args, expected)


def sign_in():
    for role, account in accounts.items():
        session = request('/auth/v1/token?grant_type=password', body={
            'email': account['email'], 'password': account['password']})
        assert session['user']['id'] == account['id']
        tokens[role] = session['access_token']
    print('Password sign-in passed for six QA identities', flush=True)
