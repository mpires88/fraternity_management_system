src=open('../home/index.html').read()
css=src[src.index('<style>')+7:src.index('</style>')]
head_links=src[src.index('<link rel="preconnect"'):src.index('<style>')]

H={'Alex Chen':200,'Priya Nair':330,'Miles Okafor':30,'Ben Sato':160,'Leo Marsh':270,'Omar Haddad':90,'Jordan K.':280,'Theo W.':180,'Sam R.':210,'Eli T.':45}
def av(n,cls=''):
    ini=''.join(w[0] for w in n.split()[:2])
    return f'<span class="av {cls}" style="--h:{H[n]}">{ini}</span>'
def chip(s):
    return f'<span class="chip {s.lower()}">{s}</span>'

def tabs():
    items=[('Home','M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'),('Checklist','M9 11l3 3 8-8M4 6h3M4 12h3M4 18h3M11 18h9'),('Rush','M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0zM4 21a8 8 0 0 1 16 0M19 4v4M17 6h4'),('House','M4 21V9l8-6 8 6v12M9 21v-6h6v6'),('More','M5 12h.01M12 12h.01M19 12h.01')]
    return '<nav class="tabs five">'+''.join(f'<button class="{"on" if n=="Rush" else ""}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>{n}</button>' for n,d in items)+'</nav>'

def phone(label, sub, active, inner, btn='', back=None):
    seg=''.join(f'<button class="{"on" if n==active else ""}">{n}</button>' for n in ['Prospects','Events','Pickups'])
    if back:
        top=f'<header class="top"><div><span class="meta">‹ {back}</span></div><div class="hbtns">{btn}</div></header>'
        segh=''
    else:
        top=f'<header class="top"><div><span class="meta">Epsilon Theta · day 3 of 9</span><h3>Rush</h3></div><div class="hbtns">{btn}</div></header>'
        segh=f'<div class="seg three">{seg}</div>'
    return f'''<div class="pcol"><p class="plabel"><b>{label}</b><span>{sub}</span></p>
<div class="phone"><div class="screen">{top}{segh}<div class="scrollarea">{inner}</div>{tabs()}</div></div></div>'''

H.update({'Marcus L.':150,'Noah B.':330})
def pcard(n, sub, status, meta, tag='', met=True, contact=None):
    t=f'<span class="tag">{tag}</span>' if tag else ''
    if not met: t+="<span class='tag warn'>Not met</span>"
    tags=f'<div class="tags">{t}</div>' if t else ''
    c=f'<span class="meta one ct">{av(contact,"xs")} {contact if contact!="Sam R." else "You"}</span>' if contact else '<span class="meta one ct none">No contact yet</span>'
    return f'<li class="it col pc"><div class="row">{av(n,"lg")}<div class="body"><b>{n}</b><span class="meta one">{sub}</span>{c}</div><div class="rt">{chip(status)}<span class="meta">{meta.split(" · ")[1].replace("met by ","")} met</span></div></div>{tags}</li>'

prospects=f'''
<div class="search">Search 14 prospects</div>
<div class="chips"><span class="fchip on">All 14</span><span class="fchip">Mine 2</span><span class="fchip metf">Not met 6</span><span class="fchip">Prospect 11</span><span class="fchip">Offered 2</span><span class="fchip">Accepted 1</span></div>
<a class="banner follow"><b>2 of your prospects to ask about Friday</b><span>Harbor cruise · Priya Nair, Ben Sato</span></a>
<a class="banner chair dupb"><b>1 possible duplicate</b><span>Omar Haddad and Omar Hadad · review and merge</span></a>
<a class="banner chair"><b>Open bid votes for 11 prospects</b><span>Starts a secret ballot for everyone still undecided</span></a>
<ul class="list mt">
{pcard('Alex Chen','Baker House','Prospect','2 events · met by 12','Pickup 6:30 · no van', False, 'Jordan K.')}
{pcard('Priya Nair','Simmons Hall','Prospect','3 events · met by 21','Pickup 6:15 · Van 1', True, 'Sam R.')}
{pcard('Miles Okafor','Next House','Offered','4 events · met by 30', '', True, 'Theo W.')}
{pcard('Ben Sato','Maseeh Hall','Prospect','1 event · met by 3', '', False, 'Eli T.')}
{pcard('Leo Marsh','Burton Conner','Accepted','5 events · met by 38', '', True, 'Jordan K.')}
{pcard('Omar Haddad','New Vassar','Prospect','0 events · met by 0', '', False)}
</ul>'''

cover='<div class="who cover"><button class="act sm driver">Add to van</button><span class="gets"><button class="ghost" data-get="other ride">Other ride</button><button class="ghost" data-get="walking">Walk</button></span></div>'
profile=f'''
<div class="hero"><button class="photo" data-sheet="photo" aria-label="Add a photo">{av('Alex Chen','xl')}<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"/></svg></i></button><div><h3>Alex Chen</h3><span class="meta">Freshman · Baker House</span><span class="meta">Legacy</span></div></div>
<div class="btnrow"><button class="act" data-sheet="note">Add a note</button><button class="act alt">Schedule pickup</button></div>
<div class="contact"><span class="meta">617-555-0142</span><span class="gets"><button class="ghost" data-sheet="text">Text</button><button class="ghost" data-sheet="call">Call</button></span></div>
<h4>About</h4>
<div class="card2 about"><div class="row"><span class="meta">Contact</span><b>{av('Jordan K.','xs')} Jordan K. <span class="chair link">Change</span></b></div><div class="row"><span class="meta">From</span><b>Texas</b></div><div class="row"><span class="meta">Possible majors</span><b>Course 6, Course 2</b></div><div class="row"><span class="meta">Also rushing</span><b>Alpha Beta</b></div></div>
<h4>Met</h4>
<div class="card2 metcard"><div class="row"><div class="body"><b data-mettitle>You haven't met Alex yet</b><span class="meta"><span data-metn>12</span> of 38 brothers have</span></div><button class="act" data-met>I've met Alex</button></div><div class="bar thin"><i data-metbar style="width:32%"></i></div><span class="chair link">See who hasn't</span></div>
<h4>Status</h4>
<div class="card2"><div class="row">{chip('Prospect')}<span class="meta memberonly">Only rush chairs change this</span></div>
<div class="btnrow chair"><button class="ghost">Create vote</button><button class="ghost">Offer bid</button><button class="ghost">Withdraw</button></div></div>
<h4>Pickup</h4>
<ul class="list"><li class="it col late"><div class="row"><span class="pin" aria-hidden="true"></span><div class="body"><b>Tonight 6:30 pm · Baker House</b><span class="meta">362 Memorial Dr · <span class="link">Open in maps</span></span><span class="meta" data-driver>For Steak night · not on a van yet</span></div></div>{cover}</li></ul>
<h4>Events</h4>
<ul class="list"><li class="it done"><span class="tick"></span><div class="body"><b>Open house</b><span class="meta">Tue · checked in by Sam R.</span></div></li>
<li class="it done"><span class="tick"></span><div class="body"><b>Burger night</b><span class="meta">Wed · checked in by Theo W.</span></div></li>
<li class="it"><span class="tick"></span><div class="body"><b>Steak night</b><span class="meta">Tonight 7:00 pm</span></div><button class="ghost" data-check>Check in</button></li></ul>
<h4>Notes from brothers (4)</h4>
<ul class="feed"><li>{av('Jordan K.')}<div><b>Jordan K.</b> · 4/5<br>Great conversation about robotics team. Wants to live in.<span class="meta">Wed</span></div></li>
<li>{av('Eli T.')}<div><b>Eli T.</b> · 5/5<br>Stayed late to help clean up. Brought a friend.<span class="meta">Tue</span></div></li></ul>'''

