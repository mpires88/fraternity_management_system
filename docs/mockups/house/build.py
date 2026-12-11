src=open('../profile/index.html').read()
css=src[src.index('<style>')+7:src.index('</style>')]
head_links=src[src.index('<link rel="preconnect"'):src.index('<style>')]
def tabs():
    items=[('Home','M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'),('Checklist','M9 11l3 3 8-8M4 6h3M4 12h3M4 18h3M11 18h9'),('House','M4 21V9l8-6 8 6v12M9 21v-6h6v6'),('More','M5 12h.01M12 12h.01M19 12h.01')]
    return '<nav class="tabs">'+''.join(f'<button class="{"on" if n=="House" else ""}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>{n}</button>' for n,d in items)+'</nav>'
def ftabs(on):
    items=[('Houses','M4 21V9l8-6 8 6v12M9 21v-6h6v6'),('Problems','M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'),('Visits','M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'),('More','M5 12h.01M12 12h.01M19 12h.01')]
    return '<nav class="tabs">'+''.join(f'<button class="{"on" if n==on else ""}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>{n}</button>' for n,d in items)+'</nav>'
def phone(label, sub, inner, back='House', nav=None):
    b=f'<span class="meta">‹ {back}</span>' if back else '<span class="meta">&nbsp;</span>'
    return f'''<div class="pcol"><p class="plabel"><b>{label}</b><span>{sub}</span></p>
<div class="phone"><div class="screen"><header class="top"><div>{b}</div></header><div class="scrollarea">{inner}</div>{nav or tabs()}</div></div></div>'''
PR={'Low':'','Medium':'','High':'late','Emergency':'late'}
def prob(t,where,pri,st,cls,extra='',attr=''):
    p=f' · <span class="pri {PR[pri]}">{pri}</span>'
    return f'<li class="it" {attr}><div class="body"><b>{t}</b><span class="meta">{where}{p}{extra}</span></div><span class="chip {cls}" data-st>{st}</span></li>'
P1=prob("Shower won't drain",'2nd floor bathroom','High','In progress','prospect',' · Noah B.')
P2=prob('Freezer not staying cold','Kitchen','High','With FCI','prospect','','data-p2')
P3=prob('Smoke detector chirping','3rd floor hall','Medium','Seen','')
P4=prob('Broken desk chair','The Bunker · Furniture','Low','New','','','data-p4')
P5=prob('Out of toilet paper','2nd floor bathroom · Supplies','Low','New','')

home=f"""<h3 class="sheet-title">House</h3>
<div class="card2"><span class="meta">Your room · Spring 2027</span><div class="row"><b>The Penthouse</b><span class="chip accepted">Contract signed</span></div><span class="meta">With Marcus L. · sleeps 2 · #3A</span></div>
<button class="act wide mt10" data-go>Report a problem</button>
<h4>Coming up at the house</h4>
<ul class="list"><li class="it mine"><div class="body"><b>Electrician · your room</b><span class="meta">Thu 11 Feb, 7:00 am · be up and out of the way</span></div><span class="chip prospect" data-ackchip>Confirm</span></li>
<li class="it"><div class="body"><b>Plumber · 2nd floor bathroom</b><span class="meta">Tue 9 Feb, 9 to 11 am · bathroom closed</span></div></li>
<li class="it mine"><div class="body"><b>Window plastic · all bedrooms</b><span class="meta">Fri 12 Feb, 1 to 3 pm · needs to get into your room</span></div><span class="chip" >Got it</span></li></ul>
<h4>Open problems · <span data-opn>5</span></h4>
<ul class="list" data-homelist>{P1}{P2}</ul>
<div class="btnrow mt10"><button class="ghost">See all problems</button></div>
<h4>More</h4>
<ul class="list"><li class="it"><div class="body"><b>Door codes</b><span class="meta">Front and back · tap to show</span></div><span class="meta">›</span></li>
<li class="it"><div class="body"><b>Who lives where</b><span class="meta">9 residents in 5 rooms</span></div><span class="meta">›</span></li>
<li class="it"><div class="body"><b>Room lottery</b><span class="meta">Spring 2027 rooms are final</span></div><span class="meta">›</span></li>
<li class="it"><div class="body"><b>House manager</b><span class="meta">Noah B.</span></div><button class="ghost sm">Text</button></li></ul>
<div class="card2 mt10 r-hm"><span class="meta">House manager</span><div class="row"><span class="meta">New, not yet seen</span><b>1</b></div><div class="row"><span class="meta">Contracts signed</span><b>9 of 9</b></div><div class="row"><span class="meta">Empty beds</span><b>0</b></div></div>"""

report=f"""<h3 class="sheet-title">Report a problem</h3>
<div class="fld"><span>What kind of problem</span><div class="picks"><button class="pick" data-kq data-f="1" data-ph="1" data-name="Water leak">Water leak</button><button class="pick" data-kq data-f="1" data-ph="1" data-name="Electrical">Electrical</button><button class="pick on" data-kq data-f="1" data-ph="1" data-name="Appliance">Appliance</button><button class="pick" data-kq data-f="0" data-ph="0" data-name="Supplies">Supplies</button></div><select class="inp mt10" data-kind><option data-f="0" data-ph="0" data-name="">Something else…</option><option data-f="1" data-ph="0" data-name="Heat">Heat</option><option data-f="1" data-ph="1" data-name="Door or lock">Door or lock</option><option data-f="1" data-ph="0" data-name="Pest">Pest</option><option data-f="0" data-ph="1" data-name="Furniture">Furniture</option><option data-f="0" data-ph="0" data-name="Other">Other</option></select><small data-route>Goes to the house manager and FCI.</small></div>
<label class="fld"><span>What is wrong</span><div class="inp">Dryer on the left won't heat</div></label>
<div class="fld"><span>Where</span><div class="picks" data-wq><button class="pick" data-q>Kitchen</button><button class="pick on" data-q>Laundry</button></div>
<select class="inp mt10" data-qsel><option>Somewhere else…</option><option>My room</option><option>3rd floor bathroom</option><option>Kitchen</option><option>Laundry</option><option>Chapter room</option><option>2nd floor bathroom</option><option>Basement</option><option>Outside</option><option>Another bedroom…</option></select><small>The quick picks change with the kind of problem.</small></div>
<div class="fld"><span>Photo <b class="pri late" data-phreq>· required for this kind</b></span><button class="ghost wide" data-photo>Add a photo</button><small data-phnote>None added yet.</small></div>
<div class="fld"><span>How urgent</span><div class="seg four"><button data-u="">Low</button><button class="on" data-u="">Normal</button><button data-u="">High</button><button data-u="1">Emergency</button></div></div>
<div class="pending" data-emerg hidden><b>If anyone is in danger, call 911 first</b><span class="meta">An emergency report alerts the house manager straight away.</span></div>
<label class="fld"><span>Details (optional)</span><div class="inp ph">When it started, anything else helpful</div></label>
<div data-sendwrap><button class="act wide mt10" data-send disabled>Send</button></div>
<div class="leave upbox mt10" data-sent hidden><b>Reported</b><span class="meta" data-sentmeta></span></div>"""

