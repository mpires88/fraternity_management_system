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
    {nav('payback','Reimbursements','back',badge='2',bcls='only-officer')}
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
  <div class="hello">
    <h2><span class="only-member">Hi, Sam</span><span class="only-officer">Hi, Theo</span><span class="only-hc">Epsilon Theta at a glance</span></h2>
    <span class="meta">Spring 2027 · week 3<span class="only-hc"> · you can look, not change</span></span>
  </div>
  <div class="seg only-officer" role="tablist"><button class="on" data-tab="mine">Mine</button><button data-tab="chapter">Chapter <i data-waitn>4</i></button></div>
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
</ul><a class="more">Open the calendar</a></section>'''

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
.chrome span { margin-left: 14px; font: 12px var(--mono); color: var(--muted); background: var(--surface); border-radius: 6px; padding: 3px 12px; flex: 0 1 420px; }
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
  function seg(btn) { [].forEach.call(btn.parentNode.children, function (x) { x.classList.toggle('on', x === btn); }); }
  function view(v) { b.classList.remove('v-member', 'v-officer', 'v-hc'); b.classList.add('v-' + v); qa('[data-view]').forEach(function (x) { x.classList.toggle('on', x.dataset.view === v); }); tab('mine'); q('.orgmenu').hidden = true; q('.chrome span').textContent = 'rhocall.app/sigma-nu/epsilon-theta/' + (v === 'hc' ? 'housing-corp' : 'chapter') + '/home'; }
  function tab(t) { qa('[data-pane="mine"]').forEach(function (p) { p.hidden = t !== 'mine' || b.classList.contains('v-hc'); }); q('[data-pane="chapter"]').hidden = t !== 'chapter'; qa('.top [data-tab]').forEach(function (x) { x.classList.toggle('on', x.dataset.tab === t); }); }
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
    if (t.dataset.nav) { qa('.side nav .ni').forEach(function (x) { if (x.parentNode.closest('nav') === t.closest('nav')) x.classList.toggle('on', x === t); }); }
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
{tokens}{late}{css}
</style></head>
<body class="v-officer">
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
  <div class="app">{side}<div class="mainc">{top}{mine}{chapter}{hc}</div></div>
</div></div>

<section class="col">
  <h2 class="sec">What changes from today's laptop layout</h2>
  <div class="notes">
    <div class="card"><h3>A shorter sidebar</h3><p>Today: 13 links in 5 groups. Here: 10 links in 3 groups, using the phone's words (Checklist, House, Votes). Switched-off modules stay hidden. Recruitment is there all year; during the rush period it gains a "Rush" marker.</p></div>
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