def ev(title, when, meta, coming, tonight=False, private=False):
    b='<button class="act" data-go>Check in</button>' if tonight else ''
    p='<span class="tag plain">Brothers only</span>' if private else ''
    return f'<li class="it col"><div class="row"><div class="body"><b>{title}</b><span class="meta">{when}</span><span class="meta">{meta}</span>{p}</div>{b}</div><div class="who"><span>{coming}</span><span class="chair link">Edit</span></div></li>'
events=f'''
<p class="hint">Only rush events are listed here. They also stay on the chapter calendar.</p>
<h4>Tonight</h4>
<ul class="list">{ev('Steak night','Thu 4 Feb · 7:00 pm','At the house','14 expected · 3 pickups · 0 checked in',True)}</ul>
<h4>Coming up</h4>
<ul class="list">
{ev('Harbor cruise','Fri 5 Feb · 6:00 pm','Long Wharf, Boston · <span class="link">Map</span></span><span class="meta">Leave the house 5:15 · 45 min travel','6 coming · 2 maybe · 5 not asked')}
{ev('Paintball','Sat 6 Feb · 1:00 pm','Canton · <span class="link">Map</span></span><span class="meta">Leave the house 12:00 · 1 hr travel','3 coming · 11 not asked')}
{ev('Bid night','Sun 7 Feb · 8:00 pm','Chapter room','Secret ballot',False,True)}
</ul>
<h4>Earlier</h4>
<ul class="list"><li class="it done"><span class="tick"></span><div class="body"><b>Burger night</b><span class="meta">Wed · 12 checked in</span></div></li>
<li class="it done"><span class="tick"></span><div class="body"><b>Open house</b><span class="meta">Tue · 16 checked in</span></div></li></ul>'''

def stop(n, when, place):
    return f'<li class="it">{av(n)}<div class="body"><b>{n}</b><span class="meta">{when} · {place}</span></div><span class="chair link">Move</span></li>'
def van(name, driver, seats, stops):
    return f'<div class="van"><div class="row vanhead"><div class="body"><b>{name}</b><span class="meta">{driver} driving · {seats}</span></div>{av(driver)}</div><ul class="list flat">{stops}</ul></div>'
pickups=f"""
<div class="chips"><span class="fchip on">Tonight · Steak night</span><span class="fchip">Fri</span><span class="fchip">Sat</span></div>
<h4 class="late">Not on a van yet</h4>
<ul class="list"><li class="it col late"><div class="row">{av('Alex Chen','lg')}<div class="body"><b>Alex Chen</b><span class="meta">6:30 pm · Baker House · <span class="link">Map</span></span><span class="meta" data-driver>Asked for by Sam R.</span></div></div>{cover}</li></ul>
<h4>Vans</h4>
{van('Van 1','Jordan K.','2 of 7 seats taken', stop('Priya Nair','6:15 pm','Simmons Hall')+stop('Ben Sato','6:25 pm','Maseeh Hall'))}
{van('Van 2','Eli T.','1 of 7 seats taken', stop('Omar Haddad','6:20 pm','New Vassar'))}
<p class="chair link addvan">Choose tonight's van drivers</p>
<h4>Other ways</h4>
<ul class="list"><li class="it">{av('Miles Okafor')}<div class="body"><b>Miles Okafor</b><span class="meta">6:40 pm · Next House · Theo W. walking over</span></div><span class="chip">Walk</span></li></ul>
<p class="hint">The rush chair names the van drivers for each event. A driver or the rush chair puts each pickup on a van. Any brother can cover one another way or on foot.</p>"""

form=f'''
<h3 class="sheet-title">Schedule a pickup</h3>
<label class="fld"><span>Prospect</span><div class="inp">{av('Alex Chen')} Alex Chen</div></label>
<label class="fld"><span>For</span><div class="inp">Steak night · Thu 7:00 pm ▾</div></label>
<div class="fld"><span>Pick up at</span><div class="picks"><button class="pick on" data-place="362 Memorial Dr, Cambridge · Alex's dorm">Baker House</button><button class="pick" data-place="84 Massachusetts Ave, Cambridge">Student Center</button><button class="pick" data-place="77 Massachusetts Ave, Cambridge">Lobby 7</button><button class="pick" data-place="">Other place</button></div><small data-placenote>362 Memorial Dr, Cambridge · Alex's dorm</small></div>
<div class="fld"><span>Time</span><div class="picks"><button class="pick" data-pick>6:15</button><button class="pick on" data-pick>6:30</button><button class="pick" data-pick>6:45</button><button class="pick" data-pick="other">Other time</button></div><small data-picknote>Quick picks come from the event's 7:00 pm start.</small></div>
<div class="fld"><span>How</span><div class="seg three inl"><button class="on">Van</button><button>Other ride</button><button>Walk</button></div><small>Van: a driver or the rush chair adds it to a run. Other ride or Walk: you're the one going.</small></div>
<label class="fld"><span>Note for whoever goes</span><div class="inp tall">Text him when you're outside.</div></label>
<button class="act wide">Save pickup</button>'''

addp='''
<h3 class="sheet-title">Add a prospect</h3>
<div class="addphoto"><button class="photo"><span class="av xl blank"></span><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"/></svg></i></button><span class="meta">Add a photo<br>Take one or choose from your library</span></div>
<label class="fld"><span>Full name (required)</span><div class="inp">Omar Hadad</div></label>
<div class="dup"><b>Already on the list?</b><span class="meta">Omar Haddad · New Vassar · added Tue by Sam R.</span><span class="gets"><button class="ghost">Open theirs</button><button class="ghost" data-dismiss>Different person</button></span></div>
<label class="fld"><span>Phone</span><div class="inp">617-555-0177</div></label>
<label class="fld"><span>Email</span><div class="inp ph">Optional</div></label>
<div class="fld"><span>Year</span><div class="picks"><button class="pick on" data-one>Freshman</button><button class="pick" data-one>Sophomore</button><button class="pick" data-one>Junior</button><button class="pick" data-one>Other</button></div></div>
<label class="fld"><span>Dorm</span><div class="inp">New Va<span class="caret"></span></div><div class="suggest"><b>New Vassar</b><span class="meta">189 Vassar St</span></div><div class="suggest"><b>New House</b><span class="meta">471 Memorial Dr</span></div></label>
<label class="fld"><span>Home state or country</span><div class="inp">Texas ▾</div></label>
<div class="fld"><span>Possible majors (pick any)</span><div class="picks"><button class="pick on" data-multi>Course 6 · EECS</button><button class="pick on" data-multi>Course 2 · MechE</button><button class="pick" data-multi>Course 18 · Math</button><button class="pick" data-multi>Undecided</button><button class="pick" data-multi>More…</button></div></div>
<div class="fld"><span>Also rushing other fraternities?</span><div class="seg three inl"><button data-cross="no">No</button><button class="on" data-cross="yes">Yes</button><button data-cross="no">Not sure</button></div><div class="picks crosslist"><button class="pick on" data-multi>Alpha Beta</button><button class="pick" data-multi>Gamma Phi</button><button class="pick" data-multi>Delta Tau</button><button class="pick" data-multi>More…</button></div><small>Only brothers in this chapter see this.</small></div>
<label class="chk"><span class="box"></span>Legacy</label>
<div class="fld"><span>Primary contact (an active brother)</span><div class="picks"><button class="pick on" data-one>Me</button><button class="pick" data-one>Another brother</button><button class="pick" data-one>Decide later</button></div><small>The brother who keeps in touch with this prospect through rush.</small></div>
<label class="chk"><span class="box on"></span>I've met Omar</label>
<button class="act wide">Add prospect</button>'''
def mrow(label, a, b, both=False, pick=0):
    opts=[a,b]+(['Use both'] if both else [])
    return f'<div class="fld"><span>{label}</span><div class="picks">'+''.join(f'<button class="pick{" on" if i==pick else ""}" data-one>{o}</button>' for i,o in enumerate(opts))+'</div></div>'
