def av(n, h): 
    ini=''.join(w[0] for w in n.split()[:2])
    return f'<span class="av" style="--h:{h}" title="{n}">{ini}</span>'
P={'Sam R.':210,'Dev P.':20,'Marcus L.':150,'Jordan K.':280,'Eli T.':45,'Noah B.':330,'Theo W.':180,'Cal M.':100,'Ravi S.':250}
def avs(names): return '<span class="avs">'+''.join(av(n,P[n]) for n in names)+'</span>'

def tabs(active):
    items=[('Home','M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'),('Checklist','M9 11l3 3 8-8M4 6h3M4 12h3M4 18h3M11 18h9'),('Rush','M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0zM4 21a8 8 0 0 1 16 0M19 4v4M17 6h4'),('House','M4 21V9l8-6 8 6v12M9 21v-6h6v6'),('More','M5 12h.01M12 12h.01M19 12h.01')]
    return '<nav class="tabs">'+''.join(f'<button class="{"on" if n==active else ""}{" rushonly" if n=="Rush" else ""}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>{n}</button>' for n,d in items)+'</nav>'

def item(title, meta, btn=None, tone='', extra='', done=False):
    b=f'<button class="act" data-done>{btn}</button>' if btn else ''
    return f'<li class="it {tone}{" done" if done else ""}"><span class="tick" aria-hidden="true"></span><div class="body"><b>{title}</b><span class="meta">{meta}</span>{extra}</div>{b}</li>'

chore_extra=f'<div class="who">{avs(["Jordan K.","Eli T.","Noah B."])}<span>2 left: you, Dev P.</span></div>'
mine_member=f'''
<a class="banner rushonly rushcard"><b>Rush week · day 3 of 9</b><span>Tonight 7:00 pm: Steak night · 14 prospects coming</span></a><div class="prog"><div class="row"><b><span data-count>5</span> of 8 done</b><span class="meta">Spring 2027 · week 3</span></div><div class="bar"><i data-bar style="width:62.5%"></i></div></div>
<h4 class="late">Overdue</h4>
<ul class="list">{item('Sign your housing contract','Room 3B · was due Mon 1 Feb','Sign','late')}</ul>
<h4>This week</h4>
<ul class="list">
{item('Kitchen cleanup','Chore · due Thu · house manager checks','Mark done')}
{item('Chapter meeting','Sun 7:00 pm · an officer checks you in')}
{item('Spring dues','$200 of $450 paid · due 15 Feb','Details')}
</ul>
<h4>Recent</h4>
<ul class="feed">
<li>{av('Jordan K.',280)}<div><b>Jordan K.</b> finished Kitchen cleanup<span class="meta">2h ago</span></div></li>
<li>{av('Theo W.',180)}<div><b>Theo W.</b> approved your receipt · $42.18<span class="meta">Yesterday</span></div></li>
<li>{av('Cal M.',100)}<div><b>Cal M.</b> posted the meeting minutes<span class="meta">Mon</span></div></li>
</ul>'''
mine_officer=f'''
<a class="banner rushonly rushcard"><b>Rush week · day 3 of 9</b><span>Tonight 7:00 pm: Steak night · 14 prospects coming</span></a><div class="prog"><div class="row"><b><span data-count>6</span> of 9 done</b><span class="meta">Spring 2027 · week 3</span></div><div class="bar"><i data-bar style="width:66.7%"></i></div></div>
<a class="banner" data-go="chapter"><b>4 things are waiting on you</b><span>2 receipts, 1 verification, 1 contract to countersign</span></a>
<h4>This week</h4>
<ul class="list">
{item('Kitchen cleanup','Chore · due Thu · house manager checks','Mark done')}
{item('Submit officer report','Task · due Fri · housing corp reviews','Submit')}
{item('Chapter meeting','Sun 7:00 pm · you run check-in')}
</ul>
<h4>Recent</h4>
<ul class="feed">
<li>{av('Marcus L.',150)}<div><b>Marcus L.</b> submitted a receipt · $118.40<span class="meta">1h ago</span></div></li>
<li>{av('Ravi S.',250)}<div><b>Ravi S.</b> signed his housing contract<span class="meta">3h ago</span></div></li>
</ul>'''
def q(who, what, meta, btn): return f'<li class="it"><span>{av(who,P[who])}</span><div class="body"><b>{what}</b><span class="meta">{meta}</span></div><button class="act" data-done>{btn}</button></li>'
def behind(title, meta, names, n, total):
    return f'<li class="it col"><div class="row"><div class="body"><b>{title}</b><span class="meta">{meta}</span></div><button class="ghost" data-nudge>Remind {n}</button></div><div class="who">{avs(names)}<span>{total-n} of {total} done</span></div><div class="bar thin"><i style="width:{(total-n)/total*100:.0f}%"></i></div></li>'
