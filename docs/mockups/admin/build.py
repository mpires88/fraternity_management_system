import re
src = open('../desktop/index.html').read()
css = src[src.index('<style>')+7:src.index('</style>')]
head_links = src[src.index('<link rel="preconnect"'):src.index('<style>')]
db = open('../desktop/build.py').read()
IC = eval(db[db.index('IC = {')+5:db.index('}\n', db.index('IC = {'))+1])
IC.update({'globe':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18','plus':'M12 5v14M5 12h14','key':'M15 7a4 4 0 1 1-3.5 6H9v3H6v3H3v-3l7.2-7.2A4 4 0 0 1 15 7z','plug':'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4','eye':'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z','log':'M5 4h14v16H5zM9 8h6M9 12h6M9 16h3'})
def ic(k): return f'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="{IC[k]}"/></svg>'
def av(n, big=False):
    ini = ''.join(w[0] for w in n.split()[:2]); h = sum(ord(c) for c in n) * 37 % 360
    return f'<span class="av{" lg" if big else ""}" style="--h:{h}" title="{n}">{ini}</span>'
def nav(key, label, icon, badge='', on=False):
    b = f'<i>{badge}</i>' if badge else ''
    return f'<a class="ni{" on" if on else ""}" data-nav="{key}" title="{label}">{ic(icon)}<span>{label}</span>{b}</a>'
def chip(text, tone='idle'): return f'<span class="chip {tone}">{text}</span>'
def tbl(heads, rows, cls=''):
    h = ''.join(f'<th>{x}</th>' for x in heads)
    r = ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in row) + '</tr>' for row in rows)
    return f'<table class="tbl {cls}"><thead><tr>{h}</tr></thead><tbody>{r}</tbody></table>'
def person(n, sub=''): return f'<span class="pn">{av(n)}<span><b>{n}</b>{f"<span class=meta>{sub}</span>" if sub else ""}</span></span>'
def two(a, b=''): return f'<b>{a}</b><span class="meta">{b}</span>'
def sel(*opts): return '<select class="sel">' + ''.join(f'<option>{o}</option>' for o in opts) + '</select>'
def tools(*parts): return '<div class="toolbar">' + ''.join(parts) + '</div>'
def find(ph): return f'<label class="search sm">{ic("search")}<input placeholder="{ph}" aria-label="{ph}"></label>'
def sp(): return '<span class="grow"></span>'
def card(title, body, right='', flush=True, new=False): return f'<section class="card {"flush" if flush else ""}"><div class="cardhead"><h4>{title}{" " + NEW if new else ""}</h4>{right}</div>{body}</section>'
def page(key, title, subt, body): return f'<div class="page" data-page="{key}" data-title="{title}" data-subt="{subt}" hidden><div class="pane">{body}</div></div>'
def sw(label, meta, on=True, locked=False): return f'<li class="swr"><div><b>{label}</b><span class="meta">{meta}</span></div><button class="sw{" on" if on else ""}" {"disabled" if locked else "data-sw"} aria-pressed="{str(on).lower()}"><span></span></button></li>'
def stat(big, label, sub=''): return f'<div class="st"><b>{big}</b><span>{label}</span>{f"<em>{sub}</em>" if sub else ""}</div>'
def row(label, meta, right): return f'<li class="swr"><div><b>{label}</b><span class="meta">{meta}</span></div>{right}</li>'
def inp(v, w=''): return f'<input class="inp {w}" value="{v}">'
def ff(label, control, wide=False, hint=''): return f'<label class="ff{" wide2" if wide else ""}"><span>{label}</span>{control}{f"<small>{hint}</small>" if hint else ""}</label>'
def subnav(*names): return '<nav class="subnav" data-subs>' + ''.join(f'<button class="{"on" if i==0 else ""}" data-sub="{i}">{n}</button>' for i, n in enumerate(names)) + '</nav>'
def pane(i, html): return f'<div data-subpane="{i}"{" hidden" if i else ""} class="col">{html}</div>'
NEW = '<span class="chip accent newtag">New</span>'
inh = lambda t: f'<span class="chip idle">{t}</span>'
def foot(t): return f'<p class="foot meta">{t}</p>'
def dot(c): return f'<span class="cdot" style="background:{c}"></span>'

# ================= Platform admin =================
attn = ('<ul class="list">' +
 row('Beta Chi has not been claimed','The first admin has not used the link. It expires in 3 days.','<button class="ghost" data-say="New link copied">Send a new link</button>') +
 row('Error reports are not set up','If something breaks for a member, nobody is told.','<a class="more" data-nav="integrations">Open integrations</a>') +
 row('Gamma Rho has one admin','If he leaves, nobody at the chapter can change settings.','<a class="more" data-open="pa:chapter">Open chapter</a>') + '</ul>')
chapters = [('Epsilon Theta','epsilon-theta','Sigma Nu','MIT',3,'38 active · 212 alumni','Jordan K.',chip('Live','good'),'Today'),
 ('Beta Chi','beta-chi','Sigma Nu','Lakeshore University',1,'0','Invited: Chris A.',chip('Waiting to be claimed','warn'),'Never'),
 ('Gamma Rho','gamma-rho','Alpha Delta Rho','Northfield College',2,'24 active · 61 alumni','Luis F.',chip('Live','good'),'Yesterday')]
