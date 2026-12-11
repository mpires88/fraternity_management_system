src=open('../profile/index.html').read()
css=src[src.index('<style>')+7:src.index('</style>')]
head_links=src[src.index('<link rel="preconnect"'):src.index('<style>')]
def tabs():
    items=[('Home','M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'),('Checklist','M9 11l3 3 8-8M4 6h3M4 12h3M4 18h3M11 18h9'),('House','M4 21V9l8-6 8 6v12M9 21v-6h6v6'),('More','M5 12h.01M12 12h.01M19 12h.01')]
    return '<nav class="tabs">'+''.join(f'<button class="{"on" if n=="More" else ""}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>{n}</button>' for n,d in items)+'</nav>'
def phone(label, sub, inner, back='Budgets'):
    return f'''<div class="pcol"><p class="plabel"><b>{label}</b><span>{sub}</span></p>
<div class="phone"><div class="screen"><header class="top"><div><span class="meta">‹ {back}</span></div></header><div class="scrollarea">{inner}</div>{tabs()}</div></div></div>'''
def line(d,c,a,attr=''):
    return f'<li class="it" {attr}><div class="body"><b>{d}</b><span class="meta">{c}</span></div><b class="amt">{a}</b></li>'
def bcard(t,chip,cls,meta,extra=''):
    return f'<div class="card2"><div class="row"><b>{t}</b><span class="chip {cls}">{chip}</span></div><span class="meta">{meta}</span>{extra}</div>'
def ev(name,when,total,lines,st='Proposed'):
    return f'<div class="evh"><div><b>{name}</b><span class="meta">{when} · {st}</span></div><b class="amt">{total}</b></div><ul class="list">'+''.join(f'<li class="it sub"><div class="body"><span>{c}</span></div><span class="amt">{a}</span></li>' for c,a in lines)+'</ul>'

lst=f"""<h3 class="sheet-title">Budgets</h3>
<h4>Spring 2027</h4>
{bcard('Operating Budget','<span data-lchip>Drafting</span>','prospect','<span data-incount>4 of 5</span> proposals in · due Fri 5 Feb · vote at chapter meeting Sun 7 Feb','<div class="row"><span class="meta">Your part · Social Chair</span><span class="chip" data-mychip>Draft</span></div><div class="row"><span class="meta">Per person so far</span><b data-pp1>$250.00</b></div>')}
{bcard('House Bill','In review','prospect','$48,000 · with the Housing Corporation since Mon 4 Jan')}
<h4>Fall 2026</h4>
{bcard('Operating Budget','Final','accepted','$10,900 · passed by vote Tue 8 Sep')}
<button class="act wide mt10 r-tre">Request proposals</button>
<p class="hint">Everyone in the chapter can open a budget. Officers with a budget write a proposal. The operating budget is voted on at a chapter meeting.</p>"""

mine=f"""<h3 class="sheet-title">My proposal</h3>
<div class="card2"><div class="row"><b>Social Chair</b><span class="chip" data-pchip>Draft</span></div><span class="meta">Operating Budget · Spring 2027 · due Fri 5 Feb</span><div class="row"><span class="meta">Total asked for</span><b data-ptotal>$2,450</b></div></div>
<h4>Events</h4>
<div data-pevents>{ev('Spring Formal','Sat 17 Apr','$2,000',[('Venue','$1,200'),('Entertainment','$500'),('Travel','$300')])}
{ev('Mixer','Fri 5 Mar','$450',[('Food','$250'),('Supplies','$200')],'On the calendar')}</div>
<p class="hint">"Proposed" events are not on the calendar yet. If the budget passes first, their money is held until the event is approved.</p>
<h4>Not tied to an event</h4>
<p class="hint nomt">Nothing yet. Use this for costs that run all term.</p>
<div data-pedit><div class="btnrow mt10"><button class="ghost">Add an event</button><button class="ghost">Add a general line</button></div>
<button class="act wide mt10" data-psubmit>Submit to the treasurer</button>
<p class="hint">Once submitted you can't edit unless the treasurer returns it.</p></div>
<div class="leave upbox mt10" data-pdone hidden><b>Submitted</b><span class="meta">The treasurer has been notified. You'll hear if it is returned for changes.</span></div>"""

def cost(c,a,on=True):
    return f'<li class="it" data-cost><div class="body"><b>{c}</b></div><span class="stepper"><button class="ghost sm" data-step="-10">−</button><b class="amt" data-n>{a}</b><button class="ghost sm" data-step="10">+</button></span></li>'
