"""Verify an independent event chat against the isolated QA project."""
from uuid import uuid4
from qa_session import accounts, request, rpc, sign_in

sign_in()
event = str(uuid4())
events = '/rest/v1/activities?id=eq.' + event
messages = '/rest/v1/activity_chat_messages'
reviews = '/rest/v1/activity_chat_reviews?activity_id=eq.' + event
created = False
try:
    request('/rest/v1/activities','head', {
        'id':event,'title':'QA independent chat','category':'Other','user_id':accounts['head']['id'],
        'requested_reviewer_id':accounts['faculty']['id'],'chat_name':'Independent chat','approval_status':'pending',
    })
    created = True
    request(events,'faculty',{'approval_status':'approved'},method='PATCH')
    assert request(reviews,'head') == [{'activity_id':event,'state':'approved'}]
    request('/rest/v1/activity_participants','otherhod',{'activity_id':event,'user_id':accounts['otherhod']['id']})
    request(messages,'otherhod',{'activity_id':event,'body':'QA independent message'})
    assert len(request(messages+'?activity_id=eq.'+event,'faculty')) == 1
    request(events,'head',{'requested_reviewer_id':accounts['otherfaculty']['id']},(400,409),method='PATCH')
    assert len(request(messages+'?activity_id=eq.'+event,'faculty')) == 1
    rpc('manage_activity_chat','otherfaculty',{'target':event,'action':'close'},(403,))
    rpc('manage_activity_chat','head',{'target':event,'action':'close'})
    assert len(request(messages+'?activity_id=eq.'+event,'otherhod')) == 1
    request(messages,'otherhod',{'activity_id':event,'body':'blocked'},(403,))
    rpc('manage_activity_chat','faculty',{'target':event,'action':'reopen'})
    request(messages,'otherhod',{'activity_id':event,'body':'reopened'})
    rpc('manage_activity_chat','faculty',{'target':event,'action':'delete','reason':'QA cleanup'})
    assert request(messages+'?activity_id=eq.'+event,'otherhod') == []
    request(messages,'otherhod',{'activity_id':event,'body':'blocked'},(403,))
    print('Independent chat approval, participant access, management and deletion passed.')
finally:
    if created:
        request(events,'head',method='DELETE')