def ch_rows(): return [[two(a, 'rhocall.app/…/' + b), c, d, e, f'<span class="meta">{f}</span>', g, h, i, '<a class="more" data-open="pa:chapter">Open</a>'] for a,b,c,d,e,f,g,h,i in chapters]
p_over = page('pa:overview','Overview','Everything running on Rho Call',
 '<div class="stats">' + stat('2','national organizations') + stat('3','chapters','1 waiting to be claimed') + stat('6','groups','chapters, housing corps, boards') + stat('341','people','62 active this week') + '</div>' +
 card('Needs your attention', attn, new=True) +
 card('Chapters', tbl(['Chapter','National','School','Groups','Members','Admin','Status','Last active',''], ch_rows()), '<a class="more" data-nav="onboard">Onboard a chapter</a>'))

p_chapters = page('pa:chapters','Chapters','Every chapter on the platform',
 tools(sel('All nationals','Sigma Nu','Alpha Delta Rho'), sel('Any status','Live','Waiting to be claimed','Paused'), find('Find a chapter'), sp(), '<button class="act" data-nav="onboard">Onboard a chapter</button>') +
 card('Chapters · 3', tbl(['Chapter','National','School','Groups','Members','Admin','Status','Last active',''], ch_rows()) + foot('Today this page is a plain list of three columns. Member counts, the admin, status, last active and the Open link are new.')))

groups = [('Epsilon Theta','Chapter · main group','38 active · 212 alumni','Jordan K., Ravi S.'),('Housing Corporation','Oversees the chapter','7 members','Pat H.'),('Advisory Board','Advises the chapter','4 members','Dana W.')]
p_chapter = page('pa:chapter','Epsilon Theta','Chapters › Epsilon Theta · Sigma Nu · MIT',
 '<a class="more" data-nav="chapters">‹ Back to Chapters</a>' +
 '<div class="two wide"><div class="col">' +
 card('Groups', tbl(['Group','Kind','Members','Admins'], [[f'<b>{a}</b>', b, c, f'<span class="meta">{d}</span>'] for a,b,c,d in groups]), '<button class="ghost">Add a group</button>', new=True) +
 card('Modules', '<ul class="list">' + sw('Checklist','') + sw('Members','') + sw('House','Rooms, contracts, problems') + sw('Budget and reimbursements','') + sw('Recruitment','') + sw('Votes','') + sw('Calendar','') + sw('Documents','') + sw('Housing lottery','', False) + sw('Chores','Not built yet', False, True) + '</ul>' + foot('Only a platform admin can turn a module on or off for a chapter. An off module is hidden from everyone there.')) +
 '</div><div class="col">' +
 card('Admins at this chapter', '<ul class="list">' + row(person('Jordan K.','Commander'),'', chip('Claimed 2 Sep','good')) + row(person('Ravi S.','Treasurer'),'', chip('Added by Jordan','idle')) + '</ul>' + foot('The first admin is set up when the chapter is onboarded. After that the chapter adds its own.'), '<button class="ghost" data-say="Link copied">New claim link</button>', new=True) +
 card('Look in on this chapter', '<div class="pad"><p class="meta">See the chapter the way its people do, to answer a question or check a setting.</p><div class="btnrow"><button class="ghost">As yourself</button><button class="ghost">As an officer</button><button class="ghost">As a member</button></div><p class="meta">This is a preview of the screens. It does not log you in as a real person, and some pages may show no data.</p></div>') +
 card('Details', '<ul class="fls">' + ''.join(f'<li class="fl"><span class="lbl">{a}</span><span class="val">{b}</span></li>' for a,b in [('National','Sigma Nu'),('School','MIT'),('Web address','rhocall.app/sigma-nu/epsilon-theta'),('Current term','Spring 2027 · 1 Feb to 21 May'),('Onboarded','2 Sep 2026'),('Address now','99 Bay State Rd · 38 beds'),('Addresses over time','4 since 1922')]) + '</ul>') +
 card('Pause this chapter', '<div class="pad"><p class="meta">Members can still sign in and read, but nothing can be changed. Use it when a chapter closes or stops using the app.</p><div class="btnrow"><button class="ghost danger" data-say="Paused">Pause Epsilon Theta</button></div></div>', new=True) +
 '</div></div>')

def nat(name, abbr, c1, c2, kind, year, n): return f'<a class="natc" data-open="pa:national"><span class="dots">{dot(c1)}{dot(c2)}</span><b>{name}</b><span class="meta">{abbr} · {kind} · founded {year}</span><span class="meta">{n}</span></a>'
p_nats = page('pa:nationals','National organizations','The fraternities and sororities chapters belong to',
 tools(find('Find a national'), sp(), f'<button class="act">Add a national organization</button> {NEW}') +
 '<div class="natgrid">' + nat('Sigma Nu','ΣΝ','#111111','#c9a227','Fraternity',1869,'2 chapters') + nat('Alpha Delta Rho','ΑΔΡ','#0b3d91','#d9d9d9','Fraternity',1904,'1 chapter') + '</div>' +
 '<p class="meta">Today a national can only be created from inside the onboarding form. The button above is new.</p>')

