src=open('../profile/index.html').read()
css=src[src.index('<style>')+7:src.index('</style>')]
head_links=src[src.index('<link rel="preconnect"'):src.index('<style>')]
H={'Sam R.':210,'Theo W.':180,'Dev P.':20,'Jordan K.':280,'Noah B.':330,'Eli T.':45,'Marcus L.':150,'Cal M.':100,'Ravi S.':250}
def av(n,cls=''):
    ini=''.join(w[0] for w in n.split()[:2])
    return f'<span class="av {cls}" style="--h:{H[n]}">{ini}</span>'
def tabs():
    items=[('Home','M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'),('Checklist','M9 11l3 3 8-8M4 6h3M4 12h3M4 18h3M11 18h9'),('House','M4 21V9l8-6 8 6v12M9 21v-6h6v6'),('More','M5 12h.01M12 12h.01M19 12h.01')]
    return '<nav class="tabs">'+''.join(f'<button class="{"on" if n=="House" else ""}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>{n}</button>' for n,d in items)+'</nav>'
def phone(label, sub, inner, back='House'):
    return f'''<div class="pcol"><p class="plabel"><b>{label}</b><span>{sub}</span></p>
<div class="phone"><div class="screen"><header class="top"><div><span class="meta">‹ {back}</span></div></header><div class="scrollarea">{inner}</div>{tabs()}</div></div></div>'''

def avs(names): return '<span class="avs">'+''.join(av(n) for n in names)+'</span>'
def grp(i, names, pts, size, you=False, state=''):
    chip={'picked':'<span class="chip accepted">Picked</span>','now':'<span class="chip prospect">Picking</span>','':''}[state]
    label=', '.join('You' if n=='Sam R.' else n for n in names)
    return f'<li class="it{" you" if you else ""}"><span class="ord">{i}</span>{avs(names)}<div class="body"><b class="one">{label}</b><span class="meta">{size} · {('avg ' if len(names)>1 else '')}{pts}{'' if len(names)>1 else ' pts'}</span></div>{chip}</li>'
G=[(['Jordan K.','Theo W.','Eli T.'],47.7,'Triple'),(['Sam R.','Marcus L.'],39.5,'Double'),(['Noah B.','Dev P.'],31.5,'Double'),(['Cal M.'],29,'Single'),(['Ravi S.'],26,'Single')]
def order(states=None):
    states=states or {}
    return '<ul class="list">'+''.join(grp(k+1,g[0],g[1],g[2],k==1,states.get(k,'')) for k,g in enumerate(G))+'</ul>'
standings=f"""<h3 class="sheet-title">Room lottery · Spring 2027</h3>
<div class="card2"><span class="meta">Your group</span><div class="row"><div class="row gl">{avs(['Sam R.','Marcus L.'])}<b>You and Marcus L.</b></div><span class="chip prospect">Double</span></div><div class="row"><span class="meta">41 and 38, averaged</span><b>39.5</b></div><div class="row"><span class="meta">Pick position</span><b>2nd of 5 groups</b></div>
<div class="btnrow"><button class="ghost">Invite someone</button><button class="ghost">Leave group</button></div></div>
<p class="hint">Groups can change until they lock Fri 22 Jan, 8:00 pm. The draft opens Sun 24 Jan, 8:00 pm.</p>
<h4>Your 41 points</h4>
<div class="card2 about"><div class="row"><span class="meta">Service hours</span><b>12</b></div><div class="row"><span class="meta">Meeting attendance</span><b>9</b></div><div class="row"><span class="meta">Requirements done</span><b>8</b></div><div class="row"><span class="meta">Seniority · 2 years</span><b>10</b></div><div class="row"><span class="meta">Adjustment · "Ran spring cleanup"</span><b>+2</b></div></div>
<h4>Pick order</h4>
{order()}
<div class="btnrow mt chair"><button class="ghost">Adjust points</button><button class="act">Open the draft</button></div>"""
def cand(names, pts, note, can=True):
    r='<button class="act sm" data-invite>Invite</button>' if can else '<span class="meta">Full</span>'
    return f'<li class="it">{avs(names)}<div class="body"><b class="one">{", ".join(names)}</b><span class="meta">{pts} · {note}</span></div>{r}</li>'
