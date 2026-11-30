"""Exercise private activity-photo access using disposable QA data."""
import base64
import json
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import uuid4

from qa_session import accounts, key, request, sign_in, tokens, url

sign_in()
event_id = str(uuid4())
object_path = accounts['member']['id'] + '/qa-photo-' + event_id + '.png'
photo_url = url + '/storage/v1/object/public/activity-photos/' + object_path
created = False
uploaded = False


def storage_request(method, resource, role=None, body=None, content_type='application/json'):
    headers = {'apikey': key, 'Content-Type': content_type}
    if role:
        headers['Authorization'] = 'Bearer ' + tokens[role]
    req = Request(url + resource, method=method, headers=headers, data=body)
    try:
        response = urlopen(req, timeout=30)
    except HTTPError as error:
        response = error
    with response:
        return response.status, response.read()


def sign_photo(role):
    status, _ = storage_request(
        'POST', '/storage/v1/object/sign/activity-photos/' + object_path,
        role, b'{"expiresIn":60}',
    )
    return status


try:
    png = base64.b64decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg=='
    )
    status, _ = storage_request('POST', '/storage/v1/object/activity-photos/' + object_path, 'member', png, 'image/png')
    assert status == 200, ('upload', status)
    uploaded = True
    assert sign_photo('member') == 200
    assert sign_photo(None) in (400, 403, 404)

    request('/rest/v1/activities', 'member', {
        'id': event_id,
        'user_id': accounts['member']['id'],
        'title': 'QA photo access',
        'category': 'Other',
        'approval_status': 'pending',
        'photo_url': photo_url,
    })
    created = True
    assert sign_photo('member') == 200
    assert sign_photo('faculty') == 200
    assert sign_photo('head') in (400, 403, 404)
    assert sign_photo(None) in (400, 403, 404)
    request('/rest/v1/activities?id=eq.' + event_id, 'faculty', {'approval_status': 'approved'}, method='PATCH')
    assert sign_photo(None) == 200
    assert storage_request('GET', '/storage/v1/object/public/activity-photos/' + object_path)[0] in (400, 403, 404)
    print('Photo access checks passed for pending and approved events')
finally:
    try:
        if created:
            request('/rest/v1/activities?id=eq.' + event_id, 'member', method='DELETE')
            payload = json.dumps({
                'id': str(uuid4()), 'user_id': accounts['member']['id'],
                'title': 'QA deleted photo reuse', 'category': 'Other',
                'approval_status': 'pending', 'photo_url': photo_url,
            }).encode()
            status, _ = storage_request('POST', '/rest/v1/activities', 'member', payload)
            assert status in (400, 409), ('queued photo reuse', status)
            print('Queued photo reuse is blocked')
    finally:
        if uploaded:
            body = json.dumps({'prefixes': [object_path]}).encode()
            status, _ = storage_request('DELETE', '/storage/v1/object/activity-photos', 'member', body)
            assert status == 200, ('cleanup', status)