def step(n,t,done,sub=''):
    return f'<li class="it"><span class="rnum {"dn" if done else ""}">{n}</span><div class="body"><b>{t}</b><span class="meta">{sub}</span></div></li>'
detail=f"""<h3 class="sheet-title">Shower won't drain</h3>
<div class="card2"><div class="row"><span class="meta">2nd floor bathroom · Maintenance</span><span class="chip prospect">In progress</span></div><span class="meta">Reported by you, Mon 1 Feb · <span class="pri late">High</span></span><div class="photo">Photo of the drain</div></div>
<h4>Where it stands</h4>
<ul class="list">{step(1,'Reported',True,'Mon 1 Feb')}{step(2,'Seen by the house manager',True,'')}{step(3,'Being worked on',True,'Noah B. is handling it')}{step(4,'Fixed',False,'')}</ul>
<h4>Comments · 2</h4>
<ul class="list"><li class="it"><div class="body"><b>Noah B. · House manager</b><span class="meta">Plumber is booked for Thursday morning.</span></div></li><li class="it"><div class="body"><b>Theo W.</b><span class="meta">Same on the other stall now.</span></div></li></ul>
<div class="inp ph mt10">Add a comment</div>"""

allp=f"""<h3 class="sheet-title">Problems</h3>
<div class="picks"><button class="pick on" data-one>Open · 5</button><button class="pick" data-one>Mine · 1</button><button class="pick" data-one>Fixed · 12</button></div>
<ul class="list mt10" data-all>{P1}{P2}{P3}{P4}{P5}</ul>
<p class="hint">Everyone in the chapter sees every problem, so the same thing isn't reported twice. The house manager, FCI and the Housing Corporation see them too, if their settings allow.</p>
<button class="act wide mt10">Report a problem</button>"""

manage=f"""<h3 class="sheet-title">Broken desk chair</h3>
<div class="card2"><div class="row"><span class="meta">The Bunker · Furniture</span><span class="chip" data-mchip>New</span></div><span class="meta">Reported by Dev P., Tue 2 Feb · Low</span><div class="photo">Photo of the chair</div></div>
<label class="fld mt10"><span>Status</span><select class="inp" data-mssel><option>New</option><option>Seen</option><option>In progress</option><option>Fixed</option><option>Won't fix</option></select></label>
<div class="fld" data-notewrap hidden><span>Note to the reporter (required to close)</span><div class="inp">Swapped for a spare from storage.</div></div>
<div class="fld"><span>Who is handling it</span><div class="picks"><button class="pick" data-q>Me</button></div><select class="inp mt10 on" data-qsel><option selected>Nobody yet</option><option>Cal M.</option><option>Dev P.</option><option>Another member…</option></select></div>
<div data-escwrap><label class="fld"><span>Ask someone else to take it</span><select class="inp" data-escsel><option>Choose…</option><option>FCI</option><option>the Housing Corporation</option></select></label>
<p class="hint">FCI doesn't normally see furniture problems. Asking shows them this one and notifies them.</p></div>
<div class="leave upbox mt10" data-escd hidden><b>Asked</b><span class="meta">They have been notified. Everyone who can see the problem can update it and comment.</span></div>
<p class="hint">The reporter is notified each time the status changes.</p>"""

def rm(n,num,who,cap):
    return f'<li class="it"><span class="rnum">{cap}</span><div class="body"><b>{n}</b><span class="meta">{who}</span></div><span class="meta">#{num}</span></li>'
roomsp=f"""<h3 class="sheet-title">Who lives where</h3>
<div class="picks"><button class="pick on" data-one>Spring 2027</button><button class="pick" data-one>Fall 2026</button></div>
<div class="card2 mt10"><div class="row"><span class="meta">Residents</span><b>9</b></div><div class="row"><span class="meta">Empty beds</span><b>0</b></div></div>
<ul class="list mt10">{rm('The Fishbowl','3C','Jordan K., Theo W., Eli T.',3)}{rm('The Penthouse','3A','You, Marcus L.',2)}{rm('The Bunker','2B','Noah B., Dev P.',2)}{rm("Crow's Nest",'2A','Cal M.',1)}{rm('Narnia','2C','Ravi S.',1)}{rm('The Annex','3B','Not used this term',0)}</ul>
<div class="btnrow mt10 r-hm"><button class="ghost">Move someone</button><button class="ghost">Edit rooms</button></div>"""

