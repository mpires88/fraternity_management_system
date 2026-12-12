# Desktop frame + home mockup. Run from this folder: python build.py
src = open('../home/index.html').read()
tokens = src[src.index(':root {'):src.index('* { box-sizing')]
late = ''':root { --late: #b3261e; --late-soft: #fbe4e2; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --late: #ff8a80; --late-soft: #4a1f1c; } }
:root[data-theme="dark"] { --late: #ff8a80; --late-soft: #4a1f1c; }
'''
IC = {
 'home': 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
 'check': 'M9 11l3 3 8-8M4 6h3M4 12h3M4 18h3M11 18h9',
 'people': 'M16 11a3 3 0 1 0-6 0 3 3 0 0 0 6 0zM6 20a7 7 0 0 1 14 0M7 10a2.5 2.5 0 1 0-3-2.4M2 18a5 5 0 0 1 4-4',
 'cal': 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
 'rush': 'M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0zM4 21a8 8 0 0 1 16 0M19 4v4M17 6h4',
 'vote': 'M5 12l4 4 10-10M4 20h16',
 'doc': 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
 'house': 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-5h4v5',
 'money': 'M4 7h16v11H4zM4 11h16M8 15h3',
 'back': 'M4 8h13a4 4 0 0 1 0 8H9M4 8l4-4M4 8l4 4',
 'gear': 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
 'tool': 'M14 6a4 4 0 0 0 5 5l-9 9a2 2 0 0 1-3-3zM14 6l3-3',
 'link': 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
 'bell': 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
 'search': 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
}
def ic(k): return f'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="{IC[k]}"/></svg>'
P = {'Sam R.':210,'Dev P.':20,'Marcus L.':150,'Jordan K.':280,'Eli T.':45,'Noah B.':330,'Theo W.':180,'Cal M.':100,'Ravi S.':250,'Pat H.':300}
def av(n, big=False):
    ini = ''.join(w[0] for w in n.split()[:2])
    return f'<span class="av{" lg" if big else ""}" style="--h:{P[n]}" title="{n}">{ini}</span>'
def avs(names): return '<span class="avs">' + ''.join(av(n) for n in names) + '</span>'
def nav(key, label, icon, cls='', badge='', on=False, bcls=''):
    b = f'<i class="{bcls}">{badge}</i>' if badge else ''
    return f'<a class="ni {cls}{" on" if on else ""}" data-nav="{key}" title="{label}">{ic(icon)}<span>{label}</span>{b}</a>'
def item(title, meta, btn=None, tone='', extra=''):
    b = f'<button class="act" data-done>{btn}</button>' if btn else ''
    return f'<li class="it {tone}"><span class="tick" aria-hidden="true"></span><div class="body"><b>{title}</b><span class="meta">{meta}</span>{extra}</div>{b}</li>'
def feed(who, text, when): return f'<li>{av(who)}<div><b>{who}</b> {text}<span class="meta">{when}</span></div></li>'
def up(day, title, meta, tone=''): return f'<li class="up {tone}"><span class="day">{day}</span><div><b>{title}</b><span class="meta">{meta}</span></div></li>'
def wait(who, what, detail, when, btn): return f'<tr><td>{av(who)} {who}</td><td><b>{what}</b><span class="meta">{detail}</span></td><td class="meta">{when}</td><td><button class="act" data-clear>{btn}</button></td></tr>'
def behind(title, meta, names, n, total, btn=True):
    pct = round((total-n)/total*100)
    return f'<li class="bh"><div class="row"><div class="body"><b>{title}</b><span class="meta">{meta}</span></div>{f'<button class="ghost" data-nudge>Remind {n}</button>' if btn else ''}</div><div class="bar"><span style="width:{pct}%"></span></div><div class="who">{avs(names)}<span class="meta">{total-n} of {total} done</span></div></li>'
def stat(big, label, sub=''): return f'<div class="st"><b>{big}</b><span>{label}</span>{f"<em>{sub}</em>" if sub else ""}</div>'

side = f'''
<aside class="side">
  <button class="org" data-org aria-haspopup="true">
    <span class="crest only-ch">ΕΘ</span><span class="crest only-hc alt">HC</span>
    <span class="orgname"><b class="only-ch">Epsilon Theta</b><b class="only-hc">Housing Corporation</b><em>Sigma Nu · MIT</em></span>
    <span class="chev">▾</span>
  </button>
  <div class="orgmenu" hidden>
    <p>Your groups</p>
    <button data-group="ch"><span class="crest">ΕΘ</span><span><b>Epsilon Theta</b><em>Chapter</em></span></button>
    <button data-group="hc"><span class="crest alt">HC</span><span><b>Housing Corporation</b><em>Oversees Epsilon Theta</em></span></button>
  </div>
  <nav class="only-ch">
    {nav('home','Home','home',on=True)}
    {nav('checklist','Checklist','check',badge='3')}
    <h5>Chapter</h5>
    {nav('recruitment','Recruitment','rush',badge='Rush · day 3',bcls='rushonly hot')}
    {nav('members','Members','people')}
    {nav('calendar','Calendar','cal')}
    {nav('votes','Votes','vote')}
    {nav('documents','Documents','doc')}
    <h5>House and money</h5>
    {nav('house','House','house')}
    {nav('budget','Budget','money')}
    {nav('reimbursements','Reimbursements','back',badge='2',bcls='only-officer')}
    <div class="only-officer"><h5>Officers</h5>{nav('settings','Settings','gear')}</div>
  </nav>
  <nav class="only-hc">
    {nav('home','Home','home',on=True)}
    <h5>Epsilon Theta</h5>
    {nav('roster','Roster','people')}
    {nav('rooms','Rooms and contracts','house')}
    {nav('problems','House problems','tool',badge='2')}
    {nav('documents','Documents','doc')}
    <h5>Housing Corporation</h5>
    {nav('hcmembers','Our members','people')}
    {nav('partners','Who we work with','link')}
    {nav('settings','Settings','gear')}
  </nav>
  <div class="me">
    <span class="only-member">{av('Sam R.',True)}</span><span class="only-officer">{av('Theo W.',True)}</span><span class="only-hc">{av('Pat H.',True)}</span>
    <span class="orgname"><b class="only-member">Sam R.</b><b class="only-officer">Theo W.</b><b class="only-hc">Pat H.</b>
    <em class="only-member">Brother</em><em class="only-officer">House manager</em><em class="only-hc">Board member</em></span>
  </div>
</aside>'''

top = f'''
<header class="top">
  <div class="hello" data-pagehead hidden><h2></h2><span class="meta"></span></div>
  <div class="hello homeonly">
    <h2><span class="only-member">Hi, Sam</span><span class="only-officer">Hi, Theo</span><span class="only-hc">Epsilon Theta at a glance</span></h2>
    <span class="meta">Spring 2027 · week 3<span class="only-hc"> · you can look, not change</span></span>
  </div>
  <div class="seg only-officer homeonly" role="tablist"><button class="on" data-tab="mine">Mine</button><button data-tab="chapter">Chapter <i data-waitn>4</i></button></div>
  <label class="search">{ic('search')}<input placeholder="Find a person or a page" aria-label="Search"></label>
  <div class="newwrap only-ch"><button class="act" data-new aria-haspopup="true">+ New ▾</button>
    <div class="newmenu" hidden>
      <button><b>Receipt</b><em>Submit it for reimbursement</em></button>
      <button><b>House problem</b><em>Report something broken</em></button>
      <button><b>Prospect</b><em>Someone you met, any time of year</em></button>
    </div></div>
  <button class="bell" aria-label="Notifications">{ic('bell')}<i>2</i></button>
</header>'''

rush = '<a class="banner rushonly"><b>Rush week · day 3 of 9</b><span>Tonight 7:00 pm: Steak night · 14 prospects coming</span></a>'
chore_extra = f'<div class="who">{avs(["Jordan K.","Eli T.","Noah B."])}<span class="meta">3 of 5 done · left: you, Dev P.</span></div>'
coming = f'''<section class="card"><h4>Coming up</h4><ul class="ups">
{up('Tue 9','Plumber in the house','9 am to noon · 2nd floor bathroom','vis')}
{up('Thu 11','Kitchen cleanup due','Your chore this week')}
{up('Fri 12','Window plastic going up','1 to 3 pm · needs to get into every room','vis')}
{up('Sun 14','Chapter meeting','7:00 pm · budget vote on the agenda')}
</ul><a class="more" data-nav="calendar">Open the calendar</a></section>'''

mine = f'''
<div class="pane" data-pane="mine">
  <div class="two">
    <div class="col">
      {rush}
      <section class="prog"><div class="row"><b><span data-count class="only-member">5</span><span class="only-officer">6</span> of <span class="only-member">8</span><span class="only-officer">9</span> done</b><span class="meta">Your checklist for Spring 2027</span></div><div class="bar"><span style="width:64%"></span></div></section>
      <a class="banner only-officer" data-tab="chapter"><b><span data-waitn>4</span> things are waiting on you</b><span>2 receipts, 1 verification, 1 contract to countersign</span></a>
      <div class="only-member"><h4 class="late">Overdue</h4>
      <ul class="list">{item('Sign your housing contract','Room 3B · was due Mon 1 Feb','Sign','late')}</ul></div>
      <h4>This week</h4>
      <ul class="list">
      {item('Kitchen cleanup','Chore · due Thu · house manager checks','Mark done','',chore_extra)}
      <span class="only-officer">{item('Submit officer report','Task · due Fri · Housing Corporation reviews','Submit')}</span>
      {item('Chapter meeting','Sun 7:00 pm · <span class="only-member">an officer checks you in</span><span class="only-officer">you run check-in</span>')}
      <span class="only-member">{item('Spring dues','$200 of $450 paid · due 15 Feb','Details')}</span>
      </ul>
      <h4>Later this term</h4>
      <ul class="list">
      {item('Service hours','4 of 10 hours · due 30 Apr','Log hours')}
      {item('Housing lottery entry','Opens after spring break')}
      </ul>
    </div>
    <div class="col rail">
      {coming}
      <section class="card"><h4>Recent</h4><ul class="feed">
      <span class="only-member">{feed('Jordan K.','finished Kitchen cleanup','2h ago')}{feed('Theo W.','approved your receipt · $42.18','Yesterday')}{feed('Cal M.','posted the meeting minutes','Mon')}</span>
      <span class="only-officer">{feed('Marcus L.','submitted a receipt · $118.40','1h ago')}{feed('Ravi S.','signed his housing contract','3h ago')}{feed('Cal M.','posted the meeting minutes','Mon')}</span>
      </ul></section>
    </div>
  </div>
</div>'''

chapter = f'''
<div class="pane only-officer" data-pane="chapter" hidden>
  <div class="stats">{stat('78%','of members on track','30 of 38')}{stat('31 / 38','housing contracts signed','7 to go')}{stat('$154','in receipts to review','2 receipts')}{stat('2','open house problems','1 with FCI')}</div>
  <div class="two wide">
    <section class="card flush"><div class="cardhead"><h4>Waiting on you</h4><span class="meta"><span data-waitn>4</span> items</span></div>
      <table class="tbl"><thead><tr><th>From</th><th>What</th><th>When</th><th></th></tr></thead><tbody>
      {wait('Marcus L.','Receipt · $118.40','Rush supplies · photo attached','1h ago','Review')}
      {wait('Eli T.','Receipt · $36.02','House cleaning supplies','Yesterday','Review')}
      {wait('Noah B.','Service hours · 4 h','Says: food bank, Sat','Mon','Verify')}
      {wait('Ravi S.','Housing contract · Room 2A','Resident signed · needs your signature','3h ago','Sign')}
      </tbody></table>
      <p class="empty" hidden>Nothing is waiting on you.</p>
    </section>
    <section class="card flush"><div class="cardhead"><h4>Who's behind</h4><span class="meta">Only you and other officers see this</span></div>
      <ul class="bhs">
      {behind('Housing contracts','7 unsigned · due Mon 1 Feb',['Sam R.','Dev P.','Cal M.'],7,38)}
      {behind('Kitchen cleanup','Chore · due Thu · house managers only',['Sam R.','Dev P.'],2,5)}
      {behind('Spring dues','First payment · due 15 Feb',['Dev P.','Marcus L.','Noah B.'],12,38)}
      </ul>
    </section>
  </div>
</div>'''

def officer(role, name): return f'<li>{av(name)}<div><b>{name}</b><span class="meta">{role}</span></div><a class="more">Email</a></li>'
hc = f'''
<div class="pane only-hc" data-pane="hc">
  <div class="stats">{stat('38','active members','31 brothers, 7 candidates')}{stat('36 / 38','beds filled','2 open in Room 3C')}{stat('31 / 38','housing contracts signed','7 to go')}{stat('2','open house problems','1 with FCI')}</div>
  <div class="two wide">
    <div class="col">
    <section class="card flush"><div class="cardhead"><h4>Asked of the Housing Corporation</h4><span class="meta">2 items</span></div>
      <table class="tbl"><thead><tr><th>From</th><th>What</th><th>When</th><th></th></tr></thead><tbody>
      {wait('Theo W.','Water leak · 2nd floor bathroom','High · FCI has a plumber booked Tue 9 am','Today','Open')}
      {wait('Theo W.','Officer report','Task · due Fri · you review','Mon','Review')}
      </tbody></table><p class="empty" hidden>Nothing is waiting on you.</p>
    </section>
    <section class="card flush"><div class="cardhead"><h4>Unsigned housing contracts</h4><a class="more">See rooms and contracts</a></div>
      <ul class="bhs">{behind('Spring 2027 contracts','7 unsigned · were due Mon 1 Feb',['Sam R.','Dev P.','Cal M.'],7,38,False)}</ul>
      <p class="foot meta">Reminders are sent by the chapter's house manager. You can see who has not signed.</p>
    </section>
    </div>
    <div class="col">
    <section class="card"><h4>Current officers</h4><ul class="feed offs">
      {officer('Commander','Jordan K.')}{officer('Lt. Commander','Marcus L.')}{officer('Treasurer','Ravi S.')}{officer('House manager','Theo W.')}{officer('Recorder','Cal M.')}
    </ul></section>
    {coming.replace(up('Thu 11','Kitchen cleanup due','Your chore this week'),'').replace('Open the calendar','Open the house calendar')}
    </div>
  </div>
</div>'''

