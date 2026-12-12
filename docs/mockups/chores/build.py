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
pen = w('h:fine','$10','span') + w('h:pts','1 point','span')
bon = w('h:fine','$5','span') + w('h:pts','half a point','span')
penword = w('h:fine','A $10 fine','span') + w('h:pts','You lose 1 point','span')
tally_when = 'Added up over the term and applied at the end.'
b_home = f"""<h3 class="sheet-title">Chores</h3>
<h4 class="nomt">This week</h4>
<ul class="list">{it('Kitchen cleanup','Due Thu 11 Feb, 9 pm · with Dev P.', kchip, 'mine')}</ul>
{w('k:todo|cam|prev','<button class="act wide mt10" data-set="k:cam">Mark done</button>')}
{w('k:sent','<div class="leave upbox mt10"><b>Sent · photo taken 8:42 pm</b><span class="meta">Waiting for a house manager to check it.</span></div>')}
{w('k:ok','<div class="leave upbox mt10"><b>Checked by Theo W.</b><span class="meta">Counts as done on time.</span></div>')}
<h4>Coming up</h4>
<ul class="list">{it('Trash and recycling','Mon 15 Feb, 6 pm to midnight','<span class="meta">›</span>')}{it('3rd floor bathroom','Wed 3 Mar','<span class="meta">›</span>')}{it('Kitchen cleanup','Thu 25 Mar · with Dev P.','<span class="meta">›</span>')}</ul>
<h4>Up for grabs · 1</h4>
<ul class="list">{it('Trash and recycling','Closes for good 7 am Tue', chip('Earn ' + w('h:fine','$5','span') + w('h:pts','+0.5','span'),'prospect'))}</ul>
<h4>This term</h4>
<div class="card2"><div class="row"><span class="meta">Turns done</span><b>4</b></div><div class="row"><span class="meta">Missed</span><b>0</b></div><div class="row"><span class="meta">Picked up</span><b>1</b></div><div class="row"><span class="meta">Running tally</span><b>{w('h:fine','+$5','span')}{w('h:pts','+0.5 point','span')}</b></div></div>
<p class="meta mt10">{w('h:fine','Comes off your bill at the end of the term.','span')}{w('h:pts','Added to your room lottery points at the end of the term.','span')}</p>
<p class="meta mt10">Only you and the house managers see your chores.</p>"""

b_detail = f"""<h3 class="sheet-title">Kitchen cleanup</h3>
<div class="card2"><div class="row"><span class="meta">Due Thu 11 Feb, 9 pm</span>{kchip}</div><span class="meta">Your turn with Dev P. You each mark your own part done.</span></div>
<h4>What done looks like</h4>{kitchen_list}
<h4>The rules for this chore</h4>
<ul class="list">{it('Photo required','Taken in the app when you finish, with the time on it')}{it('A house manager checks it','It counts once they have looked')}{it('If you miss it', penword + '. ' + tally_when)}</ul>
{w('k:todo|cam|prev','<button class="act wide mt10" data-set="k:cam">Mark done · opens the camera</button>')}
{w('k:sent','<div class="leave upbox mt10"><b>Sent</b><span class="meta">You can undo until a house manager checks it. While it waits for the check it is not offered to anyone else.</span></div><div class="btnrow mt10"><button class="ghost" data-set="k:todo">Undo</button></div>')}
{w('k:ok','<div class="leave upbox mt10"><b>Checked by Theo W.</b><span class="meta">Your next turn is Trash and recycling on Mon 15 Feb.</span></div>')}
<div class="btnrow mt10">{w('s:ok','<button class="ghost">Ask to swap</button>','span')}{w('s:free','<button class="ghost">Swap with someone</button>','span')}</div>
{w('s:none','<p class="meta mt10">Your house manager has turned swapping off.</p>')}"""

