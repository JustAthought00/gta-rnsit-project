"""Provision approved CSE accounts via the supported Auth Admin API.
Requires SUPABASE_SERVICE_ROLE_KEY; never embeds server credentials in frontend code.
Existing accounts are never assigned a new password. Reruns only repair activation.
"""
import json, os, urllib.request, urllib.error
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
URL = 'https://ylliuejawkswxnzfyiym.supabase.co'
env_file = ROOT / 'scripts/faculty/.env.local'
if env_file.exists():
    for line in env_file.read_text().splitlines():
        line = line.strip()
        if line.startswith('SUPABASE_SERVICE_ROLE_KEY='):
            os.environ.setdefault('SUPABASE_SERVICE_ROLE_KEY', line.split('=', 1)[1].strip().strip('\"').strip("'"))
KEY = os.environ.get('SUPABASE_SERVICE_ROLE_KEY')
if not KEY:
    raise SystemExit('Set SUPABASE_SERVICE_ROLE_KEY in the process environment. Do not paste it into chat.')
password = (ROOT/'faculty-credentials.local').read_text().splitlines()[0].split(': ',1)[1]
if len(password)<24: raise SystemExit('Initial password must be at least 24 characters')
def call(path, method='GET', data=None):
    req=urllib.request.Request(URL+path, method=method, data=json.dumps(data).encode() if data is not None else None,
        headers={'apikey':KEY,'Authorization':'Bearer '+KEY,'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=30) as resp:
        raw=resp.read(); return json.loads(raw) if raw else None
users={}; page=1
while True:
    batch=call(f'/auth/v1/admin/users?page={page}&per_page=1000')['users']
    users.update({u['email'].lower():u for u in batch if u.get('email')})
    if len(batch)<1000: break
    page+=1
rows=call('/rest/v1/faculty_registry?select=*&department=eq.CSE&approved_by=is.null')
expected=set(json.loads((ROOT/'config/cse-faculty-directory.json').read_text())['addresses'])
if {r['email'] for r in rows} != expected: raise SystemExit('Registry differs from reviewed directory; stop and reconcile')
# Check every existing identity before making any account changes.
for row in rows:
    email=row['email']; user=users.get(email)
    if user and user.get('app_metadata',{}).get('provisioned_by')!='cse-directory-2026-11-15':
        raise SystemExit(f'{email}: existing account requires administrator identity review; no changes made to it')
    if row.get('user_id') and (not user or row['user_id'] != user['id']):
        raise SystemExit(f'{email}: registry identity mismatch; stop and reconcile')
for row in rows:
    email=row['email']; user=users.get(email)
    if not user:
        user=call('/auth/v1/admin/users','POST',{'email':email,'password':password,'email_confirm':True,
             'user_metadata':{'full_name':row['full_name'],'department':'CSE'},
             'app_metadata':{'provisioned_by':'cse-directory-2026-11-15'}})
    call('/rest/v1/rpc/activate_faculty','POST',{'p_email':email,'p_user_id':user['id']})
    print(f'Linked {email}')
print('Completed. Existing passwords preserved. No student or demo content inserted.')