# ---------- pages beyond home ----------
P.update({'Owen G.':70,'Luis M.':5,'Ben A.':195,'Kai N.':125,'Alex D.':265,'Max F.':35})
def chip(text, tone='idle'): return f'<span class="chip {tone}">{text}</span>'
def tbl(heads, rows, cls=''):
    h = ''.join(f'<th>{x}</th>' for x in heads)
    r = ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in row) + '</tr>' for row in rows)
    return f'<table class="tbl {cls}"><thead><tr>{h}</tr></thead><tbody>{r}</tbody></table>'
def person(n, sub=''): return f'<span class="pn">{av(n)}<span><b>{n}</b>{f"<span class=meta>{sub}</span>" if sub else ""}</span></span>'
def two(a, b=''): return f'<b>{a}</b><span class="meta">{b}</span>'
def pbar(done, total): return f'<span class="mini"><span class="bar"><span style="width:{round(done/total*100)}%"></span></span><span class="meta">{done} of {total}</span></span>'
def sel(*opts): return '<select class="sel">' + ''.join(f'<option>{o}</option>' for o in opts) + '</select>'
def tools(*parts): return '<div class="toolbar">' + ''.join(parts) + '</div>'
def find(ph): return f'<label class="search sm">{ic("search")}<input placeholder="{ph}" aria-label="{ph}"></label>'
def sub(*names): return '<span class="seg" data-subs>' + ''.join(f'<button class="{"on" if i==0 else ""}" data-sub="{i}">{n}</button>' for i, n in enumerate(names)) + '</span>'
def sp(): return '<span class="grow"></span>'
def card(title, body, right='', flush=True): return f'<section class="card {"flush" if flush else ""}"><div class="cardhead"><h4>{title}</h4>{right}</div>{body}</section>'
def page(key, title, subt, body, cls=''): return f'<div class="page {cls}" data-page="{key}" data-title="{title}" data-subt="{subt}" hidden><div class="pane">{body}</div></div>'
def sw(label, meta, on=True, locked=False): return f'<li class="swr"><div><b>{label}</b><span class="meta">{meta}</span></div><button class="sw{" on" if on else ""}" {"disabled" if locked else "data-sw"} aria-pressed="{str(on).lower()}"><span></span></button></li>'

# Checklist
mine_rows = [
 [two('Sign your housing contract','Room 3B'), 'Contract', '<span class="latetx">Mon 1 Feb · overdue</span>', chip('Not signed','late'), '<button class="act">Sign</button>'],
 [two('Kitchen cleanup','House manager checks'), 'Chore', 'Thu 11 Feb', chip('To do','warn'), '<button class="act" data-chore>Mark done</button>'],
 [two('Chapter meeting','An officer checks you in'), 'Attendance', 'Sun 14 Feb', pbar(2,3), ''],
 [two('Spring dues','$200 of $450 paid'), 'Payment', 'Mon 15 Feb', pbar(200,450).replace('200 of 450','$200 of $450'), '<button class="ghost">Details</button>'],
 [two('Service hours','Treasurer verifies'), 'Hours', 'Fri 30 Apr', pbar(4,10), '<button class="ghost">Log hours</button>'],
 [two('Candidate ceremony','Attended'), 'Attendance', 'Sun 31 Jan', chip('Done','good'), ''],
 [two('Emergency contact on file',''), 'Task', 'Fri 29 Jan', chip('Done','good'), ''],
]
reqs = ['Contract','Dues','Chore','Meeting','Hours']
def cell(s): return {'y':'<i class="dotg" title="Done"></i>','n':'<i class="dotn" title="Not done"></i>','l':'<i class="dotl" title="Overdue"></i>','-':'<i class="dotx" title="Does not apply"></i>'}[s]
everyone = [('Sam R.','lnnyn'),('Dev P.','lnnyn'),('Marcus L.','ynyyn'),('Jordan K.','yyyyy'),('Eli T.','yyyyn'),('Noah B.','ynyyn'),('Cal M.','lyyyn'),('Ravi S.','yyyyy'),('Owen G.','-yyyn'),('Luis M.','-n-yn')]
ev_rows = [[person(n)] + [cell(c) for c in s] + [pbar(sum(1 for c in s if c=='y'), sum(1 for c in s if c!='-'))] + ['<button class="ghost" data-nudge>Remind</button>' if ('n' in s or 'l' in s) else ''] for n, s in everyone]
checklist = page('ch:checklist','Checklist','Spring 2027 · what you owe this term',
 tools('<span class="only-officer">'+sub('Mine','Everyone')+'</span>', sel('Spring 2027','Fall 2026'), sel('All kinds','Tasks','Attendance','Hours','Payments','Chores'), sp(), '<button class="act only-officer">New requirement</button>') +
 '<div data-subpane="0">' + card('Your checklist', tbl(['Requirement','Kind','Due','Progress',''], mine_rows), '<span class="meta">5 of 8 done</span>') + '</div>' +
 '<div data-subpane="1" hidden class="only-officer">' + card('Everyone · 38 members', tbl(['Member']+reqs+['Overall',''], ev_rows, 'matrix') + '<p class="foot meta">Showing 10 of 38. Chores are visible to house managers only. Green is done, red is overdue, grey does not apply.</p>', find('Find a member')) + '</div>')

# Recruitment
pros = [
 ('Alex D.','Baker House · freshman','Jordan K.',['Jordan K.','Eli T.','Noah B.'],chip('Coming tonight','good'),'Rush · spring 2027'),
 ('Max F.','Simmons · freshman','Marcus L.',['Marcus L.','Cal M.'],chip('Maybe tonight','warn'),'Rush · spring 2027'),
 ('Ben A.','Next House · sophomore','Eli T.',['Eli T.'],chip('Bid given · waiting','accent'),'Rush · spring 2027'),
 ('Kai N.','Incoming freshman · California','Sam R.',['Sam R.','Dev P.'],chip('Keep in touch','idle'),'Met at preview weekend, April'),
 ('Luis M.','Incoming freshman · Texas','Theo W.',['Theo W.'],chip('Keep in touch','idle'),'Met at preview weekend, April'),
]
pro_rows = [[person(n, d), person(c), avs(m), s + f'<span class="meta">{w}</span>'] for n, d, c, m, s, w in pros]
detail = f'''<section class="card detail"><div class="row"><span class="av xl" style="--h:265">AD</span><div class="body"><h4>Alex D.</h4><span class="meta">Baker House · freshman · Ohio</span></div></div>
<div class="btnrow"><button class="act">Add a note</button></div>
<dl class="kv"><dt>Phone</dt><dd>617-555-0142 <button class="ghost xs" data-copy>Copy</button></dd><dt>Primary contact</dt><dd>{person('Jordan K.')}</dd><dt>Has met</dt><dd>{avs(['Jordan K.','Eli T.','Noah B.'])} <span class="meta">3 brothers</span></dd><dt>Thinking of</dt><dd>Mechanical engineering</dd><dt>Also rushing</dt><dd>Two other houses</dd><dt>Tonight</dt><dd>Steak night · coming · pickup 6:40 pm at Baker</dd></dl>
<h4>Notes</h4><ul class="feed">{feed('Eli T.','Great conversation about robotics team. Rating 4 of 5.','Yesterday')}{feed('Jordan K.','Wants to see the house again before deciding.','Mon')}</ul></section>'''
recruitment = page('ch:recruitment','Recruitment','All year · rush period 6 to 14 Feb',
 '<a class="banner rushonly"><b>Rush week · day 3 of 9</b><span>Tonight 7:00 pm: Steak night · 14 coming, 5 maybe · 3 pickups still need a driver</span></a>' +
 tools(sub('Prospects','Events','Pickups','Bids'), sel('Everyone','This rush','For a later rush','Mine as primary contact'), find('Find a prospect'), sp(), '<button class="act">Add a prospect</button>') +
 '<div class="two wide">' + card('Prospects · 23', tbl(['Prospect','Primary contact','Has met','Status'], pro_rows, 'pick') + '<p class="foot meta">Showing 5 of 23. People added outside the rush period stay on the list for a later rush.</p>') + detail + '</div>')

# Members
mem = [('Jordan K.','Brother','Commander','2027','2A','yyyyy'),('Marcus L.','Brother','Lt. Commander','2027','2B','ynyyn'),('Ravi S.','Brother','Treasurer','2028','2A','yyyyy'),('Theo W.','Brother','House manager','2028','3A','yyyyn'),('Cal M.','Brother','Recorder','2028','Lives on campus','lyyyn'),('Sam R.','Brother','','2029','3B','lnnyn'),('Dev P.','Brother','','2029','3B','lnnyn'),('Eli T.','Brother','Rush chair','2028','2C','yyyyn'),('Owen G.','Candidate','','2030','Lives on campus','-yyyn'),('Luis M.','Candidate','','2030','Lives on campus','-n-yn')]
BIG = {'Jordan K.':'Alex D.','Marcus L.':'Max F.','Ravi S.':'Jordan K.','Theo W.':'Marcus L.','Cal M.':None,'Sam R.':'Eli T.','Dev P.':'Theo W.','Eli T.':'Jordan K.','Owen G.':'','Luis M.':''}
def bigcell(n):
    b = BIG[n]
    if b is None: return chip('Missing','late')
    if b == '': return '<span class="meta">When he becomes a brother</span>'
    return person(b, 'Alumnus' if b in ('Alex D.','Max F.') else '')
def mem_rows(prog, ro=False):
    out = []
    for n, st, pos, yr, room, s in mem:
        r = [person(n), chip(st, 'accent' if st=='Candidate' else 'idle'), pos or '<span class="meta">None</span>', bigcell(n), yr, room]
        if prog: r.append(pbar(sum(1 for c in s if c=='y'), sum(1 for c in s if c!='-')))
        target = 'hc:profile' if ro else ('ch:profile' if (prog or n == 'Sam R.') else 'ch:peer')
        r.append(f'<a class="more" data-open="{target}">Open</a>')
        out.append(r)
    return out
alum = [('Pat H.','1998','Hartwell','Founder'),('Ben A.','1999','Okafor','Founder'),('Alex D.','2005','Hartwell','Pat H.'),('Max F.','2008','Okafor','Ben A.'),('Kai N.','2024','Hartwell','Alex D.')]
def alum_rows(full): return [[person(n), y, f'{l} line', chip('Founder','accent') if b=='Founder' else person(b)] + ([f'617-555-01{40+i}', f'{n.split()[0].lower()}@example.com', 'Boston, MA'] if full else ['<span class="meta">Hidden</span>']) for i,(n,y,l,b) in enumerate(alum)]
P.update({'Gus V.':15,'Hank O.':225,'Ian Q.':85,'Jay Z.':310,'Ken U.':170,'Leo X.':55,'Moe Y.':240,'Ned W.':130,'Oz T.':350,'Pip S.':190})
NICK = {'Pat H.':'Chief','Alex D.':'Sparky','Jordan K.':'Atlas','Eli T.':'Radar','Sam R.':'Moose','Ravi S.':'Ledger','Kai N.':'Surf','Ben A.':'Doc','Max F.':'Tank','Marcus L.':'Maestro','Theo W.':'Wrench','Dev P.':'Pixel','Noah B.':'Echo','Gus V.':'Gator','Hank O.':'Hammer','Ian Q.':'Iggy','Jay Z.':'Jet','Ken U.':'Kodiak','Leo X.':'Lynx','Moe Y.':'Mojo','Ned W.':'Nomad','Oz T.':'Ozone','Pip S.':'Pip'}
def node(n, yr, kids='', note=''):
    return f'<li><span class="tp" tabindex="0">{av(n, True)}<b>{NICK.get(n, n)}</b>{f"<span class=meta>{note}</span>" if note else ""}<span class="tip">{n} · Class of {yr}</span></span>{f"<ul>{kids}</ul>" if kids else ""}</li>'
def line(top, count, tree, open_=False):
    return f'<details class="fline"{" open" if open_ else ""}><summary><span class="car">›</span>{av(top)}<b>Starts with {NICK[top]}</b><span class="meta">{count} members</span></summary><div class="ftree"><ul>{tree}</ul></div></details>'
tree1 = node('Pat H.','1998', node('Alex D.','2005', node('Jordan K.','2027', node('Eli T.','2028', node('Sam R.','2029') + node('Noah B.','2029')) + node('Ravi S.','2028')) + node('Kai N.','2024', node('Gus V.','2026'))) + node('Hank O.','2006', node('Ian Q.','2025') + node('Jay Z.','2026') + node('Ken U.','2027')), note='Founder')
tree2 = node('Ben A.','1999', node('Max F.','2008', node('Marcus L.','2027', node('Theo W.','2028', node('Dev P.','2029')))), note='Founder')
tree3 = node('Leo X.','2001', node('Moe Y.','2010', node('Ned W.','2026')), note='Founder')
tree4 = node('Oz T.','2003', node('Pip S.','2012'), note='No big brother on record')
lines = (line('Pat H.', 14, tree1, True) + line('Ben A.', 5, tree2) + line('Leo X.', 3, tree3) + line('Oz T.', 2, tree4) +
  '<div class="only-officer">' + card('Not in a family line', '<ul class="list"><li class="it"><div class="body">' + person('Cal M.','Brother · 2028 · no big brother on record') + '</div><button class="act">Set big brother</button></li><li class="it"><div class="body">' + person('Luis M.','Candidate · gets a nickname and big brother at initiation') + '</div></li></ul><p class="foot meta">A candidate gets a nickname and a big brother when he becomes a brother. Every brother has a big brother unless he is marked as a founder.</p>') + '</div>')
def members_page(key, title, subt, ro):
    heads = ['Name','Standing','Office','Big brother','Class','Room']
    t_off = tbl(heads + ['Checklist',''], mem_rows(True, ro))
    t_mem = tbl(heads + [''], mem_rows(False))
    body = tools(sub('Active · 38','Alumni · 112','Family lines'), sel('Everyone','Brothers','Candidates','Officers','Lives in the house','Lives on campus'), find('Find a member'), sp(), '' if ro else '<button class="act only-officer">Invite a member</button>')
    foot = '<p class="foot meta">Showing 10 of 38. Active means a brother or candidate who is a current student.</p>'
    if ro: act = card('Active members', t_off + foot, '<span class="chip idle">Read-only</span>')
    else: act = '<div class="only-officer">' + card('Active members', t_off + foot) + '</div><div class="only-member">' + card('Active members', t_mem + foot) + '</div>'
    if ro: al = card('Alumni', tbl(['Name','Class','Family line','Big brother','Phone','Email','Lives in'], alum_rows(True)) + '<p class="foot meta">Showing 5 of 112. The Housing Corporation sees alumni contact details. Chapter members do not.</p>')
    else: al = card('Alumni', tbl(['Name','Class','Family line','Big brother','Phone, email and address'], alum_rows(False)) + '<p class="foot meta">Showing 5 of 112. Chapter members see names, class years and family lines only. Alumni phone numbers, emails and addresses are hidden for now.</p>')
    return page(key, title, subt, body + f'<div data-subpane="0">{act}</div><div data-subpane="1" hidden>{al}</div><div data-subpane="2" hidden>{lines}</div>')
