src=open('../profile/index.html').read()
css=src[src.index('<style>')+7:src.index('</style>')]
head_links=src[src.index('<link rel="preconnect"'):src.index('<style>')]
hb=open('../house/build.py').read()
house_extra=hb[hb.index("extra='''")+9:hb.index("'''", hb.index("extra='''")+9)]

def tabs():
    items=[('Home','M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'),('Checklist','M9 11l3 3 8-8M4 6h3M4 12h3M4 18h3M11 18h9'),('House','M4 21V9l8-6 8 6v12M9 21v-6h6v6'),('More','M5 12h.01M12 12h.01M19 12h.01')]
    return '<nav class="tabs">'+''.join(f'<button class="{"on" if n=="House" else ""}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>{n}</button>' for n,d in items)+'</nav>'
def phone(label, sub, inner, back='House', bare=False):
    b=f'<span class="meta">‹ {back}</span>' if back else '<span class="meta">&nbsp;</span>'
    return f'''<div class="pcol"><p class="plabel"><b>{label}</b><span>{sub}</span></p>
<div class="phone"><div class="screen{' camscreen' if bare else ''}"><header class="top"><div>{b}</div></header><div class="scrollarea">{inner}</div>{'' if bare else tabs()}</div></div></div>'''
def w(cond, html, tag='div', cls=''): return f'<{tag} data-when="{cond}" class="{cls}">{html}</{tag}>'
def it(title, meta, right='', cls='', attr=''): return f'<li class="it {cls}" {attr}><div class="body"><b>{title}</b><span class="meta">{meta}</span></div>{right}</li>'
def chip(t, c=''): return f'<span class="chip {c}">{t}</span>'
def tick(items): return '<ul class="ticks">' + ''.join(f'<li>{x}</li>' for x in items) + '</ul>'
kchip = w('k:todo|cam|prev', chip('To do','prospect'), 'span') + w('k:sent', chip('Waiting'), 'span') + w('k:ok', chip('Done','accepted'), 'span')
tchip = w('t:todo', chip('To do','prospect'), 'span') + w('t:done', chip('Done','accepted'), 'span')
kitchen_list = tick(['Counters and stove wiped down','Dishes put away, sink empty','Floor swept','Trash and recycling taken out'])

# ---- Brother ----
b_home = f"""<h3 class="sheet-title">Chores</h3>
<h4 class="nomt">This week</h4>
<ul class="list">{it('Kitchen cleanup','Due Thu 11 Feb, 9 pm · with Dev P.', kchip, 'mine')}</ul>
{w('k:todo|cam|prev','<button class="act wide mt10" data-set="k:cam">Mark done</button>')}
{w('k:sent','<div class="leave upbox mt10"><b>Sent · photo taken 8:42 pm</b><span class="meta">Waiting for a house manager to check it.</span></div>')}
{w('k:ok','<div class="leave upbox mt10"><b>Checked by Theo W.</b><span class="meta">Counts as done on time.</span></div>')}
<h4>Coming up</h4>
<ul class="list">{it('Trash and recycling','Mon 15 Feb, by 10 pm · pickup is Tue morning','<span class="meta">›</span>')}{it('3rd floor bathroom','Wed 3 Mar','<span class="meta">›</span>')}{it('Kitchen cleanup','Thu 25 Mar · with Dev P.','<span class="meta">›</span>')}</ul>
<h4>This term</h4>
<div class="card2"><div class="row"><span class="meta">Turns done</span><b>4</b></div><div class="row"><span class="meta">Missed</span><b>0</b></div><div class="row"><span class="meta">Fines on your bill</span><b>$0</b></div></div>
<p class="meta mt10">Only you and the house managers see your chores.</p>"""