add=f"""<h3 class="sheet-title">Add an event</h3>
<label class="fld"><span>Event</span><div class="inp">Alumni tailgate</div></label>
<label class="fld"><span>Planned date</span><div class="inp">Sat 24 Apr</div><small>Shows on the calendar as "proposed" until the officers finalize the calendar.</small></label>
<div class="fld"><span>Costs, in $10 steps</span></div>
<ul class="list" data-costs>{cost('Food','$150')}{cost('Supplies','$50')}{cost('Entertainment','$0')}</ul>
<div class="picks mt10"><button class="pick">+ Venue</button><button class="pick">+ Travel</button><button class="pick">+ Other</button></div>
<div class="card2 mt10"><div class="row"><span class="meta">Event total</span><b data-evtotal>$200</b></div></div>
<button class="act wide mt10" data-addev>Add to my proposal</button>
<p class="hint" data-added hidden>Added. See "My proposal" for the new total.</p>
<p class="hint">Typed amounts round to the nearest $10.</p>"""

ret=f"""<h3 class="sheet-title">My proposal</h3>
<div class="pending"><b>Returned by the treasurer</b><span class="meta">"Trim the formal. We're $400 over last term's per-person amount."</span></div>
<div class="card2 mt10"><div class="row"><b>Social Chair</b><span class="chip declined">Returned</span></div><span class="meta">Operating Budget · Spring 2027 · due Fri 5 Feb</span><div class="row"><span class="meta">Total asked for</span><b>$2,450</b></div></div>
<h4>Events</h4>
{ev('Spring Formal','Sat 17 Apr','$2,000',[('Venue','$1,200'),('Entertainment','$500'),('Travel','$300')])}
{ev('Mixer','Fri 5 Mar','$450',[('Food','$250'),('Supplies','$200')],'On the calendar')}
<button class="act wide mt10">Submit again</button>"""

def prow(n,meta,amt,chip,cls,attr='',btn=True):
    b='<button class="ghost sm r-tre" data-return>Return</button>' if btn else ''
    return f'<li class="it" {attr}><div class="body"><b>{n}</b><span class="meta">{meta} · <span data-a>{amt}</span></span></div><span class="chip {cls}" data-c>{chip}</span>{b}</li>'
whole=f"""<h3 class="sheet-title">Operating Budget</h3>
<div class="card2"><div class="row"><b>Spring 2027</b><span class="chip prospect" data-bchip>Drafting</span></div><div class="row"><span class="meta">Total</span><b data-gtotal>$11,750</b></div><div class="row"><span class="meta">Split between 47 active members</span><b data-pp2>$250.00 each</b></div><div class="row"><span class="meta">Fall 2026 was</span><b>$237.00 each</b></div></div>
<div class="card2 mt10"><div class="row"><span class="meta">Proposals due</span><b>Fri 5 Feb</b></div><div class="row"><span class="meta">Vote at chapter meeting</span><b>Sun 7 Feb</b></div></div>
<h4>By officer</h4>
<ul class="list">{prow('Rush Chair','3 events','$3,000','In','accepted')}{prow('House Manager','No events','$1,800','In','accepted')}{prow('Scholarship Chair','4 events','$300','In','accepted')}{prow('Fixed costs','National, insurance','$4,200','In','accepted',btn=False)}{prow('Social Chair','<span data-sev>2 events</span>','$2,450','Draft','','data-socrow',False)}</ul>
<h4>By type of cost</h4>
<div class="card2 about"><div class="row"><span class="meta">National fees and insurance</span><b>$4,200</b></div><div class="row"><span class="meta">Food</span><b data-cfood>$2,390</b></div><div class="row"><span class="meta">Supplies</span><b data-csup>$2,360</b></div><div class="row"><span class="meta">Venue</span><b>$1,200</b></div><div class="row"><span class="meta">Entertainment</span><b>$900</b></div><div class="row"><span class="meta">Travel</span><b>$700</b></div></div>
<div class="r-tre"><div class="btnrow mt10"><button class="ghost">Remind Social Chair</button></div><button class="act wide mt10" data-send disabled>Add to the Sun 7 Feb meeting</button>
<p class="hint" data-sendhint>Waiting on 1 proposal: Social Chair. Every proposal must be in first.</p></div>
<div class="scrim" hidden><div class="sheet"><b>Return to <span data-rn>Rush Chair</span>?</b><span class="meta">They can edit and submit again. They are notified with your note.</span><div class="inp">Trim supplies by $200</div><button class="act wide" data-doreturn>Return with note</button><button class="ghost wide" data-close>Cancel</button></div></div>"""