members = members_page('ch:members','Members','Epsilon Theta · 38 active', False)
roster = members_page('hc:roster','Roster','Epsilon Theta · you can look, not change', True)

# Calendar (February 2027 starts on a Monday)
EV = {4:[('Exec meeting','')],18:[('Exec meeting','')],23:[('Composite photo','')],3:[('Blood drive 11 am','svc')],10:[('Tutoring 4 pm','svc')],17:[('Tutoring 4 pm','svc')],20:[('Food bank 9 am','svc')],24:[('Tutoring 4 pm','svc')],25:[('Brotherhood dinner','')],27:[('Charity 5K 10 am','svc')],2:[('Rush kickoff','rushev')],6:[('Rush starts','rushev')],7:[('Chapter meeting','')],8:[('Steak night 7 pm','rushev')],9:[('Plumber 9 am','vis')],11:[('Exec meeting',''),('Kitchen cleanup due','')],12:[('Window plastic 1 pm','vis')],13:[('Bid night','rushev')],14:[('Chapter meeting','') ,('Budget vote','vote')],15:[('Dues due','')],19:[('Study break','prop')],21:[('Chapter meeting','')],26:[('Formal','prop')],28:[('Chapter meeting','')]}
cells = ''.join(f'<div class="cd{" tdy" if d==8 else ""}"><u>{d}</u>' + ''.join(f'<span class="ev {c}">{t}</span>' for t, c in EV.get(d, [])) + '</div>' for d in range(1, 29))
calendar = page('ch:calendar','Calendar','February 2027',
 tools('<span class="seg"><button>‹</button><button class="on">February 2027</button><button>›</button></span>', sub('Month','List'), sel('Everything','Chapter events','Service and philanthropy','House visits','Rush','My deadlines'), sel('Any officer','Commander','Lt. Commander','Community service chair','Social chair','Scholarship chair','Rush chair','House manager'), sp(), '<button class="ghost">Subscribe</button><button class="act only-officer">New event</button>') +
 '<div class="two">' + '<section class="card flush"><div class="calgrid"><b>Mon</b><b>Tue</b><b>Wed</b><b>Thu</b><b>Fri</b><b>Sat</b><b>Sun</b>' + cells + '</div><p class="foot meta"><span class="ev">Chapter</span> <span class="ev svc">Service and philanthropy</span> <span class="ev vis">House visit</span> <span class="ev rushev">Rush</span> <span class="ev vote">Vote</span> <span class="ev prop">Proposed, not final</span></p></section>' +
 '<div class="col">' + card('Today · Mon 8 Feb', '<ul class="ups">' + up('7:00 pm','Steak night','Rush chair · at the house · 14 prospects coming') + '</ul>', flush=False) + card('Tomorrow · Tue 9 Feb', '<ul class="ups">' + up('9:00 am','Plumber in the house','Until noon · 2nd floor bathroom · booked by FCI','vis') + '</ul>', flush=False) + card('Service and philanthropy', '<ul class="ups">' + up('Wed 10','Tutoring at the middle school','4 to 6 pm · Community service chair') + up('Sat 20','Food bank shift','9 am to noon · Community service chair') + up('Sat 27','Charity 5K','10 am · Philanthropy chair') + '</ul>', flush=False) + card('Who plans what', '<dl class="kv wide"><dt>Commander</dt><dd>Chapter meetings, composite photo</dd><dt>Lt. Commander</dt><dd>Exec team meetings</dd><dt>Community service chair</dt><dd>Service events</dd><dt>Social chair</dt><dd>Parties, formal</dd><dt>Scholarship chair</dt><dd>Study breaks</dd><dt>Rush chair</dt><dd>Rush events</dd><dt>House manager, FCI</dt><dd>House visits</dd></dl><p class="meta">Each officer adds and edits only the events for his own office.</p>', flush=False) + card('Proposed events', '<ul class="ups">' + up('Fri 19','Study break','Scholarship chair · $120 · waiting on the budget') + up('Fri 26','Formal','Social chair · $2,400 · waiting on the budget') + '</ul>', flush=False) + '</div></div>')

# Votes
def res(label, n, total, win=False): return f'<div class="res{" lead" if win else ""}"><span>{label}</span><span class="bar"><span style="width:{round(n/total*100)}%"></span></span><b>{n}</b></div>'
votes = page('ch:votes','Votes','Motions, budgets and elections',
 tools(sub('Open and coming','Past'), sp(), '<button class="act only-officer">New vote</button>') +
 '<div class="two wide"><div class="col">' +
 card('Spring 2027 operating budget', '<div class="pad"><p>Voted at the chapter meeting on <b>Sun 14 Feb, 7:00 pm</b>. Only members marked present can vote. The presiding officer or treasurer opens it.</p><dl class="kv"><dt>Total</dt><dd>$9,670 · $254.47 per person</dd><dt>Needs</dt><dd>Quorum of 26 present · majority of those present</dd><dt>Who votes</dt><dd>Brothers and candidates</dd></dl><div class="btnrow"><button class="ghost">Read the budget</button><button class="act only-officer" disabled>Opens at the meeting</button></div></div>', chip('Coming up','accent')) +
 card('House rule: quiet hours start at 11 pm on weeknights', '<div class="pad"><p class="meta">Open until Wed 10 Feb, 9:00 pm · 22 of 38 have voted · you have not voted</p><div class="btnrow"><button class="act" data-nudge>Yes</button><button class="ghost" data-nudge>No</button><button class="ghost" data-nudge>Abstain</button></div></div>', chip('Open','good')) +
 '</div><div class="col">' +
 card('Past votes', '<div class="pad"><b>Fall formal venue</b><span class="meta"> · closed 12 Nov · 34 voted</span>' + res('Boathouse', 21, 34, True) + res('Hotel ballroom', 13, 34) + '<hr><b>Bid: Owen G.</b><span class="meta"> · secret ballot · closed 2 Oct</span><p class="meta">Passed. Individual votes are not kept.</p><hr><b>Fall 2026 operating budget</b><span class="meta"> · closed 20 Sep · 31 present</span>' + res('Yes', 27, 31, True) + res('No', 4, 31) + '</div>') + '</div></div>')

# Documents
docs = [('Chapter meeting minutes · 7 Feb','Minutes','Cal M.',chip('In review','warn'),'2 comments','Today'),('Chapter meeting minutes · 31 Jan','Minutes','Cal M.',chip('Approved','good'),'','1 Feb'),('Bylaws','Bylaws','Jordan K.',chip('Approved','good'),'','12 Sep'),('Spring 2027 housing contract','Contract','Theo W.',chip('Approved','good'),'Room rates addendum','8 Jan'),('Officer report · January','Report','Theo W.',chip('Draft','idle'),'Housing Corporation reviews','Fri'),('Risk management policy','Policy','Jordan K.',chip('Approved','good'),'','3 Sep')]
def docs_page(key, ro): return page(key,'Documents','Minutes, bylaws, contracts and reports',
 tools(sel('All types','Minutes','Bylaws','Contracts','Reports','Policies'), sel('Any status','Draft','In review','Approved'), find('Find a document'), sp(), '' if ro else '<button class="act">Upload</button>') +
 card('Documents', tbl(['Name','Type','Owner','Status','Notes','Updated'], [[f'<b>{a}</b>', b, person(c), d, f'<span class="meta">{e}</span>', f] for a,b,c,d,e,f in docs])))
documents = docs_page('ch:documents', False); hcdocs = docs_page('hc:documents', True)

# House
probs = [('Water leak under the sink','2nd floor bathroom',chip('High','late'),chip('In progress','accent'),'Theo W.','FCI · plumber Tue 9 am','Today'),('Outlet sparks when used','Room 3B · The Crow\'s Nest',chip('High','late'),chip('Seen','warn'),'Sam R.','FCI','Yesterday'),('Dryer not heating','Laundry room',chip('Medium','warn'),chip('Open','idle'),'Eli T.','Theo W.','Sat'),('Out of paper towels','Kitchen',chip('Low','idle'),chip('Open','idle'),'Noah B.','Theo W.','Fri')]
def prob_rows(fci=False): return [[two(a, ('Room 3B' if (fci and 'Room' in b) else b)), c, d + f'<span class="meta">With {f}</span>', person(e, g), '<a class="more">Open</a>'] for a,b,c,d,e,f,g in probs]
rooms = [('2A','The Library',2,['Jordan K.','Ravi S.'],2),('2B','The Bunker',1,['Marcus L.'],1),('2C','Sunroom',2,['Eli T.','Noah B.'],2),('3A','The Attic',1,['Theo W.'],1),('3B','The Crow\'s Nest',2,['Sam R.','Dev P.'],0),('3C','North room',3,['Owen G.'],1)]
def codes(): return '<ul class="list codes"><li class="it"><div class="body"><b>Front door</b><span class="meta">Changed 4 Jan</span></div><span class="code" data-code="4 8 1 5">• • • •</span><button class="ghost" data-show>Show</button></li><li class="it"><div class="body"><b>Back door</b><span class="meta">Changed 4 Jan</span></div><span class="code" data-code="2 7 3 9">• • • •</span><button class="ghost" data-show>Show</button></li><li class="it only-officer"><div class="body"><b>Vendor code</b><span class="meta">For FCI and their vendors · weekdays 7 am to 6 pm</span></div><span class="code" data-code="6 0 4 2">• • • •</span><button class="ghost" data-show>Show</button></li></ul>'
visits = '<ul class="ups">' + up('Tue 9','Plumber in the house','9 am to noon · 2nd floor bathroom','vis') + up('Fri 12','Window plastic going up','1 to 3 pm · needs to get into every room','vis') + up('Wed 17','Electrician','7 am · Room 3B · resident must be up','vis') + '</ul>'
room_grid = '<div class="rooms">' + ''.join(f'<div class="rm"><b>{nick}</b><span class="meta">Room {num} · {cap} bed{"s" if cap>1 else ""}</span><div class="who">{avs(res_)}<span class="meta">{len(res_)} of {cap}</span></div></div>' for num, nick, cap, res_, _ in rooms) + '</div>'

# Chores (a tab on the House page): the house manager sets them up and checks them; a brother marks his own done.
def ck(states, html, tag='span'): return f'<{tag} class="ck ' + ' '.join('ck-' + s for s in states.split()) + f'">{html}</{tag}>'
done_list = '<ul class="ticks"><li>Counters and stove wiped down</li><li>Dishes put away, sink empty</li><li>Floor swept</li><li>Trash and recycling taken out</li></ul>'
my_chore = card('Your chore this week',
 '<div class="pad"><div class="row"><b class="big">Kitchen cleanup</b>' +
   ck('todo mark', chip('To do','warn')) + ck('sent', chip('Waiting for the house manager','accent')) + ck('ok', chip('Done','good')) + ck('back', chip('Sent back','late')) + '</div>' +
 '<p class="meta">Due Thu 11 Feb by 9 pm · your turn with Dev P. · comes round about every 6 weeks</p><p class="meta">Needs a photo from your phone · a house manager checks it · $10 fine on your term tally if missed</p><p class="meta">You and Dev each mark your own part done.</p>' +
 '<div><b>What done looks like</b>' + done_list + '</div>' +
 ck('todo', '<div class="btnrow"><button class="act" data-ck="mark">Mark done</button><button class="ghost" data-swapbtn data-say="Swap requested">Ask to swap</button><span class="meta" data-swapnote>Your house manager has to OK a swap.</span></div>', 'div') +
 ck('mark', '<div class="markbox"><b>This chore needs a photo taken on your phone</b><span class="meta">The photo has to be taken in the app, right then, and is stamped with the time. You cannot pick one from your photo library or upload one from a laptop.</span><div class="phonerow"><div class="miniphone"><div class="shot"><span class="stamp">Thu 11 Feb · 8:42 pm</span></div><button class="act" data-ck="sent">Take photo and send</button></div><div class="col"><b>On your phone</b><ol class="steps"><li>Open Kitchen cleanup on your checklist</li><li>Tap Mark done. The camera opens</li><li>Take the photo. It goes to the house manager with the time on it</li></ol><div class="btnrow"><button class="ghost" data-say="Link sent to your phone">Send a link to my phone</button><button class="ghost" data-ck="todo">Cancel</button></div><span class="meta">Chores that need no photo can be marked done right here.</span></div></div></div>', 'div') +
 ck('sent', '<div class="markbox"><b>Sent · photo taken Thu 11 Feb, 8:42 pm</b><span class="meta">A house manager checks it and it then counts as done. While it waits for the check it is not offered to anyone else.</span><div class="btnrow"><button class="ghost" data-ck="todo">Undo</button></div></div>', 'div') +
 ck('ok', '<div class="markbox good"><b>Checked by Theo W.</b><span class="meta">Counts as done on time. Your next turn is Trash and recycling on Mon 15 Feb.</span></div>', 'div') +
 ck('back', '<div class="markbox late"><b>Theo W. sent it back</b><span class="meta">&ldquo;The floor still needs sweeping.&rdquo; You have extra time: fix it and mark it done again by Fri 12 Feb, noon. It is not a miss in the meantime.</span><div class="btnrow"><button class="act" data-ck="mark">Mark done again</button></div></div>', 'div') +
 '</div>')
my_side = (card('Your turns coming up', '<ul class="ups">' + up('Mon 15','Trash and recycling','On your own · between 6 pm and midnight · locked until 6 pm') + up('Wed 3','3rd floor bathroom','On your own · March') + up('Thu 25','Kitchen cleanup','With Dev P. · March') + '</ul>', flush=False) +
 card('Up for grabs · 1', '<ul class="list"><li class="it"><div class="body"><b>Trash and recycling</b><span class="meta">Missed at midnight · closes for good 7 am Tue · earn $5</span></div><button class="ghost" data-say="Yours until 1:20 am">I will do it</button></li></ul><p class="foot meta">Take it and you have 1 hour to finish, or it goes back to the group.</p>') +
 card('This term', '<div class="pad"><div class="row"><b>4 turns done</b><span class="meta">0 missed · 1 picked up</span></div><div class="bar"><span style="width:100%"></span></div><div class="row"><span class="meta">Running tally</span><b>+$5</b></div><p class="meta">Fines and bonuses are added up over the term and go on your bill once, at the end. Only you and the house managers see your chores.</p></div>'))