b_detail = f"""<h3 class="sheet-title">Kitchen cleanup</h3>
<div class="card2"><div class="row"><span class="meta">Due Thu 11 Feb, 9 pm</span>{kchip}</div><span class="meta">Your turn with Dev P. You each mark your own part done.</span></div>
<h4>What done looks like</h4>{kitchen_list}
<h4>The rules for this chore</h4>
<ul class="list">{it('Photo required','Taken in the app when you finish, with the time on it')}{it('A house manager checks it','It counts once they have looked')}{it('If you miss it','A $10 fine is added to your bill')}</ul>
{w('k:todo|cam|prev','<button class="act wide mt10" data-set="k:cam">Mark done · opens the camera</button>')}
{w('k:sent','<div class="leave upbox mt10"><b>Sent</b><span class="meta">You can undo until a house manager checks it.</span></div><div class="btnrow mt10"><button class="ghost" data-set="k:todo">Undo</button></div>')}
{w('k:ok','<div class="leave upbox mt10"><b>Checked by Theo W.</b><span class="meta">Your next turn is Trash and recycling on Mon 15 Feb.</span></div>')}
<div class="btnrow mt10">{w('s:ok','<button class="ghost">Ask to swap</button>','span')}{w('s:free','<button class="ghost">Swap with someone</button>','span')}</div>
{w('s:none','<p class="meta mt10">Your house manager has turned swapping off.</p>')}"""

b_cam = f"""{w('k:todo|cam','<div class="cam"><span class="live">LIVE</span><span class="stamp">Thu 11 Feb · 8:42 pm</span></div><p class="camnote">Camera only. You cannot pick a photo from your library.</p><div class="shutrow"><button class="shutter" data-set="k:prev" aria-label="Take photo"></button></div>')}
{w('k:prev','<div class="cam shot"><span class="stamp">Taken Thu 11 Feb · 8:42 pm</span></div><p class="camnote">The time is added by the app and cannot be changed.</p><div class="fld"><div class="inp ph">Add a note (optional)</div></div><button class="act wide mt10" data-set="k:sent">Send to the house manager</button><div class="btnrow mt10"><button class="ghost" data-set="k:cam">Retake</button></div>')}
{w('k:sent|ok','<div class="cam shot"><span class="stamp">Taken Thu 11 Feb · 8:42 pm</span></div><div class="leave upbox mt10"><b>Sent to the house manager</b><span class="meta">You will get a notice when it is checked or sent back.</span></div><div class="btnrow mt10"><button class="ghost" data-set="k:todo">Start again</button></div>')}"""

b_back = f"""<h3 class="sheet-title">Kitchen cleanup</h3>
<div class="card2"><div class="row"><span class="meta">Due Thu 11 Feb, 9 pm</span>{chip('Sent back','late')}</div></div>
<div class="pending mt10"><b>Theo W. sent it back</b><span class="meta">&ldquo;The floor still needs sweeping.&rdquo;</span></div>
<h4>Your photo</h4><div class="cam shot small"><span class="stamp">Taken Thu 11 Feb · 8:42 pm</span></div>
<h4>What done looks like</h4>{kitchen_list}
<button class="act wide mt10">Mark done again · opens the camera</button>
<p class="meta mt10">Fix it and send a new photo by Thu 9 pm, or it counts as missed.</p>"""

b_trash = f"""<h3 class="sheet-title">Trash and recycling</h3>
<div class="card2"><div class="row"><span class="meta">Due tonight, Mon 15 Feb, 10 pm</span>{tchip}</div><span class="meta">Pickup is tomorrow morning. On your own.</span></div>
<h4>What done looks like</h4>{tick(['All kitchen and bathroom bins emptied','Bins at the curb by 10 pm','New bags in every bin'])}
<h4>The rules for this chore</h4>
<ul class="list">{it('No photo needed','')}{it('Counts as soon as you mark it','No check by a house manager')}{it('If you miss it','A $5 fine is added to your bill')}</ul>
{w('t:todo','<button class="act wide mt10" data-set="t:done">Mark done</button>')}
{w('t:done','<div class="leave upbox mt10"><b>Done · Mon 15 Feb, 9:14 pm</b><span class="meta">Counts as done on time.</span></div><div class="btnrow mt10"><button class="ghost" data-set="t:todo">Undo</button></div>')}
<p class="meta mt10">You get a reminder at 6 pm the night before each pickup when it is your turn.</p>"""