H['Omar Hadad']=120
mergep=f"""
<h3 class="sheet-title">Merge duplicates</h3>
<div class="pair"><div>{av('Omar Haddad','lg')}<b>Omar Haddad</b><span class="meta">Added Tue · Sam R.</span></div><span class="plus">+</span><div>{av('Omar Hadad','lg')}<b>Omar Hadad</b><span class="meta">Added Wed · Eli T.</span></div></div>
<p class="hint">Pick which to keep where the two differ.</p>
{mrow('Name','Omar Haddad','Omar Hadad')}
{mrow('Phone','617-555-0177','617-555-0171')}
{mrow('Dorm','New Vassar','New House')}
{mrow('Primary contact','Sam R.','Eli T.')}
{mrow('Possible majors','Course 6','Course 2',True,2)}
{mrow('Also rushing','Alpha Beta','Gamma Phi',True,2)}
<h4>Combined automatically</h4>
<div class="card2 about"><div class="row"><span class="meta">Notes</span><b>3 + 1 = 4</b></div><div class="row"><span class="meta">Event check-ins</span><b>2 events</b></div><div class="row"><span class="meta">Brothers who've met</span><b>5 + 2 = 6 people</b></div><div class="row"><span class="meta">Pickups</span><b>1 kept</b></div></div>
<p class="hint">Same on both, so nothing to choose: year, home state, legacy.</p>
<button class="act wide" data-sheet="merged">Merge into one profile</button>
<p class="hint">The second profile is hidden, and its notes, check-ins and met marks move across. A rush chair can undo the merge later from the prospect's page.</p>
<div class="scrim" hidden><div class="sheet" data-kind="merged"><b data-mt>Merged into Omar Haddad</b><span class="meta" data-ms>4 notes · 2 events · met by 6. Undo stays available under "Merge history" on Omar's page.</span><button class="ghost wide" data-undo>Undo merge</button><button class="act wide" data-close>Done</button></div></div>"""
evp="""
<h3 class="sheet-title">Add a rush event</h3>
<label class="fld"><span>Title</span><div class="inp">Harbor cruise</div></label>
<label class="fld"><span>Day</span><div class="inp">Fri 5 Feb ▾</div></label>
<div class="fld"><span>Starts</span><div class="picks"><button class="pick" data-one>5:00</button><button class="pick on" data-one>6:00</button><button class="pick" data-one>7:00</button><button class="pick" data-one>Other time</button></div></div>
<div class="fld"><span>Where</span><div class="seg two inl"><button data-site="house">At the house</button><button class="on" data-site="off">Off-site</button></div></div>
<div data-offsite>
<label class="fld"><span>Place</span><div class="inp">Long Wharf</div><small>1 Long Wharf, Boston · opens in maps</small></label>
<div class="fld"><span>Travel time from the house</span><div class="picks"><button class="pick" data-travel="5:45">15 min</button><button class="pick" data-travel="5:30">30 min</button><button class="pick on" data-travel="5:15">45 min</button><button class="pick" data-travel="5:00">1 hr</button><button class="pick" data-travel="4:30">1.5 hr</button></div></div>
<div class="leave"><b>Leave the house by <span data-leave>5:15</span> pm</b><span class="meta">Pickup quick picks count back from this, not from the start.</span></div>
</div>
<label class="fld"><span>Details</span><div class="inp tall ph">Optional</div></label>
<button class="act wide">Add event</button>"""
def ask(n, sub, here=False, sel=None):
    opts=''.join(f'<button class="pick sm{" on" if o==sel else ""}" data-one>{o}</button>' for o in ['Coming','Maybe','Can\'t'])
    reach='<span class="tag plain">Here tonight · ask in person</span>' if here else '<span class="gets"><button class="ghost" data-sheet="text">Text</button><button class="ghost" data-sheet="call">Call</button></span>'
    return f'<li class="it col"><div class="row">{av(n,"lg")}<div class="body"><b>{n}</b><span class="meta">{sub}</span></div></div><div class="reach">{reach}</div><div class="picks ans">{opts}</div></li>'
def who(n, contact, state):
    cls={'Coming':'accepted','Maybe':'prospect','Can\'t':'offered','Not asked':''}[state]
    return f'<li class="it">{av(n)}<div class="body"><b>{n}</b><span class="meta ct">{av(contact,"xs")} {contact}<span class="chair link">Change</span></span></div><span class="chip {cls}">{state}</span></li>'
comingp=f"""
<h3 class="sheet-title">Who's coming</h3>
<div class="card2"><b>Harbor cruise · Fri 6:00 pm</b><span class="meta">Leave the house 5:15 · Long Wharf, Boston</span></div>
<div class="stats four"><div><b>6</b><span>coming</span></div><div><b>2</b><span>maybe</span></div><div><b>1</b><span>can't</span></div><div><b>5</b><span>not asked</span></div></div>
<h4>Yours to ask (2)</h4>
<ul class="list">{ask('Priya Nair','Simmons Hall',True)}{ask('Ben Sato','Maseeh Hall')}</ul>
<h4>Everyone</h4>
<ul class="list">{who('Alex Chen','Jordan K.','Coming')}{who('Miles Okafor','Theo W.','Maybe')}{who('Leo Marsh','Jordan K.','Coming')}{who('Omar Haddad','Eli T.','Not asked')}</ul>
<p class="hint">A prospect who is checked in at tonight's event shows "ask in person", so nobody needs to call or text them. Marking someone Coming offers to set up their pickup.</p>
<div class="scrim" hidden><div class="sheet" data-kind="call"><b>Call Ben Sato?</b><span class="meta">617-555-0119 · this will start a phone call</span><button class="act wide" data-close>Call</button><button class="ghost wide" data-close>Cancel</button></div><div class="sheet" data-kind="text"><b>Text Ben Sato</b><span class="meta">Opens your messages app with the number filled in. Nothing is sent until you press send there.</span><button class="act wide" data-close>Open messages</button><button class="ghost wide" data-close>Cancel</button></div></div>"""
H.update({'Dev P.':20,'Cal M.':100,'Ravi S.':250})
def bro(n, here=True):
    return f'<li class="it">{av(n)}<div class="body"><b>{n}</b></div><button class="pick sm{" on" if here else ""}" data-present>{"Present" if here else "Absent"}</button></li>'