def wk(chore, who, due, status, act): return [f'<b>{chore}</b>', person(who), due, status, act]
week_rows = [
 wk('Kitchen cleanup','Sam R.','Thu 11',
    ck('todo mark', chip('To do','warn')) + ck('sent', chip('Marked done','accent') + '<span class="meta">Photo taken Thu 8:42 pm · <a class="more">View</a></span>') + ck('ok', chip('Checked','good')) + ck('back', chip('Sent back','late')),
    ck('todo mark back', '<button class="ghost xs" data-nudge>Remind</button>') + ck('sent', '<button class="act xs" data-ck="ok">Check off</button> <button class="ghost xs" data-ck="back">Send back</button>')),
 wk('Kitchen cleanup','Dev P.','Thu 11', chip('To do','warn'), '<button class="ghost xs" data-nudge>Remind</button>'),
 wk('2nd floor bathroom','Marcus L.','Wed 10', chip('Marked done','accent') + '<span class="meta">Today 8:10 am</span>', '<button class="act xs" data-okrow="Checked">Check off</button> <button class="ghost xs" data-okrow="Sent back · until tomorrow noon">Send back</button>'),
 wk('Trash and recycling','Owen G.','<span class="latetx">Mon 8 · 6 pm to midnight</span>', chip('Missed','late') + '<span class="meta">$10 on his tally · picked up and done by Noah B. 12:41 am</span>', '<button class="ghost xs" data-okrow="Excused">Excuse</button>'),
 wk('Common room','Jordan K.','Wed 10', chip('Checked','good'), ''),
 wk('3rd floor bathroom','Noah B.','Wed 10', chip('Checked','good'), ''),
 wk('Stairs and halls','Eli T.','Sun 14', chip('To do','warn'), '<button class="ghost xs" data-nudge>Remind</button>'),
]
chore_defs = [('Kitchen cleanup','Every week · Thu by 9 pm','2','Whole house, in turn','After a check','Phone photo','$10 fine','Until Fri noon · earn $5'),('2nd floor bathroom','Every week · Wed','1','2nd floor, in turn','After a check','Phone photo','$10 fine','No'),('3rd floor bathroom','Every week · Wed','1','3rd floor, in turn','After a check','Phone photo','$10 fine','No'),('Trash and recycling <span class="chip idle">Preset</span>','Mon and Thu nights · 6 pm to midnight','1','Whole house, in turn','When marked','None','$10 fine','Until 7 am · earn $5'),('Common room','Every week · Wed','1','Whole house, in turn','After a check','None','$5 fine','Until Thu noon · earn $2'),('Stairs and halls','Every week · Sun','1','Whole house, in turn','When marked','None','Nothing','No')]
rot = [('Kitchen cleanup','Sam R., Dev P.','Jordan K., Ravi S.','Marcus L., Owen G.','Eli T., Noah B.'),('2nd floor bathroom','Marcus L.','Eli T.','Noah B.','Jordan K.'),('3rd floor bathroom','Noah B.','Theo W.','Sam R.','Dev P.'),('Trash and recycling','Owen G.','Sam R.','Theo W.','Ravi S.'),('Common room','Jordan K.','Dev P.','Eli T.','Marcus L.')]
def opt(label, *o): return f'<label class="ff"><span>{label}</span>{sel(*o)}</label>'
chore_form = ('<section class="card choreform" hidden><div class="cardhead"><h4>New chore</h4></div><div class="pad"><div class="formgrid">'
 '<label class="ff wide2"><span>Start from</span><select class="sel" data-preset><option value="">A blank chore</option><option>Trash and recycling: follows your pickup days</option><option>Kitchen cleanup</option><option>Bathroom</option><option>Common room</option><option>Stairs and halls</option><option>Snow and ice</option><option>Yard and sidewalk</option></select></label><p class="meta wide2" data-presetnote hidden>Falls on the night before each pickup: Mon and Thu nights for your Tue and Fri pickups. Change the pickup days under Chore rules for this house.</p>'
 '<label class="ff wide2"><span>Name</span><input class="inp" data-chorename value="Basement sweep"></label>'
 '<label class="ff wide2"><span>What done looks like</span><textarea class="inp" rows="3">Floor swept\nRecycling bins emptied\nLaundry lint traps cleared</textarea></label>' +
 opt('How often','Every week','Twice a week','Every day','Every two weeks','Just once') + opt('Due','Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday') +
 opt('People each turn','1','2','3') + opt('Who does it','Everyone living in the house, in turn','One floor, in turn','The same people every time','I will pick each week') +
 opt('It counts as done','After a house manager checks it','As soon as the brother marks it') + opt('Photo','Not needed','Required: taken live on a phone, time-stamped') +
 opt('When can it be done','Only between two times','Any time before the deadline') + '<label class="ff"><span>Between</span><span class="btnrow"><input class="inp half" value="6:00 pm"><span>and</span><input class="inp half" value="Midnight"></span></label>' +
 opt('If it is missed','A penalty, on his term tally','Nothing') + '<label class="ff"><span>How much</span><input class="inp" value="$10"></label>' +
 opt('Then open it to anyone','Yes','No') + '<label class="ff"><span>Whoever does it earns</span><input class="inp" value="$5"></label>' +
 '<label class="ff"><span>Time to finish once taken</span><input class="inp" value="1 hour"></label><label class="ff"><span>Closes for good at</span><input class="inp" value="7:00 am"></label>' +
 '</div><p class="meta">A required photo can only be taken in the app on a phone at that moment. Brothers cannot upload one or pick an old one. With a time window, Mark done and the camera stay locked until it opens.</p><p class="meta">The reward must be less than the penalty, so someone who misses a chore cannot get back to zero by picking it up; the app will not save it otherwise. A chore that is marked done and waiting for a check is never opened up. After the closing time nobody can do it and it stays missed.</p>'
 '<div class="btnrow"><button class="act" data-addchore>Add chore</button><button class="ghost" data-newchore>Cancel</button></div>'
 '<p class="meta">The app works out whose turn it is each week, so nobody gets the same chore twice before everyone has had it once.</p></div></section>')
chores_mgr = ('<div class="stats">' + stat('9 of 14','turns done this week','Mon 8 to Sun 14 Feb') + stat('1','missed, picked up','Owen G. · done by Noah B.') + stat('94%','done on time this term','3 missed of 52') + stat('36','residents taking turns','2 excused this term') + '</div>' +
 card('This week', tbl(['Chore','Who','Due','Status',''], week_rows) + '<p class="foot meta">Showing 7 of 14 turns. Only house managers see who has and has not done a chore. The app records a miss when a chore&rsquo;s time runs out; you can excuse one. Sending a chore back gives the brother extra time.</p>', '<span class="btnrow">' + sel('This week','Last week','Next week') + sel('Everyone','Waiting for my check','Missed','Up for grabs') + '</span>') +
 chore_form +
 card('Chore rules for this house', '<ul class="list"><li class="swr"><div><b>Penalties and rewards</b><span class="meta">Added up over the term and applied once at the end: fines on the bill, or points on the room lottery total.</span></div>' + sel('Fines and bonuses','Points') + '</li><li class="swr"><div><b>Missed chores open to anyone</b><span class="meta">Including the brother who missed it. Each chore sets its own reward, always smaller than its penalty.</span></div>' + sel('Allowed','Off for this house') + '</li><li class="swr"><div><b>Swapping turns</b><span class="meta">Applies to every chore. Brothers see the matching button on their chore.</span></div><select class="sel" data-swapset><option value="ok">Brothers ask, a house manager OKs it</option><option value="free">Brothers can trade with each other freely</option><option value="none">No swapping</option></select></li><li class="swr"><div><b>Trash pickup days</b><span class="meta">Entered by the house manager from the trash vendor&rsquo;s schedule. The chore falls on the night before each pickup, between the times set on the chore.</span></div><span class="btnrow"><span class="chip accent">Trash · Tue, Fri</span><span class="chip accent">Recycling · Fri</span><button class="ghost xs">Change</button></span></li></ul><p class="foot meta">When two people share a chore, each one marks his own part done. If the trash vendor changes a pickup day, change the day here and the chore moves with it.</p>') +
 card('The chore list', tbl(['Chore','When','People','Who does it','Counts','Photo','If missed','Then open to anyone'], [[f'<b>{a}</b>', b, c, f'<span class="meta">{d}</span>', e, f, g, h] for a,b,c,d,e,f,g,h in chore_defs], 'choredefs'), '<button class="act" data-newchore>New chore</button>') +
 card('Term tally · Spring 2027', tbl(['Member','Done','Missed','Picked up','Running tally'], [[person(n), a, b, c, f'<b>{d}</b>'] for n,a,b,c,d in [('Owen G.',3,2,0,'−$20'),('Dev P.',4,1,1,'−$5'),('Sam R.',4,0,1,'+$5'),('Noah B.',5,0,2,'+$10'),('Jordan K.',5,0,0,'$0')]]) + '<p class="foot meta">Showing 5 of 36. Nothing is charged until the end of term, Fri 21 May. Each brother sees only his own tally.</p>', '<span class="btnrow"><button class="ghost">Excuse a miss</button><button class="ghost">Send to the treasurer</button></span>') +
 card('Who is up next', tbl(['Chore','This week','15 Feb','22 Feb','1 Mar'], [[f'<b>{r[0]}</b>'] + [f'<span class="meta">{x}</span>' for x in r[1:]] for r in rot]) + '<p class="foot meta">Filled in by the app. Use Swap to trade two turns, or Excuse to skip someone for a week.</p>', '<span class="btnrow"><button class="ghost">Swap</button><button class="ghost">Excuse</button></span>'))
chores_pane = ('<div data-subpane="3" hidden class="chorespane"><div class="only-officer">' + chores_mgr + '</div><div class="only-member"><div class="two">' + '<div class="col">' + my_chore + '</div><div class="col rail">' + my_side + '</div></div></div></div>')

house = page('ch:house','House','Epsilon Theta chapter house',
 tools(sub('Problems','Who lives where','Contracts','Chores'), sp(), '<button class="ghost only-officer">Schedule a visit</button><button class="act">Report a problem</button>') +
 '<div class="two"><div class="col"><div data-subpane="0">' +
 '<div class="only-member">' + card('Your reports and the house', tbl(['Problem','Urgency','Status','Reported by',''], prob_rows()[:3])) + '</div>' +
 '<div class="only-officer">' + card('Open problems · 4', tbl(['Problem','Urgency','Status','Reported by',''], prob_rows()), sel('Open','All','Fixed')) + '</div></div>' +
 '<div data-subpane="1" hidden>' + card('Who lives where · Spring 2027', room_grid + '<p class="foot meta">36 of 38 beds filled. Brothers see room names; FCI sees room numbers.</p>') + '</div>' +
 '<div data-subpane="2" hidden>' + card('Housing contracts · Spring 2027', tbl(['Resident','Room','Contract','Signed'], [[person('Jordan K.'),'2A',chip('Signed','good'),'12 Jan'],[person('Ravi S.'),'2A',chip('Needs countersign','warn'),'Today'],[person('Sam R.'),'3B',chip('Not signed','late'),''],[person('Dev P.'),'3B',chip('Not signed','late'),'']]) + '<p class="foot meta">31 of 38 signed. Members see only their own contract.</p>') + '</div>' + chores_pane + '</div>' +
 '<div class="col rail">' + card('Your room', '<div class="pad"><b class="only-member">The Crow\'s Nest · Room 3B</b><b class="only-officer">The Attic · Room 3A</b><p class="meta"><span class="only-member">With Dev P. · contract not signed</span><span class="only-officer">Single · contract signed</span></p></div>') + card('Visits coming up', visits, flush=False) + card('Door codes', codes() + '<p class="foot meta">Active members only. Each look is recorded.</p>') + '</div></div>')

hcrooms = page('hc:rooms','Rooms and contracts','Spring 2027 · you can look, not change',
 '<div class="stats">' + stat('36 / 38','beds filled','2 open in Room 3C') + stat('31 / 38','contracts signed','7 to go') + stat('$3,200','room rate this term','same for every room') + stat('24 Jan','lottery held','rooms confirmed 25 Jan') + '</div>' +
 card('Rooms', tbl(['Room','Known as','Beds','Residents','Contracts signed'], [[f'<b>Room {num}</b>', nick, cap, avs(r) + f' <span class="meta">{", ".join(r)}</span>', pbar(sg, len(r))] for num, nick, cap, r, sg in rooms]) + '<p class="foot meta">Showing 6 of 19 rooms.</p>', '<span class="chip idle">Read-only</span>'))
hcproblems = page('hc:problems','House problems','Epsilon Theta chapter house',
 tools(sel('Open','All','Fixed'), sel('All kinds','Water leak','Electrical','Appliance','Something else'), sp(), '<button class="ghost">Schedule a visit</button>') +
 '<div class="two"><div class="col">' + card('Open problems · 3', tbl(['Problem','Urgency','Status','Reported by',''], prob_rows(True)[:3]) + '<p class="foot meta">You see these because Epsilon Theta shares house problems with the Housing Corporation. Supplies are not shared.</p>') + '</div><div class="col rail">' + card('Visits coming up', visits, flush=False) + card('Door codes', codes().replace(' only-officer','') + '<p class="foot meta">Housing Corporation sees the codes by default.</p>') + '</div></div>')