def swp(n, when): return f'<li class="it" data-pickrow><div class="body"><b>{n}</b><span class="meta">{when}</span></div><button class="pick" data-one>Pick</button></li>'
b_swap = f"""<h3 class="sheet-title">Swap a turn</h3>
<div class="card2"><span class="meta">You are giving up</span><div class="row"><b>Kitchen cleanup</b><span class="meta">Thu 11 Feb</span></div></div>
{w('s:none','<div class="pending mt10"><b>Swapping is turned off</b><span class="meta">Your house manager does not allow swaps this term.</span></div>')}
{w('s:ok|free', f'''<h4>Trade with</h4><ul class="list">{swp('Jordan K.','Has Kitchen cleanup · Thu 18 Feb')}{swp('Marcus L.','Has Kitchen cleanup · Thu 25 Feb')}{swp('Eli T.','Has Kitchen cleanup · Thu 4 Mar')}</ul>
<div class="fld"><div class="inp ph">Add a note (optional)</div></div>''')}
{w('s:ok', w('w:pick','<button class="act wide mt10" data-set="w:sent">Ask to swap</button><p class="meta mt10">The other brother has to accept, then a house manager OKs it.</p>') + w('w:sent','<div class="leave upbox mt10"><b>Asked Jordan K.</b><span class="meta">Then it goes to a house manager. Until both say yes, Thursday is still yours.</span></div>'))}
{w('s:free', w('w:pick','<button class="act wide mt10" data-set="w:sent">Offer the swap</button><p class="meta mt10">It switches as soon as he accepts. The house manager is told.</p>') + w('w:sent','<div class="leave upbox mt10"><b>Offered to Jordan K.</b><span class="meta">Until he accepts, Thursday is still yours.</span></div>'))}"""

# ---- House manager ----
def turn(chore, who, due, right, cls='', attr=''): return it(f'{chore} · {who}', due, right, cls, attr)
m_week = f"""<h3 class="sheet-title">Chores</h3>
<div class="card2"><div class="row"><span class="meta">Done this week</span><b>9 of 14</b></div><div class="row"><span class="meta">Waiting for a check</span><b>{w('k:sent','2','span')}{w('k:todo|cam|prev|ok','1','span')}</b></div><div class="row"><span class="meta">Overdue</span><b>{w('o:late|reminded','1','span')}{w('o:missed','0','span')}</b></div></div>
<div class="picks mt10"><button class="pick on" data-one>All</button><button class="pick" data-one>To check</button><button class="pick" data-one>Overdue</button><button class="pick" data-one>Mine</button></div>
<h4>This week · Mon 8 to Sun 14 Feb</h4>
<ul class="list">
{turn('Trash','Owen G.','Was due Mon 8, 10 pm', w('o:late|reminded',chip('Overdue','late'),'span') + w('o:missed',chip('Missed','late'),'span'))}
{turn('2nd floor bath','Marcus L.','Marked done today 8:10 am · photo', w('m:wait|why',chip('To check','prospect'),'span') + w('m:ok',chip('Checked','accepted'),'span') + w('m:back',chip('Sent back','late'),'span'), 'mine')}
{turn('Kitchen','Sam R.', w('k:todo|cam|prev','Due Thu 11, 9 pm','span') + w('k:sent','Marked done 8:42 pm · photo','span') + w('k:ok','Checked','span'), w('k:todo|cam|prev',chip('To do'),'span') + w('k:sent','<button class="pick on" data-set="k:ok">Check off</button>','span') + w('k:ok',chip('Checked','accepted'),'span'))}
{turn('Kitchen','Dev P.','Due Thu 11, 9 pm',chip('To do'))}
{turn('Common room','Jordan K.','Wed 10',chip('Checked','accepted'))}
{turn('3rd floor bath','Noah B.','Wed 10',chip('Checked','accepted'))}
{turn('Stairs and halls','Eli T.','Due Sun 14',chip('To do'))}
</ul>
<div class="btnrow mt10"><button class="ghost">Chore list</button><button class="ghost">Who is up next</button><button class="ghost">Rules</button></div>
<p class="meta mt10">Only house managers see who has and has not done a chore.</p>"""

