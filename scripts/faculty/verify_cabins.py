"""Verify the public directory and owner-only cabin updates using the retained QA accounts."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'clubs'))
from qa_session import accounts, request, sign_in

sign_in()
owner = 'otherfaculty'
target = '?user_id=eq.' + accounts[owner]['id']
directory = '/rest/v1/verified_faculty'
teacher = '/rest/v1/teachers' + target
fields = 'cabin_block,cabin_floor,cabin_room,cabin_location'
original, = request(teacher + '&select=' + fields, owner)
try:
    legacy = {'cabin_block': None, 'cabin_floor': None, 'cabin_room': None, 'cabin_location': 'Near the QA library'}
    request(teacher, owner, legacy, method='PATCH')
    assert request(directory + target + '&select=' + fields) == [legacy]
    updated = {**legacy, 'cabin_block': 'West', 'cabin_room': 'QA-216'}
    request(teacher, owner, updated, method='PATCH')
    for actor in ['faculty', 'member']:
        request(teacher, actor, {'cabin_room': 'unauthorized'}, expected=(204, 403), method='PATCH')
        assert request(directory + target + '&select=' + fields, actor) == [updated]
    assert request(directory + '?user_id=eq.' + accounts['member']['id']) == []
    row, = request(directory + '?user_id=eq.' + accounts['faculty']['id'], 'member')
    assert 'Robotics QA' in row['clubs']
    request(teacher, owner, {field: None for field in original}, method='PATCH')
    assert all(value is None for value in request(directory + target + '&select=' + fields)[0].values())
    print('Legacy location, partial and cleared cabins, public visibility, verification, club listing and owner-only edits passed.')
finally:
    request(teacher, owner, original, method='PATCH')
    assert request(teacher + '&select=' + fields, owner) == [original]
