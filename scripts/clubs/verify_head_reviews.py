"""Check assigned club-head review and authorization on QA."""
from uuid import uuid4
from qa_session import accounts, request, rpc, sign_in

sign_in()
clubs=rpc('activity_chat_clubs','head',{})
club=next(c['id'] for c in clubs if c['name']=='Robotics QA')
event=str(uuid4())
events='/rest/v1/activities?id=eq.'+event
created=False
def status():
    return request(events+'&select=approval_status','member')[0]['approval_status']
try:
    request('/rest/v1/activities','member',{
        'id':event,'user_id':accounts['member']['id'],'title':'QA head review','category':'Other',
        'approval_status':'pending','approval_club_id':club,'requested_club_reviewer_id':accounts['head']['id'],
    })
    created=True
    request(events,'otherhod',{'approval_status':'approved'},(204,403),method='PATCH')
    assert status()=='pending'
    request(events,'faculty',{'approval_status':'approved'},(403,),method='PATCH')
    assert status()=='pending'
    request(events,'head',{'approval_status':'approved'},method='PATCH')
    assert status()=='approved'
    request(events,'member',{'title':'QA head review edited'},method='PATCH')
    assert status()=='pending'
    rpc('set_club_appointment','faculty',{'p_club':club,'p_email':accounts['head']['email'],'p_position':'head','p_grant':False})
    try:
        request(events,'head',{'approval_status':'approved'},(204,403),method='PATCH')
        assert status()=='pending'
    finally:
        rpc('set_club_appointment','faculty',{'p_club':club,'p_email':accounts['head']['email'],'p_position':'head','p_grant':True})
    request(events,'head',{'approval_status':'rejected'},method='PATCH')
    assert status()=='rejected'
    request('/rest/v1/activities','head',{
        'id':str(uuid4()),'user_id':accounts['head']['id'],'title':'QA self review','category':'Other',
        'approval_status':'pending','approval_club_id':club,'requested_club_reviewer_id':accounts['head']['id'],
    },(403,))
    print('Assigned head review, scope, no self-review, revocation and re-review passed.')
finally:
    if created:
        request(events,'member',method='DELETE')