b_cam = f"""{w('k:todo|cam','<div class="cam"><span class="live">LIVE</span><span class="stamp">Thu 11 Feb · 8:42 pm</span></div><p class="camnote">Camera only. You cannot pick a photo from your library.</p><div class="shutrow"><button class="shutter" data-set="k:prev" aria-label="Take photo"></button></div>')}
{w('k:prev','<div class="cam shot"><span class="stamp">Taken Thu 11 Feb · 8:42 pm</span></div><p class="camnote">The time is added by the app and cannot be changed.</p><div class="fld"><div class="inp ph">Add a note (optional)</div></div><button class="act wide mt10" data-set="k:sent">Send to the house manager</button><div class="btnrow mt10"><button class="ghost" data-set="k:cam">Retake</button></div>')}
{w('k:sent|ok','<div class="cam shot"><span class="stamp">Taken Thu 11 Feb · 8:42 pm</span></div><div class="leave upbox mt10"><b>Sent to the house manager</b><span class="meta">You will get a notice when it is checked or sent back.</span></div><div class="btnrow mt10"><button class="ghost" data-set="k:todo">Start again</button></div>')}"""

b_back = f"""<h3 class="sheet-title">Kitchen cleanup</h3>
<div class="card2"><div class="row"><span class="meta">Due Thu 11 Feb, 9 pm</span>{chip('Sent back','late')}</div></div>
<div class="pending mt10"><b>Theo W. sent it back</b><span class="meta">&ldquo;The floor still needs sweeping.&rdquo; New deadline: Fri 12 Feb, noon.</span></div>
<h4>Your photo</h4><div class="cam shot small"><span class="stamp">Taken Thu 11 Feb · 8:42 pm</span></div>
<h4>What done looks like</h4>{kitchen_list}
<button class="act wide mt10">Mark done again · opens the camera</button>
<p class="meta mt10">You have extra time: fix it and send a new photo by Fri 12 Feb, noon. Until then it is not a miss and nobody else is offered it.</p>"""

b_trash = f"""<h3 class="sheet-title">Trash and recycling</h3>
<div class="clock"><span class="meta">Pretend the time is</span><div class="picks"><button class="pick on" data-one data-set="t:early">4:30 pm</button><button class="pick" data-one data-set="t:todo">8:15 pm</button></div></div>
<div class="card2"><div class="row"><span class="meta">Tonight, Mon 15 Feb</span>{w('t:early',chip('Opens 6 pm'),'span')}{w('t:todo',chip('Open now','prospect'),'span')}{w('t:done',chip('Done','accepted'),'span')}</div><div class="row"><b>Between 6 pm and midnight</b></div><span class="meta">Pickup is tomorrow morning. On your own.</span></div>
<h4>What done looks like</h4>{tick(['All kitchen and bathroom bins emptied','Bins at the curb','New bags in every bin'])}
<h4>The rules for this chore</h4>
<ul class="list">{it('Only between 6 pm and midnight','You cannot mark it done before 6 pm')}{it('No photo needed','Counts as soon as you mark it')}{it('If you miss it', penword + '. ' + tally_when)}{it('Then anyone can take it','For a smaller reward, until it closes for good at 7 am')}</ul>
{w('t:early','<button class="act wide mt10" disabled>Mark done · opens at 6 pm</button><p class="meta mt10">You will get a reminder at 6 pm when it opens.</p>')}
{w('t:todo','<button class="act wide mt10" data-set="t:done">Mark done</button><p class="meta mt10">3 hours 45 minutes left.</p>')}
{w('t:done','<div class="leave upbox mt10"><b>Done · Mon 15 Feb, 8:15 pm</b><span class="meta">Counts as done on time.</span></div><div class="btnrow mt10"><button class="ghost" data-set="t:todo">Undo</button></div>')}"""