m_check = f"""<h3 class="sheet-title">Check a chore</h3>
<div class="card2"><div class="row"><b>2nd floor bathroom</b>{w('m:wait|why',chip('To check','prospect'),'span')}{w('m:ok',chip('Checked','accepted'),'span')}{w('m:back',chip('Sent back','late'),'span')}</div><span class="meta">Marcus L. · due Wed 10 Feb</span></div>
<h4>His photo</h4><div class="cam shot small"><span class="stamp">Taken Wed 10 Feb · 8:10 am</span></div>
<p class="meta mt10">Note from Marcus: &ldquo;Out of glass cleaner, used the spray under the sink.&rdquo;</p>
<h4>What done looks like</h4>{tick(['Sinks, toilets and showers scrubbed','Mirrors wiped','Floor mopped','Bin emptied'])}
{w('m:wait','''<div class="btnrow mt10"><button class="act" data-set="m:ok">Check off</button><button class="ghost" data-set="m:why">Send back</button></div>''')}
{w('m:why','''<div class="fld mt10"><span>What needs fixing</span><div class="picks"><button class="pick on" data-one>Floor</button><button class="pick" data-one>Mirrors</button><button class="pick" data-one>Bin not emptied</button><button class="pick" data-one>Photo unclear</button></div><div class="inp ph mt10">Add a note</div></div><div class="btnrow mt10"><button class="act" data-set="m:back">Send back</button><button class="ghost" data-set="m:wait">Cancel</button></div>''')}
{w('m:ok','<div class="leave upbox mt10"><b>Checked off</b><span class="meta">Marcus has been told. It counts as done on time.</span></div><div class="btnrow mt10"><button class="ghost" data-set="m:wait">Undo</button></div>')}
{w('m:back','<div class="pending mt10"><b>Sent back to Marcus</b><span class="meta">He has until the deadline to fix it and send a new photo.</span></div><div class="btnrow mt10"><button class="ghost" data-set="m:wait">Undo</button></div>')}"""

m_missed = f"""<h3 class="sheet-title">Trash and recycling</h3>
<div class="card2"><div class="row"><b>Owen G.</b>{w('o:late|reminded',chip('Overdue','late'),'span')}{w('o:missed',chip('Missed','late'),'span')}</div><span class="meta">Was due Mon 8 Feb, 10 pm · pickup was Tue morning</span></div>
<h4>What has happened</h4>
<ul class="list">{it('Reminder sent by the app','Mon 8 Feb, 6 pm')}{it('Not marked done','Deadline passed Mon 10 pm')}{w('o:reminded', '<b>You reminded him</b><span class="meta">Just now</span>', 'li', 'it rem')}</ul>
{w('o:late|reminded','''<div class="btnrow mt10"><button class="ghost" data-set="o:reminded">Remind</button><button class="ghost">Give it to someone else</button></div><button class="act wide mt10" data-set="o:missed">Mark missed</button><p class="meta mt10">Marking it missed adds the $5 fine for this chore to his bill.</p>''')}
{w('o:missed','<div class="pending mt10"><b>Missed · $5 added to his bill</b><span class="meta">Owen and the treasurer have been told. It shows on his chore record for the term.</span></div><div class="btnrow mt10"><button class="ghost" data-set="o:late">Undo</button><button class="ghost">Excuse it instead</button></div>')}
<h4>His term so far</h4>
<div class="card2"><div class="row"><span class="meta">Turns done</span><b>3</b></div><div class="row"><span class="meta">Missed</span><b>{w('o:late|reminded','1','span')}{w('o:missed','2','span')}</b></div><div class="row"><span class="meta">Fines</span><b>{w('o:late|reminded','$10','span')}{w('o:missed','$15','span')}</b></div></div>"""