def lockrow(label, val, locked, hint=''): return f'<li class="swr"><div><b>{label}</b><span class="meta">{hint}</span></div><span class="btnrow">{inp(val,"half")}<button class="ghost xs {"sent" if locked else ""}" data-lock>{"Locked" if locked else "Chapters may change"}</button></span></li>'
p_nat = page('pa:national','Sigma Nu','National organizations › Sigma Nu · Fraternity · founded 1869',
 '<a class="more" data-nav="nationals">‹ Back to National organizations</a>' +
 '<div class="setgrid">' + subnav('Look and name','Words','Bid vote','New chapter defaults') + '<div class="col">' +
 pane(0, card('Look and name', '<div class="pad"><div class="formgrid">' + ff('Name', inp('Sigma Nu')) + ff('Short name', inp('ΣΝ')) + ff('Main colour', inp('#111111')) + ff('Second colour', inp('#c9a227')) + ff('Logo', inp('https://…/sigma-nu.svg'), True) + ff('Website', inp('https://www.sigmanu.org'), True) + '</div><div class="preview"><span class="crest" style="background:#111;color:#c9a227">ΣΝ</span><div><b>Preview</b><span class="meta">How the crest and colours appear in a chapter&rsquo;s sidebar</span></div></div><div class="btnrow"><button class="act" data-say="Saved">Save</button></div></div>')) +
 pane(1, card('Words this national uses', '<ul class="list">' + row('A new member is called','Set here and inherited by every chapter of this national', '<span class="btnrow">' + inp('Candidate','half') + inh('Every chapter uses this') + '</span>') + lockrow('A chapter is called','Chapter',False,'Platform default: Chapter') + lockrow('The house is called','House',False,'Platform default: House') + '</ul>' + foot('The word for a new member belongs to the national: chapters inherit it and cannot change it. What choosing rooms is called is each chapter&rsquo;s own setting, so it is not here.'))) +
 pane(2, card('Bid vote', '<ul class="list">' + row('A bid passes with','Of members voting', '<span class="btnrow">' + inp('Unanimous','half') + inh('Every chapter uses this') + '</span>') + '</ul>' + foot('Set by the national and applied to every chapter. Quorum is each chapter&rsquo;s own setting, so it is not here.'))) +
 pane(3, card('Modules switched on for a new chapter', '<ul class="list">' + sw('Checklist','') + sw('Members','') + sw('House','') + sw('Budget and reimbursements','') + sw('Recruitment','') + sw('Votes','', False) + '</ul>') + card('Chapter templates', tbl(['Template','Kind','Terms',''], [['<b>Residential chapter</b>','Has a house','Fall and Spring',chip('Default','good')],['Non-residential chapter','No house','Fall and Spring','']]) + foot('Read-only today. There is no screen to edit a template.'))) +
 '</div></div>')

p_onboard = page('pa:onboard','Onboard a chapter','Creates the chapter, its first term and its first admin in one step',
 '<div class="two wide"><div class="col">' +
 card('1 · National organization', '<div class="pad"><div class="formgrid">' + ff('Belongs to', sel('Sigma Nu','Alpha Delta Rho','A new national…'), True) + '</div></div>') +
 card('2 · The chapter', '<div class="pad"><div class="formgrid">' + ff('Chapter name', inp('Zeta Pi')) + ff('Web address', inp('zeta-pi'), hint='rhocall.app/sigma-nu/zeta-pi') + ff('School', sel('Riverside State University','MIT','Lakeshore University','Northfield College','Add a school…'), True) + ff('Start from', sel('Residential chapter','Non-residential chapter'), True, 'Sets the starting modules, roles and offices') + '</div></div>') +
 card('3 · First term', '<div class="pad"><div class="formgrid">' + ff('Term name', inp('Spring 2027'), True) + ff('Starts', '<input class="inp" type="date" value="2027-02-01">') + ff('Ends', '<input class="inp" type="date" value="2027-05-21">') + '</div></div>') +
 card('4 · First admin', '<div class="pad"><div class="formgrid">' + ff('Full name', inp('Morgan Ellis')) + ff('Email', inp('morgan@school.example')) + '</div><p class="meta">He gets full access to the chapter and adds everyone else. No email is sent: you pass him the link yourself.</p><div class="btnrow" data-createwrap><button class="act" data-create>Create the chapter</button></div>' +
 '<div class="markbox good" data-created hidden><b>Zeta Pi is ready</b><span class="meta">Give this link to Morgan Ellis. It works once, expires in 14 days, and is shown only now.</span><div class="btnrow"><code class="link">rhocall.app/claim/9f3k-72qa-x1mm</code><button class="ghost" data-copy>Copy</button></div></div></div>') +
 '</div><div class="col">' +
 card('What happens', '<ul class="ups">' + ''.join(f'<li class="up"><span class="day">{a}</span><div><b>{b}</b><span class="meta">{c}</span></div></li>' for a,b,c in [('1','You fill this in','About two minutes'),('2','Everything is created together','Chapter, main group, term and a place for the admin. If any part fails, nothing is created'),('3','You send the link','By text or email, your choice'),('4','He claims it','Sets a password and lands in the chapter as its admin'),('5','He sets the chapter up','Invites members, sets roles and dates')]) + '</ul>', flush=False) +
 card('Waiting to be claimed', '<ul class="list">' + row('Beta Chi','Chris A. · link expires in 3 days','<button class="ghost" data-say="New link copied">New link</button>') + '</ul>', new=True) +
 '</div></div>')