rollp=f"""
<h3 class="sheet-title">Bid night · roll call</h3>
<div class="card2"><div class="row"><b><span data-pn>7</span> of 9 present</b><span class="chip accepted">Quorum met</span></div><span class="meta">Only brothers marked present get a ballot. Quorum comes from the chapter's settings.</span></div>
<div class="btnrow mt"><button class="ghost" data-allpresent>Mark all present</button></div>
<ul class="list mt">{bro('Jordan K.')}{bro('Theo W.')}{bro('Sam R.')}{bro('Eli T.')}{bro('Marcus L.',False)}{bro('Noah B.')}{bro('Dev P.')}{bro('Cal M.',False)}{bro('Ravi S.')}</ul>
<button class="act wide">Start with Alex Chen</button>
<p class="hint">Showing 9 of 38 brothers. A brother who arrives late can be marked present before the next vote.</p>"""
votep=f"""
<div class="card2"><span class="meta">Prospect 4 of 11</span><div class="hero nopad">{av('Ben Sato','xl')}<div><h3>Ben Sato</h3><span class="meta">Maseeh Hall</span><span class="meta">Met by 3 · 1 note</span></div></div><span class="link">Open full profile</span></div>
<h4>Discussion</h4>
<ul class="list disc"><li class="it done" data-tick><span class="tick"></span><div class="body"><b>Primary contact speaks first</b><span class="meta">Eli T.</span></div></li><li class="it done" data-tick><span class="tick"></span><div class="body"><b>Who else has met them</b><span class="meta">3 brothers</span></div></li><li class="it" data-tick><span class="tick"></span><div class="body"><b>Events attended</b><span class="meta">Burger night</span></div></li><li class="it" data-tick><span class="tick"></span><div class="body"><b>Fit with the chapter</b></div></li><li class="it" data-tick><span class="tick"></span><div class="body"><b>Concerns</b></div></li><li class="it" data-tick><span class="tick"></span><div class="body"><b>Other fraternities</b><span class="meta">None known</span></div></li></ul>
<p class="hint">The same list for every prospect. <span class="chair link">Edit the list</span></p>
<h4>Vote</h4>
<div class="card2"><div class="row"><b data-vstate>Voting is open</b><span class="chip" data-round hidden>Vote 2</span><span class="meta"><span data-vn>24</span> of 31 voted</span></div><div class="bar thin"><i data-vbar style="width:77%"></i></div>
<div class="btnrow chair"><button class="ghost">Back to discussion</button><button class="ghost" data-closevote>Close vote</button></div></div>
<div class="count" data-count hidden><b>Voting closes in <span data-secs>5</span></b><span class="meta">Last chance to vote or change your vote.</span></div>
<div class="count result" data-result hidden><b>55% yes · needs 75%</b><span class="meta">16 yes · 13 no · 2 abstain. The threshold was not reached.</span><div class="btnrow chair"><button class="act" data-revote>Discuss more, then vote again</button><button class="ghost" data-final>Record no bid</button></div><span class="meta memberonly">Waiting for the rush chair: more discussion and another vote, or no bid.</span></div>
<h4>Your vote</h4>
<p class="hint chair">Rush chairs vote like every other brother marked present.</p>
<div class="votes"><button class="vote yes" data-vote="Yes">Yes</button><button class="vote no" data-vote="No">No</button><button class="vote" data-vote="Abstain">Abstain</button></div>
<p class="hint" data-vhint>Your vote is secret. Only the totals are shown.</p>"""
def res(n, y, no, ab, ok, legacy=False):
    pct=round(y/(y+no)*100)
    return f'<li class="it col"><div class="row">{av(n,"lg")}<div class="body"><b>{n}</b><span class="meta">{y} yes · {no} no · {pct}%{" · legacy" if legacy else ""}</span></div><span class="chip {"accepted" if ok else "offered"}">{"Bid" if ok else "No bid"}</span></div>{"" if ok else "<div class=\"who\"><span>After 2 votes</span><span class=\"chair link\">Vote again</span></div>"}<div class="bar thin"><i style="width:{pct}%;{"" if ok else "background:var(--late)"}"></i></div></li>'
resp=f"""
<h3 class="sheet-title">Bid night · results</h3>
<div class="stats"><div><b>7</b><span>bids</span></div><div><b>3</b><span>no bid</span></div><div><b>1</b><span>to vote</span></div></div>
<p class="hint">A bid needs 75% yes of the votes cast. The number comes from the chapter's settings; abstentions don't count either way.</p>
<ul class="list">{res('Alex Chen',27,3,1,True,True)}{res('Priya Nair',29,2,0,True)}{res('Miles Okafor',25,5,1,True)}{res('Ben Sato',16,13,2,False)}</ul>
<div class="btnrow mt chair"><button class="act">Plan bid delivery</button></div>
<p class="hint memberonly">Brothers see who is getting a bid and the totals, never who voted which way.</p>"""
def deliv(n, when, place, who_, mine=False, done=False):
    r='<span class="chip accepted">Delivered</span>' if done else ('<button class="act sm" data-deliver>Mark delivered</button>' if mine else '<span class="chair link">Change</span>')
    return f'<li class="it">{av(n,"lg")}<div class="body"><b>{n}</b><span class="meta">{when} · {place}</span><span class="meta ct">{av(who_,"xs")} {"You" if mine else who_}</span></div>{r}</li>'
delp=f"""
<h3 class="sheet-title">Bid delivery · Mon morning</h3>
<h4 class="late chair">Needs a plan (1)</h4>
<div class="card2 chair"><div class="row">{av('Miles Okafor','lg')}<div class="body"><b>Miles Okafor</b><span class="meta">Next House · contact Theo W.</span></div></div>
<div class="fld"><span>Time</span><div class="picks"><button class="pick" data-one>8:30</button><button class="pick on" data-one>9:00</button><button class="pick" data-one>9:30</button><button class="pick" data-one>Other time</button></div></div>
<div class="fld"><span>Who gives the bid</span><div class="picks"><button class="pick on" data-one>Theo W. (contact)</button><button class="pick" data-one>Another brother</button></div></div>
<button class="act wide">Save</button></div>
<h4>Planned</h4>
<ul class="list">{deliv('Priya Nair','9:00 am','Simmons','Sam R.',True)}{deliv('Alex Chen','9:15 am','Baker House','Jordan K.')}{deliv('Leo Marsh','8:30 am','Burton','Jordan K.',False,True)}</ul>
<p class="hint">Only the brother assigned to a bid can mark it delivered. The rush chair can reassign it. The primary contact is suggested first.</p>"""
def bidrow(n, line, state):
    if state=='wait': r='<div class="picks ans"><button class="pick sm" data-accept>Accepted</button><button class="pick sm" data-one>Declined</button></div>'; c='<span class="chip prospect">Waiting</span>'
    elif state=='acc': r='<div class="btnrow chair mt8"><button class="ghost">Make a candidate</button></div>'; c='<span class="chip accepted">Accepted</span>'
    else: r=''; c='<span class="chip offered">Declined</span>'
    return f'<li class="it col"><div class="row">{av(n,"lg")}<div class="body"><b>{n}</b><span class="meta" data-bline>{line}</span></div>{c}</div>{r}</li>'