m_new = f"""<h3 class="sheet-title">New chore</h3>
<div class="fld"><span>Start from</span><div class="picks"><button class="pick" data-one data-set="p:blank">Blank</button><button class="pick on" data-one data-set="p:trash">Trash and recycling</button><button class="pick" data-one data-set="p:blank">Kitchen</button><button class="pick" data-one data-set="p:blank">Bathroom</button><button class="pick" data-one data-set="p:blank">Common room</button><button class="pick" data-one data-set="p:blank">Snow and ice</button></div></div>
{w('p:trash','<div class="card2"><span class="meta">Follows your pickup days</span><div class="row"><b>Mon and Thu nights, by 10 pm</b></div><span class="meta">The night before your Tue and Fri pickups. Change the days under Rules.</span></div>')}
<label class="fld"><span>Name</span><div class="inp">{w('p:trash','Trash and recycling','span')}{w('p:blank','<span class="ph" style="color:var(--muted)">Name the chore</span>','span')}</div></label>
{w('p:blank','<div class="fld"><span>How often</span><div class="picks"><button class="pick on" data-one>Every week</button><button class="pick" data-one>Twice a week</button><button class="pick" data-one>Every day</button><button class="pick" data-one>Once</button></div></div><div class="fld"><span>Due</span><select class="inp"><option>Sunday</option><option>Monday</option><option>Tuesday</option><option>Wednesday</option><option>Thursday</option><option>Friday</option><option>Saturday</option></select></div>')}
<div class="fld"><span>People each turn</span><div class="picks"><button class="pick on" data-one>1</button><button class="pick" data-one>2</button><button class="pick" data-one>3</button></div></div>
<div class="fld"><span>Who does it</span><select class="inp"><option>Everyone living in the house, in turn</option><option>One floor, in turn</option><option>The same people every time</option><option>I will pick each week</option></select></div>
<div class="fld"><span>It counts as done</span><div class="picks"><button class="pick on" data-one>When he marks it</button><button class="pick" data-one>After a house manager checks</button></div></div>
<div class="fld"><span>Photo</span><div class="picks"><button class="pick on" data-one>Not asked for</button><button class="pick" data-one>Required</button></div><small>A required photo is taken live in the app on a phone and stamped with the time.</small></div>
<div class="fld"><span>If it is missed</span><div class="picks"><button class="pick on" data-one data-set="f:fine">A fine</button><button class="pick" data-one data-set="f:pts">Lottery points</button><button class="pick" data-one data-set="f:none">Nothing</button></div>
{w('f:fine','<div class="trow mt10"><div class="inp">$5</div><span class="meta">added to his bill</span></div>')}{w('f:pts','<div class="trow mt10"><div class="inp">2 points</div><span class="meta">off his room lottery total</span></div>')}</div>
<button class="act wide mt10">Add chore</button>"""

def days(name, on):
    return f'<div class="fld"><span>{name}</span><div class="daypick">' + ''.join(f'<button class="pick {"on" if i in on else ""}" data-tog>{d}</button>' for i, d in enumerate('MTWTFSS')) + '</div></div>'
m_rules = f"""<h3 class="sheet-title">Chore rules</h3>
<h4 class="nomt">Swapping turns</h4>
<div class="picks col"><button class="pick on" data-one data-set="s:ok">Brothers ask, a house manager OKs it</button><button class="pick" data-one data-set="s:free">Brothers trade freely</button><button class="pick" data-one data-set="s:none">No swapping</button></div>
<p class="meta mt10">Brothers see the matching button on their chore.</p>
<h4>Trash pickup days</h4>
<p class="meta">Enter these from your trash vendor&rsquo;s schedule. The Trash and recycling chore is due the night before each one.</p>
{days('Trash', [1,4])}{days('Recycling', [4])}
<div class="fld"><span>Bins out by, the night before</span><div class="picks"><button class="pick" data-one>9 pm</button><button class="pick on" data-one>10 pm</button><button class="pick" data-one>11 pm</button></div></div>
<div class="fld"><span>Remind the brother at</span><div class="picks"><button class="pick" data-one>4 pm</button><button class="pick on" data-one>6 pm</button><button class="pick" data-one>8 pm</button></div></div>
<div class="card2"><span class="meta">So the chore is due</span><div class="row"><b>Mon and Thu nights, 10 pm</b></div></div>
<h4>Shared chores</h4><p class="meta">When two people share a chore, each one marks his own part done.</p>"""

def wkrow(c, a, b, cc): return f'<li class="it"><div class="body"><b>{c}</b><span class="meta">This week: {a}</span><span class="meta">15 Feb: {b}</span><span class="meta">22 Feb: {cc}</span></div><span class="meta">›</span></li>'
m_next = f"""<h3 class="sheet-title">Who is up next</h3>
<p class="meta">Filled in by the app, so nobody gets the same chore twice before everyone has had it once.</p>
<ul class="list mt10">{wkrow('Kitchen cleanup','Sam R., Dev P.','Jordan K., Ravi S.','Marcus L., Owen G.')}{wkrow('2nd floor bathroom','Marcus L.','Eli T.','Noah B.')}{wkrow('3rd floor bathroom','Noah B.','Theo W.','Sam R.')}{wkrow('Trash and recycling','Owen G.','Sam R.','Theo W.')}{wkrow('Common room','Jordan K.','Dev P.','Eli T.')}</ul>
<div class="btnrow mt10"><button class="ghost">Swap two turns</button><button class="ghost">Excuse someone</button></div>
<h4>Waiting on you</h4>
<ul class="list">{it('Sam R. ↔ Jordan K.','Kitchen cleanup · Thu 11 for Thu 18','<button class="pick on" data-say="OK’d">OK</button>')}</ul>"""