houses = [('Epsilon Theta chapter house','99 Bay State Rd','Epsilon Theta','Housing Corporation','19 rooms · 38 beds','2011 to now',chip('In use','good')),('Gamma Rho house','14 College Ave','Gamma Rho','Gamma Rho','11 rooms · 24 beds','1987 to now',chip('In use','good')),('Epsilon Theta, former','28 The Fenway','Epsilon Theta','Housing Corporation','14 rooms · 30 beds','1994 to 2011',chip('Moved out','idle')),('Epsilon Theta, former','259 St Paul St','Epsilon Theta','','','1968 to 1994',chip('Moved out','idle')),('Epsilon Theta, former','480 Beacon St','Epsilon Theta','','','1922 to 1968',chip('Moved out','idle'))]
p_houses = page('pa:houses','Houses','Every building a chapter lives in',
 tools(sel('All chapters','Epsilon Theta','Gamma Rho'), sel('All','In use','Moved out'), sp()) +
 card('Houses · 5', tbl(['House','Address','Chapter','Managed by','Size','Years','',''], [[f'<b>{a}</b>', b, c, d, e, f, g, '<a class="more">Rooms</a>'] for a,b,c,d,e,f,g in houses]) + foot('Read-only. A chapter can have several addresses over time; each keeps the years it was used. Rooms and beds are set up by the chapter or its housing corporation.')))

p_admins = page('pa:admins','Platform admins','People who can see and change everything',
 '<div class="two wide"><div class="col">' +
 card('Platform admins · 2', tbl(['Person','Email','Since',''], [[person('Alex M.','You'),'alex@rhocall.example','31 Mar 2026','<button class="ghost xs" data-rm>Remove</button>'],[person('Robin T.'),'robin@rhocall.example','26 Jul 2026','<button class="ghost xs" data-rm>Remove</button>']], 'admins') + foot('The last platform admin can never be removed.')) +
 '</div><div class="col">' +
 card('Add a platform admin', '<div class="pad">' + ff('Email of someone who already has an account', inp('')) + '<div class="btnrow"><button class="act" data-say="Added">Add</button></div><p class="meta">Give this to very few people. A platform admin can open every chapter and change any setting.</p></div>') +
 '</div></div>')

def integ(name, what, ok, detail): return f'<section class="card"><div class="cardhead"><h4>{name}</h4>{chip("Connected","good") if ok else chip("Not set up","warn")}</div><div class="pad"><p class="meta">{what}</p><p class="meta">{detail}</p></div></section>'
p_integ = page('pa:integrations','Integrations','Outside services the platform relies on',
 '<div class="natgrid">' + integ('Email','Sends invitations, reminders and notices.',True,'Sending from notices@rhocall.example') + integ('File storage','Keeps receipts, photos and documents.',True,'Private storage, 2.1 GB used') + integ('Error reports','Tells you when something breaks for a user.',False,'Needs a key added on the server.') + integ('QuickBooks','Would send approved reimbursements to the books.',False,'Not connected. No chapter uses it yet.') + '</div>' +
 '<p class="meta">Read-only. Keys are set on the server and are never shown or stored here.</p>')

p_settings = page('pa:settings','Platform settings','Defaults every national and chapter starts from',
 '<div class="setgrid">' + subnav('Product','New chapter defaults','Words and voting','Billing') + '<div class="col">' +
 pane(0, card('Product', '<div class="pad"><div class="formgrid">' + ff('Product name', inp('Rho Call'), hint='Working title') + ff('Support email', inp('help@rhocall.example')) + ff('Logo', inp('https://…/logo.svg'), True) + ff('Main web address', inp('rhocall.app'), True) + '</div><div class="btnrow"><button class="act" data-say="Saved">Save</button></div></div>')) +
 pane(1, card('Modules switched on for a new group', '<ul class="list">' + sw('Checklist','') + sw('Members','') + sw('Calendar','') + sw('Documents','') + sw('House','', False) + sw('Budget and reimbursements','', False) + sw('Recruitment','', False) + sw('Votes','', False) + '</ul>' + foot('A national can change these for its own chapters.'))) +
 pane(2, card('Words and voting', tbl(['Setting','Who sets it','Starting value'], [['<b>A new member is called</b>','The national', inp('New member','half')],['<b>A bid passes with</b>','The national', sel('Two thirds','Unanimous','A majority')],['<b>Choosing rooms is called</b>','Each chapter', inp('Room draw','half')],['<b>Quorum</b>','Each chapter', sel('Half','Two thirds','Three quarters')]]) + foot('These are only starting values. The national or the chapter that owns a setting can change it.'))) +
 pane(3, card('Billing', '<div class="pad"><p class="meta">Not built. The plan is recorded but there is no charging, invoices or payment screen.</p></div>', chip('Groundwork only','idle'))) +
 '</div></div>')

log = [('Today 9:14 am','Alex M.','Created chapter Beta Chi','Sigma Nu'),('Yesterday','Jordan K.','Made Ravi S. an admin','Epsilon Theta'),('Yesterday','Alex M.','Switched Housing lottery off','Epsilon Theta'),('Mon 7 Dec','Robin T.','Locked &ldquo;A new member is called&rdquo;','Sigma Nu'),('Fri 4 Dec','Alex M.','Looked in on a chapter as an officer','Gamma Rho')]
p_log = page('pa:log','Activity log','Who changed what, across the platform',
 tools(sel('Everyone','Platform admins','Chapter admins'), sel('All chapters','Epsilon Theta','Beta Chi','Gamma Rho'), sel('Last 30 days','Last 7 days','All time'), sp()) +
 card('Recent changes', tbl(['When','Who','What','Where'], [[f'<span class="meta">{a}</span>', person(b), c, d] for a,b,c,d in log]) + foot('Not built. Nothing records these changes today.'), new=True))