# Budget
offices = [('Social','Noah B.','3 events','$3,400',chip('Submitted','good')),('Rush','Eli T.','5 events','$2,100',chip('Submitted','good')),('Scholarship','Cal M.','4 events','$480',chip('Submitted','good')),('House manager','Theo W.','Supplies','$1,260',chip('Returned','warn')),('Brotherhood','Marcus L.','2 events','$890',chip('Drafting','idle')),('National fees','Ravi S.','Fixed','$1,540',chip('Set','accent'))]
myev = [('Kitchen and cleaning supplies','Supplies','All term','$620',chip('On the budget','good')),('Tools and small repairs','Supplies','All term','$340',chip('On the budget','good')),('House work day lunch','Food','Sat 6 Mar','$180',chip('Proposed','warn')),('Winterizing','Supplies','Feb','$120',chip('On the budget','good'))]
budget = page('ch:budget','Budget','Spring 2027 operating budget',
 tools(sub('The whole budget','My proposal'), sel('Spring 2027','Fall 2026'), sp(), '<span class="meta only-officer">The treasurer also sees "Request proposals" and "Add to the meeting" here</span>') +
 '<div class="stats">' + stat('$9,670','proposed in total','6 offices') + stat('$254.47','per person','split across 38 active members') + stat('4 of 6','proposals in','due Wed 10 Feb') + stat('Sun 14 Feb','vote at the chapter meeting','majority of members present') + '</div>' +
 '<div data-subpane="0"><div class="two wide">' + card('By office', tbl(['Office','Officer','Built from','Amount','Proposal'], [[f'<b>{a}</b>', person(b), c, f'<b>{d}</b>', e] for a,b,c,d,e in offices]) + '<p class="foot meta">Amounts are in $10 steps. Money for a proposed event is held until the event is approved.</p>') +
 '<div class="col">' + card('Deadlines', '<ul class="ups">' + up('Wed 10','Proposals due','2 still to come: House manager, Brotherhood') + up('Fri 12','Treasurer review','Send back or accept each proposal') + up('Sun 14','Chapter meeting','Vote by members present','vis') + '</ul>', flush=False) + card('Spent so far', '<div class="pad">' + res('Rush', 640, 2100) .replace('<b>640</b>','<b>$640</b>') + res('Social', 0, 3400).replace('<b>0</b>','<b>$0</b>') + res('House manager', 154, 1260).replace('<b>154</b>','<b>$154</b>') + '<p class="meta">From approved reimbursements.</p></div>') + '</div></div></div>' +
 '<div data-subpane="1" hidden>' + card('House manager · your proposal', tbl(['Line','Cost type','When','Amount','Status'], [[f'<b>{a}</b>', b, c, f'<b>{d}</b>', e] for a,b,c,d,e in myev]) + '<p class="foot meta">Returned by the treasurer: "Can the work day lunch come out of Brotherhood?" Change it and submit again by Wed 10 Feb.</p>', '<button class="ghost">Add a line or event</button> <button class="act">Submit again</button>') + '</div>')

# Reimbursements
rb = [('Marcus L.','Rush supplies','Rush','$118.40',chip('Waiting on officer','warn'),'1h ago','Review'),('Eli T.','House cleaning supplies','House manager','$36.02',chip('Waiting on officer','warn'),'Yesterday','Review'),('Sam R.','Pizza for study break','Scholarship','$42.18',chip('Waiting on treasurer','accent'),'Yesterday',''),('Noah B.','Formal deposit','Social','$400.00',chip('Reimbursed','good'),'2 Feb',''),('Dev P.','Light bulbs','House manager','$21.75',chip('Credited to account','good'),'28 Jan','')]
def rb_rows(rows, act=True): return [[person(a), two(b, 'Receipt photo attached'), c, f'<b>{d}</b>', e, f, (f'<button class="act" data-clear>{g}</button>' if (g and act) else '<a class="more">Open</a>')] for a,b,c,d,e,f,g in rows]
reimb = page('ch:reimbursements','Reimbursements','Receipts submitted for reimbursement',
 tools('<span class="only-officer">'+sub('Waiting on me · 2','All','Mine')+'</span>', sel('Spring 2027','Fall 2026'), sel('Any office','Rush','Social','Scholarship','House manager'), sp(), '<button class="act">Submit a receipt</button>') +
 '<div class="only-officer"><div data-subpane="0">' + card('Waiting on you', tbl(['From','What','Office','Amount','Step','When',''], rb_rows(rb[:2])) + '<p class="empty" hidden>Nothing is waiting on you.</p><p class="foot meta">You approve receipts charged to the House manager and Rush budgets and pick the line. The treasurer then reimburses the person or credits his account.</p>') + '</div><div data-subpane="1" hidden>' + card('All receipts · Spring 2027', tbl(['From','What','Office','Amount','Step','When',''], rb_rows(rb, False))) + '</div><div data-subpane="2" hidden>' + card('Your receipts', '<p class="empty">You have not submitted a receipt this term.</p>') + '</div></div>' +
 '<div class="only-member">' + card('Your receipts', tbl(['From','What','Office','Amount','Step','When',''], rb_rows([rb[2]], False)) + '<p class="foot meta">Submitted → officer approves → treasurer reimburses you or credits your account.</p>') + '</div>')

# Settings
def subnav(*names): return '<nav class="subnav" data-subs>' + ''.join(f'<button class="{"on" if i==0 else ""}" data-sub="{i}">{n}</button>' for i, n in enumerate(names)) + '</nav>'
lock = ' <span class="chip idle">Locked by Housing Corporation</span>'
settings = page('ch:settings','Settings','Epsilon Theta · admins only',
 '<div class="setgrid">' + subnav('Modules','Terms and dates','Roles and offices','Budget rules','House','Recruitment') + '<div class="col">' +
 '<div data-subpane="0">' + card('Modules', '<ul class="list">' + sw('Checklist','Requirements each member owes per term') + sw('Members','Roster and profiles') + sw('House','Rooms, contracts, problems, visits, door codes') + sw('Budget and reimbursements','Proposals, the vote, receipts') + sw('Recruitment','Prospects all year, rush tools during the rush period') + sw('Votes','Motions and elections') + sw('Calendar','Events and the phone calendar feed') + sw('Documents','Minutes, bylaws, reports') + sw('Housing lottery','Switched off until January', False) + '</ul><p class="foot meta">A module that is off is hidden from everyone, not shown locked.</p>') + '</div>' +
 '<div data-subpane="1" hidden>' + card('Terms and dates', tbl(['Term','Starts','Ends',''], [['<b>Spring 2027</b>','1 Feb','21 May',chip('Current','good')],['Fall 2026','2 Sep','18 Dec',chip('Closed','idle')]]) + '<ul class="list">' + sw('Time zone: US Eastern','Used for every deadline and reminder', True, True) + '</ul>') + '</div>' +
 '<div data-subpane="2" hidden>' + card('Roles and offices', tbl(['Office','Held by','Can manage'], [['Commander',person('Jordan K.'),'Everything'],['Treasurer',person('Ravi S.'),'Budget, reimbursements, dues'],['House manager',person('Theo W.'),'House, chores, contracts'],['Rush chair',person('Eli T.'),'Recruitment'],['Recorder',person('Cal M.'),'Meetings, documents']]) + f'<p class="foot meta">Standing names (Brother, Candidate, Alumnus){lock}</p>') + '</div>' +
 '<div data-subpane="3" hidden>' + card('Budget rules', '<ul class="list">' + f'<li class="swr"><div><b>The budget is split between</b><span class="meta">Sets the per-person amount</span></div>{sel("All active members, candidates included","House residents only")}</li><li class="swr"><div><b>Who can vote</b><span class="meta">Changes only when the bylaws change</span></div>{sel("Brothers and candidates","Brothers only")}</li><li class="swr"><div><b>Quorum</b><span class="meta">Of active members</span></div>{sel("Two thirds","Half","Three quarters")}</li><li class="swr"><div><b>What passes</b><span class="meta">Of members present</span></div>{sel("A majority","Two thirds")}</li>' + sw('The vote must happen at a chapter meeting','Off allows voting over several days') + sw('Round every line to $10','') + '</ul>') + '</div>' +
 '<div data-subpane="4" hidden>' + card('House', tbl(['Problem type','Quick pick','Photo needed','FCI sees it'], [['Water leak',chip('Yes','good'),chip('Yes','good'),chip('Yes','good')],['Electrical',chip('Yes','good'),chip('Yes','good'),chip('Yes','good')],['Appliance',chip('Yes','good'),chip('No','idle'),chip('Yes','good')],['Supplies',chip('Yes','good'),chip('No','idle'),chip('No','idle')],['Pests',chip('No','idle'),chip('Yes','good'),chip('Yes','good')]]) + '<ul class="list">' + sw('Door codes visible to active members','Brothers and candidates who are current students') + sw('Record who looks at the codes','') + '</ul>') + '</div>' +
 '<div data-subpane="5" hidden>' + card('Recruitment', '<ul class="list">' + f'<li class="swr"><div><b>Rush period</b><span class="meta">Rush tools and the Rush marker appear between these dates. Prospects can be added all year.</span></div><span class="dates"><input class="sel" type="date" value="2027-02-06"> to <input class="sel" type="date" value="2027-02-14"></span></li><li class="swr"><div><b>Unanswered bids are canceled on</b><span class="meta">School rule</span></div><input class="sel" type="date" value="2027-02-21"></li>' + sw('Bid votes are secret','Individual votes are never shown') + '</ul>') + '</div>' +
 '</div></div>')

# Housing Corp pages
hcmembers = page('hc:hcmembers','Our members','Housing Corporation · 7 board members',
 tools(find('Find a member'), sp(), '<button class="act">Invite a board member</button>') +
 card('Board', tbl(['Name','Role','Since',''], [[person('Pat H.'),'President','2019','<a class="more">Open</a>'],[person('Alex D.'),'Treasurer','2021','<a class="more">Open</a>'],[person('Ben A.'),'Secretary','2022','<a class="more">Open</a>'],[person('Max F.'),'Member at large','2024','<a class="more">Open</a>']]) + '<p class="foot meta">Showing 4 of 7.</p>'))
partners = page('hc:partners','Who we work with','What each group can see and do',
 '<div class="two wide"><div class="col">' +
 card('Epsilon Theta · the chapter we oversee', '<ul class="list">' + sw('See the roster and current officers','') + sw('See rooms and housing contracts','') + sw('See house problems','Without waiting to be asked. Supplies are left out') + sw('See door codes','On by default for the Housing Corporation') + sw('See each member\'s checklist progress','Off: you see totals only', False) + sw('Lock the chapter\'s voting and naming settings','The chapter cannot change them') + '</ul><p class="foot meta">Only Housing Corporation admins can change these.</p>', chip('Oversees','accent')) +
 '</div><div class="col">' +
 card('FCI · facilities contractor', '<ul class="list">' + sw('See and respond to house problems','Water leak, electrical, appliance, pests. Not supplies') + sw('Schedule vendor visits','The house is told who is coming and when') + sw('Vendor door code','Weekdays 7 am to 6 pm') + sw('Front and back door codes','Granted to one person at FCI: Dana (site lead)', False) + '</ul><p class="foot meta">The Housing Corporation holds the FCI contract. FCI sees room numbers, not room nicknames.</p>', chip('Contract','warn')) +
 card('Sigma Nu national', '<div class="pad meta">No sharing set up yet.</div>', chip('Parent','idle')) + '</div></div>')
hcsettings = page('hc:settings','Settings','Housing Corporation · admins only',
 card('Modules', '<ul class="list">' + sw('Members','Board roster') + sw('Documents','Minutes, leases, reports') + sw('Votes','Board motions') + sw('Budget and reimbursements','Housing Corporation budget', False) + '</ul><p class="foot meta">The same switches every group has. A module that is off is hidden.</p>'))

# Member profile (Sam Rivera). Member view = his own profile; officer view = an officer looking at him.
def fld(label, value, kind=''):
    # kind: 'edit' member edits directly; 'req' member asks, officer edits; 'off' officer-set; '' plain
    btn = ''
    if kind == 'edit': btn = '<button class="ghost xs" data-edit>Edit</button>'
    elif kind == 'req': btn = '<button class="ghost xs only-member" data-req>Request a change</button><button class="ghost xs only-officer" data-edit>Edit</button>'
    elif kind == 'off': btn = '<span class="meta only-member">Set by an officer</span><button class="ghost xs only-officer" data-edit>Edit</button>'
    return f'<li class="fl"><span class="lbl">{label}</span><span class="val">{value}</span><span class="fa">{btn}</span></li>'
def tp(n, nick, note='', me=False): return f'<span class="tp{" me" if me else ""}">{av(n, True)}<b>{nick}</b>{f"<span class=meta>{note}</span>" if note else ""}<span class="tip">{n}</span></span>'
minitree = '<div class="ftree"><ul><li>' + tp('Jordan K.','Atlas','Grand-big') + '<ul><li>' + tp('Eli T.','Radar','Big brother') + '<ul><li>' + tp('Sam R.','Moose','', True) + '<ul><li>' + tp('Gus V.','Gator','Little') + '</li><li>' + tp('Ned W.','Nomad','Little') + '</li></ul></li></ul></li></ul></li></ul></div>'
prof_head = ('<section class="card phead"><span class="av xxl" style="--h:210">SR</span>'
  '<div class="body"><h3>Sam Rivera <span class="nick">&ldquo;Moose&rdquo;</span></h3>'
  '<p class="meta">Epsilon Theta · Class of 2029 · Course 6</p>'
  '<p class="chips">' + chip('Brother') + chip('Active','good') + chip('Social chair','accent') + chip('Room 3B · The Crow&rsquo;s Nest') + '</p></div>'
  '<div class="btnrow"><button class="ghost only-member">Change photo</button><button class="act only-officer">Edit role and standing</button></div></section>')
profile = page('ch:profile','Member profile','Members › Sam Rivera',
 '<a class="more" data-nav="members">‹ Back to Members</a>' + prof_head +
 '<div class="only-officer">' + card('Change requested', '<ul class="list"><li class="it"><div class="body"><b>Major: Course 6 → Course 6-9</b><span class="meta">Sam says: switched this term · asked 2 days ago</span></div><button class="act" data-clear2>Approve</button><button class="ghost" data-clear2>Decline</button></li></ul>') + '</div>' +
 '<div class="two wide"><div class="col">' +
 card('Contact', '<ul class="fls">' + fld('Phone','617-555-0108','edit') + fld('School email','sam@school.example','req') + fld('Personal email','sam.r@example.com','edit') + fld('Home','Austin, TX','edit') + '</ul><p class="foot meta only-member">Active members and officers can see your phone and emails. Your street address is seen only by you and officers.</p>') +
 card('Chapter record', '<ul class="fls">' + fld('Full name','Samuel J. Rivera','off') + fld('Preferred name','Sam','edit') + fld('Nickname','Moose','off') + fld('Class of','2029','req') + fld('Major','Course 6','req') + fld('Badge number','1482','off') + fld('Bid date','9 Feb 2026','off') + fld('Initiation date','14 Apr 2026','off') + '</ul><p class="foot meta">A nickname and a big brother are given when a candidate becomes a brother.</p>') +
 card('About', '<ul class="fls">' + fld('Bio','Course 6 sophomore. Runs the chapter robotics night.','edit') + '</ul>') +
 card('Timeline', '<ul class="ups pad0">' + up('Sep 2026','Became Social chair','Elected for the 2026-27 year') + up('Apr 2026','Initiated as a brother','Nickname Moose · big brother Radar') + up('Feb 2026','Accepted a bid','Spring 2026 rush') + '</ul>', flush=False) +
 '</div><div class="col">' +
 card('This term', '<div class="pad"><div class="row"><b>5 of 8 done</b><span class="meta">Spring 2027 checklist</span></div><div class="bar"><span style="width:62%"></span></div><ul class="ups pad0">' + up('Overdue','Housing contract','Room 3B · was due Mon 1 Feb','vis') + up('Thu 11','Kitchen cleanup','Chore') + up('Mon 15','Spring dues','$200 of $450 paid') + '</ul><div class="btnrow only-officer"><button class="ghost" data-nudge>Send a reminder</button></div></div>', '<a class="more" data-nav="checklist">Open checklist</a>') +
 card('Family', minitree + '<p class="foot meta"><a class="more" data-fam>See the whole line</a><span class="only-officer"> · <a class="more">Change big brother</a></span></p>') +
 card('Membership', '<ul class="fls">' + fld('Role','Brother','off') + fld('Standing','Active','off') + fld('Member since','Spring 2026') + fld('Offices','Social chair','off') + fld('Committees','Rush committee, Class of 2029') + '</ul>') +
 card('House', '<ul class="fls">' + fld('Room','The Crow&rsquo;s Nest · Room 3B · with Dev P.') + fld('Contract','<span class="chip late">Not signed</span>') + fld('Lottery points','41 · 12th of 36') + '</ul>') +
 '<div class="only-officer">' + card('Officers only', '<ul class="fls">' + fld('Street address','214 Elm St, Austin, TX') + fld('Emergency contact','Maria Rivera · mother · 512-555-0147') + fld('Date of birth','3 Mar 2007') + fld('Account','Signed in yesterday') + '</ul>') + '</div>' +
 '</div></div>')