b_grab = f"""<h3 class="sheet-title">Up for grabs</h3>
<p class="meta">Chores that were not done in time. Anyone living in the house can take one.</p>
<ul class="list mt10">{it('Trash and recycling','Missed at midnight · closes for good 7 am Tue', w('g:open',chip('Earn ' + bon.replace('half a point','+0.5'),'prospect'),'span') + w('g:claimed',chip('Yours','prospect'),'span') + w('g:done',chip('Done','accepted'),'span'), 'mine')}</ul>
{w('g:open','<button class="act wide mt10" data-set="g:claimed">I will do it</button><p class="meta mt10">Once you take it you have 1 hour to finish. Nobody else can claim it during that hour. At 7 am it closes for good.</p>')}
{w('g:claimed','<div class="leave upbox mt10"><b>It is yours for 1 hour · until 1:20 am</b><span class="meta">Mark it done by then. If you do not, it goes back to the group for someone else to take.</span></div><button class="act wide mt10" data-set="g:done">Mark done</button><div class="btnrow mt10"><button class="ghost" data-set="g:open">Give it back</button></div>')}
{w('g:done', '<div class="leave upbox mt10"><b>Done · Tue 16 Feb, 12:20 am</b><span class="meta">You earned ' + bon + '. It goes on your term tally.</span></div>')}
<h4>If you were the one who missed it</h4>
<div class="card2"><div class="row"><span class="meta">Missing it</span><b>{w('h:fine','−$10','span')}{w('h:pts','−1 point','span')}</b></div><div class="row"><span class="meta">Doing it now</span><b>{w('h:fine','+$5','span')}{w('h:pts','+0.5 point','span')}</b></div><div class="row"><span class="meta">You still end up</span><b>{w('h:fine','−$5','span')}{w('h:pts','−0.5 point','span')}</b></div></div>
<p class="meta mt10">You can take your own missed chore, but the reward is always smaller than the penalty.</p>"""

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
<div class="card2"><div class="row"><span class="meta">Done this week</span><b>9 of 14</b></div><div class="row"><span class="meta">Waiting for a check</span><b>{w('k:sent','2','span')}{w('k:todo|cam|prev|ok','1','span')}</b></div><div class="row"><span class="meta">Missed, picked up by someone</span><b>1</b></div></div>
<div class="picks mt10"><button class="pick on" data-one>All</button><button class="pick" data-one>To check</button><button class="pick" data-one>Overdue</button><button class="pick" data-one>Mine</button></div>
<h4>This week · Mon 8 to Sun 14 Feb</h4>
<ul class="list">
{turn('Trash','Owen G.','Missed Mon · done by Noah B. 12:41 am', w('o:late',chip('Missed','late'),'span') + w('o:excused',chip('Excused'),'span'))}
{turn('2nd floor bath','Marcus L.','Marked done today 8:10 am · photo', w('m:wait|why',chip('To check','prospect'),'span') + w('m:ok',chip('Checked','accepted'),'span') + w('m:back',chip('Sent back','late'),'span'), 'mine')}
{turn('Kitchen','Sam R.', w('k:todo|cam|prev','Due Thu 11, 9 pm','span') + w('k:sent','Marked done 8:42 pm · photo','span') + w('k:ok','Checked','span'), w('k:todo|cam|prev',chip('To do'),'span') + w('k:sent','<button class="pick on" data-set="k:ok">Check off</button>','span') + w('k:ok',chip('Checked','accepted'),'span'))}
{turn('Kitchen','Dev P.','Due Thu 11, 9 pm',chip('To do'))}
{turn('Common room','Jordan K.','Wed 10',chip('Checked','accepted'))}
{turn('3rd floor bath','Noah B.','Wed 10',chip('Checked','accepted'))}
{turn('Stairs and halls','Eli T.','Due Sun 14',chip('To do'))}
</ul>
<div class="btnrow mt10"><button class="ghost">Chore list</button><button class="ghost">Who is up next</button><button class="ghost">Rules</button><button class="ghost">Term tally</button></div>
<p class="meta mt10">Only house managers see who has and has not done a chore.</p>"""

m_check = f"""<h3 class="sheet-title">Check a chore</h3>
<div class="card2"><div class="row"><b>2nd floor bathroom</b>{w('m:wait|why',chip('To check','prospect'),'span')}{w('m:ok',chip('Checked','accepted'),'span')}{w('m:back',chip('Sent back','late'),'span')}</div><span class="meta">Marcus L. · due Wed 10 Feb</span></div>
<h4>His photo</h4><div class="cam shot small"><span class="stamp">Taken Wed 10 Feb · 8:10 am</span></div>
<p class="meta mt10">Note from Marcus: &ldquo;Out of glass cleaner, used the spray under the sink.&rdquo;</p>
<h4>What done looks like</h4>{tick(['Sinks, toilets and showers scrubbed','Mirrors wiped','Floor mopped','Bin emptied'])}
{w('m:wait','''<div class="btnrow mt10"><button class="act" data-set="m:ok">Check off</button><button class="ghost" data-set="m:why">Send back</button></div>''')}
{w('m:why','''<div class="fld mt10"><span>What needs fixing</span><div class="picks"><button class="pick on" data-one>Floor</button><button class="pick" data-one>Mirrors</button><button class="pick" data-one>Bin not emptied</button><button class="pick" data-one>Photo unclear</button></div><div class="inp ph mt10">Add a note</div></div><div class="fld"><span>Give him until</span><div class="picks"><button class="pick" data-one>2 more hours</button><button class="pick on" data-one>Tomorrow noon</button><button class="pick" data-one>Pick a time</button></div><small>He gets extra time to fix it, even if the deadline has passed. It is not a miss and is not offered to anyone else.</small></div><div class="btnrow mt10"><button class="act" data-set="m:back">Send back</button><button class="ghost" data-set="m:wait">Cancel</button></div>''')}
{w('m:ok','<div class="leave upbox mt10"><b>Checked off</b><span class="meta">Marcus has been told. It counts as done on time.</span></div><div class="btnrow mt10"><button class="ghost" data-set="m:wait">Undo</button></div>')}
{w('m:back','<div class="pending mt10"><b>Sent back to Marcus</b><span class="meta">He has until tomorrow noon to fix it and send a new photo.</span></div><div class="btnrow mt10"><button class="ghost" data-set="m:wait">Undo</button></div>')}"""

m_missed = f"""<h3 class="sheet-title">Trash and recycling</h3>
<div class="card2"><div class="row"><b>Owen G.</b>{w('o:late',chip('Missed','late'),'span')}{w('o:excused',chip('Excused'),'span')}</div><span class="meta">Mon 8 Feb, between 6 pm and midnight</span></div>
<h4>What has happened</h4>
<ul class="list">{it('Opened, reminder sent','Mon 6 pm')}{it('Window closed, not done','Mon midnight · ' + pen + ' on his term tally, by the app')}{it('Opened to the house','Closes for good 7 am Tue · reward ' + bon)}{it('Taken by Noah B.','Tue 12:20 am · 1 hour to finish')}{it('Done by Noah B.','Tue 12:41 am · ' + bon + ' on his term tally', chip('Done','accepted'))}</ul>
{w('o:late','<div class="btnrow mt10"><button class="ghost" data-set="o:excused">Excuse the miss</button></div><p class="meta mt10">The app does this on its own when the window closes. You only step in to excuse someone.</p>')}
{w('o:excused','<div class="leave upbox mt10"><b>Excused</b><span class="meta">The penalty is taken off his tally. Noah keeps his reward.</span></div><div class="btnrow mt10"><button class="ghost" data-set="o:late">Undo</button></div>')}
<h4>Owen&rsquo;s term so far</h4>
<div class="card2"><div class="row"><span class="meta">Turns done</span><b>3</b></div><div class="row"><span class="meta">Missed</span><b>{w('o:late','2','span')}{w('o:excused','1','span')}</b></div><div class="row"><span class="meta">Running tally</span><b>{w('o:late', w('h:fine','−$20','span') + w('h:pts','−2 points','span'),'span')}{w('o:excused', w('h:fine','−$10','span') + w('h:pts','−1 point','span'),'span')}</b></div></div>
<p class="meta mt10">{tally_when}</p>"""

def tl(n, done, missed, grabbed, net_f, net_p, cls=''): return f'<li class="it"><div class="body"><b>{n}</b><span class="meta">{done} done · {missed} missed · {grabbed} picked up</span></div><b class="amt {cls}">' + w('h:fine',net_f,'span') + w('h:pts',net_p,'span') + '</b></li>'
m_tally = f"""<h3 class="sheet-title">Term tally</h3>
<div class="card2"><span class="meta">Spring 2027 · applied at the end of term</span><div class="row"><b>Fri 21 May</b>{chip('Running')}</div><span class="meta">{w('h:fine','Fines go on each member&rsquo;s bill and bonuses come off it.','span')}{w('h:pts','Points are added to or taken off each member&rsquo;s room lottery total.','span')}</span></div>
<h4>By member</h4>
<ul class="list">{tl('Owen G.',3,2,0,'−$20','−2')}{tl('Dev P.',4,1,1,'−$5','−0.5')}{tl('Sam R.',4,0,1,'+$5','+0.5')}{tl('Noah B.',5,0,2,'+$10','+1')}{tl('Jordan K.',5,0,0,'$0','0')}{tl('Marcus L.',4,0,0,'$0','0')}</ul>
<p class="meta mt10">Showing 6 of 36. Each brother sees only his own tally.</p>
<div class="btnrow mt10"><button class="ghost">Excuse a miss</button><button class="ghost">Send to the treasurer</button></div>
<p class="meta mt10">Nothing is charged or changed until the end of the term.</p>"""

m_new = f"""<h3 class="sheet-title">New chore</h3>
<div class="fld"><span>Start from</span><div class="picks"><button class="pick" data-one data-set="p:blank">Blank</button><button class="pick on" data-one data-set="p:trash">Trash and recycling</button><button class="pick" data-one data-set="p:blank">Kitchen</button><button class="pick" data-one data-set="p:blank">Bathroom</button><button class="pick" data-one data-set="p:blank">Common room</button><button class="pick" data-one data-set="p:blank">Snow and ice</button></div></div>
{w('p:trash','<div class="card2"><span class="meta">Follows your pickup days</span><div class="row"><b>Mon and Thu nights</b></div><span class="meta">The night before your Tue and Fri pickups. Change the days under Rules.</span></div>')}
<label class="fld"><span>Name</span><div class="inp">{w('p:trash','Trash and recycling','span')}{w('p:blank','<span class="ph" style="color:var(--muted)">Name the chore</span>','span')}</div></label>
{w('p:blank','<div class="fld"><span>How often</span><div class="picks"><button class="pick on" data-one>Every week</button><button class="pick" data-one>Twice a week</button><button class="pick" data-one>Every day</button><button class="pick" data-one>Once</button></div></div><div class="fld"><span>Due</span><select class="inp"><option>Sunday</option><option>Monday</option><option>Tuesday</option><option>Wednesday</option><option>Thursday</option><option>Friday</option><option>Saturday</option></select></div>')}
<div class="fld"><span>People each turn</span><div class="picks"><button class="pick on" data-one>1</button><button class="pick" data-one>2</button><button class="pick" data-one>3</button></div></div>
<div class="fld"><span>Who does it</span><select class="inp"><option>Everyone living in the house, in turn</option><option>One floor, in turn</option><option>The same people every time</option><option>I will pick each week</option></select></div>
<div class="fld"><span>It counts as done</span><div class="picks"><button class="pick on" data-one>When he marks it</button><button class="pick" data-one>After a house manager checks</button></div></div>
<div class="fld"><span>Photo</span><div class="picks"><button class="pick on" data-one>Not asked for</button><button class="pick" data-one>Required</button></div><small>A required photo is taken live in the app on a phone and stamped with the time.</small></div>
<div class="fld"><span>When can it be done</span><div class="picks"><button class="pick" data-one data-set="tw:any">Any time before the deadline</button><button class="pick on" data-one data-set="tw:win">Only between two times</button></div>
{w('tw:win','<div class="trow mt10"><div class="inp">6:00 pm</div><span class="meta">to</span><div class="inp">Midnight</div></div><small>Mark done, and the camera, stay locked until the start time.</small>')}</div>
<div class="fld"><span>If it is missed</span><div class="picks"><button class="pick on" data-one data-set="f:pen">A penalty</button><button class="pick" data-one data-set="f:none">Nothing</button></div>
{w('f:pen','<div class="trow mt10"><div class="inp">' + w('h:fine','$10','span') + w('h:pts','1 point','span') + '</div><span class="meta">' + w('h:fine','fine','span') + w('h:pts','lost','span') + ' · on his term tally</span></div>')}</div>
{w('f:pen', '<div class="fld"><span>Then open it to anyone</span><div class="picks"><button class="pick on" data-one data-set="op:on">Yes</button><button class="pick" data-one data-set="op:off">No</button></div>' + w('op:on','<div class="trow mt10"><span class="meta">Time to finish once taken</span><div class="inp">1 hour</div></div><small>If he has not marked it done by then, it goes back to the group.</small><div class="trow mt10"><span class="meta">Closes for good at</span><div class="inp">7:00 am</div></div><small>After this nobody can do it and it stays missed.</small><div class="trow mt10"><span class="meta">Whoever does it earns</span><div class="inp">' + w('h:fine','$5','span') + w('h:pts','0.5 point','span') + '</div></div><small>Must be less than the penalty (' + w('h:fine','$10','span') + w('h:pts','1 point','span') + '), so someone who misses a chore cannot get back to zero by picking it up. The app will not save it otherwise. A chore that is marked done and waiting for a house manager&rsquo;s check is never opened up.</small>') + '</div>')}
<button class="act wide mt10">Add chore</button>"""

def days(name, on):
    return f'<div class="fld"><span>{name}</span><div class="daypick">' + ''.join(f'<button class="pick {"on" if i in on else ""}" data-tog>{d}</button>' for i, d in enumerate('MTWTFSS')) + '</div></div>'
m_rules = f"""<h3 class="sheet-title">Chore rules</h3>
<h4 class="nomt">Penalties and rewards</h4>
<div class="fld"><span>This house uses</span><div class="picks"><button class="pick on" data-one data-set="h:fine">Fines and bonuses</button><button class="pick" data-one data-set="h:pts">Points</button></div></div>
<div class="card2"><span class="meta">When they are applied</span><div class="row"><b>At the end of the term</b></div><span class="meta">Each miss and each pick-up goes on a running tally. {w('h:fine','The total goes on the member&rsquo;s bill once.','span')}{w('h:pts','The total changes his room lottery points once.','span')}</span></div>
<div class="fld mt10"><span>Missed chores open to anyone</span><div class="picks"><button class="pick on" data-one>Allowed</button><button class="pick" data-one>Off for this house</button></div><small>Each chore then sets its own reward, always smaller than its penalty.</small></div>
<h4>Swapping turns</h4>
<div class="picks col"><button class="pick on" data-one data-set="s:ok">Brothers ask, a house manager OKs it</button><button class="pick" data-one data-set="s:free">Brothers trade freely</button><button class="pick" data-one data-set="s:none">No swapping</button></div>
<p class="meta mt10">Brothers see the matching button on their chore.</p>
<h4>Trash pickup days</h4>
<p class="meta">Enter these from your trash vendor&rsquo;s schedule. The Trash and recycling chore falls on the night before each one.</p>
{days('Trash', [1,4])}{days('Recycling', [4])}
<div class="card2"><span class="meta">So the chore falls on</span><div class="row"><b>Mon and Thu nights</b></div><span class="meta">Between the times set on the chore: 6 pm to midnight. The brother is reminded when it opens.</span></div>
<h4>Shared chores</h4><p class="meta">When two people share a chore, each one marks his own part done.</p>"""

def wkrow(c, a, b, cc): return f'<li class="it"><div class="body"><b>{c}</b><span class="meta">This week: {a}</span><span class="meta">15 Feb: {b}</span><span class="meta">22 Feb: {cc}</span></div><span class="meta">›</span></li>'
m_next = f"""<h3 class="sheet-title">Who is up next</h3>
<p class="meta">Filled in by the app, so nobody gets the same chore twice before everyone has had it once.</p>
<ul class="list mt10">{wkrow('Kitchen cleanup','Sam R., Dev P.','Jordan K., Ravi S.','Marcus L., Owen G.')}{wkrow('2nd floor bathroom','Marcus L.','Eli T.','Noah B.')}{wkrow('3rd floor bathroom','Noah B.','Theo W.','Sam R.')}{wkrow('Trash and recycling','Owen G.','Sam R.','Theo W.')}{wkrow('Common room','Jordan K.','Dev P.','Eli T.')}</ul>
<div class="btnrow mt10"><button class="ghost">Swap two turns</button><button class="ghost">Excuse someone</button></div>
<h4>Waiting on you</h4>
<ul class="list">{it('Sam R. ↔ Jordan K.','Kitchen cleanup · Thu 11 for Thu 18','<button class="pick on" data-say="OK’d">OK</button>')}</ul>"""

B=[phone('Chores','Under the House tab',b_home),phone('One chore','What is expected, and the rules',b_detail,'Chores'),phone('Take the photo','The camera opens inside the app',b_cam,'Kitchen cleanup',True),phone('Sent back','When the house manager is not satisfied',b_back,'Chores'),phone('A chore with a time window','Locked until it opens',b_trash,'Chores'),phone('Up for grabs','A missed chore, open to anyone',b_grab,'Chores'),phone('Swap a turn','Follows the house setting',b_swap,'Kitchen cleanup')]
M=[phone('Chores this week','House managers only',m_week),phone('Check a chore','Look at the photo, then decide',m_check,'Chores'),phone('A missed chore','The app handles it; you can excuse',m_missed,'Chores'),phone('New chore','Start from a preset',m_new,'Chore list'),phone('Chore rules','Swapping and trash pickup days',m_rules,'Chores'),phone('Who is up next','The rotation, and swaps to OK',m_next,'Chores'),phone('Term tally','Added up, applied once at the end',m_tally,'Chores')]

extra = house_extra + '''
[data-when][hidden] { display: none !important; } .ticks { margin: 0; padding-left: 20px; line-height: 1.7; font-size: 14.5px; }
.cam { position: relative; height: 330px; border-radius: 16px; background: linear-gradient(160deg, #6f757d, #3d4249 60%, #23262b); } .cam.shot { background: linear-gradient(160deg, #9aa0a8, #5b6068 55%, #3a3e44); height: 250px; } .cam.small { height: 130px; }
.cam .stamp { position: absolute; left: 10px; bottom: 10px; font: 600 11.5px var(--mono); color: #fff; background: rgba(0,0,0,.6); padding: 4px 8px; border-radius: 7px; } .cam .live { position: absolute; right: 10px; top: 10px; font: 700 10.5px var(--mono); color: #fff; background: #c62828; padding: 3px 7px; border-radius: 6px; letter-spacing: .06em; }
.camnote { margin: 10px 0 0; font-size: 13px; color: var(--muted); text-align: center; } .shutrow { display: grid; place-items: center; margin-top: 14px; } .shutter { width: 66px; height: 66px; border-radius: 50%; border: 4px solid var(--ink); background: var(--surface); box-shadow: inset 0 0 0 4px var(--surface), inset 0 0 0 40px var(--ink); cursor: pointer; }
.picks.col { display: flex; flex-direction: column; align-items: stretch; } .picks.col .pick { text-align: left; } .daypick { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; } .daypick .pick { padding: 8px 0; text-align: center; min-width: 0; }
.clock { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; padding: 8px 10px; border: 1px dashed var(--line); border-radius: 12px; } .clock .pick { padding: 5px 10px; font-size: 12px; } .amt { font: 600 15px var(--mono); white-space: nowrap; } small { display: block; margin-top: 6px; color: var(--muted); font-size: 12.5px; line-height: 1.4; }
li.rem { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; } .it .body .meta { display: block; }
'''

html=f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rho Call chores mockup</title>
<meta name="claude:search" content="A design mockup of house chores in a chapter management app on a phone. Fourteen phone frames show a brother's chores, one chore's rules, taking a live time-stamped photo in the app, a chore sent back, a chore with no photo, swapping a turn, and the house manager's week, checking a photo, an overdue chore and its fine, creating a chore from a preset, the house chore rules with trash pickup days, and the rotation. Uses made-up people.">
{head_links}<style>{css}{extra}</style></head><body data-k="todo" data-t="early" data-g="open" data-h="fine" data-tw="win" data-op="on" data-m="wait" data-o="late" data-s="ok" data-w="pick" data-p="trash" data-f="pen"><main>
<header><p class="eyebrow">Mockup · made-up people · 12 Dec 2026</p><h1>Chores on a phone</h1>
<p class="lede">How a brother shows a chore is done, and how the house manager sets chores up and checks them. Same rules as the laptop mockup, laid out for a phone. Nothing here is built yet.</p></header>
<section><div><p class="eyebrow">Phone</p><h2>The brother&rsquo;s side</h2></div>
<div class="phones">{''.join(B)}</div>
<p class="note">Try it: tap Mark done on the first screen, then the round button on the camera, then Send. The first two screens and the house manager&rsquo;s list change with it. On &ldquo;A chore with a time window&rdquo; switch the pretend time from 4:30 pm to 8:15 pm and the button unlocks. On &ldquo;Up for grabs&rdquo; tap I will do it. The swap screen follows the setting on the house manager&rsquo;s &ldquo;Chore rules&rdquo; screen.</p></section>
<section><div><p class="eyebrow">Phone</p><h2>The house manager&rsquo;s side</h2></div>
<div class="phones">{''.join(M)}</div>
<p class="note">Try it: once Sam has sent his photo, Check off appears on his row. On &ldquo;Check a chore&rdquo; tap Check off or Send back. On &ldquo;Chore rules&rdquo; switch between Fines and Points and every amount on the page follows. On &ldquo;New chore&rdquo; switch between Blank and Trash and recycling. On &ldquo;Chore rules&rdquo; change the swapping setting and look at the brother&rsquo;s swap screen.</p></section>
<section><div><p class="eyebrow">Decided</p><h2>The rules so far</h2></div>
<div class="tablewrap"><table><thead><tr><th>Question</th><th>Answer</th></tr></thead><tbody>
<tr><td>When does a chore count?</td><td>Set for each chore: as soon as the brother marks it, or after a house manager checks it</td></tr>
<tr><td>Photos</td><td>Required or not asked for. A required photo is taken live in the app on a phone and stamped with the time. No uploads, no photo library</td></tr>
<tr><td>Time windows</td><td>A chore can be limited to between two times, such as 6 pm to midnight. It cannot be marked done, or photographed, before the window opens</td></tr>
<tr><td>Missing a chore</td><td>The house uses fines or points. Each chore sets its own amount, or nothing</td></tr>
<tr><td>When penalties land</td><td>They are added up over the term and applied once at the end: fines on the member&rsquo;s bill, points on his room lottery total</td></tr>
<tr><td>Missed chores open up</td><td>If the house allows it, a missed chore opens to anyone, including the person who missed it, for a reward that must be smaller than the penalty. A chore marked done and waiting for the house manager&rsquo;s check is not opened up</td></tr>
<tr><td>Picking one up</td><td>Whoever takes it has a set time to finish, one hour unless the house manager changes it. If he does not, it goes back to the group</td></tr>
<tr><td>Closing for good</td><td>Every chore has a final time. After it the chore is no longer available to anyone and stays missed</td></tr>
<tr><td>Sent back</td><td>The brother gets extra time to fix it, set by the house manager. It is not a miss in the meantime</td></tr>
<tr><td>Swapping</td><td>A house setting: ask and a house manager OKs it, trade freely, or no swapping</td></tr>
<tr><td>Shared chores</td><td>Each person marks his own part done</td></tr>
<tr><td>Trash</td><td>A preset chore. The house manager enters the vendor&rsquo;s pickup days by hand; the chore is due the night before</td></tr>
<tr><td>Who sees what</td><td>A brother sees only his own chores. Only house managers see who has and has not done one</td></tr>
</tbody></table></div></section>
<section><div><p class="eyebrow">Honest gaps</p><h2>Not built, and what it needs</h2></div>
<div class="cols">
<div class="card"><h3>Repeating chores and turns</h3><p>The app can track a one-off task today. Chores that repeat and rotate through residents need one new piece in the database, which needs your approval before it is written.</p></div>
<div class="card"><h3>The live photo</h3><p>The app can open the phone&rsquo;s camera inside the page and offer no way to pick a file, and the time comes from the server, not the phone&rsquo;s clock. That stops old photos and uploads. It cannot prove the photo shows the right room.</p></div>
<div class="card"><h3>Fines on the bill</h3><p>Member billing is not built yet. Until it is, the end-of-term tally can be handed to the treasurer as a list, but it will not appear on an invoice.</p></div>
<div class="card"><h3>Lottery points</h3><p>The room lottery design already allows point adjustments, so a missed chore can feed it. That database proposal is written but not applied.</p></div>
<div class="card"><h3>Still to decide</h3><p>Whether a house manager can still mark a miss by hand for chores with no time window, whether someone who takes a chore and lets the hour run out should lose anything (the mockup says no), and whether a swap in &ldquo;ask&rdquo; mode needs the other brother&rsquo;s yes before it reaches the house manager (the mockup assumes it does).</p></div>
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
