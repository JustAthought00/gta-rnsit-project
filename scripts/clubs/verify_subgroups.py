"""Check the activity approval and subgroup lifecycle on the isolated QA project."""
from uuid import uuid4
from qa_session import accounts, request, rpc, sign_in

sign_in()
clubs = rpc('activity_chat_clubs', 'head', {})
club_id = next(c['id'] for c in clubs if c['name'] == 'Robotics QA')
created = []
events = '/rest/v1/activities'
groups = '/rest/v1/activity_chat_reviews'
messages = '/rest/v1/activity_chat_messages'


def create(reviewer):
    event = str(uuid4())
    request(events, 'head', {
        'id': event, 'title': 'QA activity subgroup', 'category': 'Workshop',
        'user_id': accounts['head']['id'], 'approval_status': 'pending',
        'chat_club_id': club_id, 'chat_name': 'Workshop attendees',
        'requested_reviewer_id': accounts[reviewer]['id'],
    })
    created.append(event)
    return event


def review(event, actor, status, expected=(204,)):
    request(events + '?id=eq.' + event, actor, {'approval_status': status}, expected, method='PATCH')


def state(event, actor):
    return request(groups + '?activity_id=eq.' + event + '&select=state', actor)


def post(event, actor, expected=(201,)):
    request(messages, actor, {'activity_id': event, 'body': 'QA message'}, expected)


try:
    event = create('otherfaculty')
    review(event, 'otherfaculty', 'rejected')
    assert state(event, 'head') == []
    post(event, 'head', (403,))
    event = create('otherfaculty')
    review(event, 'otherfaculty', 'approved')
    assert state(event, 'head') == [{'state': 'waiting'}]
    post(event, 'otherfaculty', (403,))
    rpc('decide_activity_affiliation', 'otherfaculty', {'target': event, 'approve': True}, (403,))
    rpc('decide_activity_affiliation', 'head', {'target': event, 'approve': False})
    assert state(event, 'head') == [{'state': 'rejected'}]
    post(event, 'head', (403,))
    event = create('otherfaculty')
    review(event, 'otherfaculty', 'approved')
    rpc('decide_activity_affiliation', 'head', {'target': event, 'approve': True})
    rpc('decide_activity_affiliation', 'head', {'target': event, 'approve': True}, (400,))
    review(event, 'otherfaculty', 'approved', (403,))
    post(event, 'otherfaculty')
    post(event, 'head')
    request(events+'?id=eq.'+event,'head',{'requested_reviewer_id':accounts['faculty']['id']},(400,409),method='PATCH')
    member = 'otherhod'  # No role in Robotics QA.
    post(event, member, (403,))
    request('/rest/v1/activity_participants', member, {'activity_id':event,'user_id':accounts[member]['id']})
    post(event, member)
    assert request('/rest/v1/club_chats?club_id=eq.'+club_id, member) == []
    request('/rest/v1/activity_participants?activity_id=eq.'+event+'&user_id=eq.'+accounts[member]['id'],member,method='DELETE')
    post(event, member, (403,))
    assert request(messages+'?activity_id=eq.'+event,member) == []
    request(events+'?id=eq.'+event,'head',{'title':'Updated workshop'},method='PATCH')
    post(event,'head',(403,))
    review(event,'otherfaculty','approved')
    assert state(event,'head') == [{'state':'waiting'}]
    event = create('faculty')
    review(event, 'faculty', 'approved')
    assert state(event, 'head') == [{'state': 'approved'}]
    post(event, 'faculty')
    request('/rest/v1/activity_participants', 'otherhod', {'activity_id':event,'user_id':accounts['otherhod']['id']})
    lifecycle = '/rest/v1/activity_chat_lifecycle?activity_id=eq.' + event
    row = messages + '?activity_id=eq.' + event
    for actor in ('otherfaculty', 'otherhod', 'member'):
        rpc('manage_activity_chat', actor, {'target':event,'action':'close'}, (403,))
        rpc('manage_activity_chat', actor, {'target':event,'action':'delete','reason':'QA'}, (403,))
    rpc('manage_activity_chat', 'head', {'target':event,'action':'close'})
    assert request(lifecycle,'otherhod') == [{'activity_id':event,'status':'closed'}]
    assert len(request(row,'otherhod')) == 1
    post(event,'otherhod',(403,))
    post(event,'faculty',(403,))
    rpc('manage_activity_chat', 'faculty', {'target':event,'action':'reopen'})
    assert request(lifecycle,'otherhod') == []
    post(event,'otherhod')
    rpc('manage_activity_chat', 'head', {'target':event,'action':'delete','reason':' '}, (400,))
    assert len(request(row,'otherhod')) == 2
    rpc('manage_activity_chat', 'faculty', {'target':event,'action':'delete','reason':'QA cleanup'})
    assert request(lifecycle,'otherhod') == [{'activity_id':event,'status':'deleted'}]
    assert request(row,'otherhod') == []
    post(event,'otherhod',(403,))
    rpc('manage_activity_chat', 'head', {'target':event,'action':'reopen'}, (400,))
    request(events+'?id=eq.'+event,'head',{'title':'Updated workshop'},method='PATCH')
    review(event,'faculty','approved')
    assert request(lifecycle,'head') == [{'activity_id':event,'status':'deleted'}]
    post(event,'head',(403,))
    print('Passed closure, reopen, removal, authorization, same-session access and permanent deletion.')
    print('Passed rejection, separate and combined approvals, duplicate decisions, join/leave, parent isolation and re-review.')
finally:
    for event in created:
        request(events+'?id=eq.'+event,'head',method='DELETE')