# Two more profile views: a brother looking at another brother, and the Housing Corporation looking at a member.
peer_tree = '<div class="ftree"><ul><li>' + tp('Alex D.','Sparky','Grand-big') + '<ul><li>' + tp('Jordan K.','Atlas','Big brother') + '<ul><li>' + tp('Eli T.','Radar','', True) + '<ul><li>' + tp('Sam R.','Moose','Little') + '</li><li>' + tp('Noah B.','Echo','Little') + '</li></ul></li></ul></li></ul></li></ul></div>'
peer = page('ch:peer','Member profile','Members › Eli Torres',
 '<a class="more" data-nav="members">‹ Back to Members</a>' +
 ('<section class="card phead"><span class="av xxl" style="--h:45">ET</span><div class="body"><h3>Eli Torres <span class="nick">&ldquo;Radar&rdquo;</span></h3>'
  '<p class="meta">Epsilon Theta · Class of 2028 · Course 2</p><p class="chips">' + chip('Brother') + chip('Active','good') + chip('Rush chair','accent') + chip('Room 2C · Sunroom') + '</p></div></section>') +
 '<div class="two wide"><div class="col">' +
 card('Contact', '<ul class="fls">' + fld('Phone','617-555-0133 <button class="ghost xs" data-copy>Copy</button>') + fld('School email','eli@school.example') + fld('Personal email','eli.t@example.com') + fld('Home','Denver, CO') + '</ul><p class="foot meta">You see this because you are both active members. For an alumnus, phone, email and address are hidden.</p>') +
 card('About', '<ul class="fls">' + fld('Nickname','Radar') + fld('Class of','2028') + fld('Major','Course 2') + fld('Bio','Mechanical engineering junior. Plays intramural soccer.') + '</ul>') +
 card('Timeline', '<ul class="ups pad0">' + up('Sep 2026','Became Rush chair','Elected for the 2026-27 year') + up('Apr 2025','Initiated as a brother','Nickname Radar · big brother Atlas') + '</ul>', flush=False) +
 '</div><div class="col">' +
 card('Family', peer_tree + '<p class="foot meta"><a class="more" data-fam>See the whole line</a></p>') +
 card('Membership', '<ul class="fls">' + fld('Role','Brother') + fld('Standing','Active') + fld('Member since','Spring 2025') + fld('Offices','Rush chair') + fld('Committees','Rush committee, Class of 2028') + '</ul>') +
 card('House', '<ul class="fls">' + fld('Room','Sunroom · Room 2C · with Noah B.') + '</ul>') +
 card('What you do not see', '<div class="pad meta">His checklist, contract, lottery points, badge number, street address, emergency contact and date of birth. Those are for him and the officers.</div>') +
 '</div></div>')

hcprofile = page('hc:profile','Member profile','Roster › Sam Rivera · you can look, not change',
 '<a class="more" data-nav="roster">‹ Back to the roster</a>' +
 ('<section class="card phead"><span class="av xxl" style="--h:210">SR</span><div class="body"><h3>Sam Rivera <span class="nick">&ldquo;Moose&rdquo;</span></h3>'
  '<p class="meta">Epsilon Theta · Class of 2029 · Course 6</p><p class="chips">' + chip('Brother') + chip('Active','good') + chip('Social chair','accent') + chip('Room 3B') + '</p></div><span class="chip idle">Read-only</span></section>') +
 '<div class="two wide"><div class="col">' +
 card('Contact', '<ul class="fls">' + fld('Phone','617-555-0108 <button class="ghost xs" data-copy>Copy</button>') + fld('School email','sam@school.example') + fld('Personal email','sam.r@example.com') + fld('Home','Austin, TX') + '</ul>') +
 card('Chapter record', '<ul class="fls">' + fld('Full name','Samuel J. Rivera') + fld('Nickname','Moose') + fld('Class of','2029') + fld('Major','Course 6') + fld('Badge number','1482') + fld('Bid date','9 Feb 2026') + fld('Initiation date','14 Apr 2026') + '</ul>') +
 card('Timeline', '<ul class="ups pad0">' + up('Sep 2026','Became Social chair','Elected for the 2026-27 year') + up('Apr 2026','Initiated as a brother','Nickname Moose · big brother Radar') + up('Feb 2026','Accepted a bid','Spring 2026 rush') + '</ul>', flush=False) +
 '</div><div class="col">' +
 card('House', '<ul class="fls">' + fld('Room','Room 3B · The Crow&rsquo;s Nest · with Dev P.') + fld('Contract','<span class="chip late">Not signed</span> <span class="meta">was due Mon 1 Feb</span>') + fld('Room invoice','Not sent yet') + '</ul>') +
 card('This term', '<div class="pad meta">Each member&rsquo;s checklist is not shared with the Housing Corporation. You see chapter totals on Home. A Housing Corporation admin can change this under Who we work with.</div>', '<a class="more" data-nav="partners">Who we work with</a>') +
 card('Family', minitree.replace("tp('Gus V.'","tp('Gus V.'") + '<p class="foot meta">Big brother Radar (Eli Torres)</p>') +
 card('Membership', '<ul class="fls">' + fld('Role','Brother') + fld('Standing','Active') + fld('Member since','Spring 2026') + fld('Offices','Social chair') + '</ul>') +
 card('Kept to chapter officers', '<div class="pad meta">Street address, emergency contact and date of birth.</div>') +
 '</div></div>')

PAGES = profile + peer + hcprofile + checklist + recruitment + members + calendar + votes + documents + house + budget + reimb + settings + roster + hcrooms + hcproblems + hcdocs + hcmembers + partners + hcsettings
PAGECSS = '''
.page > .pane { gap: 16px; }
.chip { display: inline-block; font: 500 12px var(--mono); padding: 2px 8px; border-radius: 999px; white-space: nowrap; }
.chip.good { background: var(--good-soft); color: var(--good); } .chip.warn { background: var(--warn-soft); color: var(--warn); } .chip.idle { background: var(--idle-soft); color: var(--idle); } .chip.accent { background: var(--accent-soft); color: var(--accent); }
.card.flush { overflow-x: auto; } .card:not(.flush) > .cardhead { padding: 0; } .detail .row { justify-content: flex-start; }
.page .tbl th, .page .tbl td { padding-left: 12px; padding-right: 12px; } .page .tbl th:first-child, .page .tbl td:first-child { padding-left: 16px; } .tbl td .chip + .meta { margin-top: 3px; }
.toolbar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; } .grow { flex: 1; }
.sel { font: 500 13.5px var(--body); color: var(--ink); background: var(--surface); border: 1px solid var(--line); border-radius: 9px; padding: 7px 10px; }
.search.sm { width: 200px; background: var(--surface); padding: 5px 12px; }
.chip.late { background: var(--late-soft); color: var(--late); } .latetx { color: var(--late); font-weight: 500; }
.pn { display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; } .pn b { font-weight: 500; font-size: 14px; display: block; } .pn .meta { display: block; font-size: 12px; }
.mini { display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; } .mini .bar { width: 70px; margin: 0; }
.tbl td { white-space: normal; } .tbl.matrix td:not(:first-child):not(:last-child), .tbl.matrix th:not(:first-child) { text-align: center; }
.tbl.pick tbody tr:first-child { background: var(--accent-soft); }
.dotg, .dotn, .dotl, .dotx { display: inline-block; width: 12px; height: 12px; border-radius: 50%; } .dotg { background: var(--good); } .dotn { border: 2px solid var(--line); } .dotl { background: var(--late); } .dotx { width: 10px; height: 2px; border-radius: 0; background: var(--line); }
.detail { gap: 14px; } .ghost.xs { padding: 2px 9px; font-size: 12px; margin-left: 6px; } .av.xl { width: 56px; height: 56px; font-size: 18px; } .btnrow { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
.kv { display: grid; grid-template-columns: 120px 1fr; gap: 8px 12px; margin: 0; font-size: 14px; } .kv dt { color: var(--muted); } .kv.wide { grid-template-columns: 150px 1fr; font-size: 13.5px; } .kv dd { margin: 0; }
.pad { padding: 4px 16px 16px; display: flex; flex-direction: column; gap: 10px; font-size: 14.5px; } .pad hr { border: 0; border-top: 1px solid var(--line); width: 100%; margin: 4px 0; }
.calgrid { display: grid; grid-template-columns: repeat(7, 1fr); } .calgrid > b { font: 500 11px var(--mono); text-transform: uppercase; color: var(--muted); padding: 8px 10px; border-bottom: 1px solid var(--line); }
.cd { min-height: 104px; padding: 6px; border-right: 1px solid var(--line); border-bottom: 1px solid var(--line); display: flex; flex-direction: column; gap: 3px; } .cd:nth-child(7n) { border-right: 0; }
.cd u { text-decoration: none; font: 500 12px var(--mono); color: var(--muted); align-self: flex-start; padding: 1px 6px; border-radius: 9px; } .cd.tdy u { background: var(--ink); color: var(--bg); }
.ev { display: inline-block; font-size: 11.5px; font-weight: 500; line-height: 1.3; padding: 2px 6px; border-radius: 5px; background: var(--idle-soft); color: var(--ink); }
.ev.vis { background: var(--warn-soft); color: var(--warn); } .ev.rushev { background: var(--accent-soft); color: var(--accent); } .ev.svc { background: var(--good-soft); color: var(--good); } .ev.vote { background: var(--ink); color: var(--bg); } .ev.prop { background: none; border: 1px dashed var(--muted); color: var(--muted); }
.up .day { flex-basis: 58px; }
.res { display: grid; grid-template-columns: 120px 1fr 44px; gap: 10px; align-items: center; font-size: 14px; } .res .bar { margin: 0; } .res b { text-align: right; } .res:not(.lead) .bar span { background: var(--muted); }
.codes .code { font: 500 15px var(--mono); letter-spacing: .1em; } .list.codes { border: 0; border-top: 1px solid var(--line); border-radius: 0; }
.rooms { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; padding: 4px 16px 16px; } .rm { border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; } .rm b { display: block; font-size: 14.5px; }
.card.flush > .list { border: 0; border-top: 1px solid var(--line); border-radius: 0; background: none; } .card.flush > .ups, .card.flush > .feed { padding: 0 16px 8px; }
.swr { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 16px; border-bottom: 1px solid var(--line); } .swr:last-child { border-bottom: 0; } .swr b { display: block; font-weight: 600; font-size: 14.5px; }
.sw { flex: 0 0 42px; height: 24px; border-radius: 12px; border: 0; background: var(--line); position: relative; cursor: pointer; } .sw span { position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: var(--surface); transition: left .15s; }
.sw.on { background: var(--good); } .sw.on span { left: 21px; } .sw:disabled { opacity: .5; cursor: not-allowed; }
.setgrid { display: grid; grid-template-columns: 200px 1fr; gap: 24px; align-items: start; } .subnav { display: flex; flex-direction: column; gap: 2px; }
.subnav button { text-align: left; border: 0; background: none; padding: 8px 12px; border-radius: 9px; font: 500 14.5px var(--body); color: var(--ink); cursor: pointer; } .subnav button.on { background: var(--surface); font-weight: 600; box-shadow: inset 0 0 0 1px var(--line); }
/* Family lines: a top-down tree. Each <li> is a person; littles sit in a nested
   <ul> below him and the pseudo-elements draw the branches. */
.ftree {
  --ftree-gap: 18px;
  --ftree-line: var(--line);
}
.ftree ul {
  display: flex;
  justify-content: center;
  margin: 0;
  padding: var(--ftree-gap) 0 0;
  position: relative;
  list-style: none;
}
.ftree > ul {
  padding-top: 0;
  width: max-content;
  min-width: 100%;
}
.ftree li {
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
  padding: var(--ftree-gap) 4px 0;
}
.ftree > ul > li {
  padding-top: 0;
}
/* the horizontal bar across siblings and the drop to each one */
.ftree li::before,
.ftree li::after {
  content: "";
  position: absolute;
  top: 0;
  right: 50%;
  width: 50%;
  height: var(--ftree-gap);
  border-top: 1.5px solid var(--ftree-line);
}
.ftree li::after {
  right: auto;
  left: 50%;
  border-left: 1.5px solid var(--ftree-line);
}
.ftree li:first-child::before,
.ftree li:last-child::after {
  border-top-color: transparent;
}
.ftree li:last-child::before {
  border-right: 1.5px solid var(--ftree-line);
}
.ftree li:last-child::after {
  border-left-color: transparent;
}
/* one little: no bar to draw, so the stem above runs straight down to him */
.ftree li:only-child::before,
.ftree li:only-child::after {
  display: none;
}
.ftree > ul > li::before,
.ftree > ul > li::after {
  display: none;
}
/* the stem from a big brother down to the bar */
.ftree ul ul::before {
  content: "";
  position: absolute;
  top: 0;
  left: 50%;
  height: var(--ftree-gap);
  border-left: 1.5px solid var(--ftree-line);
}
.ftree ul ul:has(> li:only-child)::before {
  height: calc(var(--ftree-gap) * 2);
}

.fline { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; } .fline + .fline { margin-top: 12px; } .fline + div { margin-top: 12px; }
.fline summary { display: flex; align-items: center; gap: 10px; padding: 12px 16px; cursor: pointer; list-style: none; } .fline summary::-webkit-details-marker { display: none; } .fline summary .meta { margin-left: auto; }
.car { color: var(--muted); transition: transform .15s; display: inline-block; } .fline[open] .car { transform: rotate(90deg); }
.fline .ftree { overflow-x: auto; border-top: 1px solid var(--line); padding: 20px 16px; }
.tp { position: relative; display: flex; flex-direction: column; align-items: center; gap: 3px; width: 84px; padding: 6px 2px; border-radius: 12px; text-align: center; cursor: default; } .tp:hover { background: var(--bg); } .tp b { font-size: 13.5px; font-weight: 600; } .tp .meta { font-size: 11px; line-height: 1.2; }
.tip { display: none; position: absolute; left: 50%; top: 100%; transform: translateX(-50%); z-index: 4; white-space: nowrap; background: var(--ink); color: var(--bg); font-size: 12px; padding: 3px 9px; border-radius: 6px; } .tp:hover .tip, .tp:focus .tip { display: block; }
.phead { flex-direction: row; align-items: center; gap: 18px; padding: 20px; } .phead .body { flex: 1; } .phead h3 { font-size: 24px; } .nick { font-weight: 500; color: var(--muted); font-size: 18px; } .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; } .av.xxl { width: 84px; height: 84px; font-size: 28px; }
.fls { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); } .fl { display: grid; grid-template-columns: 140px 1fr auto; gap: 12px; align-items: center; padding: 9px 16px; border-bottom: 1px solid var(--line); font-size: 14.5px; } .fl:last-child { border-bottom: 0; }
.fl .lbl { color: var(--muted); font-size: 13.5px; } .fl .val { min-width: 0; } .fl input { font: inherit; color: inherit; width: 100%; padding: 4px 8px; border: 1.5px solid var(--accent); border-radius: 7px; background: var(--surface); } .fl .ghost.xs { margin: 0; }
.pad0 { padding: 0 !important; } .tp.me { background: var(--accent-soft); } .card .ftree { overflow-x: auto; padding: 4px 16px 16px; }
.dates { display: inline-flex; align-items: center; gap: 8px; font-size: 13.5px; color: var(--muted); }
.act:disabled { background: var(--idle-soft); color: var(--muted); cursor: default; }
body:not(.p-home) .homeonly { display: none !important; }
div.only-member, div.only-officer { display: block; }
@media (prefers-reduced-motion: reduce) { .sw span { transition: none; } }
'''