# ================= Chapter admin =================
people_rows = [[person('Jordan K.','Commander'),chip('Admin','accent'),'Brother',chip('Signed in today','good'),'<a class="more">Open</a>'],[person('Ravi S.','Treasurer'),chip('Admin','accent'),'Brother',chip('Signed in today','good'),'<a class="more">Open</a>'],[person('Sam R.','Social chair'),'','Brother',chip('Signed in 2 days ago','good'),'<a class="more">Open</a>'],[person('Owen G.'),'','Candidate',chip('Invited · not joined','warn'),'<button class="ghost xs" data-say="Sent again">Send again</button>'],[person('Luke H.'),'','Candidate',chip('Not invited','idle'),'<button class="ghost xs" data-say="Invited">Invite</button>']]
perm_cols = ['Vote','Hold office','View roster','View money','Submit receipts','View minutes']
def perm(name, color, vals): return [f'<span class="rn">{dot(color)}<b>{name}</b></span>'] + [('<span class="tick">✓</span>' if v else '<span class="meta">–</span>') for v in vals] + ['<a class="more">Edit</a>']
roll = [('Officer elections held',True,'Sun 2 May'),('Next term created',True,'Fall 2027 · 1 Sep to 17 Dec'),('Offices handed over',False,'5 of 9 filled for next term'),('Checklist copied to next term',False,''),('Recruitment comments cleared',False,'Private notes on prospects are deleted'),('Budget opened for next term',False,''),('Next term switched on',False,'Do this last')]
c_settings = page('ca:settings','Settings','Epsilon Theta · admins only',
 '<div class="setgrid">' + subnav('Chapter details','People and access','Roles','Standings','Offices','Terms and rush dates','Words and voting','Modules','Who we work with','End of term','Change requests','Activity log') + '<div class="col">' +
 pane(0, card('Chapter details', '<div class="pad"><div class="formgrid">' + ff('Name', inp('Epsilon Theta')) + ff('Kind', sel('Chapter','Colony')) + ff('Web address', '<input class="inp" value="epsilon-theta" disabled>', True, 'Set when the chapter was created. Ask the platform admin to change it.') + ff('School', '<input class="inp" value="MIT" disabled>') + ff('National', '<input class="inp" value="Sigma Nu" disabled>') + '</div><div class="btnrow"><button class="act" data-say="Saved">Save</button></div></div>') + card('Addresses', tbl(['Address','From','To',''], [['<b>99 Bay State Rd</b>','2011','',chip('Current','good')],['28 The Fenway','1994','2011',''],['259 St Paul St','1968','1994',''],['480 Beacon St','1922','1968','']]) + foot('A chapter can move. Each address keeps its dates, and rooms, contracts and house problems belong to the address they happened at.'), '<button class="ghost">We moved: add an address</button>')) +
 pane(1, '<div class="stats">' + stat('38','active members') + stat('35','have signed in') + stat('2','invited, not joined') + stat('1','not invited yet') + '</div>' +
   card('People and access', tbl(['Person','Access','Role','Account',''], people_rows) + foot('Showing 5 of 38. An admin can change every setting on this page. Everyone else gets what their role, standing and office allow.'), '<span class="btnrow"><button class="ghost">Import a list</button><button class="act">Invite someone</button></span>', new=True) +
   card('Admins', '<ul class="list">' + row(person('Jordan K.','Commander'),'', chip('First admin','idle')) + row(person('Ravi S.','Treasurer'),'', '<button class="ghost xs" data-say="Removed">Remove admin</button>') + '</ul>' + foot('Keep at least two, so the chapter is never locked out.'), '<button class="ghost">Make someone an admin</button>', new=True)) +
 pane(2, card('Roles', tbl(['Role'] + perm_cols + [''], [perm('Brother','#2747d4',[1,1,1,1,1,1]), perm('Candidate','#c9a227',[0,0,1,0,1,0]), perm('Alumnus','#6b7280',[0,0,1,0,0,1]), perm('Advisor','#1f7a4d',[0,0,1,1,0,1])], 'perm') + foot('A role is what someone is. A person with two roles gets the most generous of them. Also set per role: attend events, speak at meetings, view documents.'), '<button class="act">Add a role</button>')) +
 pane(3, card('Standings', tbl(['Standing','Access','Vote','Hold office','Attend events',''], [['<span class="rn">' + dot("#1f7a4d") + '<b>Active</b></span>','As the role allows','–','–','–','<a class="more">Edit</a>'],['<span class="rn">' + dot("#c9a227") + '<b>On probation</b></span>','As the role allows',chip('Off','late'),chip('Off','late'),'–','<a class="more">Edit</a>'],['<span class="rn">' + dot("#6b7280") + '<b>Away for the term</b></span>','Limited',chip('Off','late'),chip('Off','late'),chip('Off','late'),'<a class="more">Edit</a>'],['<span class="rn">' + dot("#b3261e") + '<b>Suspended</b></span>','Read only',chip('Off','late'),chip('Off','late'),chip('Off','late'),'<a class="more">Edit</a>'],['<span class="rn">' + dot("#111") + '<b>Expelled</b></span>','None',chip('Off','late'),chip('Off','late'),chip('Off','late'),inh('Fixed')]]) + foot('A standing is how someone stands right now. It can only take away from what the role allows, never add.'), '<button class="act">Add a standing</button>')) +
 pane(4, card('Offices', tbl(['Office','Kind','How chosen','Held by','Can manage',''], [['<b>Commander</b>','Executive','Elected',person('Jordan K.'),'Everything','<a class="more">Edit</a>'],['<b>Lt. Commander</b>','Executive','Elected',person('Marcus L.'),'Exec meetings','<a class="more">Edit</a>'],['<b>Treasurer</b>','Executive','Elected',person('Ravi S.'),'Budget, reimbursements','<a class="more">Edit</a>'],['<b>House manager</b>','Officer','Elected',person('Theo W.'),'House, chores, contracts','<a class="more">Edit</a>'],['<b>Rush chair</b>','Officer','Appointed',person('Eli T.'),'Recruitment','<a class="more">Edit</a>'],['<b>Community service chair</b>','Committee','Appointed',chip('Open','warn'),'Service events','<a class="more">Edit</a>']]) + foot('The &ldquo;Can manage&rdquo; column is new: today an office is a title only, and what an officer can manage is not set here.'), '<button class="act">Add an office</button>')) +
 pane(5, card('Terms', tbl(['Term','Starts','Ends','',''], [['<b>Spring 2027</b>','1 Feb','21 May',chip('Current','good'),'<a class="more">Edit</a>'],['Fall 2027','1 Sep','17 Dec',chip('Next','idle'),'<a class="more">Edit</a>'],['Fall 2026','2 Sep','18 Dec',chip('Closed','idle'),'']]), '<button class="act">Add a term</button>') +
   card('Rush period', '<ul class="list">' + row('Rush runs','Rush tools and the Rush tab on phones appear between these dates. Prospects can be added all year.','<span class="dates"><input class="sel" type="date" value="2027-02-06"> to <input class="sel" type="date" value="2027-02-14"></span>') + '</ul>')) +
 pane(6, card('Words and voting', '<ul class="list">' + row('A new member is called','Inherited from Sigma Nu', '<span class="btnrow"><input class="inp half" value="Candidate" disabled>' + inh('Set by Sigma Nu') + '</span>') + row('A bid passes with','Inherited from Sigma Nu · of members voting', '<span class="btnrow"><input class="inp half" value="Unanimous" disabled>' + inh('Set by Sigma Nu') + '</span>') + row('Choosing rooms is called','Your chapter&rsquo;s own setting', inp('Room lottery','half')) + row('Quorum','Your chapter&rsquo;s own setting · of active members', sel('Two thirds','Half','Three quarters')) + row('The house is called','From Sigma Nu: House', '<span class="btnrow">' + inp('The Castle','half') + '<button class="ghost xs" data-say="Reset">Reset</button></span>') + '</ul><div class="pad"><div class="btnrow"><button class="act" data-say="Saved">Save</button></div></div>' + foot('Two of these belong to the national and cannot be changed here. The rest are yours.'))) +
 pane(7, card('Modules', '<ul class="list">' + sw('Checklist','Requirements each member owes per term', True, True) + sw('Members','Roster and profiles', True, True) + sw('House','Rooms, contracts, problems, visits, door codes', True, True) + sw('Budget and reimbursements','Proposals, the vote, receipts', True, True) + sw('Recruitment','Prospects all year, rush tools during the rush period', True, True) + sw('Votes','Motions and elections', True, True) + sw('Housing lottery','', False, True) + '</ul>' + foot('Set by the platform admin. Today a chapter admin cannot switch a module on or off; ask if you need one changed.'), chip('Set by the platform','idle'))) +
 pane(8, card('Who we work with', tbl(['Group','What it is to us','What it can see',''], [['<b>Housing Corporation</b>','Oversees the chapter','Roster, house problems, rooms and contracts','<a class="more">Change</a>'],['<b>Advisory Board</b>','Advises the chapter','Roster, documents','<a class="more">Change</a>'],['<b>FCI</b>','Facilities contractor','House problems only','<a class="more">Change</a>']]) + foot('Not built. The connections exist in the database but there is no screen for them, and what each group can see needs changes that are written but not applied. FCI as a kind of group still needs your sign-off.'), new=True)) +
 pane(9, card('End of term · Spring 2027 to Fall 2027', '<div class="pad"><div class="row"><b>2 of 7 steps done</b><span class="meta">Term ends Fri 21 May</span></div><div class="bar"><span style="width:28%"></span></div></div><ul class="list">' + ''.join(row(a, c, chip('Done','good') if d else '<button class="ghost xs" data-say="Done">Do this</button>') for a,d,c in roll) + '</ul>')) +
 pane(10, card('Change requests · 2', '<ul class="list" data-reqs>' + row(person('Sam R.'),'Wants his major changed to Course 6-9','<span class="btnrow"><button class="act xs" data-rm>Approve</button><button class="ghost xs" data-rm>Decline</button></span>') + row(person('Dev P.'),'Wants his graduation year changed to 2030','<span class="btnrow"><button class="act xs" data-rm>Approve</button><button class="ghost xs" data-rm>Decline</button></span>') + '</ul>' + foot('Members ask to change details they cannot edit themselves.'))) +
 pane(11, card('Activity log', tbl(['When','Who','What'], [['<span class="meta">Today 10:02 am</span>',person('Jordan K.'),'Changed the rush dates'],['<span class="meta">Yesterday</span>',person('Jordan K.'),'Made Ravi S. an admin'],['<span class="meta">Yesterday</span>',person('Alex M.','Platform admin'),'Switched Housing lottery off'],['<span class="meta">Mon 7 Dec</span>',person('Ravi S.'),'Edited the Candidate role']]) + foot('Not built. Nothing records these changes today.'), new=True)) +
 '</div></div>')