groupsp=f"""<h3 class="sheet-title">Build your group</h3>
<div class="card2"><div class="row"><div class="row gl">{avs(['Sam R.','Marcus L.'])}<b>You and Marcus L.</b></div><span class="chip prospect">Double</span></div><span class="meta">Average 39.5 · can pick a room that sleeps 2</span></div>
<div class="pending" data-invited hidden><b>Invite sent to Cal M. · would not fit</b><span class="meta">If Cal accepts: average 36.0, a group of 3. That makes 2 triples for 1 room set for 3. Yours would have the lower average, so it would be split when groups lock.</span></div>
<p class="hint">Only brothers who signed the contract and entered appear here.</p>
<h4>Looking for a group</h4>
<ul class="list">{cand(['Cal M.'],'29 pts','on their own')}{cand(['Ravi S.'],'26 pts','on their own')}</ul>
<h4>Other groups</h4>
<ul class="list">{cand(['Jordan K.','Theo W.','Eli T.'],'avg 47.7','triple',False)}{cand(['Noah B.','Dev P.'],'avg 31.5','double · room for one more')}</ul>
<h4>Do the groups fit the rooms?</h4>
<div class="card2 about"><div class="row"><span class="meta">Sleeps 3 · 1 room</span><b>1 group</b><span class="chip accepted">Fits</span></div><div class="row"><span class="meta">Sleeps 2 · 2 rooms</span><b>2 groups</b><span class="chip accepted">Fits</span></div><div class="row"><span class="meta">Sleeps 1 · 2 rooms</span><b>2 people</b><span class="chip accepted">Fits</span></div></div>
<p class="hint">A group's points are its members' average. If more groups of one size form than rooms of that size, this shows which group has the lowest average. That group is split when groups lock and its members regroup before the draft.</p>"""
R=[("Crow's Nest",'2A',1,120),('The Bunker','2B',2,190),('Narnia','2C',1,110),('The Penthouse','3A',2,210),('The Fishbowl','3C',3,260)]
def room(name, num, cap, sq, taken='', pick=False, mysize=2):
    if taken: right='<span class="chip">Taken</span>'; cls=' taken'; w=f' · {taken}'
    elif pick and cap==mysize: right=f'<button class="act sm" data-pick="{name}">Pick</button>'; cls=''; w=''
    elif pick: right='<span class="meta">Not your size</span>'; cls=' taken'; w=''
    else: right='<span class="chip accepted">Open</span>'; cls=''; w=''
    return f'<li class="it{cls}" data-room="{name}"><span class="rnum">{cap}</span><div class="body"><b>{name}</b><span class="meta">Sleeps {cap} · {sq} sq ft · #{num}{w}</span></div>{right}</li>'
def rooms(pick, taken):
    return '<ul class="list">'+''.join(room(n,num,c,sq,taken.get(n,''),pick) for n,num,c,sq in R)+'</ul>'
waiting=f"""<h3 class="sheet-title">Room lottery · live</h3>
<div class="count nowbox"><b>Jordan, Theo and Eli are picking</b><span class="meta">Pick 1 of 5 · <span class="mono">12:40</span> left before the turn is skipped</span></div>
<div class="card2 mt10"><div class="row"><b>Your group is next</b><span class="meta">1 pick away</span></div></div>
<h4>Order</h4>
{order({0:'now'})}
<h4>Rooms</h4>{rooms(False,{})}
<div class="btnrow mt chair"><button class="ghost">Skip this group</button><button class="ghost">Pick for them</button><button class="ghost">Pause</button></div>"""
yourturn=f"""<h3 class="sheet-title">Room lottery · live</h3>
<div class="leave upbox" data-up><b>Your group is up</b><span class="meta">Pick 2 of 5 · <span class="mono">14:52</span> left. You or Marcus can pick; the first to confirm decides.</span></div>
<h4>Rooms</h4>{rooms(True,{'The Fishbowl':'Jordan K., Theo W., Eli T.'})}
<p class="hint">The big number is how many the room sleeps. Your group of 2 can pick a room that sleeps 2.</p>
<div class="scrim" hidden><div class="sheet" data-kind="pick"><b>Pick <span data-pr>The Penthouse</span>?</b><span class="meta">For you and Marcus L. This is final. Only a house manager can change it afterwards.</span><button class="act wide" data-confirm>Confirm pick</button><button class="ghost wide" data-close>Cancel</button></div></div>"""
def resrow(name, cap, who):
    return f'<li class="it"><span class="rnum">{cap}</span><div class="body"><b>{name}</b><span class="meta">{who}</span></div></li>'