chapter=f'''
<div class="stats"><div><b>78%</b><span>on track</span></div><div><b>31 / 38</b><span>contracts</span></div><div><b>$640</b><span>receipts due</span></div></div>
<h4>Waiting on you</h4>
<ul class="list">
{q('Marcus L.','Receipt · $118.40','Rush supplies · photo attached','Review')}
{q('Eli T.','Receipt · $36.02','House cleaning supplies','Review')}
{q('Noah B.','Service hours · 4 h','Says: food bank, Sat','Verify')}
{q('Ravi S.','Housing contract · Room 2A','Resident signed · needs your signature','Sign')}
</ul>
<h4>Who's behind</h4>
<ul class="list">
{behind('Housing contracts','7 unsigned · due Mon 1 Feb',['Sam R.','Dev P.','Cal M.'],7,38)}
{behind('Kitchen cleanup','Chore · due Thu · house managers only',['Sam R.','Dev P.'],2,5)}
{behind('Spring dues','First payment · due 15 Feb',['Dev P.','Marcus L.','Noah B.'],12,38)}
</ul>'''

def phone(title, sub, inner, name, officer=False):
    seg='<div class="seg"><button class="on" data-view="mine">Mine</button><button data-view="chapter">Chapter <i>4</i></button></div>' if officer else ''
    return f'''<div class="pcol"><p class="plabel"><b>{title}</b><span>{sub}</span></p>
<div class="phone"><div class="screen">
<header class="top"><div><span class="meta">Epsilon Theta</span><h3>Hi, {name}</h3></div><div class="hbtns"><button class="fab">+ Receipt</button><button class="bell" aria-label="Notifications"><svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/></svg><i>2</i></button></div></header>
{seg}<div class="scrollarea">{inner}</div>
{tabs('Home')}
</div></div></div>'''

p1=phone('Member','Home on a phone',f'<div data-pane="mine">{mine_member}</div>','Sam')
p2=phone('Officer (a house manager)','Same home, "Mine" first',f'<div data-pane="mine">{mine_officer}</div><div data-pane="chapter" hidden>{chapter}</div>','Theo',True)
p3=phone('Officer (a house manager)','The "Chapter" tab',f'<div data-pane="mine" hidden>{mine_officer}</div><div data-pane="chapter">{chapter}</div>','Theo',True).replace('<button class="on" data-view="mine">Mine</button><button data-view="chapter">','<button data-view="mine">Mine</button><button class="on" data-view="chapter">')

side=''.join(f'<a class="{"on" if n=="Home" else ""}">{n}</a>' for n in ['Home','Requirements','Roster','Housing','Reimbursements','Documents','Settings']).replace('<a class="">Roster</a>','<a class="rushonly">Rush</a><a class="">Roster</a>')
names=['Sam R.','Dev P.','Marcus L.','Jordan K.','Eli T.','Noah B.','Cal M.','Ravi S.']
cols=['Contract','Dues','Kitchen','Meeting','Hours']
grid=[ 'lopdo','lpppo','dpdpp','ddddd','ddddp','dpddw','ldodd','dddpd']
sym={'d':('ok','Done'),'p':('pend','Pending'),'l':('late','Overdue'),'o':('na','Not assigned'),'w':('wait','Needs you')}
rows=''
for n,g in zip(names,grid):
    rows+=f'<tr><td>{av(n,P[n])} {n}</td>'+''.join(f'<td><span class="dot {sym[c][0]}" title="{sym[c][1]}"></span></td>' for c in g)+'</tr>'
laptop=f'''<div class="laptop"><aside><b class="brand">Rho Call</b><span class="meta">Epsilon Theta · Chapter</span>{side}</aside>
<div class="lmain"><div class="row"><h3>Chapter</h3><div class="seg sm"><button data-view="mine">Mine</button><button class="on" data-view="chapter">Chapter</button></div></div>
<div class="lgrid"><section><h4>Waiting on you</h4><ul class="list">{q('Marcus L.','Receipt · $118.40','Rush supplies','Review')}{q('Noah B.','Service hours · 4 h','Food bank, Sat','Verify')}{q('Ravi S.','Housing contract · Room 2A','Needs your signature','Sign')}</ul></section>
<section><h4>Who's behind</h4><div class="tw"><table><thead><tr><th>Member</th>{''.join(f'<th>{c}</th>' for c in cols)}</tr></thead><tbody>{rows}</tbody></table></div>
<p class="key"><span class="dot ok"></span>Done <span class="dot pend"></span>Pending <span class="dot late"></span>Overdue <span class="dot wait"></span>Needs you <span class="dot na"></span>Not assigned</p></section></div></div></div>'''