PAGES = p_over + p_chapters + p_chapter + p_nats + p_nat + p_onboard + p_houses + p_admins + p_integ + p_settings + p_log + c_settings

side = f'''<aside class="side">
  <div class="org pa-only"><span class="crest" style="background:var(--ink);color:var(--bg)">ρ</span><span class="orgname"><b>Rho Call</b><em>Platform admin</em></span></div>
  <div class="org ca-only"><span class="crest">ΕΘ</span><span class="orgname"><b>Epsilon Theta</b><em>Sigma Nu · MIT</em></span><span class="chev">▾</span></div>
  <nav class="pa-only">
    {nav('overview','Overview','home',on=True)}
    <h5>Chapters</h5>
    {nav('chapters','Chapters','people')}{nav('nationals','National organizations','globe')}{nav('onboard','Onboard a chapter','plus',badge='1')}{nav('houses','Houses','house')}
    <h5>Platform</h5>
    {nav('admins','Platform admins','key')}{nav('integrations','Integrations','plug',badge='1')}{nav('settings','Settings','gear')}{nav('log','Activity log','log')}
    <h5>&nbsp;</h5><a class="ni" data-view="ca">{ic('back')}<span>Back to the app</span></a>
  </nav>
  <nav class="ca-only">
    <a class="ni">{ic('home')}<span>Home</span></a><a class="ni">{ic('check')}<span>Checklist</span></a>
    <h5>Chapter</h5><a class="ni">{ic('rush')}<span>Recruitment</span></a><a class="ni">{ic('people')}<span>Members</span></a><a class="ni">{ic('cal')}<span>Calendar</span></a><a class="ni">{ic('vote')}<span>Votes</span></a><a class="ni">{ic('doc')}<span>Documents</span></a>
    <h5>House and money</h5><a class="ni">{ic('house')}<span>House</span></a><a class="ni">{ic('money')}<span>Budget</span></a><a class="ni">{ic('back')}<span>Reimbursements</span></a>
    <h5>Admins</h5>{nav('settings','Settings','gear',badge='2',on=True)}
  </nav>
  <div class="me"><span class="pa-only">{av('Alex M.',True)}</span><span class="ca-only">{av('Jordan K.',True)}</span>
    <span class="orgname"><b class="pa-only">Alex M.</b><b class="ca-only">Jordan K.</b><em class="pa-only">Platform admin</em><em class="ca-only">Commander · admin</em></span></div>
</aside>'''
top = f'''<header class="top"><div class="hello" data-pagehead><h2></h2><span class="meta"></span></div>
  <label class="search">{ic('search')}<input placeholder="Find a chapter, person or page" aria-label="Search"></label>
  <button class="bell" aria-label="Notifications">{ic('bell')}<i>2</i></button></header>'''