B=[phone('Chores','Under the House tab',b_home),phone('One chore','What is expected, and the rules',b_detail,'Chores'),phone('Take the photo','The camera opens inside the app',b_cam,'Kitchen cleanup',True),phone('Sent back','When the house manager is not satisfied',b_back,'Chores'),phone('A chore with no photo','Counts the moment it is marked',b_trash,'Chores'),phone('Swap a turn','Follows the house setting',b_swap,'Kitchen cleanup')]
M=[phone('Chores this week','House managers only',m_week),phone('Check a chore','Look at the photo, then decide',m_check,'Chores'),phone('An overdue chore','Remind, reassign or mark missed',m_missed,'Chores'),phone('New chore','Start from a preset',m_new,'Chore list'),phone('Chore rules','Swapping and trash pickup days',m_rules,'Chores'),phone('Who is up next','The rotation, and swaps to OK',m_next,'Chores')]

extra = house_extra + '''
[data-when][hidden] { display: none !important; } .ticks { margin: 0; padding-left: 20px; line-height: 1.7; font-size: 14.5px; }
.cam { position: relative; height: 330px; border-radius: 16px; background: linear-gradient(160deg, #6f757d, #3d4249 60%, #23262b); } .cam.shot { background: linear-gradient(160deg, #9aa0a8, #5b6068 55%, #3a3e44); height: 250px; } .cam.small { height: 130px; }
.cam .stamp { position: absolute; left: 10px; bottom: 10px; font: 600 11.5px var(--mono); color: #fff; background: rgba(0,0,0,.6); padding: 4px 8px; border-radius: 7px; } .cam .live { position: absolute; right: 10px; top: 10px; font: 700 10.5px var(--mono); color: #fff; background: #c62828; padding: 3px 7px; border-radius: 6px; letter-spacing: .06em; }
.camnote { margin: 10px 0 0; font-size: 13px; color: var(--muted); text-align: center; } .shutrow { display: grid; place-items: center; margin-top: 14px; } .shutter { width: 66px; height: 66px; border-radius: 50%; border: 4px solid var(--ink); background: var(--surface); box-shadow: inset 0 0 0 4px var(--surface), inset 0 0 0 40px var(--ink); cursor: pointer; }
.picks.col { display: flex; flex-direction: column; align-items: stretch; } .picks.col .pick { text-align: left; } .daypick { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; } .daypick .pick { padding: 8px 0; text-align: center; min-width: 0; }
li.rem { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; } .it .body .meta { display: block; }
'''