css = '''
* { box-sizing: border-box; } html, body { margin: 0; }
body { background: var(--bg); color: var(--ink); font-family: var(--body); font-size: 16px; line-height: 1.5; }
main { max-width: 1320px; margin: 0 auto; padding: 36px 20px 72px; display: flex; flex-direction: column; gap: 28px; }
h1, h2, h3, h4 { font-family: var(--display); margin: 0; line-height: 1.15; text-wrap: balance; }
h1 { font-size: clamp(28px, 4vw, 40px); font-weight: 800; } p { margin: 0; }
.eyebrow { font: 12px var(--mono); letter-spacing: .06em; text-transform: uppercase; color: var(--muted); margin-bottom: 8px; }
.lede { max-width: 68ch; font-size: 17px; margin-top: 12px; }
.meta { color: var(--muted); font-size: 13px; }
.ctl { display: flex; flex-wrap: wrap; gap: 18px; align-items: center; }
.ctl label { font: 12px var(--mono); text-transform: uppercase; letter-spacing: .05em; color: var(--muted); display: flex; align-items: center; gap: 8px; }
.seg { display: inline-grid; grid-auto-flow: column; grid-auto-columns: 1fr; background: var(--idle-soft); border-radius: 10px; padding: 3px; }
.seg button { border: 0; background: none; padding: 6px 14px; border-radius: 8px; font: 600 13.5px var(--body); color: var(--muted); cursor: pointer; white-space: nowrap; }
.seg button.on { background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgb(0 0 0 / .12); }
.seg i { font-style: normal; background: var(--accent); color: var(--surface); border-radius: 9px; font-size: 11px; padding: 0 6px; margin-left: 2px; }
.scroll { overflow-x: auto; padding-bottom: 6px; }
.win { min-width: 1080px; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: var(--bg); box-shadow: 0 18px 40px rgb(0 0 0 / .10); }
.chrome { display: flex; align-items: center; gap: 6px; padding: 9px 14px; background: var(--idle-soft); border-bottom: 1px solid var(--line); }
.chrome u { width: 11px; height: 11px; border-radius: 50%; background: var(--line); }
.chrome span { white-space: nowrap; overflow: hidden; margin-left: 14px; font: 12px var(--mono); color: var(--muted); background: var(--surface); border-radius: 6px; padding: 3px 12px; flex: 0 1 420px; }
.app { display: grid; grid-template-columns: 232px 1fr; min-height: 780px; }
body.mini .app { grid-template-columns: 64px 1fr; }
.side { background: var(--surface); border-right: 1px solid var(--line); padding: 12px 10px; display: flex; flex-direction: column; gap: 6px; position: relative; }
.org { display: flex; align-items: center; gap: 10px; width: 100%; border: 1px solid transparent; background: none; padding: 8px; border-radius: 10px; cursor: pointer; text-align: left; color: inherit; font: inherit; }
.org:hover { background: var(--bg); border-color: var(--line); }
.crest { flex: 0 0 34px; height: 34px; border-radius: 9px; background: var(--ink); color: var(--bg); display: grid; place-items: center; font: 700 13px var(--display); }
.crest.alt { background: var(--accent); color: var(--surface); }
.orgname { flex: 1; min-width: 0; line-height: 1.25; } .orgname b { display: block; font-weight: 600; font-size: 14.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.orgname em { font-style: normal; color: var(--muted); font-size: 12px; display: block; }
.chev { color: var(--muted); }
.orgmenu { position: absolute; z-index: 5; top: 62px; left: 10px; width: 250px; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 8px; box-shadow: 0 12px 28px rgb(0 0 0 / .16); }
.orgmenu p { font: 11px var(--mono); text-transform: uppercase; letter-spacing: .05em; color: var(--muted); padding: 4px 8px; }
.orgmenu button { display: flex; gap: 10px; align-items: center; width: 100%; border: 0; background: none; padding: 8px; border-radius: 8px; cursor: pointer; text-align: left; color: inherit; font: inherit; }
.orgmenu button:hover { background: var(--bg); } .orgmenu b { display: block; font-size: 14px; } .orgmenu em { font-style: normal; font-size: 12px; color: var(--muted); }
.side nav { display: flex; flex-direction: column; gap: 2px; margin-top: 6px; }
.side h5 { font: 500 11px var(--mono); text-transform: uppercase; letter-spacing: .06em; color: var(--muted); margin: 14px 10px 4px; }
.ni { display: flex; align-items: center; gap: 11px; padding: 8px 10px; border-radius: 9px; font-weight: 500; font-size: 14.5px; color: var(--ink); cursor: pointer; text-decoration: none; }
.ni svg, .top svg, .search svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: 0 0 auto; }
.ni svg { color: var(--muted); } .ni span { flex: 1; }
.ni:hover { background: var(--bg); }
.ni.on { background: var(--accent-soft); color: var(--accent); font-weight: 600; } .ni.on svg { color: var(--accent); }
.ni i { font-style: normal; font: 500 11px var(--mono); background: var(--idle-soft); color: var(--muted); border-radius: 9px; padding: 1px 7px; }
.ni i:empty, .ni i:has(> b[hidden]) { display: none; } .ni i b { font-weight: 500; }
.ni i.hot { background: var(--accent); color: var(--surface); white-space: nowrap; }
.newwrap { position: relative; } .newmenu { position: absolute; z-index: 5; right: 0; top: 42px; width: 250px; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 6px; box-shadow: 0 12px 28px rgb(0 0 0 / .16); }
.newmenu button { display: block; width: 100%; border: 0; background: none; padding: 8px 10px; border-radius: 8px; cursor: pointer; text-align: left; color: inherit; font: inherit; } .newmenu button:hover { background: var(--bg); }
.newmenu b { display: block; font-size: 14px; font-weight: 600; } .newmenu em { font-style: normal; font-size: 12.5px; color: var(--muted); }
.me { margin-top: auto; display: flex; gap: 10px; align-items: center; padding: 10px 8px 4px; border-top: 1px solid var(--line); }
body.mini .side .orgname, body.mini .side .chev, body.mini .ni span, body.mini .ni i, body.mini .side h5 { display: none; }
body.mini .side h5 { display: block; height: 1px; background: var(--line); margin: 8px 10px; font-size: 0; }
body.mini .ni, body.mini .org, body.mini .me { justify-content: center; padding-left: 0; padding-right: 0; }
.av { display: inline-grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; font: 600 10px var(--body); color: #fff; background: hsl(var(--h) 45% 42%); flex: 0 0 auto; vertical-align: middle; }
.av.lg { width: 34px; height: 34px; font-size: 12px; }
.avs { display: inline-flex; padding-left: 6px; } .avs .av { margin-left: -6px; border: 2px solid var(--surface); }
.mainc { min-width: 0; display: flex; flex-direction: column; }
.top { display: flex; align-items: center; gap: 12px; padding: 16px 28px; border-bottom: 1px solid var(--line); background: var(--surface); }
.hello { margin-right: auto; } .hello h2 { font-size: 22px; font-weight: 700; }
.search { display: flex; align-items: center; gap: 8px; border: 1px solid var(--line); border-radius: 999px; padding: 6px 14px; color: var(--muted); background: var(--bg); width: 240px; }
.search input { border: 0; background: none; outline: 0; font: 14px var(--body); color: var(--ink); width: 100%; }
.act { border: 0; background: var(--accent); color: var(--surface); font: 600 13px var(--body); padding: 8px 14px; border-radius: 999px; white-space: nowrap; cursor: pointer; }
.ghost { border: 1px solid var(--line); background: var(--surface); color: var(--ink); font: 600 13px var(--body); padding: 7px 13px; border-radius: 999px; white-space: nowrap; cursor: pointer; }
.ghost.sent { color: var(--good); border-color: var(--good); }
.bell { position: relative; border: 1px solid var(--line); background: var(--surface); color: var(--ink); width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; }
.bell i { position: absolute; top: -4px; right: -4px; font: 600 10px var(--body); font-style: normal; background: var(--late); color: #fff; border-radius: 9px; padding: 1px 5px; }
.pane { padding: 24px 28px 32px; display: flex; flex-direction: column; gap: 18px; }
.two { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 24px; align-items: start; }
.two.wide { grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); }
.col { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.col > h4, .card > h4, .cardhead h4 { font-size: 15px; font-weight: 700; } .col > h4 { margin-top: 8px; } h4.late { color: var(--late); }
.prog, .banner, .list, .card, .st { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; }
.prog { padding: 14px 16px; } .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.bar { height: 6px; background: var(--idle-soft); border-radius: 3px; margin-top: 10px; overflow: hidden; } .bar span { display: block; height: 100%; background: var(--good); border-radius: 3px; }
.banner { display: block; padding: 12px 16px; background: var(--accent-soft); border-color: var(--accent); cursor: pointer; }
.banner b { display: block; color: var(--accent); } .banner span { font-size: 13px; color: var(--muted); }
.list { list-style: none; margin: 0; padding: 0; }
.it { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-bottom: 1px solid var(--line); }
.list > :last-child .it, .list > .it:last-child { border-bottom: 0; }
.it .body { flex: 1; min-width: 0; } .it b, .tbl b, .bh b, .up b { display: block; font-weight: 600; font-size: 14.5px; }
.tick { flex: 0 0 20px; height: 20px; border: 2px solid var(--line); border-radius: 50%; }
.it.late .tick { border-color: var(--late); } .it.late .act { background: var(--late); }
.it.done .tick { background: var(--good); border-color: var(--good); } .it.done b { text-decoration: line-through; color: var(--muted); }
.it.done .act { background: var(--good-soft); color: var(--good); }
.who { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
.card { padding: 16px; display: flex; flex-direction: column; gap: 10px; } .card.flush { padding: 0; gap: 0; }
.cardhead { display: flex; align-items: baseline; justify-content: space-between; padding: 14px 16px 10px; }
.feed, .ups, .bhs { list-style: none; margin: 0; padding: 0; }
.feed li { display: flex; gap: 10px; align-items: flex-start; padding: 8px 0; border-bottom: 1px solid var(--line); font-size: 14px; }
.feed li:last-child, .feed > span:last-child li:last-child, .ups li:last-child, .bhs li:last-child { border-bottom: 0; }
.feed .meta { display: block; } .feed b { font-weight: 600; } .feed div { flex: 1; } .offs li { align-items: center; }
.up { display: flex; gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--line); }
.up .day { flex: 0 0 52px; font: 500 12px var(--mono); color: var(--muted); padding-top: 2px; }
.up.vis .day { color: var(--warn); } .up .meta { display: block; }
.more { font-size: 13px; font-weight: 600; color: var(--accent); cursor: pointer; }
.ck { display: none; } body.ck-todo .ck-todo, body.ck-mark .ck-mark, body.ck-sent .ck-sent, body.ck-ok .ck-ok, body.ck-back .ck-back { display: revert; }
[data-page="ch:house"] .two:has(> .col > .chorespane:not([hidden])) { grid-template-columns: minmax(0, 1fr); } [data-page="ch:house"] .two:has(> .col > .chorespane:not([hidden])) > .rail { display: none; }
.chorespane > div.only-officer, .chorespane > div.only-member { display: flex; flex-direction: column; gap: 18px; } .chorespane .col { display: flex; flex-direction: column; gap: 18px; }
.big { font-size: 19px; } .ticks { margin: 6px 0 0; padding-left: 20px; color: var(--ink); line-height: 1.7; } .btnrow { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.markbox { display: flex; flex-direction: column; gap: 10px; padding: 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--bg); } .markbox.good { border-color: var(--good); } .markbox.late { border-color: var(--late); }
.inp { font: inherit; color: inherit; width: 100%; padding: 8px 10px; border: 1px solid var(--line); border-radius: 9px; background: var(--surface); resize: vertical; }
.choreform .pad { max-width: 760px; padding-top: 12px; } .formgrid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; } .ff { display: flex; flex-direction: column; gap: 5px; font-size: 13.5px; color: var(--muted); } .ff[hidden] { display: none; } .ff.wide2, .formgrid .wide2 { grid-column: span 2; margin: 0; } .ff .sel { width: 100%; }
.phonerow { display: flex; gap: 20px; align-items: flex-start; flex-wrap: wrap; } .phonerow .col { flex: 1; min-width: 220px; display: flex; flex-direction: column; gap: 10px; } .steps { margin: 0; padding-left: 20px; line-height: 1.7; }
.miniphone { width: 190px; padding: 12px; border: 2px solid var(--ink); border-radius: 26px; background: var(--surface); display: flex; flex-direction: column; gap: 10px; } .miniphone .act { width: 100%; }
.shot { position: relative; height: 210px; border-radius: 14px; background: linear-gradient(160deg, #8a8f98, #4b5058 60%, #30343a); } .stamp { position: absolute; left: 8px; bottom: 8px; font: 600 11px var(--mono, monospace); color: #fff; background: rgba(0,0,0,.55); padding: 3px 7px; border-radius: 6px; }
.inp.half { width: 110px; } .ff .btnrow { flex-wrap: nowrap; }
.act.xs { padding: 4px 10px; font-size: 12.5px; }
.stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
.st { padding: 14px 16px; } .st b { display: block; font: 700 26px var(--display); } .st span { font-size: 13.5px; } .st em { display: block; font-style: normal; font-size: 12.5px; color: var(--muted); }
.tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.tbl th { text-align: left; font: 500 11px var(--mono); text-transform: uppercase; letter-spacing: .05em; color: var(--muted); padding: 6px 16px; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); background: var(--bg); }
.tbl td { padding: 10px 16px; border-bottom: 1px solid var(--line); vertical-align: middle; } .tbl tr:last-child td { border-bottom: 0; }
.tbl td:first-child { white-space: nowrap; font-weight: 500; } .tbl td:last-child { text-align: right; } .tbl span.meta { display: block; }
.empty, .foot { padding: 14px 16px; color: var(--muted); font-size: 14px; } .foot { border-top: 1px solid var(--line); }
.bh { padding: 12px 16px; border-bottom: 1px solid var(--line); } .bh .bar { margin-top: 8px; }
.notes { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px; }
.notes .card p { font-size: 14.5px; color: var(--muted); } .notes h3 { font-size: 16px; }
h2.sec { font-size: 22px; }
body:not(.v-member) .only-member, body:not(.v-officer) .only-officer, body:not(.v-hc) .only-hc, body.v-hc .only-ch, body:not(.rush) .rushonly { display: none !important; }
span.only-member:has(> li), span.only-officer:has(> li) { display: contents; }
[hidden] { display: none !important; }
'''