css=open('../components/index.html').read()
css=css[css.index('<style>')+7:css.index('figure {')]
html=f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rho Call home screens mockup</title>
<meta name="claude:search" content="A design mockup of the home screen of a chapter management app for two kinds of user. Three phone frames show a member's checklist, an officer's own checklist, and an officer's chapter view with approvals and who is behind. A laptop frame shows the officer view as a grid. Uses made-up people.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;700;800&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>{css}
:root {{ --late: #b3261e; --late-soft: #fbe4e2; }}
@media (prefers-color-scheme: dark) {{ :root:not([data-theme="light"]) {{ --late: #ff8a80; --late-soft: #4a1f1c; }} }}
:root[data-theme="dark"] {{ --late: #ff8a80; --late-soft: #4a1f1c; }}
button {{ font: inherit; color: inherit; cursor: pointer; }}
.phones {{ display: flex; gap: 22px; overflow-x: auto; padding: 4px 4px 16px; }}
.pcol {{ flex: 0 0 auto; }}
.plabel {{ margin-bottom: 10px; }} .plabel b {{ font-family: var(--display); display: block; }} .plabel span {{ color: var(--muted); font-size: 14px; }}
.phone {{ width: 304px; height: 660px; border-radius: 38px; padding: 10px; background: var(--ink); }}
.screen {{ position: relative; height: 100%; border-radius: 29px; background: var(--bg); overflow: hidden; display: flex; flex-direction: column; font-size: 14px; }}
.top {{ display: flex; justify-content: space-between; align-items: center; padding: 18px 18px 10px; }}
.top h3 {{ font-size: 22px; font-weight: 800; }}
.meta {{ color: var(--muted); font-size: 12.5px; display: block; }}
.bell {{ position: relative; width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--line); background: var(--surface); display: grid; place-items: center; }}
.bell svg, .tabs svg {{ width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }}
.bell i {{ position: absolute; top: -3px; right: -3px; background: var(--late); color: #fff; font: 600 10px var(--body); border-radius: 9px; padding: 1px 5px; }}
.seg {{ display: grid; grid-template-columns: 1fr 1fr; margin: 0 18px 8px; background: var(--idle-soft); border-radius: 10px; padding: 3px; }}
.seg button {{ border: 0; background: none; padding: 7px; border-radius: 8px; font-weight: 600; font-size: 13.5px; color: var(--muted); }}
.seg button.on {{ background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgb(0 0 0 / .12); }}
.seg i {{ font-style: normal; background: var(--accent); color: var(--surface); border-radius: 9px; font-size: 11px; padding: 0 6px; margin-left: 2px; }}
.seg.sm {{ margin: 0; width: 220px; }}
.scrollarea {{ flex: 1; overflow-y: auto; padding: 4px 12px 20px; }}
.prog, .banner, .stats, .list, .feed {{ background: var(--surface); border: 1px solid var(--line); border-radius: 14px; }}
.prog {{ padding: 12px 14px; }}
.row {{ display: flex; justify-content: space-between; align-items: center; gap: 10px; }}
.bar {{ height: 8px; background: var(--idle-soft); border-radius: 4px; margin-top: 8px; overflow: hidden; }}
.bar i {{ display: block; height: 100%; background: var(--good); border-radius: 4px; transition: width .3s; }}
.bar.thin {{ height: 5px; margin-top: 6px; }}
.banner {{ display: block; margin-top: 10px; padding: 11px 14px; background: var(--accent-soft); border-color: var(--accent); cursor: pointer; }}
.banner b {{ display: block; color: var(--accent); }} .banner span {{ font-size: 12.5px; color: var(--muted); }}
h4 {{ font: 500 11.5px var(--mono); letter-spacing: .06em; text-transform: uppercase; color: var(--muted); margin: 16px 4px 6px; }}
h4.late {{ color: var(--late); }}
.list, .feed {{ list-style: none; margin: 0; padding: 0; }}
.it {{ display: flex; align-items: center; gap: 10px; padding: 11px 12px; border-bottom: 1px solid var(--line); }}
.it:last-child, .feed li:last-child {{ border-bottom: 0; }}
.it.col {{ display: block; }}
.it .body {{ flex: 1; min-width: 0; }} .it b {{ display: block; font-weight: 600; }}
.tick {{ flex: 0 0 20px; height: 20px; border: 2px solid var(--line); border-radius: 50%; }}
.it.late .tick {{ border-color: var(--late); }}
.it.done .tick {{ background: var(--good); border-color: var(--good); }}
.it.done b {{ text-decoration: line-through; color: var(--muted); }}
.act {{ border: 0; background: var(--accent); color: var(--surface); font-weight: 600; font-size: 13px; padding: 7px 13px; border-radius: 999px; white-space: nowrap; }}
.it.late .act {{ background: var(--late); }}
.it.done .act {{ background: var(--good-soft); color: var(--good); }}
.ghost {{ border: 1px solid var(--line); background: var(--surface); font-weight: 600; font-size: 12.5px; padding: 6px 11px; border-radius: 999px; white-space: nowrap; }}
.ghost.sent {{ color: var(--good); border-color: var(--good); }}
.who {{ display: flex; align-items: center; gap: 8px; white-space: nowrap; margin-top: 7px; font-size: 12px; color: var(--muted); }}
.avs {{ display: inline-flex; }} .avs .av {{ margin-left: -6px; border: 2px solid var(--surface); }} .avs .av:first-child {{ margin-left: 0; }}
.av {{ display: inline-grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; font: 600 10px var(--body); color: #fff; background: hsl(var(--h) 45% 42%); flex: 0 0 auto; vertical-align: middle; }}
.feed li {{ display: flex; gap: 10px; padding: 10px 12px; border-bottom: 1px solid var(--line); }} .feed b {{ font-weight: 600; }}
.stats {{ display: grid; grid-template-columns: repeat(3, 1fr); padding: 12px 6px; text-align: center; }}
.stats b {{ display: block; font: 800 17px var(--display); }} .stats span {{ font-size: 11.5px; color: var(--muted); }}
.hbtns {{ display: flex; gap: 8px; align-items: center; }}
.fab {{ border: 0; background: var(--ink); color: var(--bg); font-weight: 600; font-size: 13px; padding: 9px 13px; border-radius: 999px; }}
.rushonly {{ display: none !important; }}
body.rush .rushonly {{ display: revert !important; }}
body.rush .tabs button.rushonly {{ display: grid !important; color: var(--accent); }}
body.rush .laptop aside a.rushonly, body.rush .rushcard {{ display: block !important; }}
.rushcard {{ margin: 0 0 10px; }}
body.rush .tabs {{ grid-template-columns: repeat(5, 1fr); }}
.rushbar {{ display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; background: var(--surface); border: 1px solid var(--line); border-radius: 8px; padding: 12px 16px; font-size: 14.5px; color: var(--muted); }}
.rushbar b {{ color: var(--ink); margin-right: 6px; }}
.rushbar .seg.sm {{ width: 260px; }}
.tabs {{ display: grid; grid-template-columns: repeat(4, 1fr); background: var(--surface); border-top: 1px solid var(--line); padding: 6px 4px 10px; }}
.tabs button {{ border: 0; background: none; display: grid; justify-items: center; gap: 2px; font-size: 11px; color: var(--muted); }}
.tabs button.on {{ color: var(--accent); font-weight: 600; }}
.laptop {{ display: grid; grid-template-columns: 190px 1fr; background: var(--bg); border: 8px solid var(--ink); border-radius: 14px; min-width: 860px; font-size: 14px; }}
.laptop aside {{ background: var(--surface); border-right: 1px solid var(--line); padding: 18px 12px; display: flex; flex-direction: column; gap: 2px; }}
.brand {{ font: 800 18px var(--display); }} .laptop aside .meta {{ margin-bottom: 14px; }}
.laptop aside a {{ padding: 7px 10px; border-radius: 8px; color: var(--muted); font-weight: 500; }} .laptop aside a.on {{ background: var(--accent-soft); color: var(--accent); }}
.lmain {{ padding: 20px 22px 24px; }} .lmain h3 {{ font-size: 22px; }}
.lgrid {{ display: grid; grid-template-columns: 300px 1fr; gap: 20px; }}
.tw {{ background: var(--surface); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; }}
table {{ border-collapse: collapse; width: 100%; }} th, td {{ padding: 8px 10px; border-bottom: 1px solid var(--line); text-align: center; }}
th {{ font: 500 11px var(--mono); text-transform: uppercase; color: var(--muted); }} td:first-child, th:first-child {{ text-align: left; white-space: nowrap; }} tr:last-child td {{ border-bottom: 0; }}
.dot {{ display: inline-block; width: 12px; height: 12px; border-radius: 50%; vertical-align: middle; }}
.dot.ok {{ background: var(--good); }} .dot.pend {{ border: 2px solid var(--idle); }} .dot.late {{ background: var(--late); }} .dot.wait {{ background: var(--accent); }} .dot.na {{ width: 10px; height: 2px; border-radius: 0; background: var(--line); }}
.key {{ font-size: 12.5px; color: var(--muted); margin-top: 10px; }} .key .dot {{ margin: 0 4px 0 12px; }} .key .dot:first-child {{ margin-left: 0; }}
.scrollx {{ overflow-x: auto; }}
</style></head><body><main>
<header><p class="eyebrow">Mockup · made-up people · 10 Dec 2026</p><h1>Home screens for members and officers</h1>
<p class="lede">A proposal, not the built app. Everyone opens to their own checklist. Officers get a second tab for the chapter. Tap the buttons and the Mine / Chapter switch to try it.</p></header>
<section><div><p class="eyebrow">Phone</p><h2>Three screens</h2></div>
<div class="rushbar"><span><b>Rush period</b> Try it: the Rush tab appears by itself between the dates an officer sets, and leaves afterwards.</span><div class="seg sm"><button class="on" data-rush="off">Rest of term</button><button data-rush="on">During rush</button></div></div>
<div class="phones">{p1}{p2}{p3}</div>
<p class="note">Borrowed from Venmo: a feed of who did what, and one pill button per row. Borrowed from Signal: plain surfaces, initials in circles, a quiet bottom bar. A member sees only their own chores. Who has and has not done a chore is shown only to house managers; several people can hold that role, and each sees the same list.</p></section>
<section><div><p class="eyebrow">Laptop</p><h2>Officer's chapter view</h2></div>
<div class="scrollx">{laptop}</div>
<p class="note">Same information as the Chapter tab, with room for a member-by-requirement grid. Modules that are switched off do not appear in the sidebar at all.</p></section>
<section><div><p class="eyebrow">Honest gaps</p><h2>What this would take</h2></div>
<div class="cols">
<div class="card"><h3>Mostly rearranging</h3><p>The checklist, progress, receipts, verifications, contract status and the who-is-behind data already exist. This is a new home page, a bottom bar and a phone layout over them.</p></div>
<div class="card"><h3>Needs building</h3><p>Chores as a repeating requirement, meeting check-in, the Remind button and the activity feed are not built. The first three are already on the roadmap for the pilot.</p></div>
<div class="card"><h3>Rush tab needs rush dates</h3><p>A term can already be marked as having rush, but it has no start and end date for it. Showing the tab automatically needs those two dates on the term, set by an officer. A small schema change.</p></div>
<div class="card"><h3>Decided: chores belong to house managers</h3><p>Only house managers see who has done a chore, and every holder of that role sees it. Today that view is limited to full admins, so a house manager who is not one needs a small security-rule change when chores are built.</p></div>
</div></section>
</main>
<script>
document.addEventListener('click', function (e) {{
  var t = e.target.closest('[data-view],[data-go],[data-done],[data-nudge],[data-rush]'); if (!t) return;
  if (t.dataset.rush) {{ document.body.classList.toggle('rush', t.dataset.rush === 'on'); document.querySelectorAll('[data-rush]').forEach(function (b) {{ b.classList.toggle('on', b === t); }}); return; }}
  var scope = t.closest('.screen') || t.closest('.laptop');
  if (t.dataset.view || t.dataset.go) {{
    var v = t.dataset.view || t.dataset.go; if (!scope.querySelector('[data-pane]')) return;
    scope.querySelectorAll('[data-pane]').forEach(function (p) {{ p.hidden = p.dataset.pane !== v; }});
    scope.querySelectorAll('[data-view]').forEach(function (b) {{ b.classList.toggle('on', b.dataset.view === v); }});
  }} else if (t.hasAttribute('data-done')) {{
    var it = t.closest('.it'); if (it.classList.contains('done')) return;
    it.classList.add('done'); t.textContent = 'Done';
    var pane = t.closest('[data-pane]'), c = pane && pane.querySelector('[data-count]');
    if (c && it.querySelector('.tick')) {{ var n = +c.textContent + 1; c.textContent = n; var total = +c.parentNode.textContent.match(/of (\\d+)/)[1]; pane.querySelector('[data-bar]').style.width = (n / total * 100) + '%'; }}
  }} else {{ t.textContent = 'Reminded'; t.classList.add('sent'); }}
}});
</script>
</body></html>'''
open('index.html','w').write(html)
