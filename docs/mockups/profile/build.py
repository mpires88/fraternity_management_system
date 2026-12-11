src=open('../rush/index.html').read()
css=src[src.index('<style>')+7:src.index('</style>')]
head_links=src[src.index('<link rel="preconnect"'):src.index('<style>')]
H={'Sam Rivera':210,'Theo W.':180,'Dev P.':20,'Jordan K.':280,'Noah B.':330}
def av(n,cls=''):
    ini=''.join(w[0] for w in n.split()[:2])
    return f'<span class="av {cls}" style="--h:{H[n]}">{ini}</span>'
def tabs():
    items=[('Home','M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'),('Checklist','M9 11l3 3 8-8M4 6h3M4 12h3M4 18h3M11 18h9'),('House','M4 21V9l8-6 8 6v12M9 21v-6h6v6'),('More','M5 12h.01M12 12h.01M19 12h.01')]
    return '<nav class="tabs">'+''.join(f'<button class="{"on" if n=="More" else ""}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>{n}</button>' for n,d in items)+'</nav>'
def phone(label, sub, inner, back='More', btn=''):
    return f'''<div class="pcol"><p class="plabel"><b>{label}</b><span>{sub}</span></p>
<div class="phone"><div class="screen"><header class="top"><div><span class="meta">‹ {back}</span></div><div class="hbtns">{btn}</div></header><div class="scrollarea">{inner}</div>{tabs()}</div></div></div>'''
def row(label, value, kind='edit', key=''):
    v=value or '<i class="unset">Not set</i>'
    if kind=='edit': r=f'<button class="ghost sm" data-edit>Edit</button>'
    elif kind=='req': r=f'<button class="ghost sm" data-sheet="req" data-field="{label}" data-cur="{value}">Request</button>'
    else: r='<span class="lock" title="Set by an officer">Officer-set</span>'
    return f'<li class="it prow"><div class="body"><span class="meta">{label}</span><b data-val>{v}</b></div>{r}</li>'

hero=f'''<div class="hero"><button class="photo" data-sheet="photo" aria-label="Change photo">{av('Sam Rivera','xl')}<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"/></svg></i></button><div><h3>Sam Rivera</h3><span class="meta">Epsilon Theta · Member</span><span class="chip accepted">Active</span></div></div>'''
photo_sheet='''<div class="scrim" hidden><div class="sheet" data-kind="photo"><b>Change your photo</b><button class="act wide" data-close>Take a photo</button><button class="ghost wide" data-close>Choose from library</button><button class="ghost wide" data-close>Cancel</button></div></div>'''
mine=f'''{hero}
<h4>Personal · you can edit</h4>
<ul class="list">{row('Preferred name','Sam')}{row('Nickname','')}{row('Phone','617-555-0108')}{row('Personal email','sam.r@example.com')}{row('Bio','Course 6 junior. Runs the chapter robotics night.')}</ul>
<h4>Address</h4>
<ul class="list">{row('Street','')}{row('City and state','Austin, TX')}{row('Country','United States')}</ul>{photo_sheet}'''
editing=f'''{hero}
<h4>Personal · you can edit</h4>
<ul class="list">{row('Preferred name','Sam')}{row('Nickname','')}
<li class="it col editing"><span class="meta">Phone</span><div class="inp focus">617-555-0190<span class="caret"></span></div><div class="btnrow mt8"><button class="act sm" data-saved>Save</button><button class="ghost sm">Cancel</button></div></li>
{row('Personal email','sam.r@example.com')}{row('Bio','Course 6 junior. Runs the chapter robotics night.')}</ul>
<p class="hint">One field at a time. Tap Edit, change it, tap Save. Nothing else on the page changes.</p>'''
req_sheet='''<div class="scrim" hidden><div class="sheet" data-kind="req"><b>Request a change</b><span class="meta">An officer reviews this before it changes.</span><div class="fld"><span data-rf>Major</span><div class="inp ph" data-rc>Now: Course 6</div></div><div class="fld"><span>New value</span><div class="inp">Course 6-9</div></div><div class="fld"><span>Reason (optional)</span><div class="inp ph">Switched this term</div></div><button class="act wide" data-sent>Send request</button><button class="ghost wide" data-close>Cancel</button></div></div>'''
record=f'''<h4>Chapter record</h4>
<ul class="list">{row('Full name','Samuel J. Rivera','lock')}{row('School email','sam@school.example','req')}{row('Class of','2028','req')}{row('Major','Course 6','req')}{row('Badge number','1482','lock')}{row('Initiation date','14 Apr 2025','lock')}{row('Bid date','9 Feb 2025','lock')}</ul>
<div class="pending" data-pending hidden><b>Change requested</b><span class="meta">Major → Course 6-9 · waiting for an officer</span></div>
<h4>Membership</h4>
<div class="card2 about"><div class="row"><span class="meta">Role</span><b>Member</b></div><div class="row"><span class="meta">Status</span><b>Active</b></div><div class="row"><span class="meta">Member since</span><b>Spring 2025</b></div><div class="row"><span class="meta">Positions</span><b>Social chair</b></div><div class="row"><span class="meta">Big</span><b>{av('Jordan K.','xs')} Jordan K.</b></div><div class="row"><span class="meta">Little</span><b>{av('Noah B.','xs')} Noah B.</b></div></div>
<p class="hint">Officers set these. If one is wrong, tell an officer.</p>{req_sheet}'''
def cr(n, field, old, new, why):
    return f'<li class="it col"><div class="row">{av(n,"lg")}<div class="body"><b>{n.split()[0]} {n.split()[1][0]}.</b><span class="meta">{field}: {old} → <b class="inl">{new}</b></span><span class="meta">{why}</span></div></div><div class="picks ans"><button class="pick sm" data-approve>Approve</button><button class="pick sm" data-one>Decline</button></div></li>'