bidsp=f"""
<h3 class="sheet-title">Bids</h3>
<div class="stats"><div><b>2</b><span>accepted</span></div><div><b>4</b><span>waiting</span></div><div><b>1</b><span>declined</span></div></div>
<div class="leave warnbox"><b>Bids close Fri 12 Feb, 5:00 pm</b><span class="meta">Any bid still waiting then is canceled. The rush chair sets this date. <span class="chair link">Change</span></span></div>
<h4>Waiting on an answer</h4>
<ul class="list">{bidrow('Alex Chen','Given Mon by Jordan K. · 4 days left','wait')}{bidrow('Priya Nair','Given Mon by you · 4 days left','wait')}</ul>
<h4>Answered</h4>
<ul class="list">{bidrow('Leo Marsh','Accepted Mon 8:45 am · recorded by Jordan K.','acc')}{bidrow('Miles Okafor','Declined Tue · recorded by Theo W.','dec')}</ul>
<h4>When a bid is accepted</h4>
<div class="card2 about"><div class="row"><span class="meta">Becomes</span><b>Candidate, not yet a brother</b></div><div class="row"><span class="meta">Kept</span><b>Name, photo, contact, year, dorm, home, majors, events attended, "accepted Mon 8:45 am"</b></div><div class="row"><span class="meta">Cleared</span><b>Notes and ratings, individual votes, met marks, other fraternities</b></div></div>"""
b1=phone('Roll call','Rush chair marks who is in the room','Events',rollp,'','Bid night')
b2=phone('Discuss, then vote','What each present brother sees','Events',votep,'','Bid night')
b3=phone('Results','Who reached the threshold','Events',resp,'','Bid night')
b4=phone('Bid delivery','When, where and who gives each bid','Prospects',delp,'','Bids')
b5=phone('Bids','Accepted, waiting or declined','Prospects',bidsp,'','Rush')
def keeprow(n, line, sel='Keep'):
    return f'<li class="it col"><div class="row">{av(n,"lg")}<div class="body"><b>{n}</b><span class="meta">{line}</span></div></div><div class="picks ans"><button class="pick sm{" on" if sel=="Keep" else ""}" data-one>Keep for next rush</button><button class="pick sm{" on" if sel=="Delete" else ""}" data-one>Delete</button></div></li>'
closep=f"""
<h3 class="sheet-title">Close out rush</h3>
<div class="leave"><b>Hidden from the new class</b><span class="meta">Anyone who joined in this rush never sees this rush's prospects, notes or votes, whether kept or not.</span></div>
<h4>No bid, declined or closed (3)</h4>
<ul class="list">{keeprow('Miles Okafor','Declined Tue · 7 notes')}{keeprow('Ben Sato','No bid · 1 note')}{keeprow('Omar Haddad','No bid · 0 notes','Delete')}</ul>
<div class="fld mt12"><span>For the ones you keep</span><div class="picks"><button class="pick on" data-one>Keep notes</button><button class="pick" data-one>Clear notes</button></div><small>Individual votes are always cleared. Only the result stays.</small></div>
<button class="act wide">Close out Spring 2027 rush</button>"""
b6=phone('Close out rush','Rush chair decides what stays','Prospects',closep,'','Rush')
add='<button class="fab">+ Prospect</button>'
p1=phone('Prospects','Everyone sees the list and can add','Prospects',prospects,add)
sheets='''<div class="scrim" hidden><div class="sheet" data-kind="call"><b>Call Alex Chen?</b><span class="meta">617-555-0142 · this will start a phone call</span><button class="act wide" data-close>Call</button><button class="ghost wide" data-close>Cancel</button></div><div class="sheet" data-kind="note"><b>Note on Alex Chen</b><div class="inp tall">Great conversation about the robotics team…</div><span class="meta">Rating (optional)</span><div class="picks"><button class="pick" data-pick>1</button><button class="pick" data-pick>2</button><button class="pick" data-pick>3</button><button class="pick on" data-pick>4</button><button class="pick" data-pick>5</button></div><label class="chk"><span class="box on"></span>I've met Alex</label><small data-picknote hidden></small><button class="act wide" data-close data-met>Save note</button><button class="ghost wide" data-close>Cancel</button></div><div class="sheet" data-kind="photo"><b>Add a photo of Alex Chen</b><span class="meta">Only brothers in this chapter can see it.</span><button class="act wide" data-close>Take a photo</button><button class="ghost wide" data-close>Choose from library</button><button class="ghost wide" data-close>Cancel</button></div><div class="sheet" data-kind="text"><b>Text Alex Chen</b><span class="meta">Opens your messages app with the number filled in. Nothing is sent until you press send there.</span><button class="act wide" data-close>Open messages</button><button class="ghost wide" data-close>Cancel</button></div></div>'''
p1b=phone('Add a prospect','Any brother, from "+ Prospect"','Prospects',addp,'<span class="meta">Cancel</span>','Prospects')
p2=phone('One prospect','Photo, notes, pickup, and call or text','Prospects',profile+sheets,'<button class="fab chair">Edit</button>','Prospects')
p2b=phone('Merge duplicates','Rush chair only','Prospects',mergep,'<span class="meta">Cancel</span>','Prospects')
p3=phone('Rush events','Only the rush ones, to keep it focused','Events',events,'<button class="fab chair">+ Event</button>')
p3b=phone('Add a rush event','Rush chair only','Events',evp,'<span class="meta">Cancel</span>','Events')
p3c=phone('Who\'s coming','Opens from an upcoming event','Events',comingp,'','Events')
p4=phone('Pickups','Van runs, plus another ride or walking in a pinch','Pickups',pickups,'<button class="fab">+ Pickup</button>')
p5=phone('Schedule a pickup','Opens from a prospect or the Pickups tab','Pickups',form,'<span class="meta">Cancel</span>','Pickups')

