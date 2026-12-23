from html import escape as E
W=330; COLX=[35,435,835,1235]; HDR=38; LH=27; PAD=10; GAP_ROW=110
T={
'demand_posts':(['id «PK»','requester_user_id «FK»','raw_content','status'],['Create()','MarkExtracted()','MarkRejected()']),
'user_accounts':(['id «PK»','email','full_name','role','status'],['Register()','SignIn()','SignOut()','UpdateProfile()']),
'availability_slots':(['id «PK»','tutor_profile_id «FK»','day_of_week','start_time','end_time'],['SaveAvailability()','DeleteAvailability()']),
'subjects':(['id «PK»','name'],['List()','Save()']),
'tutor_profiles':(['id «PK»','user_id «FK»','session_rate_vnd','bank_account_number','average_rating','status'],['SaveDraft()','Submit()','Decide()','UpdateRatingAggregate()']),
'courses':(['id «PK»','tutor_profile_id «FK»','subject_id «FK»','name','session_count'],['SaveCourse()','DeleteCourse()','ValidOffer()']),
'negotiations':(['id «PK»','hire_request_id «FK»','sender_user_id','terms'],['Respond()','AcceptProposal()']),
'hire_requests':(['id «PK»','requester_user_id «FK»','tutor_profile_id «FK»','status_code','payment_method_code','payment_status_code','refund_amount_vnd'],['Create()','AcceptInitial()','Reject()','Cancel()','Complete()','ConfirmRefund()']),
'conversations':(['id «PK»','hire_request_id «FK»'],['GetConversations()','MarkRead()']),
'messages':(['id «PK»','conversation_id «FK»','sender_user_id','content','read_at'],['SendMessage()','GetMessages()']),
'hire_sessions':(['id «PK»','hire_request_id «FK»','date','start_time','status_code'],['Plan()','MarkTaught()','ConfirmSession()']),
'hire_payments':(['id «PK»','hire_request_id «FK»','amount_vnd','status_code'],['InitiatePayment()','ReportTransfer()','ResolveTransfer()']),
'hire_reviews':(['id «PK»','hire_request_id «FK»','rating','comment'],['Create()','Reply()']),
}
ROWS=[['demand_posts','user_accounts','availability_slots','subjects'],[None,'tutor_profiles',None,'courses'],['negotiations','hire_requests','conversations','messages'],['hire_sessions','hire_payments','hire_reviews',None]]
h=lambda n:HDR+PAD+len(T[n][0])*LH+PAD+len(T[n][1])*LH+PAD
B={}; y=30
for r in ROWS:
    for c,n in enumerate(r):
        if n: B[n]=(COLX[c],y,W,h(n))
    y+=max(h(n) for n in r if n)+GAP_ROW
H=y-GAP_ROW+30; Wd=1600
def line_y(n,i): x,y0,_,_=B[n]; return y0+HDR+PAD+i*LH+LH/2   # attribute row i center
o=[]
def L(pts): o.append('<polyline points="%s" fill="none" stroke="#222" stroke-width="1.4"/>'%' '.join(f'{a:.1f},{b:.1f}' for a,b in pts))
def seg(a,b): o.append(f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}" stroke="#222" stroke-width="1.6"/>')
def mark(P,d,kind):
    px,py=-d[1],d[0]
    if kind=='one':
        for k in (10,17): c=(P[0]+d[0]*k,P[1]+d[1]*k); seg((c[0]+px*9,c[1]+py*9),(c[0]-px*9,c[1]-py*9))
    else:
        q=(P[0]+d[0]*18,P[1]+d[1]*18)
        for s in (-1,0,1): seg(q,(P[0]+px*9*s,P[1]+py*9*s))
        c=(P[0]+d[0]*26,P[1]+d[1]*26); o.append(f'<circle cx="{c[0]:.1f}" cy="{c[1]:.1f}" r="6" fill="#fff" stroke="#222" stroke-width="1.6"/>')
def edge(pts,a,b):
    L(pts)
    def unit(p,q):
        dx,dy=q[0]-p[0],q[1]-p[1]; n=(dx*dx+dy*dy)**.5; return (dx/n,dy/n)
    mark(pts[0],unit(pts[0],pts[1]),a); mark(pts[-1],unit(pts[-1],pts[-2]),b)