hc=f"""<h3 class="sheet-title">House problems</h3>
<p class="hint nomt">Housing Corporation view. Shown because "see house problems" is on for this chapter.</p>
<div class="picks"><button class="pick on" data-one>Open · 5</button><button class="pick" data-one>Asked of us · 0</button><button class="pick" data-one>Fixed · 12</button></div>
<ul class="list mt10">{prob("Shower won't drain",'2nd floor bathroom','High','In progress','prospect')}{prob('Freezer not staying cold','Kitchen','High','With FCI','prospect')}{prob('Smoke detector chirping','3rd floor hall','Medium','Seen','')}<li class="it"><div class="body"><b>Broken desk chair</b><span class="meta">The Bunker · Low</span></div><span class="chip" data-hcchair>New</span></li>{P5}</ul>
<p class="hint">Read-only unless "respond" is also on. With it, the Housing Corporation can comment, change the status and close a problem.</p>"""

def code(door,who,c,extra=''):
    return f'<li class="it"><div class="body"><b>{door}</b><span class="meta">{who}</span></div><b class="amt" data-code="{c}">• • • •</b><button class="ghost sm" data-show>Show</button>{extra}</li>'
def house(n,chap,o,asked,nxt,em=False):
    e='<span class="chip late">Emergency</span>' if em else (f'<span class="chip prospect">{asked} asked of us</span>' if asked else '')
    return f'<li class="it"><div class="body"><b>{n}</b><span class="meta">{chap} · {o} open · next visit {nxt}</span></div>{e}</li>'
fhome=f"""<h3 class="sheet-title">Houses</h3>
<select class="inp"><option>All schools · 5 houses</option><option selected>MIT · 3 houses</option><option>Northeastern · 2 houses</option><option>Add a school…</option></select>
<div class="pending mt10"><b>1 emergency</b><span class="meta">Water leak · Maple Street house · basement · reported 12 minutes ago</span></div>
<h4>MIT</h4>
<ul class="list">{house('Chapter house','Sigma Nu',4,1,'Tue 9 Feb')}{house('Maple Street house','Another chapter',7,0,'today',True)}{house('River Road house','Another chapter',2,0,'none')}</ul>
<h4>Today</h4>
<ul class="list"><li class="it"><div class="body"><b>Plumber · 2:00 pm</b><span class="meta">Maple Street house · basement</span></div></li><li class="it"><div class="body"><b>Locksmith · 4:00 pm</b><span class="meta">River Road house · back door</span></div></li></ul>
<p class="hint">FCI sees only the houses it is contracted for, and in each one only the kinds of problem switched on for it. Rooms show by number for FCI; brothers see the house names for them.</p>"""

fci=f"""<h3 class="sheet-title">Chapter house</h3>
<div class="row"><select class="inp"><option>Open · 3</option><option>Asked of us · 1</option><option>Fixed · 9</option></select><select class="inp"><option>All kinds</option><option>Water leak</option><option>Electrical</option><option>Appliance</option></select></div>
<ul class="list mt10">{prob('Freezer not staying cold','Kitchen · Appliance','High','Asked of us','prospect')}{prob("Shower won't drain",'2nd floor bathroom · Water leak','High','In progress','prospect')}{prob('Outlet sparks when used','Room 3A · Electrical','High','Visit booked','prospect')}<li class="it" data-fcili hidden><div class="body"><b>Broken desk chair</b><span class="meta">Room 2B · Furniture · Low</span></div><span class="chip" data-fcichair>New</span></li></ul>
<p class="hint">Furniture and supplies problems are not shown to FCI unless the house manager asks them to take one.</p>
<h4>Getting in</h4>
<ul class="list">{code('Vendor code · front door','Shared with FCI by the house','9 1 6 4')}</ul>
<h4>House contacts</h4>
<ul class="list"><li class="it"><div class="body"><b>Noah B.</b><span class="meta">House manager · lets vendors in</span></div><button class="ghost sm">Text</button></li></ul>"""

fprob=f"""<h3 class="sheet-title">Freezer not staying cold</h3>
<div class="card2"><div class="row"><span class="meta">Chapter house · Kitchen · Appliance</span><span class="chip prospect" data-fchip>In progress</span></div><span class="meta">Reported by Theo W., Wed 3 Feb · <span class="pri late">High</span></span><span class="meta">"Ice cream is soft and the bottom shelf is wet."</span><div class="photo">Photo of the freezer</div></div>
<label class="fld mt10"><span>Status</span><select class="inp" data-fssel><option>Seen</option><option selected>In progress</option><option>Fixed</option><option>Won't fix</option></select></label>
<button class="act wide">Schedule a visit for this</button>
<h4>Comments · 1</h4>
<ul class="list"><li class="it"><div class="body"><b>Noah B. · House manager</b><span class="meta">Moved the food to the basement fridge for now.</span></div></li></ul>
<div class="inp ph mt10">Add a comment for the chapter</div>"""

fvis=f"""<h3 class="sheet-title">Visits</h3>
<div class="row"><select class="inp"><option>This week</option><option>Next week</option><option>Past</option></select><select class="inp"><option>MIT · all houses</option><option>Chapter house</option><option>Maple Street house</option></select></div>
<h4>Tue 9 Feb</h4>
<ul class="list"><li class="it"><div class="body"><b>Plumber · 9 to 11 am</b><span class="meta">Chapter house · 2nd floor bathroom · house told</span></div></li></ul>
<h4>Thu 11 Feb</h4>
<ul class="list"><li class="it"><div class="body"><b>Electrician · 7 to 8 am</b><span class="meta">Chapter house · Room 3A · <span data-ackn>0 of 2</span> confirmed</span></div><span class="chip late" data-ackwarn>Waiting</span></li></ul>
<h4>Fri 12 Feb</h4>
<ul class="list"><li class="it"><div class="body"><b>Window plastic · 1 to 3 pm</b><span class="meta">Chapter house · all bedrooms · 6 of 9 confirmed</span></div><span class="chip late">Waiting</span></li><li class="it"><div class="body"><b>Window plastic · 3 to 5 pm</b><span class="meta">River Road house · all bedrooms · 11 of 11 confirmed</span></div><span class="chip accepted">Ready</span></li></ul>
<button class="act wide mt10">Schedule a visit</button>"""

def tog(label,on=True,sub=''):
    return f'<li class="it"><div class="body"><b>{label}</b><span class="meta">{sub}</span></div><button class="pick{" on" if on else ""}" data-multi>{"On" if on else "Off"}</button></li>'