extra='''
.tabs.five { grid-template-columns: repeat(5, 1fr); }
.seg.three { grid-template-columns: repeat(3, 1fr); } .seg.inl { margin: 0; }
.chair { display: none !important; }
body.chairview .chair { display: revert !important; } body.chairview .banner.chair { display: block !important; } body.chairview .btnrow.chair, body.chairview .who.chair { display: flex !important; }
body.chairview .memberonly { display: none !important; }
.rolebar { position: sticky; top: 0; z-index: 5; }
.av.lg { width: 38px; height: 38px; font-size: 13px; } .av.xl { width: 60px; height: 60px; font-size: 20px; }
.chip { font: 600 11px var(--body); padding: 3px 9px; border-radius: 999px; white-space: nowrap; background: var(--idle-soft); color: var(--muted); }
.chip.prospect { background: var(--accent-soft); color: var(--accent); } .chip.accepted { background: var(--good-soft); color: var(--good); } .chip.offered { background: var(--late-soft); color: var(--late); }
.search { background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 9px 12px; color: var(--muted); font-size: 13.5px; }
.chips { display: flex; gap: 6px; margin: 10px 0 2px; overflow-x: auto; } .fchip { font-size: 12px; font-weight: 600; padding: 5px 10px; border-radius: 999px; background: var(--idle-soft); color: var(--muted); white-space: nowrap; } .fchip.on { background: var(--ink); color: var(--bg); }
.mt { margin-top: 10px !important; }
.tag { display: inline-block; margin-top: 5px; font-size: 11.5px; font-weight: 600; color: var(--accent); background: var(--accent-soft); padding: 2px 8px; border-radius: 6px; } .tag.plain { color: var(--muted); background: var(--idle-soft); }
.hero { display: flex; gap: 14px; align-items: center; padding: 4px 4px 12px; } .hero h3 { font-size: 20px; font-weight: 800; }
.btnrow { display: flex; gap: 8px; flex-wrap: wrap; } .btnrow .act { flex: 1; padding: 10px; }
.act.alt { background: var(--ink); color: var(--bg); } .act.wide { width: 100%; padding: 12px; margin-top: 14px; font-size: 14.5px; }
.card2 { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 12px; display: grid; gap: 10px; }
.pin { flex: 0 0 20px; height: 20px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg) scale(.8); background: var(--late); }
.hint { font-size: 12.5px; color: var(--muted); margin: 6px 4px; }
.link { color: var(--accent); font-weight: 600; } .who.chair { gap: 16px; } .who { justify-content: space-between; }
.sheet-title { font-size: 19px; font-weight: 800; margin: 2px 4px 10px; }
.fld { display: block; margin: 0 2px 10px; } .fld > span { display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px; } .fld small { display: block; font-size: 11.5px; color: var(--muted); margin-top: 5px; }
.inp { display: flex; align-items: center; gap: 8px; background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 9px 12px; } .inp.tall { min-height: 58px; align-items: flex-start; }
.contact { display: flex; justify-content: space-between; align-items: center; margin: 10px 4px 0; } .contact .meta { font-size: 14px; }
.scrim { position: absolute; inset: 0; background: rgb(0 0 0 / .45); display: flex; align-items: flex-end; z-index: 3; } .scrim[hidden] { display: none; }
.sheet { background: var(--bg); width: 100%; border-radius: 18px 18px 0 0; padding: 18px 16px 22px; display: grid; gap: 6px; } .sheet[hidden] { display: none; } .sheet b { font-size: 17px; } .ghost.wide { width: 100%; padding: 11px; margin-top: 2px; }
.picks { display: flex; gap: 6px; flex-wrap: wrap; } .pick { border: 1px solid var(--line); background: var(--surface); border-radius: 999px; padding: 8px 12px; font-weight: 600; font-size: 13px; } .pick.on { background: var(--ink); color: var(--bg); border-color: var(--ink); }
.photo { position: relative; border: 0; background: none; padding: 0; } .photo i { position: absolute; right: -3px; bottom: -3px; width: 24px; height: 24px; border-radius: 50%; background: var(--ink); display: grid; place-items: center; border: 2px solid var(--bg); } .photo svg { width: 13px; height: 13px; fill: none; stroke: var(--bg); stroke-width: 2; }
.tag.warn { color: var(--late); background: var(--late-soft); } .fchip.metf { background: var(--late-soft); color: var(--late); }
.chk { display: flex; align-items: center; gap: 8px; font-weight: 600; margin: 6px 0 2px; } .box { width: 20px; height: 20px; border-radius: 6px; border: 2px solid var(--line); } .box.on { background: var(--good); border-color: var(--good); }
.pc .row .row { gap: 8px; } .meta.one { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .rt { display: grid; justify-items: end; gap: 3px; flex: 0 0 auto; } .tags { flex-wrap: wrap; display: flex; gap: 6px; margin: 7px 0 0 0; } .tags .tag { margin: 0; white-space: nowrap; }
.addphoto { display: flex; align-items: center; gap: 14px; margin: 0 2px 12px; } .av.blank { background: var(--idle-soft); border: 2px dashed var(--line); } .inp.ph { color: var(--muted); }
.caret { display: inline-block; width: 2px; height: 16px; background: var(--accent); margin-left: 1px; } .suggest { display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; border: 1px solid var(--line); border-top: 0; background: var(--surface); } .suggest:last-child { border-radius: 0 0 10px 10px; } .suggest b { font-weight: 600; }
.dup { background: var(--late-soft); border: 1px solid var(--late); border-radius: 10px; padding: 10px 12px; margin: -4px 2px 12px; display: grid; gap: 6px; } .dup b { color: var(--late); } .dup .meta { color: var(--ink); } .dup .ghost { font-size: 12px; }
.crosslist { margin-top: 8px; } .about { gap: 7px; } .about b { font-weight: 600; text-align: right; }
.pair { display: flex; align-items: center; justify-content: space-between; gap: 8px; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 12px; } .pair > div { display: grid; justify-items: center; gap: 2px; flex: 1; text-align: center; } .pair b { font-weight: 600; } .plus { font: 800 20px var(--display); color: var(--muted); }
.dupb { margin-bottom: 0; background: var(--late-soft); border-color: var(--late); } .dupb b { color: var(--late); }
.seg.two { grid-template-columns: 1fr 1fr; } .act.sm { padding: 6px 12px; font-size: 12.5px; } .cover { justify-content: flex-start; gap: 6px; } .driver { display: none !important; } body.driverview .driver, body.chairview .driver { display: revert !important; } .rushbar .seg.rolesw { width: 320px; }
.leave { background: var(--accent-soft); border: 1px solid var(--accent); border-radius: 10px; padding: 10px 12px; margin: 0 2px 12px; } .leave b { color: var(--accent); display: block; }
.av.xs { width: 18px; height: 18px; font-size: 8px; } .ct { display: flex; align-items: center; gap: 5px; } .ct.none { color: var(--late); }
.stats.four { grid-template-columns: repeat(4, 1fr); margin-top: 10px; } .pick.sm { padding: 6px 12px; font-size: 12.5px; } .ans { margin-top: 8px; } .reach { margin-top: 8px; } .reach .tag { margin: 0; } .follow { margin: 10px 0 0; } .ct .link { margin-left: 6px; }
.nopad { padding: 0; } .mt8 { margin-top: 8px; } .btnrow.mt { margin-top: 10px; }
.votes { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; } .vote { border: 2px solid var(--line); background: var(--surface); border-radius: 14px; padding: 18px 0; font: 700 15px var(--body); } .vote.yes.on { background: var(--good); border-color: var(--good); color: #fff; } .vote.no.on { background: var(--late); border-color: var(--late); color: #fff; } .vote.on { background: var(--ink); border-color: var(--ink); color: var(--bg); }
.warnbox { margin: 10px 0 0; } h4.chair { display: none; } body.chairview h4.chair { display: block !important; } body.chairview .card2.chair { display: grid !important; }
.disc .it.done b { text-decoration: none; color: var(--ink); } .disc .it { cursor: pointer; padding: 9px 12px; } .mt12 { margin-top: 12px; } .about .row { align-items: flex-start; } .about .meta { flex: 0 0 auto; }
.count { background: var(--late-soft); border: 1px solid var(--late); border-radius: 12px; padding: 12px; margin-top: 10px; text-align: center; } .count[hidden] { display: none; } .count b { display: block; color: var(--late); font: 800 20px var(--display); } .vote:disabled { opacity: .45; cursor: default; } body.chairview p.hint.chair { display: block !important; }
.count.result { text-align: left; display: grid; gap: 8px; } .count.result[hidden] { display: none; } .count.result b { font-size: 17px; } .chip[hidden] { display: none; } body.chairview .count .btnrow.chair { display: flex !important; }
.it.claimed { background: var(--good-soft); }
.cover { margin-top: 9px; } .gets { display: flex; gap: 6px; }
.van { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; margin-bottom: 10px; overflow: hidden; }
.vanhead { padding: 10px 12px; background: var(--idle-soft); } .vanhead b { font-weight: 700; }
.list.flat { border: 0; border-radius: 0; background: none; }
.addvan { font-size: 13px; margin: 2px 4px; }
body.chairview p.chair { display: block !important; }
'''
html=f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rho Call rush mockup</title>
<meta name="claude:search" content="A design mockup of the rush section of a chapter management app on a phone: the prospect list, one prospect's page, rush events, van pickups, and the form for scheduling a pickup. A switch shows what an active member sees and what a rush chair sees. Uses made-up people.">
{head_links}<style>{css}{extra}</style></head><body><main>
<header><p class="eyebrow">Mockup · made-up people · 10 Dec 2026</p><h1>Rush on a phone</h1>
<p class="lede">A proposal, not the built app. Prospects, rush events and pickups sit under one Rush tab. Use the switch to compare what an active member and a rush chair see.</p></header>
<section><div><p class="eyebrow">Phone</p><h2>Nine screens</h2></div>
<div class="rushbar rolebar"><span><b>Viewing as</b> A member can see everything and add prospects, notes and pickups. A van driver can also add pickups to a van. A rush chair can edit everything.</span><div class="seg sm three rolesw"><button class="on" data-role="member">Member</button><button data-role="driver">Van driver</button><button data-role="chair">Rush chair</button></div></div>
<div class="phones">{p1}{p1b}{p2}{p2b}{p3}{p3c}{p3b}{p4}{p5}</div>
<p class="note">Try it: switch to Rush chair and the edit controls appear. Tap Call or Text on the prospect's page, Other ride or Walk to cover a pickup yourself, or "Check in" on the prospect's page.</p></section>
<section><div><p class="eyebrow">Bid night and bids</p><h2>Six more screens</h2></div>
<div class="phones">{b1}{b2}{b3}{b4}{b5}{b6}</div>
<p class="note">Try it: mark a brother present or absent, cast a vote, mark a bid delivered or accepted. The steps run in order: roll call, discussion and a secret vote on each prospect, results, a delivery plan for the morning, then tracking each bid until it is accepted, declined or closed.</p></section>
<section><div><p class="eyebrow">Who can do what</p><h2>Member and rush chair</h2></div>
<div class="tw"><table><thead><tr><th>Action</th><th>Active member</th><th>Rush chair</th></tr></thead><tbody>
<tr><td>See prospects, events and pickups</td><td><span class="dot ok"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>See what other fraternities a prospect is rushing</td><td><span class="dot ok"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Add a prospect</td><td><span class="dot ok"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Leave a note, check a prospect in</td><td><span class="dot ok"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Add a photo to a prospect who has none</td><td><span class="dot ok"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Replace or remove a photo</td><td><span class="dot na"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Be a prospect's primary contact, or take an empty one</td><td><span class="dot ok"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Change a prospect's primary contact</td><td><span class="dot na"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Record whether a prospect is coming to an event</td><td><span class="dot ok"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Mark that you've met a prospect</td><td><span class="dot ok"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>See which brothers haven't met a prospect</td><td><span class="dot na"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Call or text a prospect</td><td><span class="dot ok"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Ask for a pickup; cover one another way or on foot</td><td><span class="dot ok"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Edit or remove a prospect</td><td><span class="dot na"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Merge duplicate prospects, and undo a merge</td><td><span class="dot na"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Vote on a bid, if marked present</td><td><span class="dot ok"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Mark a bid delivered</td><td>Only the brother assigned</td><td>Only if assigned</td></tr>
<tr><td>Mark a bid accepted or declined</td><td><span class="dot ok"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Edit the discussion list; close out rush and keep or delete profiles</td><td><span class="dot na"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Send a prospect back for more discussion and another vote</td><td><span class="dot na"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Take roll call, open and close votes, plan bid delivery, set the closing date</td><td><span class="dot na"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Change status, run bid votes, convert to member</td><td><span class="dot na"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Create and edit rush events</td><td><span class="dot na"></span></td><td><span class="dot ok"></span></td></tr>
<tr><td>Put a pickup on a van</td><td>Van drivers only</td><td><span class="dot ok"></span></td></tr>
<tr><td>Choose van drivers; move or cancel any pickup</td><td><span class="dot na"></span></td><td><span class="dot ok"></span></td></tr>
</tbody></table></div></section>
<section><div><p class="eyebrow">Honest gaps</p><h2>What this would take</h2></div>
<div class="cols">
<div class="card"><h3>Already works this way</h3><p>Members can already see and add prospects, leave notes and check prospects in. Rush managers already do the editing, status changes, votes and conversion. This part is a phone layout over what exists.</p></div>
<div class="card"><h3>Events already work this way</h3><p>The Rush page lists only rush events, and the chapter calendar shows them along with everything else. Nothing to change beyond the phone layout.</p></div>
<div class="card"><h3>New: pickups</h3><p>Nothing for pickups exists yet. It needs new places in the database for each event's vans and drivers, and for each pickup with its prospect, place, time and how they are being collected, with security rules. That is a database change, which is on hold for now.</p></div>
<div class="card"><h3>Photos from brothers: part now, part later</h3><p>A brother can attach a photo while adding a new prospect with no database change. Adding one to a prospect who already exists needs a database change, because today only rush managers may change a prospect.</p></div>
<div class="card"><h3>New: who has met whom</h3><p>The app has notes and event check-ins, but nothing records that a brother has met a prospect. It needs a small new place in the database, so it waits with the other database changes.</p></div>
<div class="card"><h3>Privacy between rush-mates</h3><p>Today a new candidate is a member of the chapter, so they can open the prospect list for this rush and read the notes on people they rushed with. Hiding a rush from everyone who joined in it is a database rule change. Notes on an accepted prospect are already wiped when they join.</p></div>
<div class="card"><h3>Bid night: partly built</h3><p>Secret bid votes with a pass threshold already exist, and so do the Offered, Accepted and Declined statuses and converting to a member. Not built: roll call that limits ballots to brothers present, the delivery plan, letting any brother record an answer, and the closing date. Those need database changes.</p></div>
<div class="card"><h3>New: who is coming</h3><p>The app records who was checked in at an event, but nothing about who plans to come to the next one. It needs a new place in the database for each prospect's answer per event, so it waits with the other database changes.</p></div>
<div class="card"><h3>Event location and travel time</h3><p>Events already have a location. Marking one off-site with a set travel time (15 min to 1.5 hr) needs one small new field on the event, which is a database change. Working the time out from distance would mean sending addresses to an outside maps service, which costs money and adds a dependency, so the mockup uses set amounts.</p></div>
<div class="card"><h3>New: merging duplicates</h3><p>Merging moves the notes, check-ins, met marks and pickups onto one profile and hides the other. To allow an undo, the app keeps the hidden profile and a record of what moved. Both the merge and the undo have to happen as all-or-nothing steps inside the database, so this needs a database change.</p></div>
<div class="card"><h3>New: school lists and prospect details</h3><p>Majors and the other fraternities on campus would be stored once for the school, like the locations, so every chapter there shares the same lists. Home state, possible majors and cross-rushing are new details on the prospect. All need database changes. The duplicate-name warning does not. The fraternity names shown are made up.</p></div>
<div class="card"><h3>New: campus locations</h3><p>Dorms and a few general spots would be stored once for the school, each with a street address, so every chapter at that school shares them. A prospect gets a dorm picked from that list. Both need database changes. The addresses shown here are examples and need checking before they are loaded.</p></div>
</div></section>
</main>
<script>
document.addEventListener('click', function (e) {{
  var t = e.target.closest('[data-role],[data-get],[data-check],[data-sheet],[data-close],[data-pick],[data-met],[data-place],[data-one],[data-multi],[data-cross],[data-dismiss],[data-undo],[data-site],[data-travel],[data-present],[data-allpresent],[data-vote],[data-deliver],[data-accept],[data-tick],[data-closevote],[data-revote],[data-final]'); if (!t) return;
  if (t.dataset.role) {{ document.body.classList.toggle('chairview', t.dataset.role === 'chair'); document.body.classList.toggle('driverview', t.dataset.role === 'driver'); document.querySelectorAll('[data-role]').forEach(function (b) {{ b.classList.toggle('on', b === t); }}); return; }}
  if (t.hasAttribute('data-undo')) {{ var sh = t.closest('.sheet'); sh.querySelector('[data-mt]').textContent = 'Merge undone'; sh.querySelector('[data-ms]').textContent = 'Omar Haddad and Omar Hadad are two profiles again, each with its own notes, check-ins and met marks.'; t.remove(); return; }}
  if (t.dataset.site) {{ t.parentNode.querySelectorAll('button').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); t.closest('.scrollarea').querySelector('[data-offsite]').hidden = t.dataset.site !== 'off'; return; }}
  if (t.dataset.travel) {{ t.parentNode.querySelectorAll('.pick').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); t.closest('.scrollarea').querySelector('[data-leave]').textContent = t.dataset.travel; return; }}
  if (t.hasAttribute('data-present') || t.hasAttribute('data-allpresent')) {{ var sa = t.closest('.scrollarea'), all = sa.querySelectorAll('[data-present]'); if (t.hasAttribute('data-allpresent')) all.forEach(function (x) {{ x.classList.add('on'); x.textContent = 'Present'; }}); else {{ t.classList.toggle('on'); t.textContent = t.classList.contains('on') ? 'Present' : 'Absent'; }} sa.querySelector('[data-pn]').textContent = sa.querySelectorAll('[data-present].on').length; return; }}
  if (t.dataset.vote) {{ if (t.disabled) return; var v = t.closest('.scrollarea'); if (!v.querySelector('.vote.on')) {{ var vn = v.querySelector('[data-vn]'); vn.textContent = +vn.textContent + 1; v.querySelector('[data-vbar]').style.width = Math.round((+vn.textContent) / 31 * 100) + '%'; }} v.querySelectorAll('.vote').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); v.querySelector('[data-vhint]').textContent = 'Recorded: ' + t.dataset.vote + '. You can change it until the rush chair closes the vote.'; return; }}
  if (t.hasAttribute('data-closevote')) {{ var vs = t.closest('.scrollarea'), box = vs.querySelector('[data-count]'), secs = box.querySelector('[data-secs]'), st = vs.querySelector('[data-vstate]'); if (vs.dataset.closing) {{ clearInterval(+vs.dataset.closing); delete vs.dataset.closing; box.hidden = true; t.textContent = 'Close vote'; st.textContent = 'Voting is open'; return; }} if (vs.dataset.closed) return; var n = 5; secs.textContent = n; box.hidden = false; t.textContent = 'Cancel closing'; st.textContent = 'Closing…'; vs.dataset.closing = setInterval(function () {{ n--; secs.textContent = n; if (n <= 0) {{ clearInterval(+vs.dataset.closing); delete vs.dataset.closing; vs.dataset.closed = 1; box.hidden = true; st.textContent = 'Vote closed'; t.hidden = true; t.textContent = 'Close vote'; vs.querySelector('[data-result]').hidden = false; vs.querySelectorAll('.vote').forEach(function (x) {{ x.disabled = true; }}); vs.querySelector('[data-vhint]').textContent = 'The vote is closed.'; }} }}, 1000); return; }}
  if (t.hasAttribute('data-revote')) {{ var rv = t.closest('.scrollarea'), rd = rv.querySelector('[data-round]'); delete rv.dataset.closed; rv.dataset.rnd = (+rv.dataset.rnd || 1) + 1; rd.hidden = false; rd.textContent = 'Vote ' + rv.dataset.rnd; rv.querySelector('[data-result]').hidden = true; rv.querySelector('[data-closevote]').hidden = false; rv.querySelector('[data-vstate]').textContent = 'Voting is open'; rv.querySelector('[data-vn]').textContent = '0'; rv.querySelector('[data-vbar]').style.width = '0%'; rv.querySelectorAll('.vote').forEach(function (x) {{ x.disabled = false; x.classList.remove('on'); }}); rv.querySelector('[data-vhint]').textContent = 'New vote. Earlier votes were cleared, so everyone votes again.'; return; }}
  if (t.hasAttribute('data-final')) {{ var fb = t.closest('[data-result]'); fb.querySelector('b').textContent = 'No bid recorded'; t.parentNode.remove(); return; }}
  if (t.hasAttribute('data-tick')) {{ t.classList.toggle('done'); return; }}
  if (t.hasAttribute('data-deliver')) {{ t.outerHTML = '<span class="chip accepted">Delivered</span>'; return; }}
  if (t.hasAttribute('data-accept')) {{ var li = t.closest('.it'); li.querySelector('.chip').className = 'chip accepted'; li.querySelector('.chip').textContent = 'Accepted'; li.querySelector('[data-bline]').textContent = 'Accepted just now · recorded by you'; t.parentNode.remove(); return; }}
  if (t.hasAttribute('data-multi')) {{ t.classList.toggle('on'); return; }}
  if (t.hasAttribute('data-dismiss')) {{ t.closest('.dup').remove(); return; }}
  if (t.dataset.cross) {{ t.parentNode.querySelectorAll('button').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); t.closest('.fld').querySelector('.crosslist').style.display = t.dataset.cross === 'yes' ? '' : 'none'; return; }}
  if (t.hasAttribute('data-one')) {{ t.parentNode.querySelectorAll('.pick').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); return; }}
  if (t.hasAttribute('data-place')) {{ t.parentNode.querySelectorAll('.pick').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); t.closest('.fld').querySelector('[data-placenote]').textContent = t.dataset.place || 'Type any place. Campus locations autocomplete with their address; anything else is kept as typed.'; return; }}
  if (t.hasAttribute('data-met')) {{ var scr = t.closest('.screen'), mc = scr.querySelector('.metcard'), mb = mc.querySelector('button[data-met]'); if (mb) {{ mb.outerHTML = '<span class="chip accepted">Met</span>'; mc.querySelector('[data-mettitle]').textContent = "You've met Alex"; mc.querySelector('[data-metn]').textContent = '13'; mc.querySelector('[data-metbar]').style.width = '34%'; }} if (!t.hasAttribute('data-close')) return; }}
  if (t.hasAttribute('data-pick')) {{ t.parentNode.querySelectorAll('.pick').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); (t.closest('.fld') || t.closest('.sheet')).querySelector('[data-picknote]').textContent = t.dataset.pick === 'other' ? "Opens the phone's time wheel, in 5-minute steps." : "Quick picks come from the event's 7:00 pm start."; return; }}
  var sc = t.closest('.screen').querySelector('.scrim');
  if (t.dataset.sheet) {{ sc.hidden = false; sc.querySelectorAll('.sheet').forEach(function (x) {{ x.hidden = x.dataset.kind !== t.dataset.sheet; }}); return; }}
  if (t.hasAttribute('data-close')) {{ sc.hidden = true; return; }}
  var it = t.closest('.it');
  if (t.dataset.get) {{ it.classList.remove('late'); it.classList.add('claimed'); it.querySelector('[data-driver]').textContent = "You're going · " + t.dataset.get; it.querySelector('.cover').remove();  }}
  else {{ it.classList.add('done'); it.querySelector('.meta').textContent = 'Tonight · checked in by you'; t.remove(); }}
}});
</script>
</body></html>'''
open('index.html','w').write(html)
