const main=document.querySelector('#main'),dialog=document.querySelector('#login'),account=document.querySelector('#account')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const range=(n,start=0)=>Array.from({length:n},(_,i)=>i+start)
const date=s=>new Date(s).toLocaleString()
const art=s=>s?(s.startsWith('/media/')?s:'/art/'+encodeURIComponent(s)):''
const route=()=>location.hash.slice(1)||'home'
const button=(text,attr='',cls='')=>`<button type="button" class="${cls}" ${attr}>${esc(text)}</button>`
const move=(n,text=n)=>button(text,`data-move="${esc(JSON.stringify(n))}"`)
const moves=(values)=>values.map(x=>move(x)).join('')
const opt=(...values)=>values.map((v,i)=>move(i,v)).join('')
let me,lobby,profile,current,selection,pending=false,page=0,category='Popular Games',banner=0,toastTimer,refreshAfterLogin
let fixtures=[], fixtureStatus, fixtureUnavailable=false
const categories=['Popular Games','Cricket','Arcade','Card Games','Board Games','Virtual Sports','Fishing Games','Number Puzzles','Skill Games','New Games','Recently Played','Favourite Games']
const fixtureTabs={live:'Live',scheduled:'Upcoming',completed:'Results'}
function toast(text){const el=document.querySelector('#toast');el.textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.textContent='',3500)}
async function api(path,body){
 const r=await fetch('/api'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const value=await r.json()
 if(!r.ok)throw Object.assign(new Error(value.error),{status:r.status})
 return value
}
async function identity(){
 const u=await api('/me')
 me=u.id?u:null
 account.textContent=me?'Profile':'Log in'
 document.querySelector('#balance span').textContent=me?me.pts.toLocaleString()+' PTS':'PTS'
}
function signIn(after){refreshAfterLogin=after;dialog.querySelector('.form-error').textContent='';dialog.showModal()}
account.onclick=()=>me?location.hash='profile':signIn()
dialog.querySelector('.close').onclick=()=>dialog.close()
document.querySelector('#login-form').onsubmit=async e=>{
 e.preventDefault()
 try{
  await api('/login',Object.fromEntries(new FormData(e.target)))
  e.target.reset();dialog.close();await identity()
  if(refreshAfterLogin)await refreshAfterLogin();else await render()
 }catch(err){dialog.querySelector('.form-error').textContent=err.message}
}
const colors=['#207a73','#3d5579','#376b5c','#2e6189','#40766a','#407584','#775781','#42687d']
function cards(list){
 return `<div class="grid">${list.map((g,i)=>`<a href="#game/${esc(g.id)}" class="card"><div class="thumb" style="--tone:${colors[i%colors.length]}">${g.art?`<img src="${esc(art(g.art))}" alt="" loading="lazy">`:`<span>${esc(g.icon)}</span>`}</div><strong>${esc(g.name)}</strong></a>`).join('')}</div>`
}
const defaults=[
 {title:'Cricket match centre',subtitle:'Follow fixtures, check live scores and play with virtual points.',href:'#cricket',action:'Open cricket',symbol:'🏏'},
 {title:'Chase the target',subtitle:'Pick your shot and score the runs before the over ends.',game:'cricket',action:'Open cricket challenge',symbol:'⚡'},
 {title:'Play the classics',subtitle:'Take on the computer in a full game of chess.',game:'chess',action:'Open chess',symbol:'♞'}
]
function hero(){
 const items=(lobby.settings.banners?.length?lobby.settings.banners:defaults).filter(b=>b.href||lobby.games.some(g=>g.id===b.game))
 if(!items.length)return ''
 const b=items[banner%items.length]
 const href=b.href||'#game/'+b.game
 return `<section class="hero"><div class="hero-copy"><h1>${esc(b.title)}</h1><p>${esc(b.subtitle)}</p><a class="pill gold" href="${esc(href)}">${esc(b.action||'Open game')}</a></div><div class="orb" aria-hidden="true">${b.art?`<img src="${esc(art(b.art))}" alt="">`:esc(b.symbol||'✦')}</div><div class="dots">${items.map((_,i)=>`<button aria-label="Banner ${i+1}" data-banner="${i}" class="${i===banner%items.length?'active':''}"></button>`).join('')}</div></section>`
}

function score(m, innings){
 const balls=m.balls.filter(ball=>ball.innings===innings)
 return {
  runs:balls.reduce((sum,ball)=>sum+ball.runs,0),
  wickets:balls.filter(ball=>ball.wicket).length,
  overs:Math.floor(balls.length/6)+'.'+balls.length%6,
  played:balls.length>0
 }
}

function fixtureBoard(limit=6){
 const status=fixtureStatus||(fixtures.some(m=>m.status==='live')?'live':'scheduled')
 const matches=fixtures.filter(m=>m.status===status)
 if(status==='scheduled')matches.sort((a,b)=>a.starts.localeCompare(b.starts))
 const message=fixtureUnavailable?'Scores are temporarily unavailable.':{live:'No matches in play.',scheduled:'No fixtures scheduled yet.',completed:'No completed matches yet.'}[status]
 return `<section class="fixture-board" aria-labelledby="fixture-title"><div class="board-heading"><h2 id="fixture-title">Cricket fixtures</h2><a href="#cricket">Match centre</a></div><div class="board-tabs" aria-label="Filter fixtures">${Object.entries(fixtureTabs).map(([key,label])=>button(label,`data-fixture="${key}" aria-pressed="${status===key}"`,status===key?'active':'')).join('')}</div>${
  matches.length?matches.slice(0,limit).map(m=>{
   const cell=(innings,label,cls)=>{
    const s=score(m,innings)
    return `<span class="fixture-score ${cls}">${s.played?`${s.runs}/${s.wickets}`:label}<small>${s.played?`${s.overs} ov`:innings===1?'Team 1':'Team 2'}</small></span>`
   }
   return `<a class="fixture-row" href="#match/${esc(m.id)}"><span><strong>${esc(m.home)} vs ${esc(m.away)}</strong><small>${esc(m.format)} · ${esc(status==='scheduled'?date(m.starts):fixtureTabs[status])}</small></span>${cell(1,'Home','')}${cell(2,'Away','away')}</a>`
  }).join(''):`<p class="board-empty">${message}</p>`
 }</section>`
}

function home(all){
 const list=lobby.games
 const recent=new Set(profile?.history.map(r=>r.game)||[])
 const filtered=category==='Popular Games'?(all?list:list.slice(0,10)):category==='New Games'?[...list].reverse().slice(0,5):category==='Recently Played'?list.filter(g=>recent.has(g.id)):category==='Favourite Games'?list.filter(g=>profile?.favorites.includes(g.id)):list.filter(g=>g.category===category)
 const notices=(lobby.settings.maintenance?'<p class="notice">Maintenance is in progress. Game browsing is available.</p>':'')+(lobby.settings.announcement?`<p class="notice">${esc(lobby.settings.announcement)}</p>`:'')
 const gamesSection=`<div class="categories" aria-label="Game categories">${categories.map(c=>button(c,`data-category="${esc(c)}" aria-pressed="${c===category}"`,c===category?'active':'')).join('')}</div><div class="section-heading"><h2>${all&&category==='Popular Games'?'All games':esc(category)}</h2>${category==='Cricket'?'<a href="#cricket">Live scores</a>':!all?'<a href="#games">View all</a>':''}</div>${filtered.length?cards(filtered):'<p class="muted">No games in this section yet.</p>'}`
 if(all)return notices+gamesSection
 return `<div class="lobby-layout"><div>${hero()}${notices}${fixtureBoard()}${gamesSection}</div><aside class="arena-links"><h2>Browse the arena</h2><a href="#cricket">Cricket match centre</a><a href="#games">All games</a><a href="#games/Arcade">Arcade</a><a href="#games/Virtual%20Sports">Virtual sports</a><a href="#history">Game history</a></aside></div>`
}
const icons=['🍒','🍇','🍉','🍋','🍊','🍓']
function tileGrid(cells,cols,selected,cls=''){
 return `<div class="tiles ${cls}" style="--cols:${cols}">${cells.map((cell,i)=>`<button type="button" aria-label="${esc(cell.label||'Tile '+(i+1))}" data-tile="${i}" class="${esc((cell.cls||'')+(selected===i?' chosen':''))}">${esc(cell.text)}</button>`).join('')}</div>`
}
function renderBoard(id,s,playing){
 const big=(text)=>`<div class="big">${esc(text)}</div>`
 const read=(text)=>`<div class="readout">${esc(text)}</div>`
 const simple=(text,choices='',status='')=>[big(text)+(status?read(status):''),choices]
 switch(id){
  case 'k3': return simple((s.dice||[2,4,5]).map(x=>'⚀⚁⚂⚃⚄⚅'[x-1]).join(' '),moves(range(16,3)),s.dice?'Sum '+s.dice.reduce((a,b)=>a+b,0):'Predict the sum')
  case '5d': case 'trx': return simple((s.digits||range(id==='5d'?5:8)).join(' '),moves(range(10)),id==='5d'?'Five digit reels':'Round code')
  case 'flight': return simple(s.crashed?'✹':'✈',moves(['Climb','Land']),s.crashed?'Flight ended':s.level?'Altitude '+s.level+' · Land for '+(s.level+1)+'×':'Ready for takeoff')
  case 'spin': case 'wheel': return [`<div class="wheel ${s.result!==undefined?'spun':''}"><span>${esc(s.result??'◈')}</span></div>`,moves(id==='spin'?['Red','Black','Gold']:range(6,1))]
  case 'fishing': return [`<div class="lanes water">${range(3).map(i=>`<div>${s.fish===i?'🐟':s.lane===i?'🫧':'≈'}</div>`).join('')}</div>`,opt('Cast left','Cast center','Cast right')]
  case 'plinko': return [`<div class="plinko">${range(9).map(row=>`<div class="peg-row">${range(7+row).map((_,i)=>`<span class="peg ${s.path?.[row]===i?'hit':''}" style="animation-delay:${row*35}ms"></span>`).join('')}</div>`).join('')}${s.slot!==undefined?read('Slot '+s.slot):''}</div>`,[3,4,5].map((i,n)=>move(i,'Lane '+(n+1))).join('')]
  case 'penalty': return [`<div class="lanes">${range(3).map(i=>`<div>${s.keeper===i?'🧤':s.target===i?'⚽':'┆'}</div>`).join('')}</div>`+read((s.goals||0)+' goals · '+(s.shots||0)+'/5 shots'),opt('Shoot left','Shoot center','Shoot right')]
  case 'cricket': case 'super-over': return simple(s.last===-1?'✕':s.last===undefined?'🏏':s.last,opt('Defend','Drive','Loft'),`${s.runs||0}/${s.wickets||0} · ${s.balls||0} balls · Target ${id==='cricket'?14:20}`)
  case 'rps': return simple(s.last?s.last.map(i=>['✊','✋','✌'][i]).join('  '):'✊ ✋ ✌',opt('Rock','Paper','Scissors'),`You ${s.player||0} · ${s.cpu||0} CPU`)
  case 'mines': return [tileGrid(range(25).map(i=>({text:s.mines?.includes(i)?'✹':s.open?.includes(i)?'◆':'·',cls:s.mines?.includes(i)?'danger':s.open?.includes(i)?'revealed':''})),5,selection),s.open?.length?move('Collect','Collect ('+(s.open.length+1)+'×)'):'']
  case 'memory': return [tileGrid((s.board||range(12).map(()=>null)).map((x,i)=>({text:x===null?'▧':icons[x],cls:s.matched?.includes(i)?'revealed':''})),4,selection)+read((s.flips||0)+'/16 flips'), '']
  case 'puzzle': return [tileGrid((s.board||[1,2,3,4,6,0,7,5,8]).map(x=>({text:x||'',cls:x?'':'blank',label:x?'Tile '+x:'Empty'})),3,selection)+read((s.moves||0)+' moves'),'']
  case 'fruit': return [tileGrid((s.board||range(25).map(i=>icons[i%6])).map(x=>({text:x})),5,selection)+read((s.score||0)+'/3 matches · '+(s.moves||0)+'/15 moves'),'']
  case 'rummy': {
   const rank=['A','2','3','4','5','6','7','8','9','10','J','Q','K']
   const suit=['♠','♥','♣','♦']
   const hand=s.hand||[9,26,43]
   const face=(x,i,interactive)=>`<button type="button" ${interactive?`data-move="${i}"`:''} class="playing-card ${Math.floor(x/13)%2?'red':''}">${rank[x%13]}<b>${suit[Math.floor(x/13)]}</b></button>`
   return [`<div class="hand">${hand.map((x,i)=>face(x,i,hand.length===4)).join('')}</div>`+read(s.discard===undefined?'Your hand':'Discard '+rank[s.discard%13]+suit[Math.floor(s.discard/13)]),hand.length===3?moves(['Draw','Take discard']):'']
  }
  case 'chess': {
   const fen=(s.fen||'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR').split(' ')[0]
   const unicode={p:'♟',n:'♞',b:'♝',r:'♜',q:'♛',k:'♚'}
   const cells=fen.split('/').flatMap(row=>[...row].flatMap(c=>Number(c)?range(+c).map(()=>null):[c]))
   return [tileGrid(cells.map((c,i)=>({text:c?unicode[c.toLowerCase()]:'',label:square(i)+(c?' '+c:''),cls:((Math.floor(i/8)+i%8)%2?'dark':'light')+(c===c?.toUpperCase()?' chess-white':' chess-black')})),8,selection,'chess'),'']
  }
  case 'snakes': case 'ludo': {
   const snake=id==='snakes'
   const player=snake?[s.player||0]:s.player||[0,0]
   const cpu=snake?[s.cpu||0]:s.cpu||[0,0]
   const links={3:'↗',8:'↗',15:'↗',17:'↘',22:'↘',24:'↗',29:'↘',33:'↘'}
   return [`<div class="track">${range(snake?37:17).map(i=>`<span class="${player.includes(i)?'player':cpu.includes(i)?'cpu':''}">${i}${snake&&links[i]?links[i]:''}${player.includes(i)?'●':''}${cpu.includes(i)?'◦':''}</span>`).join('')}</div>`+read(snake?(s.rolls?'Dice '+s.rolls.join(' / '):'Race to 36'):'Die '+(s.roll||'⚄')+' · Home at 16'),snake?move('Roll'):opt('Move token A','Move token B')]
  }
  default:return simple('◈')
 }
}
function square(i){return 'abcdefgh'[i%8]+(8-Math.floor(i/8))}
function outcome(r){
 return (r.corrected?'Corrected · ':'')+(r.won===null?'Returned '+r.reward+' PTS':r.won?'Won '+r.reward+' PTS':'Round lost')
}
function gamePage(){
 const {game,round,demo,recent}=current
 const state=round?.state||samples[game.template]?.[0]||demo
 const active=round&&!round.done
 const special=packBoard(game.template,state,active)
 const [stage,choices]=special||renderBoard(game.template,state,active)
 return `<a class="breadcrumb" href="#games">← All games</a><div class="game-title"><h1>${esc(game.name)}</h1>${me?button(profile?.favorites.includes(game.id)?'★ Favourite':'☆ Favourite','data-favorite'):''}</div><div class="game-layout"><div class="game-area ${special?'pack-game':''} ${!round?'demo':''}"><span class="eyebrow">${active?'Your round':round?'Round complete':'Animated demo'}</span>${active&&round.expiresAt?'<small id="clock"></small>':''}<div class="stage" ${round?'':'inert aria-hidden="true"'}>${stage}</div>${active?`<div class="choices">${choices}</div>`:`<div class="actions">${round?`<strong>${outcome(round)}</strong>`:''}<button id="play" class="gold">${round?'Play again':'Play'} · 5 PTS</button></div>`}</div><aside><section class="panel"><h2>How to play</h2><p class="muted">${esc(game.help)}</p><small>Use virtual points to start a round.</small></section><section class="panel"><h2>Previous results</h2>${recent.length?recent.map(r=>`<div class="scoreline"><small>${esc(date(r.at))}</small><b>${outcome(r)}</b></div>`).join(''):'<p class="muted">No completed rounds yet.</p>'}</section></aside></div>`
}
function userSection(id){
 if(!me)return `<section class="panel"><h1>${esc(id[0].toUpperCase()+id.slice(1))}</h1><p>Log in to view your account.</p>${button('Log in','data-login','gold')}</section>`
 if(id==='history')return `<h1>Game history</h1><div class="panel">${profile.history.map(x=>`<div class="scoreline"><div><a href="#game/${esc(x.game)}">${esc(lobby.games.find(g=>g.id===x.game)?.name||x.game)}</a><br><small class="muted">${esc(date(x.at))}</small></div><span>${x.done?(outcome(x)):'In progress'}</span></div>`).join('')||'No rounds played yet.'}</div>`
 if(id==='points')return `<h1>Points</h1><div class="stats"><div class="panel"><strong>${me.pts} PTS</strong>Available balance</div></div><div class="panel"><h2>Transactions</h2>${profile.ledger.map(x=>`<div class="scoreline"><div>${esc(x.reason)}<br><small class="muted">${esc(date(x.at))}</small></div><div>${x.delta>0?'+':''}${x.delta} PTS<br><small>Balance ${x.balance}</small></div></div>`).join('')||'No point transactions yet.'}</div>`
 return `<div class="panel"><div class="profile-avatar">${esc(me.avatar)}</div><h1>${esc(me.username)}</h1><p class="muted">Player ID ${esc(me.id)}</p><div class="actions">${['⚡','👑','🎯','🦊','🐉','⭐'].map(i=>button(i,`data-avatar="${i}"`)).join('')}</div><div class="stats"><div class="panel"><strong>${me.pts}</strong>PTS</div><div class="panel"><strong>${profile.stats.wins}</strong>Wins</div><div class="panel"><strong>${profile.stats.losses}</strong>Losses</div></div><h2>Achievements</h2><p>${profile.stats.wins>=10?'🏆 Ten wins':profile.stats.wins?'🥇 First win':profile.history.length?'🎮 First round':'Play a round to start earning achievements.'}</p><h2>Favourite games</h2>${profile.favorites.length?cards(lobby.games.filter(g=>profile.favorites.includes(g.id))):'<p class="muted">No favourites yet.</p>'}<form data-password><h2>Change password</h2><label>Current password<input name="old" type="password" required></label><label>New password<input name="password" type="password" minlength="10" required></label><button class="gold">Change password</button></form><p>${button('Log out','data-logout')}</p></div>`
}
function matchCard(m){
  const teams=[[m.home,m.home_logo],[m.away,m.away_logo]]
  return `<article class="panel"><div class="eyebrow">${esc(fixtureTabs[m.status]||m.status)} · ${esc(m.format)} · ${m.overs} overs</div><p class="muted">${esc(date(m.starts))}</p>${teams.map(([name,logo],i)=>{
   const s=score(m,i+1)
   return `<div class="scoreline"><strong>${logo?`<img src="${esc(logo)}" alt="">`:''}${esc(name)}</strong><span>${s.runs}/${s.wickets} · ${s.overs} overs</span></div>`
  }).join('')}${m.winner?`<p>${m.winner==='tie'?'Match tied':esc(teams[m.winner==='home'?0:1][0])+' won'}</p>`:''}${m.balls.length?`<details><summary>Ball-by-ball commentary</summary>${[...m.balls].reverse().map(b=>`<p>${esc(b.commentary)} · ${b.runs} run(s)${b.wicket?' · wicket':''}</p>`).join('')}</details>`:''}${m.status==='scheduled'&&new Date(m.starts)>new Date()?`<h3>Predict the winner · 5 PTS</h3><div class="actions">${teams.map(([name],i)=>button(name,`data-predict="${esc(m.id)}" data-side="${i?'away':'home'}"`)).join('')}</div>`:''}</article>`
}
function cricket(){
 return `<h1>Cricket match centre</h1>${fixtureBoard(50)}<section><div class="section-heading"><h2>Cricket challenges</h2></div>${cards(lobby.games.filter(g=>g.category==='Cricket'))}</section>`
}
async function loadFixtures(version){
 try{
  const matches=await api('/matches')
  if(version===page){fixtures=matches;fixtureUnavailable=false}
 }catch{
  if(version===page){fixtures=[];fixtureUnavailable=true}
 }
}
async function render(){
 const id=route(), version=++page
 if(!lobby)lobby=await api('/lobby')
 if(id==='home'||id==='cricket'||id.startsWith('match/'))await loadFixtures(version)
 if(me)profile=await api('/profile')
 const allGames=id==='games'||id.startsWith('games/')
 let markup
 if(id.startsWith('game/')){
  const game=await api('/game/'+encodeURIComponent(id.slice(5)))
  if(version!==page)return
  current=game;selection=undefined;markup=gamePage()
 }else if(id==='cricket')markup=cricket()
 else if(id.startsWith('match/')){
  const match=fixtures.find(m=>m.id===id.slice(6))
  markup=`<a class="breadcrumb" href="#cricket">Cricket match centre</a>${match?`<h1>${esc(match.home)} vs ${esc(match.away)}</h1>${matchCard(match)}`:'<p class="panel">Match unavailable.</p>'}`
 }
 else if(['history','points','profile'].includes(id))markup=userSection(id)
 else{
  if(allGames)category=categories.find(c=>id==='games/'+encodeURIComponent(c))||'Popular Games'
  markup=home(allGames)
 }
 if(version!==page)return
 main.innerHTML=markup
 const gamesRoute=id.startsWith('game/')||allGames
 document.querySelectorAll('.bottom a').forEach(a=>a.classList.toggle('current',a.hash==='#'+(gamesRoute?'games':id)))
 const navId=id.startsWith('match/')?'cricket':id.startsWith('game/')?'games':id
 for(const link of document.querySelectorAll('.exchange-nav a')){
  if(link.hash==='#'+navId)link.setAttribute('aria-current','page')
  else link.removeAttribute('aria-current')
 }
}
async function safely(fn){try{await fn()}catch(e){if(e.status===401)signIn();else toast(e.message)}}
function routeRender(){render().catch(e=>main.innerHTML=`<div class="panel error">${esc(e.message)}</div>`)}
window.onhashchange=()=>{window.scrollTo(0,0);routeRender()}
async function play(){
 if(!me)return signIn(async()=>{await render();await play()})
 if(pending)return
 pending=true
 try{
  const target=current
  const round=await api('/game/'+target.game.id+'/start',{stake:5,request:crypto.randomUUID()})
  if(current!==target||route()!=='game/'+target.game.id)return identity()
  current.round=round
  selection=undefined;main.innerHTML=gamePage();await identity()
 }finally{pending=false}
}
async function makeMove(move){
 if(!current.round||current.round.done||pending)return
 pending=true
 const id=current.round.id
 try{
  const value=await api('/round/'+id,{version:current.round.version,move})
  if(!route().startsWith('game/')||current.round?.id!==id)return
  current.round=value;selection=undefined;main.innerHTML=gamePage()
  if(value.done){
   await identity()
   if(current.round?.id===id&&route()==='game/'+current.game.id){
    const fresh=await api('/game/'+current.game.id)
    if(current.round?.id===id&&route()==='game/'+current.game.id){
     current.recent=fresh.recent
     const panel=main.querySelector('.game-layout aside')
     if(panel){
      const template=document.createElement('template')
      template.innerHTML=gamePage()
      panel.replaceWith(template.content.querySelector('aside'))
     }
    }
   }
  }
 }finally{pending=false}
}
main.onclick=e=>safely(async()=>{
 const target=e.target.closest('button');if(!target)return
 const d=target.dataset
 if(d.banner!==undefined){banner=+d.banner;main.innerHTML=home(false)}
 if(d.category){
  if(route().startsWith('games'))location.hash=d.category==='Popular Games'?'games':'games/'+encodeURIComponent(d.category)
  else{
   category=d.category
   main.innerHTML=home(false)
   main.querySelector('.categories .active')?.focus({preventScroll:true})
  }
 }
 if(d.fixture){
  fixtureStatus=d.fixture
  const currentBoard=target.closest('.fixture-board')
  currentBoard.outerHTML=fixtureBoard(route()==='cricket'?50:6)
  main.querySelector(`[data-fixture="${fixtureStatus}"]`)?.focus({preventScroll:true})
 }
 if('login' in d)signIn()
 if(target.id==='play')await play()
 if('move' in d)await makeMove(JSON.parse(d.move))
 if('tile' in d){
  if(!current.round||current.round.done)return
  const i=+d.tile,id=current.game.template
  if(id==='fruit'||id==='chess'){
   if(selection===undefined){selection=i;main.innerHTML=gamePage();return}
   const move=id==='fruit'?[selection,i]:square(selection)+square(i)
   selection=undefined;main.innerHTML=gamePage();await makeMove(move)
  }else await makeMove(i)
 }
 if('favorite' in d){await api('/favorite',{game:current.game.id,on:!profile.favorites.includes(current.game.id)});profile=await api('/profile');main.innerHTML=gamePage()}
 if(d.avatar){await api('/avatar',{avatar:d.avatar});await identity();await render()}
 if('logout' in d){await api('/logout',{});await identity();profile=null;location.hash='home';await render()}
 if(d.predict){
  if(!me)return signIn()
  await api('/predict',{match:d.predict,side:d.side,stake:5,request:crypto.randomUUID()});await identity();toast('Prediction recorded.')
 }
})
main.onsubmit=e=>safely(async()=>{
 if(!e.target.matches('[data-password]'))return
 e.preventDefault()
 await api('/password',Object.fromEntries(new FormData(e.target)));await identity();await render();signIn()
})
setInterval(()=>{if(route()==='home'&&lobby){banner++;const old=document.querySelector('.hero');if(old)old.outerHTML=hero()}},8000)
setInterval(()=>{
 const el=document.querySelector('#clock')
 if(!el||!current?.round?.expiresAt)return
 const left=Math.max(0,Math.ceil((new Date(current.round.expiresAt)-Date.now())/1000))
 el.textContent=left?left+' seconds left':'Time expired'
 if(!left&&!pending)safely(()=>makeMove(null))
},1000)
const socket=io()
socket.on('refresh',type=>{
 if(type==='matches'&&/^(home|cricket|match\/)/.test(route())||type==='lobby'){
  lobby=null
  routeRender()
 }
 if(type==='points'&&me)identity().catch(()=>{})
})
socket.on('connect',()=>{if(lobby){lobby=null;routeRender()}})
identity().then(routeRender).catch(e=>main.innerHTML=`<p class="error">${esc(e.message)}</p>`)

// Scripted examples stay in the guest board. They never post a move or touch a balance.
const fruitExample = [0,1,0,2,3, 4,0,2,3,1, 1,3,4,0,2, 2,4,1,3,0, 0,2,3,1,4]
const samples = {
 memory: [[],[1],[1,7],[1,7,8],[1,7,8,3]].map((open,flips)=>({
  board:range(12).map(i=>open.includes(i)?([1,7].includes(i)?0:2):null),
  matched:open.slice(0,flips-flips%2),flips
 })),
 puzzle: ['123056478','123456078','123456708','123456780'].map((digits,moves)=>({board:Array.from(digits,Number),moves})),
 fruit: [fruitExample,[0,0,0,2,3,4,1,...fruitExample.slice(7)],[2,3,4,2,3,4,1,...fruitExample.slice(7)]]
  .map((tiles,i)=>({board:tiles.map(n=>icons[n]),moves:+(i>0),score:+(i===2)})),
 rummy: [{hand:[4,6,12],discard:5},{hand:[4,6,12,5]},{hand:[4,6,5],discard:12}],
 ludo: [{player:[0,0],cpu:[0,0],roll:5},{player:[5,0],cpu:[3,0],roll:4},{player:[9,0],cpu:[7,0],roll:6},{player:[9,6],cpu:[8,0],roll:3}],
 snakes: [{player:0,cpu:0},{player:12,cpu:4,rolls:[3,4]},{player:27,cpu:18,rolls:[3,4]},{player:19,cpu:23,rolls:[2,5]}],
 penalty: [{},{keeper:0,target:2,shots:1,goals:1},{keeper:1,target:1,shots:2,goals:1},{keeper:2,target:0,shots:3,goals:2}],
 chess: [
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR',
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR',
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR',
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R',
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R'
 ].map(fen=>({fen})),
 rps:[{},{last:[0,2],player:1},{last:[1,2],player:1,cpu:1},{last:[2,1],player:2,cpu:1}],
 'super-over':[{}, {last:4,runs:4,balls:1},{last:6,runs:10,balls:2},{last:2,runs:12,balls:3},{last:4,runs:16,balls:4},{last:4,runs:20,balls:5}],
 trx:['06213648','24553916','83127905'].map(v=>({digits:Array.from(v,Number)}))
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
setInterval(()=>{
 if(document.hidden||dialog.open||pending||!current||current.round||reducedMotion.matches)return
 const stage=main.querySelector('.demo .stage')
 const id=current.game.template,frames=samples[id]
 if(!stage||!frames||route()!=='game/'+current.game.id)return
 const frame=(Number(stage.dataset.frame||0)+1)%frames.length
 const selector='.tiles button,.track span,.playing-card,.lanes>div,.big'
 const before=[...stage.querySelectorAll(selector)].map(el=>el.textContent)
 stage.innerHTML=renderBoard(id,frames[frame],false)[0]
 stage.dataset.frame=frame
 stage.querySelectorAll(selector).forEach((el,i)=>{
  if(el.textContent!==before[i])el.classList.add('sample-move')
 })
},1450)