rel=f"""<h3 class="sheet-title">Who we work with</h3>
<h4>Chapter · overseen by us</h4>
<ul class="list">{tog('Roster and officers',True,'Read-only')}{tog('Rooms and contracts',True,'Read-only')}{tog('Requirement progress',False,'Read-only')}{tog('See house problems',True,'Every problem, not only ones sent to us')}{tog('Respond to house problems',True,'Comment, change status, close')}</ul>
<h4>FCI · facilities contractor</h4>
<ul class="list">{tog('See house problems',True,'Only the kinds switched on under Problem types')}{tog('Respond to house problems',True,'Comment, change status, close, add vendor visits')}</ul>
<p class="hint">Housing Corporation admins set these, because the Housing Corporation holds the FCI contract. FCI sees the reporter's name and report, and nothing else: no roster, budgets, rush or documents.</p>
<button class="ghost wide mt10">Add an organization we work with</button>"""

def trow(n,f,p):
    return f'<li class="it"><div class="body"><b>{n}</b></div><button class="pick{" on" if f else ""}" data-multi2="FCI">FCI</button><button class="pick{" on" if p else ""}" data-multi2="Photo">Photo</button></li>'
types=f"""<h3 class="sheet-title">Problem types</h3>
<p class="hint nomt">For each kind of problem: does FCI see it and get notified, and must the report include a photo. The house manager always sees everything. The four kinds reported most often show as quick picks; the rest go in the list.</p>
<ul class="list">{trow('Water leak',1,1)}{trow('Electrical',1,1)}{trow('Heat',1,0)}{trow('Appliance',1,1)}{trow('Door or lock',1,1)}{trow('Pest',1,0)}{trow('Furniture',0,1)}{trow('Supplies',0,0)}{trow('Other',0,0)}</ul>
<button class="ghost wide mt10">Add a kind</button>
<p class="hint">So "out of toilet paper" under Supplies stays with the house manager, and a water leak goes to FCI too. The house manager can still ask FCI to take any single problem.</p>"""

visit=f"""<h3 class="sheet-title">Schedule a visit</h3>
<label class="fld"><span>House</span><select class="inp"><option selected>Chapter house · MIT</option><option>Maple Street house · MIT</option><option>River Road house · MIT</option></select></label>
<label class="fld"><span>Who is coming</span><select class="inp"><option>Plumber</option><option selected>Electrician</option><option>Appliance repair</option><option>Locksmith</option><option>Our own crew</option><option>Someone else…</option></select></label>
<label class="fld"><span>What for</span><select class="inp"><option selected>Problem: Outlet sparks when used</option><option>Problem: Freezer not staying cold</option><option>Problem: Shower won't drain</option><option>Planned work, not a reported problem…</option></select></label>
<div class="fld"><span>Day</span><div class="row calhead"><b>February 2027</b><span class="meta">‹ &nbsp; ›</span></div><div class="cal"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span><button class=" today" data-day>8</button><button class="hasv" data-day>9</button><button class="" data-day>10</button><button class="hasv on" data-day>11</button><button class="hasv" data-day>12</button><button class="" data-day>13</button><button class="" data-day>14</button><button class="" data-day>15</button><button class="" data-day>16</button><button class="" data-day>17</button><button class="" data-day>18</button><button class="" data-day>19</button><button class="" data-day>20</button><button class="" data-day>21</button><button class="" data-day>22</button><button class="" data-day>23</button><button class="" data-day>24</button><button class="" data-day>25</button><button class="" data-day>26</button><button class="" data-day>27</button><button class="" data-day>28</button></div><small data-daytxt>Thu 11 Feb. A dot means a visit is already booked that day.</small></div>
<div class="fld"><span>Arrives</span><div class="picks"><button class="pick on" data-q>7 am</button><button class="pick" data-q>9 am</button><button class="pick" data-q>1 pm</button></div><label class="trow mt10"><span class="meta">Other time</span><input type="time" class="inp" step="900" data-time></label><small>On a phone this opens the time wheel, so 9:45 am or 12:15 pm is two flicks.</small></div>
<div class="fld"><span>For about</span><div class="picks"><button class="pick on" data-q>1 hr</button><button class="pick" data-q>2 hr</button><button class="pick" data-q>Half day</button></div><select class="inp mt10" data-qsel><option>Other length…</option><option>30 min</option><option>All day</option></select></div>
<div class="fld"><span>Where they need to go</span><div class="picks"><button class="pick on" data-q>Room 3A</button><button class="pick" data-q>All bedrooms</button></div><select class="inp mt10" data-qsel><option>Somewhere else…</option><option>Shared areas only</option><option>2nd floor bathroom</option><option>Kitchen</option><option>Choose rooms…</option></select><small>The first quick pick is the room the problem was reported in.</small></div>
<label class="fld"><span>What residents need to do</span><div class="inp">Be up and out of the way by 7:00 am. Clear the desk by the outlet.</div></label>
<div class="card2"><span class="meta">Who is told</span><div class="row"><span class="meta">Asked to confirm</span><b>Sam R., Marcus L.</b></div><div class="row"><span class="meta">Told it is happening</span><b>Everyone in the house</b></div></div>
<div data-vwrap><button class="act wide mt10" data-vsend>Schedule and notify</button></div>
<div class="leave upbox mt10" data-vdone hidden><b>Scheduled · Thu 11 Feb, 7 to 8 am</b><span class="meta">On the house calendar. The two occupants were asked to confirm and the house was told.</span></div>"""