results=f"""<h3 class="sheet-title">Room lottery · results</h3>
<div class="card2"><div class="row"><b data-fint>Draft finished</b><span class="chip prospect" data-finchip>Not confirmed</span></div><span class="meta" data-finmeta>5 of 5 groups picked Sun 24 Jan, 8:47 pm. Rooms are not final until the house manager confirms them.</span>
<div class="btnrow chair" data-finbtns><button class="ghost">Move someone</button><button class="act" data-askfinal>Confirm rooms</button></div></div>
<div class="card2 mt10" data-inv hidden><div class="picks"><button class="pick on" data-qb="1">QuickBooks connected</button><button class="pick" data-qb="0">Not connected</button></div>
<div data-qbon><div class="row"><b>Room invoices</b><span class="chip prospect" data-invchip>Waiting for treasurer</span></div><span class="meta" data-invmeta>QuickBooks is connected. 9 invoices are ready, and none is created until the treasurer approves.</span>
<div class="btnrow treas" data-invbtns><button class="ghost">Review amounts</button><button class="act" data-invok>Approve and create</button></div></div>
<div data-qboff hidden><div class="row"><b>Room invoices</b><span class="chip prospect" data-invcount>0 of 9 invoiced</span></div><span class="meta">QuickBooks is not connected, so the treasurer invoices each brother by hand and ticks them off here.</span>
<div class="treas"><ul class="list mt10"><li class="it"><div class="body"><b>Jordan K.</b><span class="meta">The Fishbowl · $3,200</span></div><button class="ghost sm" data-inv1>Mark invoiced</button></li><li class="it"><div class="body"><b>Theo W.</b><span class="meta">The Fishbowl · $3,200</span></div><button class="ghost sm" data-inv1>Mark invoiced</button></li><li class="it"><div class="body"><b>Eli T.</b><span class="meta">The Fishbowl · $3,200</span></div><button class="ghost sm" data-inv1>Mark invoiced</button></li><li class="it"><div class="body"><b>Sam R.</b><span class="meta">The Penthouse · $3,200</span></div><button class="ghost sm" data-inv1>Mark invoiced</button></li><li class="it"><div class="body"><b>Marcus L.</b><span class="meta">The Penthouse · $3,200</span></div><button class="ghost sm" data-inv1>Mark invoiced</button></li><li class="it"><div class="body"><b>Noah B.</b><span class="meta">The Bunker · $3,200</span></div><button class="ghost sm" data-inv1>Mark invoiced</button></li><li class="it"><div class="body"><b>Dev P.</b><span class="meta">The Bunker · $3,200</span></div><button class="ghost sm" data-inv1>Mark invoiced</button></li><li class="it"><div class="body"><b>Cal M.</b><span class="meta">Crow's Nest · $3,200</span></div><button class="ghost sm" data-inv1>Mark invoiced</button></li><li class="it"><div class="body"><b>Ravi S.</b><span class="meta">Narnia · $3,200</span></div><button class="ghost sm" data-inv1>Mark invoiced</button></li></ul><div class="btnrow"><button class="ghost">Download the list</button><button class="ghost">Copy</button></div></div></div></div>
<h4>Your room</h4>
<div class="leave"><b>The Penthouse</b><span class="meta">With Marcus L. · sleeps 2 · 210 sq ft · #3A. Covered by the contract you signed.</span></div>
<h4>Everyone</h4>
<ul class="list">{resrow('The Fishbowl',3,'Jordan K., Theo W., Eli T.')}{resrow('The Penthouse',2,'You, Marcus L.')}{resrow('The Bunker',2,'Noah B., Dev P.')}{resrow("Crow's Nest",1,'Cal M.')}{resrow('Narnia',1,'Ravi S.')}</ul>
<p class="hint">The Annex was left out this term. The house manager can move people until rooms are confirmed. Confirming puts everyone on the house's room list.</p>
<div class="scrim" hidden><div class="sheet"><b>Confirm Spring 2027 rooms?</b><span class="meta">9 people in 5 rooms go onto the room list and everyone is notified. The treasurer then approves the invoices in QuickBooks, or gets a list of who to invoice by hand. After this, a move is a correction with a reason.</span><button class="act wide" data-final>Confirm rooms</button><button class="ghost wide" data-close>Cancel</button></div></div>"""
setup="""<h3 class="sheet-title">Set up a lottery</h3>
<label class="fld"><span>House</span><div class="inp">Chapter house ▾</div></label>
<label class="fld"><span>For term</span><div class="inp">Spring 2027 ▾</div></label>
<label class="fld"><span>Enter by</span><div class="inp">Fri 15 Jan · 8:00 pm</div><small>After this you set how many people go in each room.</small></label>
<div class="fld"><span>To enter, a member must have signed</span><div class="inp">Spring 2027 housing contract ▾</div><small>Only people who have signed can enter. Choose "Nothing" to skip this.</small></div>
<div class="fld"><span>Beds</span><div class="picks"><button class="pick on" data-one>Must equal people entered</button><button class="pick" data-one>Empty beds allowed</button></div></div>
<label class="fld"><span>Groups lock</span><div class="inp">Fri 22 Jan · 8:00 pm</div></label>
<label class="fld"><span>Draft opens</span><div class="inp">Sun 24 Jan · 8:00 pm</div></label>
<div class="fld"><span>Groups</span><div class="picks"><button class="pick on" data-one>Allowed, points averaged</button><button class="pick" data-one>Everyone picks alone</button></div></div>
<div class="fld"><span>Too many groups of one size</span><div class="picks"><button class="pick on" data-one>Lowest average splits</button><button class="pick" data-one>I decide</button></div><small>Split members regroup between lock and draft. You place anyone left over.</small></div>
<div class="fld"><span>Time for each pick</span><div class="picks"><button class="pick" data-one>5 min</button><button class="pick on" data-one>15 min</button><button class="pick" data-one>1 hr</button><button class="pick" data-one>24 hr</button><button class="pick" data-one>No limit</button></div><small>When time runs out the turn is skipped. A skipped group can pick any time after.</small></div>
<div class="fld"><span>Points count</span><div class="picks"><button class="pick on" data-multi>Service hours</button><button class="pick on" data-multi>Attendance</button><button class="pick on" data-multi>Requirements done</button><button class="pick on" data-multi>Seniority</button></div><small>From the last 2 terms. Weights can be changed per lottery.</small></div>
<button class="act wide">Open for entries</button>"""
enter=f"""<h3 class="sheet-title">Room lottery · Spring 2027</h3>
<div class="leave upbox" data-enterbox><b>Enter by Fri 15 Jan</b><span class="meta">Two steps: sign next term's housing contract, then enter. No entry, no pick.</span></div>
<h4>To enter</h4>
<ul class="list"><li class="it"><span class="rnum">1</span><div class="body"><b>Sign the housing contract</b><span class="meta" data-signmeta>Spring 2027 · not signed</span></div><button class="act sm" data-sign>Sign</button></li>
<li class="it"><span class="rnum">2</span><div class="body"><b>Enter the lottery</b><span class="meta" data-entmeta>Opens once you have signed</span></div><button class="act sm" data-enter disabled>Enter</button></li></ul>
<div class="card2 chair mt10"><span class="meta">House manager</span><div class="row"><span class="meta">Signed and entered</span><b>8</b></div><div class="row"><span class="meta">Signed, not entered</span><b>1</b></div><div class="row"><span class="meta">Contract sent, not signed</span><b>3</b></div><div class="btnrow"><button class="ghost">Remind the 4</button></div></div>
<h4>Entered so far · <span data-entn>8</span></h4>
<ul class="list">{''.join(f'<li class="it">{av(n)}<div class="body"><b>{n}</b></div><span class="chip accepted">In</span></li>' for n in ['Jordan K.','Theo W.','Marcus L.','Noah B.','Cal M.'])}<li class="it"><div class="body"><span class="meta">and the rest</span></div></li></ul>
<h4>What happens next</h4>
<div class="card2 about"><div class="row"><span class="meta">Now</span><b>Sign the contract</b></div><div class="row"><span class="meta">Fri 15 Jan</span><b>Entries close</b></div><div class="row"><span class="meta">After that</span><b>Rooms are set</b></div><div class="row"><span class="meta">Fri 22 Jan</span><b>Groups lock</b></div><div class="row"><span class="meta">Sun 24 Jan</span><b>Draft night</b></div></div>
<p class="hint">You can pull out of the lottery until entries close. Pulling out does not cancel a signed contract; ask the house manager.</p>"""
def bedrow(name,num,cap,n):
    return f'<li class="it" data-cap="{cap}"><div class="body"><b>{name}</b><span class="meta">#{num} · fits up to {cap}</span></div><span class="stepper"><button class="ghost sm" data-step="-1">−</button><b data-n>{n}</b><button class="ghost sm" data-step="1">+</button></span></li>'