R=lambda n:B[n][0]+W; Lx=lambda n:B[n][0]; top=lambda n:B[n][1]; bot=lambda n:B[n][1]+B[n][3]; cx=lambda n:B[n][0]+W/2
# 1 demand_posts many -> user_accounts one
yy=line_y('user_accounts',0); edge([(R('demand_posts'),yy),(Lx('user_accounts'),yy)],'many','one')
# 2 user_accounts one -> hire_requests many (requester), via x=400
a=line_y('user_accounts',3); b=line_y('hire_requests',1)
edge([(Lx('user_accounts'),a),(400,a),(400,b),(Lx('hire_requests'),b)],'one','many')
# 3 user_accounts 1-1 tutor_profiles
edge([(cx('user_accounts'),bot('user_accounts')),(cx('tutor_profiles'),top('tutor_profiles'))],'one','one')
# 4 tutor_profiles one -> availability_slots many via x=800
a=line_y('tutor_profiles',0); b=line_y('availability_slots',2)
edge([(R('tutor_profiles'),a),(800,a),(800,b),(Lx('availability_slots'),b)],'one','many')
# 5 subjects one -> courses many
edge([(cx('subjects'),bot('subjects')),(cx('courses'),top('courses'))],'one','many')
# 6 tutor_profiles one -> courses many
yy=line_y('courses',3); edge([(R('tutor_profiles'),yy),(Lx('courses'),yy)],'one','many')
# 7 tutor_profiles one -> hire_requests many
edge([(cx('tutor_profiles'),bot('tutor_profiles')),(cx('hire_requests'),top('hire_requests'))],'one','many')
# 8 hire_requests one -> negotiations many
yy=line_y('hire_requests',3); edge([(Lx('hire_requests'),yy),(R('negotiations'),yy)],'one','many')
# 9 hire_requests 1-1 conversations
yy=line_y('conversations',1); edge([(R('hire_requests'),yy),(Lx('conversations'),yy)],'one','one')
# 10 conversations one -> messages many
yy=line_y('messages',0); edge([(R('conversations'),yy),(Lx('messages'),yy)],'one','many')
# 11 hire_requests -> sessions, payments, reviews
mid=bot('hire_requests')+GAP_ROW/2
for x0,child,k in ((490,'hire_sessions','many'),(600,'hire_payments','many'),(710,'hire_reviews','one')):
    pts=[(x0,bot('hire_requests'))]+([(x0,mid),(cx(child),mid)] if x0!=cx(child) else [])+[(cx(child),top(child))]
    edge(pts,'one',k)
boxes=[]
for n,(x,y0,w,hh) in B.items():
    at,me=T[n]
    boxes.append(f'<rect x="{x}" y="{y0}" width="{w}" height="{hh}" fill="#fff" stroke="#2F5597" stroke-width="1.5"/>')
    boxes.append(f'<rect x="{x}" y="{y0}" width="{w}" height="{HDR}" fill="#EAF2FB" stroke="#2F5597" stroke-width="1.5"/>')
    boxes.append(f'<text x="{x+w/2}" y="{y0+25.65}" font-size="19" text-anchor="middle" font-weight="bold">{E(n)}</text>')
    yy=y0+HDR+PAD
    for i,a in enumerate(at):
        boxes.append(f'<text x="{x+12}" y="{yy+i*LH+19.5}" font-size="17"{" font-weight=\"bold\"" if "PK" in a else ""}>{E(a)}</text>')
    sy=yy+len(at)*LH+PAD/2
    boxes.append(f'<line x1="{x}" y1="{sy}" x2="{x+w}" y2="{sy}" stroke="#2F5597" stroke-width="1.2"/>')
    for i,m in enumerate(me):
        boxes.append(f'<text x="{x+12}" y="{sy+PAD/2+i*LH+19.5}" font-size="17" font-style="italic">+ {E(m)}</text>')
svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{Wd}" height="{H:.0f}" font-family="Arial" fill="#111"><rect width="100%" height="100%" fill="#fff"/>'+''.join(o)+''.join(boxes)+'</svg>'
open('/Users/nguyenhongson/Documents/Learning/TutorMatching/docs/report/diagrams/erd.svg','w',encoding='utf8').write(svg)
print(Wd,H)