extra = '''
body:not(.v-pa) .pa-only, body:not(.v-ca) .ca-only { display: none !important; }
.side .org { display: flex; align-items: center; gap: 10px; padding: 8px; } .newtag { margin-left: 6px; font-size: 10.5px; vertical-align: 2px; }
.natgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; } .natc { display: flex; flex-direction: column; gap: 4px; padding: 16px; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); cursor: pointer; } .natc b { font-size: 16px; } .dots { display: flex; gap: 4px; margin-bottom: 6px; }
.cdot { display: inline-block; width: 12px; height: 12px; border-radius: 50%; border: 1px solid var(--line); vertical-align: -1px; } .dots .cdot { width: 18px; height: 18px; }
.preview { display: flex; align-items: center; gap: 12px; padding: 12px; border: 1px dashed var(--line); border-radius: 12px; } .preview b { display: block; }
.ff small { color: var(--muted); font-size: 12.5px; } .inp:disabled { background: var(--bg); color: var(--muted); } code.link { font: 600 13.5px var(--mono, monospace); padding: 7px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); }
.rn { display: flex; align-items: center; gap: 8px; white-space: nowrap; } .ghost.danger { color: var(--late); border-color: var(--late); } .tick { color: var(--good); font-weight: 700; } .tbl.perm td:not(:first-child), .tbl.perm th:not(:first-child) { text-align: center; }
.page .pane > .more { align-self: flex-start; } [data-subpane].col { display: flex; flex-direction: column; gap: 18px; } [data-subpane][hidden] { display: none !important; } .markbox[hidden] { display: none; }
.setgrid .subnav i { float: right; font-style: normal; font-size: 12px; color: var(--muted); }
'''
js = r'''
(function () {
  var b = document.body, q = function (s) { return document.querySelector(s); }, qa = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  function show(key) { qa('.page').forEach(function (p) { p.hidden = p.dataset.page !== key; }); var pg = q('[data-page="' + key + '"]'), h = q('[data-pagehead]'); h.querySelector('h2').textContent = pg.dataset.title; h.querySelector('.meta').textContent = pg.dataset.subt;
    var sc = key.split(':')[0], name = key.split(':')[1]; name = name === 'chapter' ? 'chapters' : name === 'national' ? 'nationals' : name;
    qa('.side nav.' + sc + '-only .ni[data-nav]').forEach(function (x) { x.classList.toggle('on', x.dataset.nav === name); });
    q('.chrome span').textContent = sc === 'pa' ? 'rhocall.app/platform-admin' + (name === 'overview' ? '' : '/' + name) : 'rhocall.app/sigma-nu/epsilon-theta/chapter/admin'; q('.mainc').scrollTop = 0; }
  function view(v) { b.classList.remove('v-pa', 'v-ca'); b.classList.add('v-' + v); qa('.ctl [data-view]').forEach(function (x) { x.classList.toggle('on', x.dataset.view === v); }); show(v === 'pa' ? 'pa:overview' : 'ca:settings'); }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, a'); if (!t) return;
    if (t.dataset.view) return view(t.dataset.view);
    if (t.dataset.nav) return show((b.classList.contains('v-pa') ? 'pa' : 'ca') + ':' + t.dataset.nav);
    if (t.dataset.open) return show(t.dataset.open);
    if (t.dataset.sub !== undefined) { [].forEach.call(t.parentNode.children, function (x) { x.classList.toggle('on', x === t); }); [].forEach.call(t.closest('[data-page]').querySelectorAll('[data-subpane]'), function (p) { p.hidden = p.dataset.subpane !== t.dataset.sub; }); return; }
    if (t.hasAttribute('data-sw')) { t.classList.toggle('on'); t.setAttribute('aria-pressed', t.classList.contains('on')); return; }
    if (t.hasAttribute('data-lock')) { var on = t.classList.toggle('sent'); t.textContent = on ? 'Locked' : 'Chapters may change'; return; }
    if (t.dataset.say) { t.textContent = t.dataset.say; t.classList.add('sent'); return; }
    if (t.hasAttribute('data-copy')) { t.textContent = 'Copied'; t.classList.add('sent'); return; }
    if (t.hasAttribute('data-create')) { q('[data-createwrap]').hidden = true; q('[data-created]').hidden = false; return; }
    if (t.hasAttribute('data-rm')) { var r = t.closest('tr') || t.closest('li'), box = r.parentNode; if (box.children.length < 2 && r.tagName === 'TR') { t.textContent = 'Last one'; t.disabled = true; return; } r.remove(); return; }
  });
  view('pa');
})();
'''
html = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rho Call admin mockup</title>
<meta name="claude:search" content="A design mockup of the two admin areas of a chapter management app on a laptop. The platform admin sees every chapter, onboards a new one, manages national organizations, houses, platform admins, integrations and defaults. The chapter admin sees one chapter's settings: people and access, roles, standings, offices, terms, words, modules, partner groups, end of term and change requests. New items are tagged. Uses made-up people.">
{head_links}<style>{css}{extra}</style></head>
<body class="v-pa">
<main>
<header>
  <p class="eyebrow">Mockup · made-up people · 12 Dec 2026</p>
  <h1>The two admins</h1>
  <p class="lede">The platform admin runs Rho Call itself and sees every chapter. A chapter admin runs one chapter. Most of this already exists in the app; anything tagged New does not. Switch between them, then click around inside the window.</p>