vote=f"""<h3 class="sheet-title">Vote: Operating Budget</h3>
<div class="card2"><div class="row"><b>Spring 2027</b><span class="chip prospect" data-vchip>Opens at the meeting</span></div><div class="row"><span class="meta">Total</span><b data-vtotal>$11,750</b></div><div class="row"><span class="meta">Your share</span><b data-pp3>$250.00</b></div><span class="meta">Open vote during the chapter meeting. Only the <span data-vp>38</span> members marked present can vote, and what it needs to pass is counted from those present, per the bylaws setting.</span></div>
<h4>Where it goes</h4>
<ul class="list">{line('Fixed costs','National, insurance','$4,200')}{line('Rush Chair','3 events','$3,000')}{line('Social Chair','Formal, mixer','$2,450','data-vsoc')}{line('House Manager','Supplies','$1,800')}{line('Scholarship Chair','4 study breaks','$300')}</ul>
<div data-vbtns><div class="btnrow mt10"><button class="act" data-vote="Approve">Approve</button><button class="ghost" data-vote="Reject">Reject</button><button class="ghost" data-vote="Abstain">Abstain</button></div>
<p class="hint"><span data-vn>31</span> of <span data-vp2>38</span> present have voted: 29 approve, 1 reject, 1 abstain. Tap an officer to see their events and costs.</p></div>
<div class="btnrow mt10 r-tre" data-tvb><button class="ghost">Record a show of hands</button><button class="ghost" data-closevote>Close the vote</button></div>
<div class="card2 mt10" data-res hidden><div class="picks"><button class="pick" data-resm="1">Mockup: passed</button><button class="pick on" data-resm="0">Mockup: did not pass</button></div>
<div data-res1 hidden><div class="row"><b>Passed</b><span class="chip accepted">Final</span></div><span class="meta">34 approve, 3 reject, 1 abstain, of 38 present. Saved in the meeting notes. The budget is final.</span></div>
<div data-res0><div class="row"><b>Did not pass</b><span class="chip declined" data-res0chip>Rejected</span></div><span class="meta" data-res0meta>17 approve, 19 reject, 2 abstain, of 38 present. Saved in the meeting notes.</span>
<div class="btnrow r-tre" data-res0btns><button class="ghost" data-retake>Retake the vote</button><button class="act" data-sbask>Send back to officers</button></div></div></div>
<div class="leave upbox mt10" data-vdone hidden><b>Your vote is in</b><span class="meta">You can change it until the vote is closed.</span></div>
<div class="scrim" hidden><div class="sheet"><b>Send back to officers?</b><span class="meta">Officers can change their proposals and submit again. You choose the meeting for the next vote.</span><div class="picks"><button class="pick on" data-one>All officers</button><button class="pick" data-one>Choose which</button></div><label class="fld"><span>Resubmit by</span><div class="inp">Fri 12 Feb · 9:00 pm</div></label><label class="fld"><span>Next vote at</span><div class="inp">Chapter meeting · Sun 14 Feb ▾</div></label><div class="inp">Cut $600. Social and Rush, please trim.</div><button class="act wide" data-sbdo>Send back</button><button class="ghost wide" data-close>Cancel</button></div></div>"""

req=f"""<h3 class="sheet-title">Request proposals</h3>
<label class="fld"><span>Budget</span><div class="inp">Operating Budget ▾</div></label>
<label class="fld"><span>Term</span><div class="inp">Spring 2027 ▾</div></label>
<label class="fld"><span>Proposals due</span><div class="inp">Fri 5 Feb · 9:00 pm</div></label>
<label class="fld"><span>Vote at chapter meeting</span><div class="inp">Sun 7 Feb · 7:00 pm ▾</div><small>Picks from meetings the Commander has put on the calendar.</small></label>
<div class="card2"><span class="meta">From budget settings, set by an admin</span><div class="row"><span class="meta">Who submits</span><b>5 offices</b></div><div class="row"><span class="meta">Split between</span><b>All active members</b></div><div class="row"><span class="meta">Amounts</span><b>Round to $10</b></div></div>
<label class="fld"><span>Message (optional)</span><div class="inp ph">Anything officers should know</div></label>
<div data-reqbtn><button class="act wide" data-req>Request from 5 officers</button></div>
<div class="leave upbox mt10" data-reqdone hidden><b>Requested</b><span class="meta">Each officer was notified and has a proposal to fill in, due Fri 5 Feb.</span></div>"""