html=f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rho Call chores mockup</title>
<meta name="claude:search" content="A design mockup of house chores in a chapter management app on a phone. Twelve phone frames show a brother's chores, one chore's rules, taking a live time-stamped photo in the app, a chore sent back, a chore with no photo, swapping a turn, and the house manager's week, checking a photo, an overdue chore and its fine, creating a chore from a preset, the house chore rules with trash pickup days, and the rotation. Uses made-up people.">
{head_links}<style>{css}{extra}</style></head><body data-k="todo" data-t="todo" data-m="wait" data-o="late" data-s="ok" data-w="pick" data-p="trash" data-f="fine"><main>
<header><p class="eyebrow">Mockup · made-up people · 12 Dec 2026</p><h1>Chores on a phone</h1>
<p class="lede">How a brother shows a chore is done, and how the house manager sets chores up and checks them. Same rules as the laptop mockup, laid out for a phone. Nothing here is built yet.</p></header>
<section><div><p class="eyebrow">Phone</p><h2>The brother&rsquo;s side</h2></div>
<div class="phones">{''.join(B)}</div>
<p class="note">Try it: tap Mark done on the first screen, then the round button on the camera, then Send. The first two screens and the house manager&rsquo;s list change with it. On &ldquo;A chore with no photo&rdquo; tap Mark done. The swap screen follows the setting on the house manager&rsquo;s &ldquo;Chore rules&rdquo; screen.</p></section>
<section><div><p class="eyebrow">Phone</p><h2>The house manager&rsquo;s side</h2></div>
<div class="phones">{''.join(M)}</div>
<p class="note">Try it: once Sam has sent his photo, Check off appears on his row. On &ldquo;Check a chore&rdquo; tap Check off or Send back. On &ldquo;An overdue chore&rdquo; tap Mark missed. On &ldquo;New chore&rdquo; switch between Blank and Trash and recycling. On &ldquo;Chore rules&rdquo; change the swapping setting and look at the brother&rsquo;s swap screen.</p></section>
<section><div><p class="eyebrow">Decided</p><h2>The rules so far</h2></div>
<div class="tablewrap"><table><thead><tr><th>Question</th><th>Answer</th></tr></thead><tbody>
<tr><td>When does a chore count?</td><td>Set for each chore: as soon as the brother marks it, or after a house manager checks it</td></tr>
<tr><td>Photos</td><td>Required or not asked for. A required photo is taken live in the app on a phone and stamped with the time. No uploads, no photo library</td></tr>
<tr><td>Missing a chore</td><td>Set for each chore: a fine added to the member&rsquo;s bill, lottery points, or nothing</td></tr>
<tr><td>Swapping</td><td>A house setting: ask and a house manager OKs it, trade freely, or no swapping</td></tr>
<tr><td>Shared chores</td><td>Each person marks his own part done</td></tr>
<tr><td>Trash</td><td>A preset chore. The house manager enters the vendor&rsquo;s pickup days by hand; the chore is due the night before</td></tr>
<tr><td>Who sees what</td><td>A brother sees only his own chores. Only house managers see who has and has not done one</td></tr>
</tbody></table></div></section>
<section><div><p class="eyebrow">Honest gaps</p><h2>Not built, and what it needs</h2></div>
<div class="cols">
<div class="card"><h3>Repeating chores and turns</h3><p>The app can track a one-off task today. Chores that repeat and rotate through residents need one new piece in the database, which needs your approval before it is written.</p></div>
<div class="card"><h3>The live photo</h3><p>The app can open the phone&rsquo;s camera inside the page and offer no way to pick a file, and the time comes from the server, not the phone&rsquo;s clock. That stops old photos and uploads. It cannot prove the photo shows the right room.</p></div>
<div class="card"><h3>Fines on the bill</h3><p>Member billing is not built yet. Until it is, a fine can be recorded against the member for the treasurer to collect, but it will not appear on an invoice.</p></div>
<div class="card"><h3>Lottery points</h3><p>The room lottery design already allows point adjustments, so a missed chore can feed it. That database proposal is written but not applied.</p></div>
<div class="card"><h3>Still to decide</h3><p>Who can excuse a turn, whether a late-but-done chore is treated differently from a missed one, and whether a swap in &ldquo;ask&rdquo; mode needs the other brother&rsquo;s yes before it reaches the house manager (the mockup assumes it does).</p></div>
</div></section>
</main>
<script>
function sync() {{ var d = document.body.dataset; document.querySelectorAll('[data-when]').forEach(function (el) {{ var p = el.dataset.when.split(':'); el.hidden = p[1].split('|').indexOf(d[p[0]]) < 0; }}); }}
document.addEventListener('click', function (e) {{
  var t = e.target.closest('[data-set],[data-one],[data-tog],[data-say]'); if (!t) return;
  if (t.hasAttribute('data-one')) {{ var box = t.closest('.picks') || t.closest('.list'); box.querySelectorAll('[data-one]').forEach(function (x) {{ x.classList.toggle('on', x === t); if (box.classList.contains('list')) x.textContent = x === t ? 'Picked' : 'Pick'; }}); }}
  if (t.hasAttribute('data-tog')) t.classList.toggle('on');
  if (t.dataset.say) {{ t.textContent = t.dataset.say; t.classList.remove('on'); }}
  if (t.dataset.set) {{ var p = t.dataset.set.split(':'); document.body.dataset[p[0]] = p[1]; if (p[0] === 's') document.body.dataset.w = 'pick'; sync(); }}
}});
sync();
</script>
</body></html>'''
open('index.html','w').write(html)
print(len(html))