</header>
<div class="ctl"><label>View as <span class="seg"><button data-view="pa" class="on">Platform admin</button><button data-view="ca">Chapter admin</button></span></label></div>
<div class="scroll"><div class="win">
  <div class="chrome"><u></u><u></u><u></u><span>rhocall.app/platform-admin</span></div>
  <div class="app">{side}<div class="mainc">{top}{PAGES}</div></div>
</div></div>
<section class="col">
  <h2 class="sec">What is built, and what this adds</h2>
  <div class="notes">
    <div class="card"><h3>Platform admin: mostly built</h3><p>Overview numbers, the list of nationals and their branding, words and voting rules with locks, the one-step onboarding form with a claim link, houses, platform admins, integrations and platform settings all exist. They have not been clicked through with test accounts.</p></div>
    <div class="card"><h3>Platform admin: new here</h3><p>A &ldquo;Needs your attention&rdquo; list, a page for one chapter (groups, admins, a new claim link, pause), member counts and status on the chapter list, a button to add a national, a list of chapters waiting to be claimed, and an activity log. The internal build-progress page is left out of the sidebar.</p></div>
    <div class="card"><h3>Chapter admin: built</h3><p>Chapter details, roles with their permissions, standings, offices, terms and rush dates, words inherited from the national, the end-of-term steps and change requests.</p></div>
    <div class="card"><h3>Chapter admin: new here</h3><p>People and access (invite, import a list, see who has joined, name admins), what each office can manage, Who we work with, and an activity log. None of these have a screen today.</p></div>
    <div class="card"><h3>Three known faults in what is built</h3><p>Found in an earlier review and not yet fixed: adding a platform admin by email can match the wrong account; creating a new national during onboarding can leave a half-made national behind if the rest fails; and two people removing platform admins at the same moment can remove the last one.</p></div>
    <div class="card"><h3>Questions for you</h3><p>Should a chapter admin be able to switch modules on and off, or only the platform admin as today? Should pausing a chapter exist? Should &ldquo;look in on a chapter&rdquo; stay a preview, or become a real support sign-in that is recorded?</p></div>
  </div>
</section>
</main>
<script>{js}</script>
</body></html>'''
open('index.html', 'w').write(html)
print(len(html))