sett=f"""<h3 class="sheet-title">Budget settings</h3>
<p class="hint nomt">Set once by an admin. Every term's Operating Budget is built the same way.</p>
<label class="fld"><span>Budget</span><div class="inp">Operating Budget</div></label>
<div class="fld"><span>Decided by</span><div class="picks"><button class="pick on" data-one>Chapter vote</button><button class="pick" data-one>Housing Corporation sign-off</button><button class="pick" data-one>Sign-off, then vote</button></div></div>
<div class="fld"><span>When the vote happens</span><div class="picks"><button class="pick on" data-one>At a chapter meeting</button><button class="pick" data-one>Any time, no meeting</button></div><small>"Any time" is for organizations that allow voting outside a meeting.</small></div>
<div class="fld"><span>How the vote is taken</span><div class="picks"><button class="pick on" data-one>Open, on phones</button><button class="pick" data-one>Open, hands counted</button><button class="pick" data-one>Secret ballot</button></div></div>
<div class="fld"><span>Split the total between</span><div class="picks"><button class="pick on" data-one>All active members</button><button class="pick" data-one>House residents only</button><button class="pick" data-one>Don't split</button></div></div>
<div class="fld"><span>Amounts</span><div class="picks"><button class="pick on" data-one>Round to $10</button><button class="pick" data-one>To the dollar</button></div></div>
<div class="fld"><span>Types of cost</span><div class="picks"><button class="pick on" data-multi>Food</button><button class="pick on" data-multi>Supplies</button><button class="pick on" data-multi>Venue</button><button class="pick on" data-multi>Entertainment</button><button class="pick on" data-multi>Travel</button><button class="pick on" data-multi>National fees and insurance</button><button class="pick" data-multi>+ Add</button></div></div>
<div class="fld"><span>Offices that submit a proposal</span><div class="picks"><button class="pick on" data-multi>Rush Chair</button><button class="pick on" data-multi>Social Chair</button><button class="pick on" data-multi>House Manager</button><button class="pick on" data-multi>Scholarship Chair</button><button class="pick on" data-multi>Fixed costs (treasurer)</button></div></div>
<div class="card2"><span class="meta">Chapter settings, from the bylaws</span><div class="row"><span class="meta">Who votes</span><b>Brothers and candidates</b></div><div class="row"><span class="meta">Quorum</span><b>Half of active members</b></div><div class="row"><span class="meta">Needed to pass</span><b>Not set yet</b></div></div>"""

def att(n,on=True):
    return f'<button class="pick{" on" if on else ""}" data-att>{n}</button>'
meet=f"""<h3 class="sheet-title">Chapter meeting</h3>
<div class="card2"><div class="row"><b>Sun 7 Feb · 7:00 pm</b><span class="chip prospect">In progress</span></div><span class="meta">Chapter room · set by the Commander · notes by the Clerk</span></div>
<h4>Who is here</h4>
<div class="card2"><div class="row"><span class="meta">Present</span><b><span data-present>38</span> of 47 active members</b></div><div class="row"><span class="meta">Quorum · half, so 24</span><span class="chip accepted" data-quo>Met</span></div>
<div class="picks">{att('Cal M.')}{att('Dev P.')}{att('Eli T.')}{att('Jordan K.',False)}{att('Marcus L.')}{att('Noah B.')}<button class="pick">41 more…</button></div></div>
<p class="hint">The Clerk taps each member who is present. Someone who arrives before a vote closes can be marked present and vote. After it closes, he cannot.</p>
<h4>Agenda and notes</h4>
<ul class="list"><li class="it"><span class="rnum">1</span><div class="body"><b>Officer reports</b><span class="meta">Rush dates confirmed. House cleanup moved to the 20th.</span></div></li>
<li class="it"><span class="rnum">2</span><div class="body"><b>Operating Budget · Spring 2027</b><span class="meta" data-mbud><span data-mtotal>$11,750</span> · <span data-mpp>$250.00</span> each · not voted yet</span></div><button class="act sm" data-startvote>Start vote</button></li>
<li class="it"><span class="rnum">3</span><div class="body"><b>Other business</b><span class="meta ph">Tap to add notes</span></div></li></ul>
<div class="inp ph mt10">Add a note or an agenda item</div>
<p class="hint">The presiding officer or the treasurer starts and closes the vote. The budget and each vote's result are saved in this meeting's notes.</p>"""

rsub=f"""<h3 class="sheet-title">Ask to be paid back</h3>
<label class="fld"><span>Amount</span><div class="inp">$ 86.40</div><small>The exact receipt amount, not rounded.</small></label>
<label class="fld"><span>What it was</span><div class="inp">Snacks and drinks for the mixer</div></label>
<label class="fld"><span>Date bought</span><div class="inp">Fri 5 Mar</div></label>
<div class="fld"><span>Which office</span><div class="picks"><button class="pick on" data-one>Social Chair</button><button class="pick" data-one>Rush Chair</button><button class="pick" data-one>House Manager</button><button class="pick" data-one>Scholarship Chair</button></div></div>
<div class="fld"><span>Receipt</span><div class="inp">receipt-mixer.jpg · <span class="meta">Add another</span></div></div>
<div data-rsbtn><p class="hint nomt">Goes to Sam R., the current Social Chair.</p><button class="act wide" data-rsub>Send</button></div>
<div class="leave upbox mt10" data-rsdone hidden><b>Sent to Sam R., Social Chair</b><span class="meta">He approves it first, then the treasurer pays you back.</span></div>"""

