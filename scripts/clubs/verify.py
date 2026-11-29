from qa_session import accounts, request, rpc, sign_in

sign_in()
clubs = request('/rest/v1/official_clubs?select=*', 'hod')


def club(name, hod):
    existing = next((c for c in clubs if c['name'] == name), None)
    return existing['id'] if existing else rpc('create_official_club', hod, {'p_name': name})


main = club('Robotics QA', 'hod')
second = club('Design QA', 'hod')
other = club('Electronics QA', 'otherhod')


def assign(actor, target, position, grant=True, club_id=main, expected=(200, 204)):
    rpc('set_club_appointment', actor, {
        'p_club': club_id, 'p_email': accounts[target]['email'].upper(), 'p_position': position,
        'p_grant': grant}, expected)


def badges(target):
    return request('/rest/v1/club_appointments?select=position,official_clubs(id,name,department)&user_id=eq.' + accounts[target]['id'])


def has(target, role):
    return any(row['position'] == role and row['official_clubs']['id'] == main for row in badges(target))


deny = (403,)
rpc('create_official_club', 'member', {'p_name': 'Invalid'}, deny)
assign('hod', 'faculty', 'faculty')
assign('hod', 'head', 'head')
assert has('faculty', 'faculty') and has('head', 'head')
assign('faculty', 'member', 'member')
assign('head', 'member', 'member', False)
assert not has('member', 'member')
assign('faculty', 'head', 'head', False)
assert not has('head', 'head')
assign('head', 'member', 'member', expected=deny)
assign('faculty', 'head', 'head')
assign('head', 'member', 'member')
assign('head', 'member', 'member')
assert has('member', 'member')
assign('otherhod', 'otherfaculty', 'faculty', expected=deny)
assign('otherfaculty', 'head', 'head', expected=deny)
assign('head', 'member', 'member', club_id=second, expected=deny)
assign('faculty', 'head', 'head', club_id=other, expected=deny)
assign('faculty', 'otherfaculty', 'faculty', expected=deny)
assign('member', 'member', 'head', expected=deny)
assign('hod', 'otherhod', 'faculty', expected=(400,))
assign('hod', 'faculty', 'head', expected=(400,))
assign('hod', 'faculty', 'faculty', False)
assert not has('faculty', 'faculty')
assign('faculty', 'head', 'head', expected=deny)
assign('hod', 'faculty', 'faculty')
request('/rest/v1/club_appointments', 'member', {'club_id': main, 'position': 'head',
        'user_id': accounts['member']['id']}, deny)
print('Assignments, removals, visible tags, repeat grants and club/department restrictions passed.')

chat_path = '/rest/v1/club_chats'
messages = '/rest/v1/club_chat_messages'
room = '?club_id=eq.' + main
for outsider in ['otherfaculty', 'otherhod', 'hod']:
    assert request(chat_path + room, outsider) == []
    request(chat_path, outsider, {'club_id': main}, deny)
request(chat_path, 'member', {'club_id': main}, deny)
request(chat_path, 'head', {'club_id': main}, (201, 409))
request(chat_path, 'faculty', {'club_id': main}, (409,))
assert len(request(chat_path + room, 'member')) == 1

from uuid import uuid4
marker = 'QA-' + str(uuid4())
payload = {'club_id': main, 'body': marker}
match = room + '&body=eq.' + marker
request(messages, 'member', payload)
try:
    for actor in ['faculty', 'head', 'member']:
        rows = request(messages + match + '&select=id,body,profiles(full_name)', actor)
        assert len(rows) == 1 and rows[0]['profiles']['full_name']
    for outsider in ['hod', 'otherhod', 'otherfaculty']:
        assert request(messages + match, outsider) == []
        request(messages, outsider, payload, deny)
    request(messages + match, 'member', method='DELETE')
    assert len(request(messages + match, 'faculty')) == 1
    assign('head', 'member', 'member', False)
    try:
        assert request(messages + match, 'member') == []
        assert request(chat_path + room, 'member') == []
        request(messages, 'member', payload, deny)
    finally:
        assign('head', 'member', 'member')
finally:
    request(messages + match, 'faculty', method='DELETE')
assert request(messages + match, 'head') == []
print('Official chat creation, posting, moderation, duplicate creation and same-session revocation passed.')