beds=f"""<h3 class="sheet-title">Set the rooms</h3>
<div class="card2"><div class="row"><b>9 people entered</b><span class="meta">Entries closed Fri 15 Jan</span></div><div class="row"><span class="meta">Beds in this lottery</span><b><span data-beds>9</span> of 9</b></div><div class="row"><span class="meta" data-bedmsg>Beds match the people entered.</span><span class="chip accepted" data-bedchip>Matches</span></div></div>
<h4>People per room this term</h4>
<ul class="list" data-bedlist>{bedrow('The Fishbowl','3C',3,3)}{bedrow('The Annex','3B',3,0)}{bedrow('The Penthouse','3A',2,2)}{bedrow('The Bunker','2B',2,2)}{bedrow("Crow's Nest",'2A',1,1)}{bedrow('Narnia','2C',1,1)}</ul>
<p class="hint">Set a room to 0 to leave it out. Members then form groups that fit: here one triple, two doubles and two singles.</p>
<button class="act wide" data-bedsave>Open group building</button>"""
p0=phone('Enter the lottery','Sign the contract, then enter by the deadline',enter)
p5b=phone('Set the rooms','House manager only, after entries close',beds)
p1=phone('Before the draft','Your group, points and pick order',standings)
p1b=phone('Build your group','Average points for a double or triple',groupsp,'Lottery')
p2=phone('Draft night: waiting','Updates by itself every few seconds',waiting)
p3=phone('Draft night: your turn','Pick a room for the group, confirm',yourturn)
p4=phone('Results','Who is in each room, then confirm',results)
p5=phone('Set up','House manager only',setup)
extra='''
.ord { flex: 0 0 18px; font: 600 12px var(--mono); color: var(--muted); text-align: right; } .it.you { background: var(--accent-soft); } .gl { justify-content: flex-start; gap: 8px; } b.one { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .it .avs .av { width: 24px; height: 24px; font-size: 9px; }
.treas { display: none !important; } body.treasview .btnrow.treas { display: flex !important; } body.treasview div.treas { display: block !important; } [data-qbon][hidden], [data-qboff][hidden] { display: none; } .card2[hidden] { display: none !important; } .seg.rolesw2 { grid-template-columns: 1fr 1fr 1fr; width: 380px; max-width: 100%; }
.stepper { display: flex; align-items: center; gap: 8px; } .stepper b { min-width: 14px; text-align: center; } .stepper button { min-width: 32px; padding: 4px 0; }
.rnum { flex: 0 0 40px; height: 40px; border-radius: 10px; background: var(--idle-soft); display: grid; place-items: center; font: 700 14px var(--display); }
.it.taken { opacity: .55; } .it.mine { background: var(--good-soft); opacity: 1; }
.nowbox { text-align: left; background: var(--accent-soft); border-color: var(--accent); } .nowbox b { color: var(--accent); font-size: 17px; }
.upbox { background: var(--good-soft); border-color: var(--good); margin: 0; } .upbox b { color: var(--good); font-size: 18px; }
.mono { font-family: var(--mono); } .mt10 { margin-top: 10px; } .rolesw2 { width: 260px !important; }
'''
html=f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rho Call housing lottery mockup</title>
<meta name="claude:search" content="A design mockup of a room lottery in a chapter management app on a phone. Eight phone frames show entering the lottery, a member's group, points and pick order, building a group, the live draft while waiting, picking a room on your turn, the results, and the house manager's setup. A switch compares a member and a house manager. Uses made-up people.">
{head_links}<style>{css}{extra}</style></head><body><main>
<header><p class="eyebrow">Mockup · made-up people · 11 Dec 2026</p><h1>Housing lottery on a phone</h1>
<p class="lede">A first proposal to react to, not the built app. Brothers group up, average their points, and groups pick rooms in points order. Rooms show the names the brothers use. It follows the decisions already recorded in the plan: points from activity, seniority and adjustments; a live draft; a skip rule; an optional timer.</p></header>
<section><div><p class="eyebrow">Phone</p><h2>Eight screens</h2></div>
<div class="rushbar rolebar"><span><b>Viewing as</b> A member watches and picks. A house manager sets it up, adjusts points, and can skip or pick for someone. The treasurer approves invoices.</span><div class="seg sm rolesw2"><button class="on" data-role="member">Member</button><button data-role="chair">House manager</button><button data-role="treas">Treasurer</button></div></div>
<div class="phones">{p0}{p1}{p1b}{p2}{p3}{p4}{p5}{p5b}</div>
<p class="note">Try it: tap Invite on "Build your group", and on "your turn" tap Pick on a room and confirm. On Results, confirm the rooms as House manager, then switch to Treasurer to approve the invoices. Tap "Not connected" on that card to see the by-hand list. Switch to House manager to see the extra controls.</p></section>
<section><div><p class="eyebrow">Honest gaps</p><h2>What this would take</h2></div>
<div class="cols">
<div class="card"><h3>The database part exists</h3><p>Tables for lotteries, entrants, picks and point adjustments are already in the dev database, along with the rule that only the member whose turn it is can pick and that a full room cannot be picked.</p></div>
<div class="card"><h3>No screens or points yet</h3><p>Nothing a person can see is built: no setup, no order, no draft board, no results. The points calculation is also not written.</p></div>
<div class="card"><h3>Groups need a database change</h3><p>The lottery tables assume one person makes one pick. Groups that average points and pick a whole room together need those tables changed, which waits on the database hold.</p></div>
<div class="card"><h3>Contracts come after rooms today</h3><p>As built, a housing contract can only be sent to people who already have a room for that term. Signing before the lottery means sending it to a chosen list of people instead, and having the lottery check who has signed.</p></div>
<div class="card"><h3>Room names are already there</h3><p>Each room already stores a name and a number, so showing the name first is only a display choice.</p></div>
<div class="card"><h3>Optional by design</h3><p>A house can skip the lottery entirely and have the house manager assign rooms directly, which already works today.</p></div>
</div></section>
</main>
<script>
document.addEventListener('click', function (e) {{
  var t = e.target.closest('[data-role],[data-pick],[data-confirm],[data-close],[data-one],[data-multi],[data-invite],[data-step],[data-enter],[data-sign],[data-askfinal],[data-final],[data-invok],[data-qb],[data-inv1]'); if (!t) return;
  if (t.dataset.role) {{ document.body.classList.toggle('chairview', t.dataset.role === 'chair'); document.body.classList.toggle('treasview', t.dataset.role === 'treas'); document.querySelectorAll('[data-role]').forEach(function (b) {{ b.classList.toggle('on', b === t); }}); return; }}
  if (t.hasAttribute('data-invite')) {{ t.closest('.scrollarea').querySelector('[data-invited]').hidden = false; t.outerHTML = '<span class="chip prospect">Invited</span>'; return; }}
  if (t.hasAttribute('data-sign')) {{ var sa0 = t.closest('.scrollarea'); sa0.querySelector('[data-signmeta]').textContent = 'Spring 2027 · signed today'; sa0.querySelector('[data-entmeta]').textContent = 'Ready'; sa0.querySelector('[data-enter]').disabled = false; t.outerHTML = '<span class="chip accepted">Signed</span>'; return; }}
  if (t.hasAttribute('data-enter')) {{ var sa = t.closest('.scrollarea'), bx = sa.querySelector('[data-enterbox]'); bx.querySelector('b').textContent = 'You are entered'; bx.querySelector('.meta').textContent = 'You can pull out until Fri 15 Jan.'; sa.querySelector('[data-entn]').textContent = '9'; sa.querySelector('[data-entmeta]').textContent = 'Entered today'; t.outerHTML = '<span class="chip accepted">In</span>'; return; }}
  if (t.dataset.step) {{ var li = t.closest('li'), nb = li.querySelector('[data-n]'), v = Math.max(0, Math.min(+li.dataset.cap, +nb.textContent + +t.dataset.step)); nb.textContent = v; var sa2 = t.closest('.scrollarea'), tot = 0; sa2.querySelectorAll('[data-n]').forEach(function (x) {{ tot += +x.textContent; }}); sa2.querySelector('[data-beds]').textContent = tot; var ok = tot === 9, chip = sa2.querySelector('[data-bedchip]'); chip.textContent = ok ? 'Matches' : (tot > 9 ? (tot - 9) + ' too many' : (9 - tot) + ' short'); chip.className = 'chip ' + (ok ? 'accepted' : 'declined'); sa2.querySelector('[data-bedmsg]').textContent = ok ? 'Beds match the people entered.' : 'Beds must equal the 9 people entered.'; sa2.querySelector('[data-bedsave]').disabled = !ok; return; }}
  if (t.hasAttribute('data-multi')) {{ t.classList.toggle('on'); return; }}
  if (t.hasAttribute('data-one')) {{ t.parentNode.querySelectorAll('.pick').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); return; }}
  var scr = t.closest('.screen'), sc = scr.querySelector('.scrim');
  if (t.hasAttribute('data-askfinal')) {{ sc.hidden = false; return; }}
  if (t.hasAttribute('data-final')) {{ sc.hidden = true; scr.querySelector('[data-fint]').textContent = 'Spring 2027 rooms are final'; var fc = scr.querySelector('[data-finchip]'); fc.textContent = 'Confirmed'; fc.className = 'chip accepted'; scr.querySelector('[data-finmeta]').textContent = 'Confirmed by the house manager Mon 25 Jan, 9:10 am. Everyone has been notified.'; scr.querySelector('[data-finbtns]').innerHTML = '<button class="ghost">Correct a room</button>'; scr.querySelector('[data-inv]').hidden = false; return; }}
  if (t.dataset.qb) {{ var on = t.dataset.qb === '1'; scr.querySelectorAll('[data-qb]').forEach(function (b) {{ b.classList.toggle('on', b === t); }}); scr.querySelector('[data-qbon]').hidden = !on; scr.querySelector('[data-qboff]').hidden = on; return; }}
  if (t.hasAttribute('data-inv1')) {{ t.outerHTML = '<span class="chip accepted">Invoiced</span>'; var c = scr.querySelector('[data-invcount]'), n = scr.querySelectorAll('[data-qboff] .chip.accepted').length; c.textContent = n + ' of 9 invoiced'; if (n === 9) c.className = 'chip accepted'; return; }}
  if (t.hasAttribute('data-invok')) {{ var ic = scr.querySelector('[data-invchip]'); ic.textContent = 'Created'; ic.className = 'chip accepted'; scr.querySelector('[data-invmeta]').textContent = 'Approved by the treasurer Mon 25 Jan, 2:15 pm. 9 invoices created in QuickBooks.'; scr.querySelector('[data-invbtns]').remove(); return; }}
  if (t.dataset.pick) {{ sc.hidden = false; sc.querySelector('.sheet').hidden = false; sc.querySelector('[data-pr]').textContent = t.dataset.pick; return; }}
  if (t.hasAttribute('data-close')) {{ sc.hidden = true; return; }}
  var r = sc.querySelector('[data-pr]').textContent, li = scr.querySelector('[data-room="' + r + '"]'); sc.hidden = true;
  li.classList.add('mine'); li.querySelector('.act').outerHTML = '<span class="chip accepted">Yours</span>';
  scr.querySelectorAll('[data-pick]').forEach(function (b) {{ b.remove(); }});
  var up = scr.querySelector('[data-up]'); up.querySelector('b').textContent = 'Your group picked ' + r; up.querySelector('.meta').textContent = 'Noah B. and Dev P. are picking next.';
}});
</script>
</body></html>'''
open('index.html','w').write(html)