myvisit=f"""<h3 class="sheet-title">Electrician in your room</h3>
<div class="leave upbox" data-mvbox><b>Thu 11 Feb · 7:00 to 8:00 am</b><span class="meta">The Penthouse · fixing the outlet that sparks</span></div>
<h4>What you need to do</h4>
<div class="card2"><span class="meta">Be up and out of the way by 7:00 am. Clear the desk by the outlet.</span></div>
<div data-ackwrap><div class="btnrow mt10"><button class="ghost">I can't do that time</button><button class="act" data-ack>Got it</button></div></div>
<div class="card2 mt10" data-ackd hidden><div class="row"><b>You confirmed</b><span class="chip accepted">Got it</span></div><span class="meta">You'll get a reminder Wednesday evening.</span></div>
<h4>Also in your room</h4>
<ul class="list"><li class="it"><div class="body"><b>Marcus L.</b><span class="meta">Not confirmed yet</span></div></li></ul>
<h4>Details</h4>
<div class="card2 about"><div class="row"><span class="meta">Scheduled by</span><b>FCI</b></div><div class="row"><span class="meta">For the problem</span><b>Outlet sparks when used</b></div><div class="row"><span class="meta">Letting them in</span><b>Noah B., house manager</b></div></div>"""

codes=f"""<h3 class="sheet-title">Door codes</h3>
<ul class="list">{code('Front door','Active members','4 8 1 5')}{code('Back door','Active members','7 2 0 3')}</ul>
<p class="hint">For active members: brothers and candidates who are current students, whether or not they live in the house. Alumni do not see them. Don't pass them on. Each time someone shows a code, it is recorded.</p>
<div class="r-hm2"><h4>Vendor code</h4>
<ul class="list">{code('Front door · vendors','FCI only · members do not see this','9 1 6 4')}</ul>
<div class="card2 mt10"><span class="meta">House manager</span><div class="row"><span class="meta">Codes last changed</span><b>Mon 4 Jan</b></div><div class="row"><span class="meta">Shown this week</span><b>14 times by 9 people</b></div><div class="btnrow"><button class="ghost">Change a code</button><button class="ghost">Who can see</button></div></div>
<p class="hint">The app stores the codes; it does not change the lock. After changing a lock, enter the new code here and everyone who can see it is told.</p></div>"""

whocodes=f"""<h3 class="sheet-title">Who can see the codes</h3>
<h4>Front and back door</h4>
<ul class="list"><li class="it"><div class="body"><b>Active members</b><span class="meta">Current student brothers and candidates · always</span></div><span class="chip accepted">On</span></li>
{tog('Housing Corporation admins',True,'On by default')}</ul>
<div class="fld mt10"><span>FCI</span><div class="picks"><button class="pick on" data-q>Nobody</button><button class="pick" data-q>All of FCI</button></div><select class="inp mt10" data-qsel><option>One person…</option><option>Dana M. at FCI</option><option>Luis P. at FCI</option></select></div>
<h4>Vendor code</h4>
<div class="fld"><span>FCI</span><div class="picks"><button class="pick" data-q>Nobody</button><button class="pick on" data-q>All of FCI</button></div><select class="inp mt10" data-qsel><option>One person…</option><option>Dana M. at FCI</option><option>Luis P. at FCI</option></select><small>FCI passes this one to vendors. It can be changed without changing the members' codes.</small></div>
<h4>One-off access</h4>
<ul class="list"><li class="it"><div class="body"><b>Luis P. at FCI</b><span class="meta">Back door · until Fri 12 Feb · granted by Noah B.</span></div><button class="ghost sm">End</button></li></ul>
<button class="ghost wide mt10">Give someone access</button>
<p class="hint">The house manager or a Housing Corporation admin can grant and end access. Every grant shows who gave it and when.</p>"""

P=[phone('House','The House tab',home,None),phone('Report a problem','Any member, under a minute',report),phone('My report','What the reporter sees afterwards',detail,'Problems'),phone('All problems','Everyone sees what is open',allp),
   phone('Handle a problem','House manager',manage,'Problems'),phone('A visit to your room','What the resident sees',myvisit),phone('Door codes','Active members only, hidden until tapped',codes),phone('Who lives where','Rooms by term',roomsp)]