js = '''
(function () {
  var b = document.body, q = function (s) { return document.querySelector(s); }, qa = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  function seg(btn) { if (!btn.parentNode) return; [].forEach.call(btn.parentNode.children, function (x) { x.classList.toggle('on', x === btn); }); }
  function view(v) { b.classList.remove('v-member', 'v-officer', 'v-hc'); b.classList.add('v-' + v); qa('[data-view]').forEach(function (x) { x.classList.toggle('on', x.dataset.view === v); }); tab('mine'); show((v === 'hc' ? 'hc' : 'ch') + ':home'); q('.orgmenu').hidden = true; q('.chrome span').textContent = 'rhocall.app/sigma-nu/epsilon-theta/' + (v === 'hc' ? 'housing-corp' : 'chapter') + '/home'; }
  function tab(t) { qa('[data-pane="mine"]').forEach(function (p) { p.hidden = t !== 'mine' || b.classList.contains('v-hc'); }); q('[data-pane="chapter"]').hidden = t !== 'chapter'; qa('.top [data-tab]').forEach(function (x) { x.classList.toggle('on', x.dataset.tab === t); }); }
  function show(key) {
    var pg = q('[data-page="' + key + '"]'); if (!pg) return;
    qa('[data-page]').forEach(function (p) { p.hidden = p !== pg; });
    var home = /:home$/.test(key); b.classList.toggle('p-home', home);
    var h = q('[data-pagehead]'); h.hidden = home; if (!home) { h.querySelector('h2').textContent = pg.dataset.title; h.querySelector('.meta').textContent = pg.dataset.subt; }
    var name = key.split(':')[1], scope = key.split(':')[0];
    qa('.side nav.only-' + scope + ' .ni').forEach(function (x) { x.classList.toggle('on', x.dataset.nav === (name === 'profile' ? (scope === 'hc' ? 'roster' : 'members') : name === 'peer' ? 'members' : name)); });
    q('.chrome span').textContent = 'rhocall.app/sigma-nu/epsilon-theta/' + (scope === 'hc' ? 'housing-corp' : 'chapter') + '/' + name;
  }
  document.addEventListener('change', function (e) { var t = e.target; if (t.matches('[data-preset]')) { var tr = t.selectedIndex === 1; q('[data-presetnote]').hidden = !tr; if (t.value) q('[data-chorename]').value = t.value.split(':')[0]; var ss = t.closest('.formgrid').querySelectorAll('.ff .sel'); ss[1].parentNode.hidden = ss[2].parentNode.hidden = tr; if (tr) t.closest('.formgrid').querySelector('textarea').value = 'All kitchen and bathroom bins emptied\\nBins at the curb by 10 pm\\nNew bags in every bin'; return; } if (!t.matches('[data-swapset]')) return; var v = t.value, bt = q('[data-swapbtn]'), n = q('[data-swapnote]'); bt.hidden = v === 'none'; bt.classList.remove('sent'); bt.textContent = v === 'free' ? 'Swap with someone' : 'Ask to swap'; bt.dataset.say = v === 'free' ? 'Offer sent to the house' : 'Swap requested'; n.textContent = v === 'none' ? 'Your house manager has turned swapping off.' : v === 'free' ? 'Trade with any brother who accepts. The house manager is told.' : 'Your house manager has to OK a swap.'; });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, a'); if (!t) { q('.orgmenu').hidden = true; q('.newmenu').hidden = true; return; }
    if (t.dataset.view) return view(t.dataset.view);
    if (t.dataset.rush) { b.classList.toggle('rush', t.dataset.rush === 'on'); return seg(t); }
    if (t.dataset.side) { b.classList.toggle('mini', t.dataset.side === 'mini'); return seg(t); }
    if (t.dataset.tab) return tab(t.dataset.tab);
    if (t.hasAttribute('data-new')) { q('.newmenu').hidden = !q('.newmenu').hidden; return; }
    q('.newmenu').hidden = true;
    if (t.hasAttribute('data-org')) { q('.orgmenu').hidden = !q('.orgmenu').hidden; return; }
    if (t.dataset.group) return view(t.dataset.group === 'hc' ? 'hc' : (b.dataset.last || 'officer'));
    q('.orgmenu').hidden = true;
    if (t.hasAttribute('data-done')) { var li = t.closest('.it'); if (li.classList.contains('done')) return; li.classList.add('done'); li.classList.remove('late'); t.textContent = 'Done'; var c = q('[data-count]'); if (c && b.classList.contains('v-member')) { c.textContent = +c.textContent + 1; } return; }
    if (t.hasAttribute('data-clear')) { var tb = t.closest('tbody'), card = t.closest('.card'); t.closest('tr').remove(); var n = tb.children.length; if (!n) { card.querySelector('table').hidden = true; card.querySelector('.empty').hidden = false; } var m = card.querySelector('.cardhead .meta'); if (card.closest('[data-pane="chapter"]')) { qa('[data-waitn]').forEach(function (x) { x.textContent = n; }); } else if (m) { m.textContent = n + (n === 1 ? ' item' : ' items'); } return; }
    if (t.hasAttribute('data-nudge')) { t.textContent = 'Reminder sent'; t.classList.add('sent'); return; }
    if (t.dataset.nav) return show((b.classList.contains('v-hc') ? 'hc' : 'ch') + ':' + t.dataset.nav);
    if (t.dataset.sub !== undefined) { seg(t); var pg = t.closest('[data-page]'); [].forEach.call(pg.querySelectorAll('[data-subpane]'), function (p) { p.hidden = p.dataset.subpane !== t.dataset.sub; }); return; }
    if (t.hasAttribute('data-copy')) { t.textContent = 'Copied'; t.classList.add('sent'); return; }
    if (t.hasAttribute('data-edit')) { var v = t.closest('.fl').querySelector('.val'); if (t.textContent === 'Edit') { v.innerHTML = '<input value="' + v.textContent.replace(/"/g, '&quot;') + '">'; v.firstChild.focus(); t.textContent = 'Save'; t.classList.add('sent'); } else { v.textContent = v.firstChild.value; t.textContent = 'Edit'; t.classList.remove('sent'); } return; }
    if (t.hasAttribute('data-req')) { t.textContent = 'Requested'; t.classList.add('sent'); t.disabled = true; return; }
    if (t.hasAttribute('data-clear2')) { var c2 = t.closest('.card'); c2.querySelector('.list').outerHTML = '<p class="empty">' + (t.textContent === 'Approve' ? 'Approved. Major is now Course 6-9.' : 'Declined. Sam has been told.') + '</p>'; return; }
    if (t.hasAttribute('data-fam')) { show('ch:members'); q('[data-page="ch:members"] [data-sub="2"]').click(); return; }
    if (t.dataset.open) return show(t.dataset.open);
    if (t.dataset.ck) { b.className = b.className.replace(/ck-[a-z]+/, 'ck-' + t.dataset.ck); return; }
    if (t.hasAttribute('data-chore')) { show('ch:house'); q('[data-page="ch:house"] [data-sub="3"]').click(); return; }
    if (t.dataset.say) { t.textContent = t.dataset.say; t.classList.add('sent'); return; }
    if (t.dataset.okrow) { var r = t.closest('tr'), w = t.dataset.okrow; r.cells[3].innerHTML = '<span class="chip ' + (w === 'Checked' ? 'good' : 'late') + '">' + w + '</span>'; r.cells[4].innerHTML = ''; return; }
    if (t.hasAttribute('data-newchore')) { var f = q('.choreform'); f.hidden = !f.hidden; if (!f.hidden) f.scrollIntoView({ block: 'nearest' }); return; }
    if (t.hasAttribute('data-addchore')) { var tb2 = q('.choredefs tbody') || q('.choredefs'); var tr = document.createElement('tr'); tr.innerHTML = '<td><b>' + q('[data-chorename]').value + '</b></td><td>Every week \u00b7 due Sun</td><td>1</td><td><span class="meta">Whole house, in turn</span></td><td>After a check</td><td>None</td><td>$10 fine</td><td>Until 7 am \u00b7 earn $5</td>'; tb2.appendChild(tr); q('.choreform').hidden = true; return; }
    if (t.hasAttribute('data-sw')) { t.classList.toggle('on'); t.setAttribute('aria-pressed', t.classList.contains('on')); return; }
    if (t.hasAttribute('data-show')) { var c = t.previousElementSibling; var open = t.textContent === 'Hide'; var d = c.dataset.code; c.dataset.code = c.textContent; c.textContent = d; t.textContent = open ? 'Show' : 'Hide'; return; }
  });
  qa('[data-view]').forEach(function (x) { x.addEventListener('click', function () { if (x.dataset.view !== 'hc') b.dataset.last = x.dataset.view; }); });
})();
'''

html = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rho Call desktop mockup</title>
<meta name="claude:search" content="A design mockup of a chapter management app on a laptop. One browser window shows the proposed sidebar, top bar and home screen, switchable between a member, an officer and a housing corporation board member, with a rush-period toggle and a narrow icon-only sidebar. Below it are notes on what changes from the current laptop layout and open questions.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;700;800&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
{tokens}{late}{css}{PAGECSS}
</style></head>
<body class="v-officer p-home ck-todo">
<main>
<header>
  <p class="eyebrow">Mockup · made-up people · 11 Dec 2026</p>
  <h1>The laptop frame and home screen</h1>
  <p class="lede">A proposal, not the built app. It carries the phone design over to a laptop: the same words, the same checklist-first home, with the extra width used for a second column. Switch who you are viewing as, then click around inside the window.</p>
</header>
<div class="ctl">
  <label>View as <span class="seg"><button data-view="member">Member</button><button data-view="officer" class="on">Officer</button><button data-view="hc">Housing Corp</button></span></label>
  <label>Rush period <span class="seg"><button data-rush="off" class="on">Off</button><button data-rush="on">On</button></span></label>
  <label>Sidebar <span class="seg"><button data-side="full" class="on">Full</button><button data-side="mini">Icons</button></span></label>
</div>
<div class="scroll"><div class="win">
  <div class="chrome"><u></u><u></u><u></u><span>rhocall.app/sigma-nu/epsilon-theta/chapter/home</span></div>
  <div class="app">{side}<div class="mainc">{top}<div class="page" data-page="ch:home">{mine}{chapter}</div><div class="page" data-page="hc:home">{hc}</div>{PAGES}</div></div>
</div></div>

<section class="col">
  <h2 class="sec">What changes from today's laptop layout</h2>
  <div class="notes">
    <div class="card"><h3>A shorter sidebar</h3><p>Today: 13 links in 5 groups. Here: 10 links in 3 groups, using the phone's words (Checklist, House, Votes). Switched-off modules stay hidden. Recruitment is there all year; during the rush period it gains a "Rush" marker. Every link in the sidebar now opens its page.</p></div>
    <div class="card"><h3>Group switcher at the top</h3><p>Click the chapter name to move between the groups you belong to. The Housing Corporation gets its own sidebar, built around looking at the chapter.</p></div>
    <div class="card"><h3>Home uses two columns</h3><p>Your checklist stays on the left, as on the phone. The right column shows what is coming up at the house, including vendor visits, and recent activity.</p></div>
    <div class="card"><h3>Mine and Chapter for officers</h3><p>Same switch as the phone, in the top bar. Chapter shows four numbers, a table of what is waiting on you with the action on each row, and who is behind with a remind button.</p></div>
    <div class="card"><h3>Common actions always in reach</h3><p>A "+ New" button on every page opens three choices: a receipt, a house problem, or a prospect. A brother who meets an incoming freshman in April can add him in two clicks, long before rush.</p></div>
    <div class="card"><h3>A Housing Corporation home</h3><p>Read-only: members, beds, contracts and house problems at a glance, what has been asked of the board, the current officers, and the house calendar.</p></div>
  </div>
</section>
</main>
<script>{js}</script>
</body></html>'''
open('index.html', 'w').write(html)
print(len(html))