def assign(evn,c,b,sp,on=False):
    return f'<li class="it"><div class="body"><b>{evn} · {c}</b><span class="meta">{b} budgeted · {sp} spent</span></div><button class="pick{" on" if on else ""}" data-one2>Use</button></li>'
rapp=f"""<h3 class="sheet-title">Receipt to review</h3>
<div class="card2"><div class="row"><b>Marcus L.</b><b class="amt">$86.40</b></div><span class="meta">Snacks and drinks for the mixer · bought Fri 5 Mar · 1 receipt photo</span><div class="btnrow"><button class="ghost">View receipt</button></div></div>
<h4>Charge it to</h4>
<ul class="list">{assign('Mixer','Food','$250','$0',True)}{assign('Mixer','Supplies','$200','$41.20')}{assign('Spring Formal','Entertainment','$500','$0')}<li class="it taken"><div class="body"><b>Alumni tailgate · Food</b><span class="meta">$150 budgeted · on hold, event not approved</span></div></li></ul>
<p class="hint">You approve that it is a real expense for your budget and say which line it comes out of.</p>
<div data-rabtn class="btnrow mt10"><button class="ghost">Reject</button><button class="act" data-rapp>Approve</button></div>
<div class="leave upbox mt10" data-radone hidden><b>Approved, sent to the treasurer</b><span class="meta">Mixer · Food now shows $86.40 spent of $250.</span></div>
<h4>My budget so far</h4>
<div class="card2 about"><div class="row"><span class="meta">Mixer</span><b><span data-mxs>$41.20</span> of $450</b></div><div class="row"><span class="meta">Spring Formal</span><b>$0 of $2,000</b></div></div>"""

rtre=f"""<h3 class="sheet-title">Reimbursements</h3>
<h4>Approved by an officer · 2</h4>
<div class="card2"><div class="row"><b>Marcus L.</b><b class="amt">$86.40</b></div><span class="meta">Social Chair · Mixer · Food. Approved by Sam R.</span><div class="btnrow" data-rtbtn><button class="ghost" data-rt="Credited to his account">Credit instead</button><button class="act" data-rt="Paid back">Mark paid back</button></div><span class="chip accepted" data-rtchip hidden></span></div>
<div class="card2 mt10"><div class="row"><b>Dev P.</b><b class="amt">$41.20</b></div><span class="meta">Social Chair · Mixer · Supplies. Approved by Sam R.</span><div class="btnrow"><button class="ghost">Credit instead</button><button class="act">Mark paid back</button></div></div>
<p class="hint">The treasurer pays back the brother who submitted the receipt, then marks it here. A credit against what he owes, such as dues, is the alternative.</p>
<div class="pending mt10"><b>QuickBooks, later</b><span class="meta">Once connected, a credit would post to the brother's account and debit the expense account. That needs each type of cost matched to an expense account and each brother matched to a customer. Set up at a later time.</span></div>"""

A=[phone('Budgets','Every budget for the term',lst,'More'),phone('My proposal','An officer plans events and their costs',mine),phone('Add an event','Costs by type, in $10 steps',add,'My proposal'),phone('Returned for changes','The treasurer sent it back with a note',ret),
   phone('The whole budget','Treasurer: total, per person, deadlines',whole),phone('Chapter meeting','Clerk: attendance, quorum, notes, vote',meet,'Calendar'),phone('The vote','Taken during the meeting',vote,'Chapter meeting')]