F=[phone('Houses','Every house FCI looks after, by school',fhome,None,ftabs('Houses')),phone('One house','Its open problems',fci,'Houses',ftabs('Houses')),phone('A problem','Update it, comment, book a visit',fprob,'Chapter house',ftabs('Problems')),phone('Schedule a visit','Quick picks first, a list for the rest',visit,'Visits',ftabs('Visits')),phone('Visits','The week across houses',fvis,None,ftabs('Visits'))]
S=[phone('Housing Corporation','Sees house problems if the setting is on',hc,None),phone('Who we work with','Housing Corporation sets what each group sees',rel,'Settings'),phone('Problem types','What FCI sees, and when a photo is required',types,'Settings'),phone('Who can see the codes','House manager or Housing Corporation',whocodes,'Door codes')]
extra='''
.mt10 { margin-top: 10px; } .inp.ph { color: var(--muted); } .nomt { margin-top: 0; }
.r-hm { display: none !important; } .r-hm2 { display: none; } body.v-hm .r-hm2 { display: block; } .amt { font: 600 15px var(--mono); white-space: nowrap; } body.v-hm .card2.r-hm { display: grid !important; } body.v-hm .btnrow.r-hm { display: flex !important; }
.seg.rolesw2 { grid-template-columns: 1fr 1fr 1fr; width: 420px !important; max-width: 100%; } .card2[hidden], .leave[hidden], .pending[hidden], .fld[hidden], [data-sendwrap][hidden], [data-escwrap][hidden], [data-vwrap][hidden], [data-ackwrap][hidden] { display: none !important; }
.rnum { flex: 0 0 30px; height: 30px; border-radius: 8px; background: var(--idle-soft); display: grid; place-items: center; font: 700 13px var(--display); } .rnum.dn { background: var(--good-soft); color: var(--good); }
.it .pick { flex: 0 0 auto; } .cal { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; text-align: center; } .cal span { font: 500 11px var(--mono); color: var(--muted); } .cal button { position: relative; border: 0; background: var(--surface); border-radius: 8px; padding: 7px 0; font: 600 13px var(--body); color: var(--ink); cursor: pointer; } .cal button.today { outline: 1px solid var(--line); } .cal button.on { background: var(--ink); color: var(--bg); } .cal button.on.hasv::after { background: var(--bg); } .cal button.hasv::after { content: ''; position: absolute; left: 50%; bottom: 3px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: var(--accent); } .calhead { margin-bottom: 6px; } .trow { display: flex; align-items: center; gap: 10px; } .trow .inp { flex: 1; font: inherit; color: inherit; } input.inp.on { border-color: var(--ink); border-width: 2px; }
select.inp { width: 100%; font: inherit; color: inherit; appearance: auto; } select.inp.on { border-color: var(--ink); border-width: 2px; } .row > select.inp { flex: 1; min-width: 0; } .seg.four { display: grid; grid-template-columns: 1fr 1.2fr 1fr 1.7fr; width: 100% !important; margin: 0 !important; box-sizing: border-box; } .seg.four button { padding: 8px 0; font-size: 12.5px; min-width: 0; } .chip.late { background: var(--late-soft); color: var(--late); } .it.mine { background: var(--accent-soft); } [hidden].it, b[hidden] { display: none !important; } .act:disabled { opacity: .45; } .pri.late { color: var(--late); font-weight: 600; } .photo { margin-top: 6px; height: 84px; border-radius: 10px; background: var(--idle-soft); display: grid; place-items: center; color: var(--muted); font-size: 13px; }
'''
html=f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rho Call house mockup</title>
<meta name="claude:search" content="A design mockup of the house section of a chapter management app on a phone. Seventeen phone frames show the House tab, reporting a problem with a photo and urgency, following a report, the list of all open problems, the house manager handling one and sending it to the housing corporation, who lives in each room, the housing corporation's list, a facilities contractor's view, scheduling a vendor visit and the notice a resident gets, and the settings for what each outside group can see. A switch compares a member and the house manager. Uses made-up people.">
{head_links}<style>{css}{extra}</style></head><body><main>
<header><p class="eyebrow">Mockup · made-up people · 11 Dec 2026</p><h1>The house on a phone</h1>
<p class="lede">Reporting a problem, following it until it is fixed, and seeing who lives where. Problem reporting is already built for a laptop; this lays it out for a phone and gives the House tab a front page.</p></header>
<section><div><p class="eyebrow">Phone</p><h2>The chapter's side</h2></div>
<div class="rushbar rolebar"><span><b>Viewing as</b> A member reports and follows problems. The house manager also sees house numbers and can move people.</span><div class="seg sm rolesw2" style="grid-template-columns:1fr 1fr;width:280px !important"><button class="on" data-role="mem">Member</button><button data-role="hm">House manager</button></div></div>
<div class="phones">{''.join(P)}</div>
<p class="note">Try it: on "Report a problem" tap Water leak, then Supplies, and watch the Where quick picks change. Add a photo, then Send. On "Handle a problem" change the status to Fixed, or ask FCI to take it. On "A visit to your room" tap Got it. Choosing "Another bedroom" or "Another member" in a dropdown opens a list to pick from.</p></section>
<section><div><p class="eyebrow">Phone</p><h2>FCI's side</h2><p class="note" style="margin-top:8px">FCI gets its own bottom bar: Houses, Problems, Visits. One account covers every house and school it is contracted for.</p></div>
<div class="phones">{''.join(F)}</div></section>
<section><div><p class="eyebrow">Phone</p><h2>Housing Corporation and settings</h2></div>
<div class="phones">{''.join(S)}</div></section>
<section><div><p class="eyebrow">How it moves</p><h2>The life of a problem</h2></div>
<div class="tablewrap"><table><thead><tr><th>Status</th><th>Who sets it</th><th>What the reporter hears</th></tr></thead><tbody>
<tr><td>New</td><td>Any member, by reporting</td><td>Confirmation that the house manager was notified</td></tr>
<tr><td>Seen</td><td>House manager or an admin</td><td>That someone has looked at it</td></tr>
<tr><td>In progress</td><td>House manager, naming who is handling it</td><td>Who is on it</td></tr>
<tr><td>Fixed, or Won't fix</td><td>House manager or the Housing Corporation, with a required note</td><td>The note explaining what was done or why not</td></tr>
<tr><td>With FCI, or with the Housing Corporation</td><td>House manager asks them, or they pick it up themselves</td><td>Who has it now, and any vendor visit</td></tr>
</tbody></table></div></section>
<section><div><p class="eyebrow">Honest gaps</p><h2>Built, and not</h2></div>
<div class="cols">
<div class="card"><h3>Reporting is built</h3><p>Report with a general type, urgency, room or place, and photos; the house manager's queue; assigning; the five statuses; a required note to close; sending to the Housing Corporation; comments; notifications at each step. Laptop layout, not yet clicked through with test accounts.</p></div>
<div class="card"><h3>Rooms are built</h3><p>Who lives in each room by term, empty beds, moving people, and housing contracts with who has signed.</p></div>
<div class="card"><h3>New, no database change</h3><p>The House tab front page, the phone layout, place quick picks, the "already reported here" check, and the 911 reminder on an emergency.</p></div>
<div class="card"><h3>FCI is a new kind of group</h3><p>The app knows three kinds of group today: chapter, housing corporation and advisory board. A contractor that sees only house problems is a fourth kind, with its own kind of relationship. That changes the part of the design marked as frozen, so it needs your sign-off and a database change.</p></div>
<div class="card"><h3>Door codes are new</h3><p>Storing the codes, hiding them until tapped, recording who looked, a separate vendor code, and granting access to FCI or one person there. None of it exists and it needs a database change. The app only stores the codes; it does not control the lock.</p></div>
<div class="card"><h3>Vendor visits are new</h3><p>Scheduling a visit, tying it to a problem or to planned work, naming the rooms it needs, asking those occupants to confirm, and telling the house. None of this exists. The calendar and the notifications it would use do. Needs a database change.</p></div>
<div class="card"><h3>Problem types are new</h3><p>Today a problem has one of five fixed types and photos are always optional. A list of kinds an admin can edit, each saying whether FCI sees it and whether a photo is required, needs a database change.</p></div>
<div class="card"><h3>See-everything is new</h3><p>Today the Housing Corporation sees a problem only after the chapter sends it on. "See house problems" as a relationship setting needs a new security rule. It fits the relationship settings already proposed for oversight, which are written but not applied.</p></div>
<div class="card"><h3>New, needs a database change</h3><p>Vendor visits on a problem, and a date on each step of "Where it stands". Today only the reported and closed dates are kept, so the middle steps show without dates.</p></div>
</div></section>
</main>
<script>
var hasPhoto = false;
var WQ = {{ 'Appliance': ['Kitchen', 'Laundry'], 'Water leak': ['3rd floor bathroom', 'Kitchen'], 'Electrical': ['My room', '3rd floor hall'], 'Supplies': ['3rd floor bathroom', 'Kitchen'], 'Heat': ['My room', 'Chapter room'], 'Door or lock': ['Front door', 'My room'], 'Furniture': ['My room', 'Chapter room'] }};
function wherePicks(name) {{ var w = WQ[name] || ['My room', '3rd floor bathroom']; document.querySelector('[data-wq]').innerHTML = w.map(function (x) {{ return '<button class="pick" data-q>' + x + '</button>'; }}).join(''); }}
document.addEventListener('click', function (e) {{
  var t = e.target.closest('[data-role],[data-one],[data-send],[data-ms],[data-esc],[data-multi],[data-multi2],[data-fs],[data-type],[data-photo],[data-multi3],[data-vsend],[data-ack],[data-q],[data-u],[data-show],[data-kq],[data-day]'); if (!t) return;
  var q = function (s) {{ return document.querySelector(s); }};
  if (t.dataset.role) {{ document.body.classList.toggle('v-hm', t.dataset.role === 'hm'); document.querySelectorAll('[data-role]').forEach(function (b) {{ b.classList.toggle('on', b === t); }}); return; }}
  if (t.hasAttribute('data-one')) {{ t.parentNode.querySelectorAll('.pick').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); if (t.hasAttribute('data-u')) q('[data-emerg]').hidden = t.dataset.u !== '1'; return; }}
  if (t.hasAttribute('data-day')) {{ t.parentNode.querySelectorAll('[data-day]').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); var dn = +t.textContent, wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][(dn - 1) % 7]; q('[data-daytxt]').textContent = wd + ' ' + dn + ' Feb. A dot means a visit is already booked that day.'; return; }}
  if (t.hasAttribute('data-show')) {{ var cb = t.parentNode.querySelector('[data-code]'), showing = t.textContent === 'Hide'; cb.textContent = showing ? '• • • •' : cb.dataset.code; t.textContent = showing ? 'Show' : 'Hide'; return; }}
  if (t.hasAttribute('data-q')) {{ var f0 = t.closest('.fld'); f0.querySelectorAll('[data-q]').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); var sl = f0.querySelector('[data-qsel]'); if (sl) {{ sl.selectedIndex = 0; sl.classList.remove('on'); var fw = f0.querySelector('[data-follow]'); if (fw) fw.remove(); }} var ti = f0.querySelector('[data-time]'); if (ti) {{ ti.value = ''; ti.classList.remove('on'); }} return; }}
  if (t.hasAttribute('data-u')) {{ t.parentNode.querySelectorAll('button').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); q('[data-emerg]').hidden = t.dataset.u !== '1'; return; }}
  if (t.hasAttribute('data-multi3')) {{ t.classList.toggle('on'); return; }}
  if (t.hasAttribute('data-vsend')) {{ q('[data-vwrap]').hidden = true; q('[data-vdone]').hidden = false; return; }}
  if (t.hasAttribute('data-ack')) {{ q('[data-ackwrap]').hidden = true; q('[data-ackd]').hidden = false; var ac = q('[data-ackchip]'); ac.textContent = 'Got it'; ac.className = 'chip'; q('[data-ackn]').textContent = '1 of 2'; return; }}
  if (t.hasAttribute('data-multi2')) {{ t.classList.toggle('on'); return; }}
  var kind = function () {{ var kb = q('[data-kq].on'); if (kb) return kb; var k = q('[data-kind]'); return k.options[k.selectedIndex]; }};
  var gate = function () {{ var ty = kind(), need = ty.dataset.ph === '1'; q('[data-phreq]').hidden = !need; q('[data-route]').textContent = ty.dataset.f === '1' ? 'Goes to the house manager and FCI.' : 'Goes to the house manager only.'; q('[data-send]').disabled = need && !hasPhoto; }};
  if (t.hasAttribute('data-type')) {{ t.parentNode.querySelectorAll('.pick').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); gate(); return; }}
  if (t.hasAttribute('data-kq')) {{ document.querySelectorAll('[data-kq]').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); var ks = q('[data-kind]'); ks.selectedIndex = 0; ks.classList.remove('on'); gate(); wherePicks(t.dataset.name); return; }}
  if (t.hasAttribute('data-photo')) {{ hasPhoto = true; q('[data-phnote]').textContent = '1 photo added.'; gate(); return; }}
  if (t.hasAttribute('data-send')) {{ q('[data-sendwrap]').hidden = true; q('[data-sent]').hidden = false; q('[data-sentmeta]').textContent = (kind().dataset.f === '1' ? 'Noah B., the house manager, and FCI have been notified.' : 'Noah B., the house manager, has been notified.') + ' You\u2019ll get an update when it is seen and when it is fixed.'; var u = document.querySelector('[data-u].on').textContent; if (u === 'Normal') u = 'Medium'; var li = '<li class="it"><div class="body"><b>Dryer on the left won\\u2019t heat</b><span class="meta">Laundry · <span class="pri' + (u === 'High' || u === 'Emergency' ? ' late' : '') + '">' + u + '</span></span></div><span class="chip">New</span></li>'; q('[data-all]').insertAdjacentHTML('afterbegin', li); q('[data-homelist]').insertAdjacentHTML('afterbegin', li); q('[data-opn]').textContent = '6'; return; }}
  if (t.dataset.ms) {{ t.parentNode.querySelectorAll('.pick').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); var c = q('[data-mchip]'), s = t.dataset.ms, closed = s === 'Fixed' || s.indexOf('Won') === 0; c.textContent = s; c.className = 'chip ' + (s === 'Fixed' ? 'accepted' : s === 'In progress' ? 'prospect' : ''); q('[data-notewrap]').hidden = !closed; var r = q('[data-p4] [data-st]'); r.textContent = s; r.className = c.className; return; }}
  if (t.dataset.esc) {{ var fci = t.dataset.esc === 'FCI'; q('[data-escwrap]').hidden = true; q('[data-escd]').hidden = false; q('[data-escd] b').textContent = 'Asked ' + t.dataset.esc + ' to take it'; var r2 = q('[data-p4] [data-st]'); r2.textContent = fci ? 'With FCI' : 'With Housing Corp'; r2.className = 'chip prospect'; var tg = q(fci ? '[data-fcichair]' : '[data-hcchair]'); tg.textContent = 'Asked of us'; tg.className = 'chip prospect'; if (fci) q('[data-fcili]').hidden = false; return; }}
  if (t.hasAttribute('data-multi')) {{ t.classList.toggle('on'); t.textContent = t.classList.contains('on') ? 'On' : 'Off'; return; }}
  if (t.hasAttribute('data-fs')) {{ t.parentNode.querySelectorAll('.pick').forEach(function (x) {{ x.classList.toggle('on', x === t); }}); var fc = q('[data-fchip]'); fc.textContent = t.textContent; return; }}
}});
document.addEventListener('change', function (e) {{
  var t = e.target, q = function (s) {{ return document.querySelector(s); }};
  if (t.tagName === 'SELECT' && !t.hasAttribute('data-follow')) {{ var o = t.options[t.selectedIndex].textContent, f = t.parentNode.querySelector('[data-follow]'); if (f) f.remove();
    if (t.selectedIndex > 0 && /…$/.test(o)) {{ var isFci = t.closest('.screen').querySelector('.tabs').textContent.indexOf('Houses') >= 0, rooms = isFci ? ['Room 2A', 'Room 2B', 'Room 2C', 'Room 3A', 'Room 3B', 'Room 3C'] : ['The Fishbowl', 'The Penthouse', 'The Bunker', 'Crow\u2019s Nest', 'Narnia', 'The Annex'], people = ['Cal M.', 'Dev P.', 'Eli T.', 'Jordan K.', 'Marcus L.', 'Noah B.', 'Ravi S.', 'Theo W.'], h;
      if (/rooms/i.test(o)) h = '<div data-follow class="picks mt10">' + rooms.map(function (r) {{ return '<button class="pick" data-multi3>' + r + '</button>'; }}).join('') + '</div>';
      else if (/room/i.test(o)) h = '<select data-follow class="inp mt10 on"><option>Choose a room</option>' + rooms.map(function (r) {{ return '<option>' + r + '</option>'; }}).join('') + '</select>';
      else if (/member|person/i.test(o)) h = '<div data-follow><div class="inp ph mt10">Search by name</div><select data-follow class="inp mt10 on"><option>Choose a member</option>' + people.map(function (r) {{ return '<option>' + r + '</option>'; }}).join('') + '</select></div>';
      else h = '<div data-follow class="inp ph mt10">Type it in</div>';
      t.insertAdjacentHTML('afterend', h); }} }}
  if (t.hasAttribute('data-time')) {{ t.classList.toggle('on', !!t.value); if (t.value) t.closest('.fld').querySelectorAll('[data-q]').forEach(function (x) {{ x.classList.remove('on'); }}); return; }}
  if (t.hasAttribute('data-kind')) {{ if (t.selectedIndex > 0) document.querySelectorAll('[data-kq]').forEach(function (x) {{ x.classList.remove('on'); }}); t.classList.toggle('on', t.selectedIndex > 0); var ty = t.options[t.selectedIndex], need = ty.dataset.ph === '1'; q('[data-phreq]').hidden = !need; q('[data-route]').textContent = ty.dataset.f === '1' ? 'Goes to the house manager and FCI.' : 'Goes to the house manager only.'; q('[data-send]').disabled = need && !hasPhoto; wherePicks(ty.dataset.name); return; }}
  if (t.hasAttribute('data-qsel')) {{ var on = t.selectedIndex > 0 || !t.options[0].textContent.match(/…$/); t.classList.toggle('on', on); if (on) t.closest('.fld').querySelectorAll('[data-q]').forEach(function (x) {{ x.classList.remove('on'); }}); return; }}
  if (t.hasAttribute('data-mssel')) {{ var c = q('[data-mchip]'), s = t.value, closed = s === 'Fixed' || s.indexOf('Won') === 0; c.textContent = s; c.className = 'chip ' + (s === 'Fixed' ? 'accepted' : s === 'In progress' ? 'prospect' : ''); q('[data-notewrap]').hidden = !closed; var r = q('[data-p4] [data-st]'); r.textContent = s; r.className = c.className; return; }}
  if (t.hasAttribute('data-fssel')) {{ q('[data-fchip]').textContent = t.value; return; }}
  if (t.hasAttribute('data-escsel') && t.selectedIndex > 0) {{ var fci = t.value === 'FCI'; q('[data-escwrap]').hidden = true; q('[data-escd]').hidden = false; q('[data-escd] b').textContent = 'Asked ' + t.value + ' to take it'; var r2 = q('[data-p4] [data-st]'); r2.textContent = fci ? 'With FCI' : 'With Housing Corp'; r2.className = 'chip prospect'; var tg = q(fci ? '[data-fcichair]' : '[data-hcchair]'); tg.textContent = 'Asked of us'; tg.className = 'chip prospect'; if (fci) q('[data-fcili]').hidden = false; return; }}
}});
</script>
</body></html>'''
open('index.html','w').write(html)