H['Dev Patel']=20
admin=f'''<h3 class="sheet-title">Change requests</h3>
<p class="hint">Officers see this under Settings. Approving updates the member's record.</p>
<h4>Waiting (2)</h4>
<ul class="list">{cr('Sam Rivera','Major','Course 6','Course 6-9','Switched this term')}{cr('Dev Patel','Class of','2027','2028','Took a term off')}</ul>
<h4>Or edit a member directly</h4>
<div class="card2"><span class="meta">From the roster, an officer can open any member and change their details, role and status.</span></div>'''

p1=phone('My profile','Open from More › Profile',mine)
p2=phone('Editing a field','Tap Edit, change, Save',editing)
p3=phone('Chapter record','Further down the same page',record)
p4=phone('Officer: change requests','Settings › Change requests',admin,'Settings')
extra='''
.prow .body b { font-weight: 600; } .unset { color: var(--muted); font-weight: 400; } .ghost.sm { padding: 5px 10px; font-size: 12px; }
.lock { font-size: 11.5px; color: var(--muted); white-space: nowrap; } .inp.focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); margin-top: 4px; }
.pending { background: var(--accent-soft); border: 1px solid var(--accent); border-radius: 12px; padding: 10px 12px; margin-top: 10px; } .pending[hidden] { display: none; } .pending b { display: block; color: var(--accent); }
b.inl { display: inline !important; } .hero .chip { display: inline-block; margin-top: 4px; }
'''
html=f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rho Call profile mockup</title>
<meta name="claude:search" content="A design mockup of a member's profile in a chapter management app on a phone. Four phone frames show the profile, editing one field, the chapter record with change requests, and an officer approving a request. Uses made-up people.">
{head_links}<style>{css}{extra}</style></head><body><main>
<header><p class="eyebrow">Mockup · made-up people · 11 Dec 2026</p><h1>A member's profile on a phone</h1>
<p class="lede">A proposal for the phone layout. What a member can and cannot change is how the app already works today.</p></header>
<section><div><p class="eyebrow">Phone</p><h2>Four screens</h2></div>
<div class="phones">{p1}{p2}{p3}{p4}</div>
<p class="note">Try it: tap Save on the second phone, Request on the third, and Approve on the fourth.</p></section>
<section><div><p class="eyebrow">Three kinds of detail</p><h2>Who changes what</h2></div>
<div class="tw"><table><thead><tr><th>Detail</th><th>Member</th><th>Officer</th></tr></thead><tbody>
<tr><td>Photo, preferred name, nickname, phone, personal email, bio, address</td><td>Edits directly</td><td>Can edit</td></tr>
<tr><td>School email, class year, major</td><td>Asks for a change</td><td>Approves or declines</td></tr>
<tr><td>Full name, badge number, initiation date, bid date</td><td>Sees only</td><td>Can edit</td></tr>
<tr><td>Role, status, positions, big and little</td><td>Sees only</td><td>Sets</td></tr>
</tbody></table></div></section>
<section><div><p class="eyebrow">Honest gaps</p><h2>What this would take</h2></div>
<div class="cols">
<div class="card"><h3>Already works this way</h3><p>Every rule on this page is in the app today: direct edits, change requests and the officer review. This mockup only rearranges the profile page for a phone.</p></div>
<div class="card"><h3>Officer edits are blocked for now</h3><p>An officer editing another member's details gets an error until the database rule that allows it is applied. That rule is written and waiting.</p></div>
<div class="card"><h3>Rush details could carry over</h3><p>A new candidate's phone, photo, dorm, home state and majors could fill this profile from their prospect record. Dorm and home state are not profile fields today.</p></div>
</div></section>
</main>
<script>
document.addEventListener('click', function (e) {{
  var t = e.target.closest('[data-sheet],[data-close],[data-saved],[data-sent],[data-approve],[data-one]'); if (!t) return;
  var scr = t.closest('.screen'), sc = scr.querySelector('.scrim');
  if (t.dataset.sheet) {{ sc.hidden = false; sc.querySelectorAll('.sheet').forEach(function (x) {{ x.hidden = x.dataset.kind !== t.dataset.sheet; }}); if (t.dataset.field) {{ sc.querySelector('[data-rf]').textContent = t.dataset.field; sc.querySelector('[data-rc]').textContent = 'Now: ' + t.dataset.cur; }} return; }}
  if (t.hasAttribute('data-sent')) {{ sc.hidden = true; scr.querySelector('[data-pending]').hidden = false; return; }}
  if (t.hasAttribute('data-close')) {{ sc.hidden = true; return; }}
  if (t.hasAttribute('data-saved')) {{ var li = t.closest('.it'); li.className = 'it prow'; li.innerHTML = '<div class="body"><span class="meta">Phone</span><b>617-555-0190</b></div><span class="chip accepted">Saved</span>'; return; }}
  if (t.hasAttribute('data-approve')) {{ var it = t.closest('.it'); t.parentNode.outerHTML = '<span class="chip accepted" style="margin-top:8px;display:inline-block">Approved · record updated</span>'; return; }}
  t.parentNode.querySelectorAll('.pick').forEach(function (x) {{ x.classList.toggle('on', x === t); }});
}});
</script>
</body></html>'''
open('index.html','w').write(html)