C=[phone('Request proposals','Treasurer starts each term\'s budget',req),phone('Budget settings','Admin, set once',sett,'Settings')]
B=[phone('Ask to be paid back','Any brother, with a receipt',rsub,'More'),phone('Officer approves','And charges it to a budget line',rapp,'My proposal'),phone('Treasurer pays back','The brother who submitted the receipt',rtre,'More')]
extra='''
.amt { font: 600 14px var(--mono); white-space: nowrap; } .mt10 { margin-top: 10px; } .inp.ph { color: var(--muted); } .nomt { margin-top: 0; }
.r-tre { display: none !important; } body.v-tre .r-tre { display: revert !important; } body.v-tre button.r-tre.wide { display: block !important; } body.v-tre div.r-tre { display: block !important; } body.v-tre div.btnrow.r-tre { display: flex !important; } body.v-tre div.btnrow.r-tre[hidden] { display: none !important; }
.seg.rolesw2 { grid-template-columns: 1fr 1fr 1fr; width: 420px !important; max-width: 100%; } .card2[hidden], .leave[hidden], .chip[hidden], [data-pedit][hidden], [data-vbtns][hidden], [data-rsbtn][hidden], [data-reqbtn][hidden], [data-res1][hidden], [data-res0][hidden], .btnrow[hidden] { display: none !important; }
.act:disabled { opacity: .45; cursor: default; }
.evh { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin: 10px 2px 6px; } .evh .meta { display: block; } .it.sub { padding-top: 7px; padding-bottom: 7px; font-size: 14px; } .it.sub .amt { font-weight: 500; }
.stepper { display: flex; align-items: center; gap: 8px; } .stepper b { min-width: 44px; text-align: center; } .stepper button { min-width: 32px; padding: 4px 0; }
.it .pick { flex: 0 0 auto; } .rnum { flex: 0 0 28px; height: 28px; border-radius: 8px; background: var(--idle-soft); display: grid; place-items: center; font: 700 13px var(--display); } .meta.ph { font-style: italic; } .it.taken { opacity: .55; }
'''
html=f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rho Call budget mockup</title>
<meta name="claude:search" content="A design mockup of submitting and approving a budget in a chapter management app on a phone. Twelve phone frames show the list of budgets, an officer's proposal built from events, adding an event with costs, a returned proposal, the treasurer's view with a per-person amount, the members' vote, budget setup, and the reimbursement steps from receipt to treasurer. A switch compares an officer, the treasurer and a member. Uses made-up people and amounts.">
{head_links}<style>{css}{extra}</style></head><body><main>
<header><p class="eyebrow">Mockup · made-up people and amounts · 11 Dec 2026</p><h1>Budgets and reimbursements on a phone</h1>
<p class="lede">Officers plan events and attach costs to them. The treasurer collects the proposals into one budget with a per-person amount, the active members vote on it at a chapter meeting, and receipts are later charged against the same lines.</p></header>
<section><div><p class="eyebrow">Phone</p><h2>Building the budget</h2></div>
<div class="rushbar rolebar"><span><b>Viewing as</b> A member votes and submits receipts. An officer writes a proposal and approves receipts. The treasurer runs the budget.</span><div class="seg sm rolesw2"><button class="on" data-role="off">Officer</button><button data-role="tre">Treasurer</button><button data-role="mem">Member</button></div></div>
<div class="phones">{''.join(A)}</div>
<p class="note">Try it: tap + or − on "Add an event", then "Add to my proposal", then "Submit to the treasurer". Switch to Treasurer and add the budget to the meeting. On Chapter meeting, tap names to change who is present, then "Start vote". Then vote. As Treasurer, tap "Close the vote" to see a result, retake the vote, or send the budget back to officers.</p></section>
<section><div><p class="eyebrow">Phone</p><h2>Spending against it</h2></div>
<div class="phones">{''.join(B)}</div></section>
<section><div><p class="eyebrow">Phone</p><h2>Starting a budget, and the settings behind it</h2></div>
<div class="phones">{''.join(C)}</div></section>
<section><div><p class="eyebrow">Suggestion</p><h2>How to split up the budget</h2></div>
<div class="tablewrap"><table><thead><tr><th>Level</th><th>What it is</th><th>Example</th></tr></thead><tbody>
<tr><td>Officer</td><td>Whose budget it is. This is what a brother picks on a receipt</td><td>Social Chair, House Manager, Fixed costs (treasurer)</td></tr>
<tr><td>Event, or general</td><td>What the money is planned around. Officers who run events list them; others use general lines</td><td>Spring Formal, Study break 2, or "general" for house supplies</td></tr>
<tr><td>Type of cost</td><td>One short list shared by the whole chapter. This is what later matches a QuickBooks expense account</td><td>Food, Supplies, Venue, Entertainment, Travel, National fees and insurance</td></tr>
</tbody></table></div>
<p class="note">Keeping the type-of-cost list short and shared is the important part: it lets the treasurer see total food spending across every officer, and it gives QuickBooks a fixed set of accounts to match.</p></section>
<section><div><p class="eyebrow">Honest gaps</p><h2>Built, and not</h2></div>
<div class="cols">
<div class="card"><h3>Already built</h3><p>Officer proposals with lines, returning with a note, a vote of the group that makes the budget final, open or secret, and the receipt chain: brother submits to an officer's budget, officer approves and picks the line, treasurer pays back or credits. Laptop layout, not yet clicked through.</p></div>
<div class="card"><h3>New, no database change</h3><p>The phone layout, rounding amounts to $10, and showing spent against budgeted on each line.</p></div>
<div class="card"><h3>New, needs a database change</h3><p>Deadlines for proposals, tying the vote to a chapter meeting, the split setting and per-person amount, holding money for unapproved events, events tied to budget lines and proposed on the calendar, and a shared list of cost types. Today the category is a typed box.</p></div>
<div class="card"><h3>Still to settle</h3><p>What a vote needs to pass, which comes from the bylaws. Whether the budget or the calendar is finalized first; until then, money for an event that is proposed but not approved is held. </p></div>
<div class="card"><h3>Other parts this needs</h3><p>Chapter meetings as a kind of event the Commander sets; the Clerk's attendance list with a quorum check; meeting notes with agenda items; a vote started inside a meeting and counted from those present; and budget settings an admin sets once. None of these is built. The app has events, votes with a quorum number, and the budget itself, so they are extensions of what exists.</div>
<div class="card"><h3>QuickBooks, later</h3><p>Not connected. When it is, each type of cost has to be matched to an expense account and each brother to a customer. A brother's record already has a place for his customer number; cost types have nowhere to store an account yet.</p></div>
</div></section>
</main>
<script>
var voteN = 1;
document.addEventListener('click', function (e) {{
  var t = e.target.closest('[data-role],[data-one],[data-one2],[data-multi],[data-step],[data-addev],[data-psubmit],[data-send],[data-return],[data-doreturn],[data-close],[data-vote],[data-rsub],[data-rapp],[data-rt],[data-att],[data-startvote],[data-req],[data-closevote],[data-resm],[data-retake],[data-sbask],[data-sbdo]'); if (!t) return;
  var q = function (s) {{ return document.querySelector(s); }};
  var money = function (n) {{ return '$' + n.toLocaleString('en-US'); }};
  if (t.dataset.role) {{ document.body.classList.toggle('v-tre', t.dataset.role === 'tre'); document.querySelectorAll('[data-role]').forEach(function (b) {{ b.classList.toggle('on', b === t); }}); return; }}
  if (t.hasAttribute('data-multi')) {{ t.classList.toggle('on'); return; }}
  if (t.hasAttribute('data-one')) {{ t.parentNode.querySelectorAll('.pick').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); return; }}
  if (t.hasAttribute('data-one2')) {{ t.closest('ul').querySelectorAll('.pick').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); return; }}
  if (t.dataset.step) {{ var nb = t.closest('li').querySelector('[data-n]'), v = Math.max(0, +nb.textContent.replace(/[^0-9]/g, '') + +t.dataset.step); nb.textContent = money(v); var tot = 0; document.querySelectorAll('[data-costs] [data-n]').forEach(function (x) {{ tot += +x.textContent.replace(/[^0-9]/g, ''); }}); q('[data-evtotal]').textContent = money(tot); return; }}
  if (t.hasAttribute('data-addev')) {{ var rows = '', et = 0, food = 0, sup = 0; document.querySelectorAll('[data-costs] [data-cost]').forEach(function (li) {{ var n = +li.querySelector('[data-n]').textContent.replace(/[^0-9]/g, ''), nm = li.querySelector('b').textContent; if (!n) return; et += n; if (nm === 'Food') food = n; if (nm === 'Supplies') sup = n; rows += '<li class="it sub"><div class="body"><span>' + nm + '</span></div><span class="amt">' + money(n) + '</span></li>'; }});
    q('[data-pevents]').insertAdjacentHTML('beforeend', '<div class="evh"><div><b>Alumni tailgate</b><span class="meta">Sat 24 Apr · Proposed</span></div><b class="amt">' + money(et) + '</b></div><ul class="list">' + rows + '</ul>');
    var g = 11750 + et, pp = '$' + (g / 47).toFixed(2); q('[data-ptotal]').textContent = money(2450 + et); q('[data-socrow] [data-a]').textContent = money(2450 + et); q('[data-sev]').textContent = '3 events'; q('[data-gtotal]').textContent = money(g); q('[data-vtotal]').textContent = money(g); q('[data-mtotal]').textContent = money(g); q('[data-mpp]').textContent = pp; q('[data-vsoc] .amt').textContent = money(2450 + et); q('[data-pp1]').textContent = pp; q('[data-pp2]').textContent = pp + ' each'; q('[data-pp3]').textContent = pp; q('[data-cfood]').textContent = money(2390 + food); q('[data-csup]').textContent = money(2360 + sup); q('[data-added]').hidden = false; t.disabled = true; return; }}
  if (t.hasAttribute('data-psubmit')) {{ q('[data-pedit]').hidden = true; q('[data-pdone]').hidden = false; var pc = q('[data-pchip]'); pc.textContent = 'Submitted'; pc.className = 'chip accepted'; var mc = q('[data-mychip]'); mc.textContent = 'Submitted'; mc.className = 'chip accepted'; q('[data-incount]').textContent = '5 of 5'; var sc0 = q('[data-socrow] [data-c]'); sc0.textContent = 'In'; sc0.className = 'chip accepted'; q('[data-send]').disabled = false; q('[data-sendhint]').textContent = 'All 5 proposals are in.'; return; }}
  if (t.hasAttribute('data-send')) {{ q('[data-bchip]').textContent = 'On the agenda'; q('[data-lchip]').textContent = 'On the agenda'; t.disabled = true; t.textContent = 'On the meeting agenda'; q('[data-sendhint]').textContent = 'Proposals are locked. The vote is started during the meeting.'; document.querySelectorAll('[data-return]').forEach(function (b) {{ b.remove(); }}); return; }}
  if (t.hasAttribute('data-req')) {{ q('[data-reqbtn]').hidden = true; q('[data-reqdone]').hidden = false; return; }}
  if (t.hasAttribute('data-att')) {{ t.classList.toggle('on'); var n = 33 + document.querySelectorAll('[data-att].on').length, ok = n >= 24; q('[data-present]').textContent = n; q('[data-vp]').textContent = n; q('[data-vp2]').textContent = n; return; }}
  if (t.hasAttribute('data-startvote')) {{ t.outerHTML = '<span class="chip prospect">Voting</span>'; q('[data-vchip]').textContent = 'Voting open'; q('[data-mbud]').lastChild.textContent = ' each · vote in progress'; return; }}
  if (t.hasAttribute('data-closevote')) {{ q('[data-vbtns]').hidden = true; q('[data-vdone]').hidden = true; q('[data-tvb]').hidden = true; q('[data-res]').hidden = false; q('[data-vchip]').textContent = 'Vote closed'; return; }}
  if (t.dataset.resm) {{ var p1 = t.dataset.resm === '1'; document.querySelectorAll('[data-resm]').forEach(function (b) {{ b.classList.toggle('on', b === t); }}); q('[data-res1]').hidden = !p1; q('[data-res0]').hidden = p1; return; }}
  if (t.hasAttribute('data-retake')) {{ voteN += 1; q('[data-res]').hidden = true; q('[data-tvb]').hidden = false; q('[data-vbtns]').hidden = false; q('[data-vn]').textContent = '0'; q('[data-vchip]').textContent = 'Vote ' + voteN + ' open'; return; }}
  if (t.hasAttribute('data-sbask')) {{ t.closest('.screen').querySelector('.scrim').hidden = false; return; }}
  if (t.hasAttribute('data-sbdo')) {{ t.closest('.scrim').hidden = true; q('[data-res0chip]').textContent = 'Back with officers'; q('[data-res0meta]').textContent = 'Sent back for changes, due Fri 12 Feb. Next vote at the chapter meeting on Sun 14 Feb. The first result stays in tonight\u2019s notes.'; q('[data-res0btns]').hidden = true; q('[data-bchip]').textContent = 'Drafting again'; q('[data-lchip]').textContent = 'Drafting again'; q('[data-vchip]').textContent = 'Next vote Sun 14 Feb'; return; }}
  if (t.dataset.vote) {{ q('[data-vbtns]').hidden = true; q('[data-vdone]').hidden = false; q('[data-vdone] b').textContent = 'You voted: ' + t.dataset.vote; return; }}
  if (t.hasAttribute('data-rsub')) {{ q('[data-rsbtn]').hidden = true; q('[data-rsdone]').hidden = false; return; }}
  if (t.hasAttribute('data-rapp')) {{ q('[data-rabtn]').hidden = true; q('[data-radone]').hidden = false; q('[data-mxs]').textContent = '$127.60'; return; }}
  if (t.dataset.rt) {{ q('[data-rtbtn]').hidden = true; var c0 = q('[data-rtchip]'); c0.hidden = false; c0.textContent = t.dataset.rt; return; }}
  var scr = t.closest('.screen'), sc = scr.querySelector('.scrim');
  if (t.hasAttribute('data-return')) {{ sc.hidden = false; sc.querySelector('[data-rn]').textContent = t.closest('li').querySelector('b').textContent; sc._li = t.closest('li'); return; }}
  if (t.hasAttribute('data-close')) {{ sc.hidden = true; return; }}
  if (t.hasAttribute('data-doreturn')) {{ sc.hidden = true; var c = sc._li.querySelector('[data-c]'); c.textContent = 'Returned'; c.className = 'chip declined'; sc._li.querySelector('[data-return]').remove(); q('[data-send]').disabled = true; q('[data-sendhint]').textContent = 'Waiting on a returned proposal.'; return; }}
}});
</script>
</body></html>'''
open('index.html','w').write(html)
