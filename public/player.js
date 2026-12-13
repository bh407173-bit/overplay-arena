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
let practice=null
document.getElementById('demo-login').onclick=()=>safely(async()=>{
 practice={user:{id:'demo',username:'Demo',pts:100},history:[],ledger:[],favorites:[],cricket:[],rounds:new Map(),picks:new Map()}
 dialog.close();dialog.querySelector('form').reset()
 await identity()
 if(refreshAfterLogin)await refreshAfterLogin();else await render()
})
async function demoRequest(d,path,b){
 const update=(delta,reason)=>{
  d.user.pts+=delta
  d.ledger.unshift({delta,reason,balance:d.user.pts,at:new Date()})
  if(d===practice)document.querySelector('#balance span').textContent=d.user.pts+' PTS'
 }
 if(path==='/me')return d.user
 if(path==='/profile')return d
 if(path==='/logout'){practice=null;return {}}
 if(path.endsWith('/start')){
  if(d.user.pts<100)throw Error('Not enough demo PTS. Refresh to exit.')
  const game=path.split('/')[2]
  const round=await requestAPI('/practice',{game})
  d.rounds.set(game,round);d.history.unshift({...round,at:new Date()});update(-100,'Practice · '+game)
  return round
 }
 if(path.startsWith('/round/')){
  const id=path.split('/')[2]
  const round=await requestAPI('/practice',{...b,id})
  const entry=d.history.find(x=>x.id===id)
  if(!entry.done&&round.reward)update(round.reward,'Practice reward')
  Object.assign(entry,round);d.rounds.set(round.game,round)
  return round
 }
 if(path==='/predict'){
  const [m]=await requestAPI('/matches?id='+b.match)
  const q=m?.challenges.find(x=>x.id===b.challenge)
  if(q?.status!=='open'||q.gate!==b.marketGate||m.gate!==b.gate)throw Error('Market changed.')
  const entry=d.picks.get(q.id)
  if(entry){entry.side=b.side;return entry}
  if(b.stake<100||b.stake>d.user.pts)throw Error('Not enough demo PTS.')
  const pick={...b,home:m.home,away:m.away,title:q.title,at:new Date(),reward:0}
  d.picks.set(q.id,pick);d.cricket.unshift(pick);update(-b.stake,'Practice · '+q.title)
  return pick
 }
 if(b)throw Error('Unavailable in practice mode.')
 const data=await requestAPI(path)
 if(path.startsWith('/game/')){
  const round=d.rounds.get(data.game.id)
  data.round=round&&!round.done?round:null
 }
 if(path.startsWith('/matches'))for(const m of data)for(const q of m.challenges){
  const p=d.picks.get(q.id)
  if(!p)continue
  q.mine=p
  if(q.result&&!p.result){
   p.result=q.result;p.reward=q.result==='refund'?p.stake:q.result===p.side?Math.floor(p.stake*p.rate10/10):0
   if(p.reward)update(p.reward,'Practice · '+p.title)
  }
 }
 return data
}
function api(path,body){return practice?demoRequest(practice,path,body):requestAPI(path,body)}
async function requestAPI(path,body){
 const r=await fetch('/api'+path,body===undefined?{credentials:practice?'omit':'same-origin'}:{credentials:practice?'omit':'same-origin',method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const value=await r.json()
 if(!r.ok)throw Object.assign(new Error(value.error),{status:r.status})
 return value
}
async function identity(){
 const u=await api('/me')
 me=u.id?u:null
 account.textContent=practice?'Demo':me?'Profile':'Log in'
 document.querySelector('#balance span').textContent=me?me.pts.toLocaleString()+' PTS':'PTS'
}
function signIn(after){refreshAfterLogin=after;dialog.querySelector('.form-error').textContent='';dialog.showModal()}
document.getElementById('reveal').onclick=e=>{
 const field=dialog.querySelector('[name=password]')
 field.type=field.type==='password'?'text':'password'
 e.target.textContent=field.type==='password'?'Show password':'Hide password'
}
account.onclick=()=>me?location.hash='profile':signIn()
dialog.querySelector('.close').onclick=()=>dialog.close()
document.querySelector('#login-form').onsubmit=async e=>{
 e.preventDefault()
 try{
  await api('/login',Object.fromEntries(new FormData(e.target)))
  e.target.reset();dialog.querySelector('[name=password]').type='password';document.getElementById('reveal').textContent='Show password';dialog.close();await identity()
  if(refreshAfterLogin)await refreshAfterLogin();else await render()
 }catch(err){dialog.querySelector('.form-error').textContent=err.message}
}
const hamburger=document.querySelector('.hamb'),drawer=document.querySelector('.drawer')
function menuOpen(on){drawer.hidden=!on;hamburger.setAttribute('aria-expanded',String(on))}
hamburger.onclick=()=>menuOpen(drawer.hidden)
document.addEventListener('click',e=>{if(!hamburger.contains(e.target))menuOpen(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')menuOpen(false)})
const colors=['#207a73','#3d5579','#376b5c','#2e6189','#40766a','#407584','#775781','#42687d']
function cards(list){
 return `<div class="grid">${list.map((g,i)=>`<a href="#game/${esc(g.id)}" class="card"><div class="thumb" style="--tone:${colors[i%colors.length]}">${g.art?`<img src="${esc(art(g.art))}" alt="" loading="lazy">`:`<span>${esc(g.icon)}</span>`}</div><strong>${esc(g.name)}</strong></a>`).join('')}</div>`
}
const defaults=[
 {title:'Cricket match centre',subtitle:'Live scores, toss and over runs',href:'#cricket',action:'Open cricket',symbol:'🏏'},
 {title:'Chase the target',subtitle:'Six balls to hit your target',game:'cricket',action:'Open cricket challenge',symbol:'⚡'},
 {title:'Play the classics',subtitle:'Plan your next move',game:'chess',action:'Open chess',symbol:'♞'}
]
function hero(){
 const items=(lobby.settings.banners?.length?lobby.settings.banners:defaults).filter(b=>b.href||lobby.games.some(g=>g.id===b.game))
 if(!items.length)return ''
 const b=items[banner%items.length]
 const href=b.href||'#game/'+b.game
 return `<section class="hero"><div class="hero-copy"><h1>${esc(b.title)}</h1><p>${esc(b.subtitle)}</p><a class="pill gold" href="${esc(href)}">${esc(b.action||'Open game')}</a></div><div class="orb" aria-hidden="true">${b.art?`<img src="${esc(art(b.art))}" alt="">`:esc(b.symbol||'✦')}</div><div class="dots">${items.map((_,i)=>`<button aria-label="Banner ${i+1}" data-banner="${i}" class="${i===banner%items.length?'active':''}"></button>`).join('')}</div></section>`
}

function score(m, innings){
 const team=innings===1?'home':'away'
 const index=m.scores.findIndex(s=>s.team===team)
 return {...m.scores[index],played:m.balls.some(b=>b.innings===index+1)}
}
function fixtureBoard(limit=6){
 const status=fixtureStatus||(fixtures.some(m=>m.status==='live')?'live':'scheduled')
 const matches=fixtures.filter(m=>m.status===status)
 if(status==='scheduled')matches.sort((a,b)=>a.starts.localeCompare(b.starts))
 const message=fixtureUnavailable?'Scores are temporarily unavailable.':{live:'No matches in play.',scheduled:'No fixtures scheduled yet.',completed:'No completed matches yet.'}[status]
 return `<section class="fixture-board" aria-labelledby="fixture-title"><div class="board-heading"><h2 id="fixture-title"><span>▶</span> In-play</h2><a href="#cricket">All fixtures ›</a></div><div class="board-tabs" aria-label="Filter fixtures"><strong><i class="red-ball"></i> Cricket</strong>${Object.entries(fixtureTabs).map(([key,label])=>button(label,`data-fixture="${key}" aria-pressed="${status===key}"`,status===key?'active':'')).join('')}</div>${
  matches.length?matches.slice(0,limit).map(m=>{
   const start=new Date(m.starts)
   const row=(team,n)=>{
    const sc=score(m,n)
    return `<span class="fixture-team">${esc(m[team])}</span><b>${sc.played?sc.runs+'/'+sc.wickets:'—'}</b><span class="ov">${sc.played?sc.overs+' ov':'To bat'}</span>`
   }
   return `<a class="fixture-row" href="#match/${m.id}"><time>${m.status==='live'?'<em>LIVE</em>':start.toLocaleDateString('en-GB',{day:'numeric',month:'short'})}<br>${start.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</time>${row('home',1)}${row('away',2)}<span class="go">${m.stopped?'Paused':m.challenges.filter(q=>q.status==='open').length+' open'}<small>View ›</small></span></a>`
  }).join(''):`<p class="board-empty">${message}</p>`
 }</section>`
}

function home(all){
 const list=lobby.games
 const recent=new Set(profile?.history.map(r=>r.game)||[])
 const filtered=category==='Popular Games'?(all?list:list.slice(0,10)):category==='New Games'?[...list].reverse().slice(0,5):category==='Recently Played'?list.filter(g=>recent.has(g.id)):category==='Favourite Games'?list.filter(g=>profile?.favorites.includes(g.id)):list.filter(g=>g.category===category)
 const notices=(lobby.settings.maintenance?'<p class="notice">Maintenance is in progress. Game browsing is available.</p>':'')+(lobby.settings.announcement?`<p class="notice">${esc(lobby.settings.announcement)}</p>`:'')
 const gamesSection=`<div class="categories" aria-label="Game categories">${categories.map(c=>button(all?c:c.replace(/ Games$/,'').replace('New','New Launch'),`data-category="${esc(c)}" aria-pressed="${c===category}"`,c===category?'active':'')).join('')}</div><div class="section-heading"><h2>${all&&category==='Popular Games'?'All games':esc(category)}</h2>${category==='Cricket'?'<a href="#cricket">Live scores</a>':!all?'<a href="#games">View all</a>':''}</div>${filtered.length?cards(!all&&category==='Popular Games'?[...filtered].sort((a,b)=>Number(!!b.art)-Number(!!a.art)):filtered):'<p class="muted">No games in this section yet.</p>'}`
 if(all)return notices+gamesSection
 const sports=['cricket','penalty'].map(id=>list.find(g=>g.id===id)).filter(Boolean)
 return `<div class="lobby-layout"><div>${notices}${hero()}${gamesSection}
 ${sports.length?`<section class="sportstrip"><h2>Virtual Sports</h2><div>${sports.map(g=>`<a href="#game/${g.id}"><span>${g.id==='cricket'?'CRICKET<br>CHALLENGE':'PENALTY<br>SHOOTOUT'}</span><b>${g.id==='cricket'?'<i class="red-ball"></i>':'⚽'}</b></a>`).join('')}</div></section>`:''}
 ${fixtureBoard()}</div><aside class="arena-links"><h2>Browse the arena</h2><a href="#cricket">Cricket match centre</a><a href="#games">All games</a><a href="#games/Arcade">Arcade</a><a href="#games/Virtual%20Sports">Virtual sports</a><a href="#history">Game history</a></aside></div>`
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
function pilotControls(round){
 const live=round&&!round.done,level=round?.state.level||0,ready=live&&level>0
 const amount=ready?Math.floor(round.state.factor*(round.stake||100)+1e-9):0
 const glyph=path=>`<svg aria-hidden="true" viewBox="0 0 32 32" width="32" height="32" fill="currentColor"><path d="${path}"/></svg>`
 return `${round?.done?'<strong class="pilot-result">'+esc(outcome(round))+'</strong>':''}
 <div class="pilot-controls">
 <button type="button" class="takeoff" ${live?'data-move="&quot;Glide&quot;"':'id="play"'}>${glyph('M7 3L29 16L7 29Z')}<b>${live?'Glide':round?'Play again':'Play'}</b><small>${live?'Advance 1 stage':'100 PTS'}</small></button>
 <button type="button" class="cashout" ${ready?'data-move="&quot;Collect&quot;"':'disabled'}>${glyph('M14 2H18V15L24 9L27 12L16 23L5 12L8 9L14 15ZM3 21H7V26H25V21H29V30H3Z')}<b>Cash Out</b><small>${ready?amount+' PTS':live?'Glide first':'After takeoff'}</small></button>
 ${live&&level<9?'<button type="button" class="accelerate" data-move="&quot;Boost&quot;">Boost · Advance 2 stages</button>':''}</div>`
}
function gamePage(){
 const {game,round,demo,recent}=current
 const state=round?.state||samples[game.template]?.[0]||demo
 const active=round&&!round.done
 const special=packBoard(game.template,state,active)
 const [stage,choices]=special||renderBoard(game.template,state,active)
 return `<a class="breadcrumb" href="#games">← All games</a><div class="game-title"><h1>${esc(game.name)}</h1>${me&&!practice?button(profile?.favorites.includes(game.id)?'★ Favourite':'☆ Favourite','data-favorite'):''}</div><div class="game-layout ${game.template==='aviator-spribe'?'sky-room':''}"><div class="game-area ${special?'pack-game':''} ${!round?'demo':''}"><span class="eyebrow">${active?'Your round':round?'Round complete':'Animated demo'}</span>${active&&round.expiresAt?'<small id="clock"></small>':''}<div class="stage" ${round?'':'inert aria-hidden="true"'}>${stage}</div>${game.template==='aviator-spribe'?pilotControls(round):active?`<div class="choices">${choices}</div>`:`<div class="actions">${round?`<strong>${outcome(round)}</strong>`:''}<button id="play" class="gold">${round?'Play again':'Play'} · 100 PTS</button></div>`}</div><aside><section class="panel"><h2>How to play</h2><p class="muted">${esc(game.help)}</p><small>Use virtual points to start a round.</small></section><section class="panel"><h2>Previous results</h2>${recent.length?recent.map(r=>`<div class="scoreline"><small>${esc(date(r.at))}</small><b>${outcome(r)}</b></div>`).join(''):'<p class="muted">No completed rounds yet.</p>'}</section></aside></div>`
}
function userSection(id){
 if(practice&&id==='profile')return '<section class="panel"><h1>Demo · '+me.pts+' PTS</h1><p>Practice only. Refresh clears your session.</p>'+button('Exit demo','data-logout','gold')+'</section>'
 if(!me)return `<section class="panel"><h1>${esc(id[0].toUpperCase()+id.slice(1))}</h1><p>Log in to view your account.</p>${button('Log in','data-login','gold')}</section>`
 if(id==='history')return `<h1>Game history</h1>${pickHistory()}<div class="panel">${profile.history.map(x=>`<div class="scoreline"><div><a href="#game/${esc(x.game)}">${esc(lobby.games.find(g=>g.id===x.game)?.name||x.game)}</a><br><small class="muted">${esc(date(x.at))}</small></div><span>${x.done?(outcome(x)):'In progress'}</span></div>`).join('')||'No rounds played yet.'}</div>`
 if(id==='points')return `<h1>Points</h1><div class="stats"><div class="panel"><strong>${me.pts} PTS</strong>Available balance</div></div><div class="panel"><h2>Transactions</h2>${profile.ledger.map(x=>`<div class="scoreline"><div>${esc(x.reason)}<br><small class="muted">${esc(date(x.at))}</small></div><div>${x.delta>0?'+':''}${x.delta} PTS<br><small>Balance ${x.balance}</small></div></div>`).join('')||'No point transactions yet.'}</div>`
 return `<div class="panel"><div class="profile-avatar">${esc(me.avatar)}</div><h1>${esc(me.username)}</h1><p class="muted">Player ID ${esc(me.id)}</p><div class="actions">${['⚡','👑','🎯','🦊','🐉','⭐'].map(i=>button(i,`data-avatar="${i}"`)).join('')}</div><div class="stats"><div class="panel"><strong>${me.pts}</strong>PTS</div><div class="panel"><strong>${profile.stats.wins}</strong>Wins</div><div class="panel"><strong>${profile.stats.losses}</strong>Losses</div></div><h2>Achievements</h2><p>${profile.stats.wins>=10?'🏆 Ten wins':profile.stats.wins?'🥇 First win':profile.history.length?'🎮 First round':'Play a round to start earning achievements.'}</p><h2>Favourite games</h2>${profile.favorites.length?cards(lobby.games.filter(g=>profile.favorites.includes(g.id))):'<p class="muted">No favourites yet.</p>'}<form data-password><h2>Change password</h2><label>Current password<input name="old" type="password" required></label><label>New password<input name="password" type="password" minlength="10" required></label><button class="gold">Change password</button></form><p>${button('Log out','data-logout')}</p></div>`
}
let feedTab='All'
const groups={runs:'W/P Market',fours:'W/P Market',pair:'W/P Market',caught:'Extra Market',winner:'Match winner',tie:'Match winner',toss:'Toss',over:'Sessions',total:'Sessions',odd:'Odd/Even',boundaries:'Extra Market',ball:'Ball by ball',fall:'W/P Market'}
const sideName=(m,side)=>({home:m.home,away:m.away,yes:'Yes',no:'No',refund:'Refund'})[side]
function pickHistory(){
 if(!profile.cricket?.length)return ''
 return `<div class="panel pick-history"><h2>Cricket</h2>${profile.cricket.map(x=>`<a class="scoreline" href="#match/${x.match}">
 <div><strong>${esc(x.home)} v ${esc(x.away)}</strong><br>${esc(x.title)}<br><small>Your pick · ${esc(sideName(x,x.side))} · ${esc(date(x.at))}</small>
 ${x.note?`<small>${esc(x.note)}</small>`:''}</div>
 <b>${!x.result?'Pending':x.result==='refund'?'Refund':x.result===x.side?'Won':'Lost'}<br>${x.reward>x.stake?'+':''}${x.reward-x.stake} PTS</b></a>`).join('')}</div>`
}
function matchSummary(m){
 if(m.winner)return m.winner==='tie'?'Scores level · Match tied':esc(m[m.winner])+' won'
 const [a,b]=m.scores
 if(a.ended)return `${esc(m[b.team])} need ${a.runs-b.runs+1} from ${m.overs*6-b.legal} balls`
 if(m.balls.length)return `${esc(m[a.team])} batting · Run rate ${a.legal?(a.runs*6/a.legal).toFixed(2):'—'}`
 return m.toss?esc(m[m.toss])+' won the toss and chose to '+m.decision:esc(new Date(m.starts).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))
}
function ballMark(b){
 return `<span class="ball-chip ${b.wicket?'out':[4,6].includes(b.runs)?'boundary':''}" title="${esc(b.commentary)}">${b.wicket?'W':b.total}${b.extra==='wide'?'wd':b.extra==='no-ball'?'nb':''}</span>`
}
function scoreboardCard(m){
 return `<div class="pitch">
 <div class="pitch-meta"><span class="${m.status}">${fixtureTabs[m.status]}</span>${esc(m.format)} · ${m.overs} OVERS</div>
 ${m.scores.map(s=>{
  const logo=m[s.team+'_logo'],name=m[s.team],played=m.balls.some(b=>m.scores[b.innings-1].team===s.team)
  return `<div class="pitch-side"><span class="crest">${logo?`<img src="${esc(logo)}" alt="">`:esc(name.slice(0,2).toUpperCase())}</span>
  <strong>${esc(name)}</strong><b>${played?s.runs+'/'+s.wickets:'—'}</b><small>${played?s.overs+' ov':'To bat'}</small></div>`
 }).join('')}
 <div class="pitch-status">${matchSummary(m)}</div>
 ${m.balls.length?`<div class="strip"><small>Recent</small>${m.balls.slice(-6).map(ballMark).join('')}</div>`:''}</div>`
}
function pickRow(m,q){
 const sides=q.teams?['home','away']:['no','yes']
 const overlay=q.status==='suspended'?'<b>Suspended</b>':q.status==='locked'?'<b>Locked</b>':''
 if(q.teams){
  const summary=q.result?'Result · '+sideName(m,q.result):q.cutoff?'Closes '+new Date(q.cutoff).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):'Choose a team'
  return `<div data-market="${q.kind}" class="team-lines"><div class="line-caption"><strong>${esc(summary)}</strong><span>Pick</span><span>Return</span></div>
  ${sides.map(side=>`<div class="team-line"><strong>${esc(m[side])}${q.mine?.side===side?'<small class="my-pick">Your pick · '+q.mine.stake+' PTS</small>':''}</strong>
  <div class="answers ${q.status}"><button type="button" data-predict="${q.id}" data-side="${side}" aria-label="Pick ${esc(m[side])}" aria-pressed="${q.mine?.side===side}" ${q.status==='open'?'':'disabled'}>${q.result===side?'Won':q.mine?.side===side?'Picked':'Select'}</button><span>${((q.mine?.rate10??q.rate10)/10).toFixed(1)}×</span>${overlay}</div></div>`).join('')}
  ${q.note?'<small>'+esc(q.note)+'</small>':''}</div>`
 }
 const label=({over:'Only '+q.over_no+' Over Runs',total:q.over_no+' Over Runs',fall:'Fall of Wicket '+q.ball_no+' Runs',odd:'Over '+q.over_no+' · Odd Runs',runs:q.batter+' Runs',fours:q.batter+' Boundaries',pair:'Partnership '+q.ball_no+' Boundaries',caught:'Caught Out',boundaries:'Over '+q.over_no+' Boundaries'})[q.kind]||q.title.replace(/^Innings [12] · /,'')
 const context=q.innings?`${m.toss||m.balls.length?esc(m[m.scores[q.innings-1].team].slice(0,3).toUpperCase())+' ':''}(${q.innings})`:''
 const tracked=['over','total'].includes(q.kind)
 const deliveries=tracked?m.balls.filter(b=>b.innings===q.innings&&(q.kind==='over'?b.over===q.over_no:b.over<=q.over_no)):[]
 const runs=deliveries.reduce((sum,b)=>sum+b.total,0)
 const progress=deliveries.length?`<small class="run-progress">${runs} runs · ${q.result||q.status==='refunded'?'Final':runs>=q.target?'Target reached':(q.target-runs)+' needed'}</small>`:''
 const open=q.status==='open'
 const info=q.result?'Result · '+sideName(m,q.result):!open?q.status:q.cutoff?'Closes '+date(q.cutoff):['total','runs','fours','caught'].includes(q.kind)?'Closes at innings start':q.kind==='fall'?'Closes before the wicket':'Closes on first delivery'
 return `<div class="market-row" data-market="${q.kind}">
 <div class="question"><strong>${esc(label)} ${context}</strong>${q.replaced_by?'<small>Original target · your pick stands</small>':q.opening_balls&&open?'<small>Updated · closes next delivery</small>':''}${progress}
 <small class="${q.status}" title="${esc(info)}">${open?q.kind==='total'?q.target+'+ runs by '+q.over_no+' overs':q.cutoff?'Until '+new Date(q.cutoff).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):'':q.result?esc(info):''}</small>${q.mine?`<small class="my-pick">You · ${esc(sideName(m,q.mine.side))}${q.result?' · '+q.mine.reward+' PTS returned':''}</small>`:''}
 ${q.note?`<small>${esc(q.note)}</small>`:''}</div>
 <div class="answers ${q.status}">${sides.map(side=>`<button type="button" data-predict="${q.id}" data-side="${side}" aria-pressed="${q.mine?.side===side}" ${!open?'disabled':''} class="${q.result===side?'correct':''}">${q.target?(side==='yes'?'≥ '+q.target:'≤ '+(q.target-1)):esc(sideName(m,side))}<small>${(q.target?(side==='yes'?'Yes ':'No '):'')+((q.mine?.rate10??q.rate10)/10).toFixed(1)+'×'}</small></button>`).join('')}${q.status==='suspended'?'<b>Suspended</b>':q.status==='locked'?'<b>Locked</b>':''}</div></div>`
}
function marketFeed(m){
 const types=['All',...['Sessions','W/P Market','Odd/Even','Extra Market','Ball by ball','Match winner','Toss'].filter(t=>m.challenges.some(q=>groups[q.kind]===t)),'Commentary']
 if(!types.includes(feedTab))feedTab='All'
 const tabs=types.filter(x=>x!=='Commentary').map(x=>button(x,`data-feed="${x}" aria-pressed="${feedTab===x}"`)).join('')
 const comments=m.balls.slice().reverse().map(b=>`<article class="comment"><b>${b.over-1}.${b.ball}</b>${ballMark(b)}<div>${b.batter?esc(b.batter)+' · ':''}${esc(b.commentary)}<small>Innings ${b.innings} · ${b.score}/${b.wickets}${b.extra!=='legal'?' · '+b.extra:''}</small></div></article>`).join('')
 const shelves=types.slice(1,-1).filter(x=>feedTab==='All'||feedTab===x).map(group=>{
  const rows=m.challenges.filter(q=>groups[q.kind]===group).sort((a,b)=>a.innings-b.innings||a.over_no-b.over_no||a.ball_no-b.ball_no||a.target-b.target)
  return `<section class="market"><h2>${group}<small>${rows[0].teams?'100–10,000 PTS':'No / Yes'}</small></h2>${rows.map(q=>pickRow(m,q)).join('')}</section>`
 }).join('')
 return `<div id="market-feed"><div class="market-switch">${button('Fancy Market','data-feed="All" aria-pressed="'+(feedTab!=='Commentary')+'"')}${button('Commentary','data-feed="Commentary" aria-pressed="'+(feedTab==='Commentary')+'"')}</div><nav class="market-tabs" aria-label="Cricket markets">${tabs}</nav>
 ${feedTab==='Commentary'?`<section class="market"><h2>Ball by ball</h2>${comments||'<p class="board-empty">No deliveries yet.</p>'}</section>`:shelves}</div>`
}
function scoreDetails(m){
 if(!m.balls.length)return ''
 const overs=new Map(),batters=new Map()
 for(const b of m.balls){
  const id=b.innings+' · '+b.over
  if(!overs.has(id))overs.set(id,[])
  overs.get(id).push(b)
  if(!b.batter||b.extra==='wide')continue
  const name=b.batter+' ('+b.innings+')'
  const row=batters.get(name)||[0,0,0,0]
  row[0]+=b.runs;row[1]++;row[2]+=Number(b.runs===4);row[3]+=Number(b.runs===6)
  batters.set(name,row)
 }
 return `<details class="score-details"><summary>Scorecard & overs</summary>
 ${batters.size?`<table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody>${[...batters].map(([name,v])=>`<tr><td>${esc(name)}</td>${v.map(x=>'<td>'+x+'</td>').join('')}<td>${(100*v[0]/v[1]).toFixed(1)}</td></tr>`).join('')}</tbody></table>`:''}
 ${[...overs.values()].reverse().map(list=>`<div class="over-line"><b>Inn ${list[0].innings} · Ov ${list[0].over}</b><div>${list.map(ballMark).join('')}</div><strong>${list.reduce((n,x)=>n+x.total,0)} runs</strong></div>`).join('')}</details>`
}
function matchCard(m){
 return `<div class="cricket-layout"><div>${scoreboardCard(m)}${scoreDetails(m)}
 <details class="pick-help"><summary>How to play · 100–10,000 PTS per pick</summary>
 <p>Choose a team or Yes / No. The displayed multiplier includes your entry. Fractional PTS round down. Your accepted rate stays fixed. Switching before close is free.</p>
 <p>8+ includes 8. Single overs count only that over. Sessions start at ball one of the innings. Both include extras and close on the first delivery of their interval or an earlier cutoff.</p>
 <p>Ball picks include any extras before that legal ball. Wides and no-balls add a penalty run. Boundary picks count fours and sixes off the bat. Wicket picks close at the previous wicket or target, whichever comes first. Wicket 1 closes when play begins.</p>
 <p>Batter runs and boundaries count deliveries credited to that striker, excluding wides. An absent batter is refunded. Partnerships are numbered from one. Catches count across the innings.</p>
 <p>Incomplete intervals, missed wickets, voids and tied winner picks are refunded. Scores are entered by staff. PTS have no cash value.</p></details></div>
 ${marketFeed(m)}</div>`
}
const slip=document.getElementById('pick-slip')
function choose(id,side){
 const m=fixtures.find(x=>'match/'+x.id===route()),q=m?.challenges.find(x=>x.id===id)
 if(!q||q.status!=='open')return toast('This pick has closed.')
 if(q.mine?.side===side)return toast('This is your current pick.')
 const b={match:m.id,challenge:id,side,stake:q.mine?.stake||100,rate10:q.mine?.rate10??q.rate10,gate:m.gate,marketGate:q.gate,request:crypto.randomUUID(),version:q.mine?.version}
 slip.dataset.tone=side==='no'?'rose':'blue'
 slip.innerHTML=`<form><button class="close" type="button" aria-label="Close">×</button>
 <small>${esc(m.home)} v ${esc(m.away)}</small><h2>${esc(q.title)}</h2><div class="slip-choice">${(b.rate10/10).toFixed(1)}× · ${q.mine?esc(sideName(m,q.mine.side))+' → ':''}${esc(sideName(m,side))}</div>
 ${q.mine?'<p>Switch for free · '+b.stake+' PTS entered</p>':me?`<label>Entry · 100–10,000 PTS<input type="number" inputmode="numeric" min="100" max="10000" required value="100"></label><div class="quick">${[100,200,500,1000,1500,2000,5000,10000].map(n=>button(n,'data-qty="'+n+'"')).join('')}</div><div class="slip-tools"><button type="button" data-qty="100">Min</button><button type="button" data-qty="${Math.min(10000,Number(me.pts)||100)}">Max</button><button type="button" data-qty="">Clear</button></div><p id="return">Correct pick returns ${10*b.rate10} PTS</p>`:'<p>Choose your entry after login.</p>'}
 <button type="button" id="cancelPick">Cancel</button>
 <button class="gold" type="submit">${me?q.mine?'Change pick':'Confirm · 100 PTS':'Log in to play'}</button><p class="form-error" role="alert"></p></form>`
 slip.querySelector('.close').onclick=()=>slip.close()
 slip.dataset.market=id
 slip.dataset.gate=m.gate+'-'+q.gate
 slip.querySelector('#cancelPick').onclick=()=>slip.close()
 const field=slip.querySelector('input')
 if(field){
  field.oninput=()=>{
   b.stake=Number(field.value)
   slip.querySelector('#return').textContent=field.validity.valid?'Correct pick returns '+Math.floor(b.rate10*b.stake/10)+' PTS · Profit +'+(Math.floor(b.rate10*b.stake/10)-b.stake)+' PTS':'Choose 100–10,000 PTS'
   slip.querySelector('[type=submit]').textContent='Confirm · '+b.stake+' PTS'
  }
  field.oninput()
  for(const btn of slip.querySelectorAll('[data-qty]'))btn.onclick=()=>{field.value=btn.dataset.qty;field.oninput()}
 }
 slip.onsubmit=async e=>{
  e.preventDefault()
  if(!me){slip.close();return signIn(async()=>{await render();choose(id,side)})}
  const submit=slip.querySelector('[type=submit]')
  submit.disabled=true
  try{
   const result=await api('/predict',b)
   slip.close()
   await identity()
   await render()
   toast('Your pick · '+sideName(m,result.side))
  }catch(err){slip.querySelector('.form-error').textContent=err.message}
  finally{submit.disabled=false}
 }
 slip.showModal()
}
function cricket(){
 const featured=fixtures.filter(m=>m.status!=='completed').slice(0,6)
 return `<div class="cricket-title"><div><small>OVERPLAY &nbsp; / &nbsp; CRICKET</small><h1>Match centre</h1><span>${fixtures.filter(x=>x.status==='live').length} live · ${fixtures.filter(x=>x.status==='scheduled').length} upcoming</span></div>${button('Refresh','data-refresh')}</div>
 ${featured.length?`<div class="match-rail">${featured.map(m=>`<a href="#match/${m.id}">${scoreboardCard(m)}</a>`).join('')}</div>`:''}
 ${fixtureBoard(100)}<section><div class="section-heading"><h2>Cricket arcade</h2></div>${cards(lobby.games.filter(g=>g.category==='Cricket'))}</section>`
}
async function loadFixtures(version){
 try{
  const matches=await api('/matches'+(route().startsWith('match/')?'?id='+encodeURIComponent(route().slice(6)):''))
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
  if(slip.open){
   const q=match?.challenges.find(x=>x.id===slip.dataset.market)
   if(q?.status!=='open'||slip.dataset.gate!==match.gate+'-'+q.gate){slip.close();toast('Market changed. Selection closed.')}
  }
  markup=`<a class="breadcrumb" href="#cricket">‹ Cricket</a>${match?matchCard(match):'<p class="panel">Match unavailable.</p>'}`
 }
 else if(['history','points','profile'].includes(id))markup=userSection(id)
 else{
  if(allGames)category=categories.find(c=>id==='games/'+encodeURIComponent(c))||'Popular Games'
  markup=home(allGames)
 }
 if(version!==page)return
 const scoreOpen=main.querySelector('.score-details')?.open
 const helpOpen=document.querySelector('.pick-help')?.open
 main.innerHTML=markup
 if(scoreOpen&&main.querySelector('.score-details'))main.querySelector('.score-details').open=true
 if(helpOpen&&main.querySelector('.pick-help'))main.querySelector('.pick-help').open=true
 const activeTab=main.querySelector('.market-tabs [aria-pressed=true]')
 if(activeTab)activeTab.parentNode.scrollLeft=activeTab.offsetLeft-activeTab.parentNode.offsetLeft-30
 const gamesRoute=id.startsWith('game/')||allGames
 document.querySelectorAll('.bottom a').forEach(a=>a.classList.toggle('current',a.hash==='#'+(gamesRoute?'games':id)))
 const navId=id==='game/teen-patti'?id:id.startsWith('match/')?'cricket':id.startsWith('game/')?'games':id
 for(const link of document.querySelectorAll('.exchange-nav a')){
  if(link.hash==='#'+navId)link.setAttribute('aria-current','page')
  else link.removeAttribute('aria-current')
 }
}
async function safely(fn){try{await fn()}catch(e){if(e.status===401)signIn();else toast(e.message)}}
function routeRender(){render().catch(e=>main.innerHTML=`<div class="panel error">${esc(e.message)}</div>`)}
window.onhashchange=()=>{slip.close();feedTab='All';window.scrollTo(0,0);routeRender()}
async function play(){
 if(!me)return signIn(async()=>{await render();await play()})
 if(pending)return
 pending=true
 try{
  const target=current
  const round=await api('/game/'+target.game.id+'/start',{stake:100,request:crypto.randomUUID()})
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
  currentBoard.outerHTML=fixtureBoard(route()==='cricket'?100:6)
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
 if(d.predict)choose(d.predict,d.side)
 if(d.refresh!==undefined)await render()
 if(d.feed){
  feedTab=d.feed
  document.querySelector('#market-feed').outerHTML=marketFeed(fixtures.find(m=>'match/'+m.id===route()))
  document.querySelector('.market-tabs [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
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
  if(type==='lobby')lobby=null
  routeRender()
 }
 if(type==='points'&&me)identity().then(()=>{if(['points','history'].includes(route()))routeRender()}).catch(()=>{})
 if(type==='matches'&&practice&&!/^(home|cricket|match\/)/.test(route()))api('/matches').then(()=>{if(['points','history','profile'].includes(route()))routeRender()}).catch(()=>{})
 if(type==='matches'&&me&&route()==='history')routeRender()
})
socket.on('connect',()=>{if(lobby){lobby=null;identity().then(routeRender).catch(()=>{})}})
setInterval(()=>{
 if(route().startsWith('match/')&&fixtures.some(m=>m.challenges.some(q=>q.cutoff&&['open','suspended'].includes(q.status)&&Date.parse(q.cutoff)<=Date.now()))){
  routeRender()
 }
},3000)
identity().then(routeRender).catch(e=>main.innerHTML=`<p class="error">${esc(e.message)}</p>`)

// Scripted examples stay in the guest board. They never post a move or touch a balance.
const fruitExample = [0,1,0,2,3, 4,0,2,3,1, 1,3,4,0,2, 2,4,1,3,0, 0,2,3,1,4]
const samples = {
 'aviator-spribe':[5,6,7,8,9,10,0,1,2,3,4].map(level=>({level,factor:Math.floor(1.35**level*100)/100})),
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
 stage.innerHTML=(id==='aviator-spribe'?packBoard:renderBoard)(id,frames[frame],false)[0]
 stage.dataset.frame=frame
 stage.querySelectorAll(selector).forEach((el,i)=>{
  if(el.textContent!==before[i])el.classList.add('sample-move')
 })
},1450)

// Follow the recorded sweep of the dealer's hands. Only the server assigns cards.
function runDealer(table){
 const film=table.querySelector('video')
 const hand=table.querySelector('.host-film')
 const demo=!!table.closest('.demo')
 const controls=table.closest('.game-area').querySelectorAll('.choices button')
 const cards=[...table.querySelectorAll('.poker')]
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 film.muted=true
 if(still||!table.classList.contains('dealing')){
  table.classList.remove('dealing')
  if(!still)film.addEventListener('loadedmetadata',()=>{film.currentTime=3.2},{once:true})
  return
 }
 const positions=[[.49,.86],[.18,.77],[.16,.77],[.58,.79],[.37,.75],[.12,.71],[.15,.74],[.16,.74],[.22,.72],[.22,.69],[.24,.7],[.28,.7]]
 const order=[1,2,3,0]
 const label=table.querySelector('.field-label'),original=label.textContent
 const started=performance.now()
 let last=-1,offline=false,previous=0
 function reset(){
  last=-1
  for(const el of cards){el.getAnimations().forEach(a=>a.cancel());el.style.visibility='hidden'}
  controls.forEach(el=>el.disabled=true)
  label.textContent='Dealing…'
 }
 function finish(){
  table.classList.remove('dealing')
  cards.forEach(el=>el.style.visibility='visible')
  controls.forEach(el=>el.disabled=false)
  label.textContent=original
 }
 function draw(now){
  if(!table.isConnected){film.pause();return}
  if(now-started>4900&&!demo){finish();film.pause();return}
  if(!film.currentTime&&now-started>700)offline=true
  const time=offline?(now-started)/1000%7.95:film.currentTime
  const focus=.69-.42*Math.min(1,time/5)
  film.style.objectPosition='50% '+focus*100+'%'
  if(time<previous-.5)reset()
  previous=time
  while(last<11&&time>=.14+(last+1)*.31){
   const n=++last,el=cards[order[n%4]*3+Math.floor(n/4)]
   const rect=el.getBoundingClientRect(),src=hand.getBoundingClientRect()
   const [x,y]=positions[n]
   const dx=src.left+src.width*x-rect.left-rect.width/2
   const dy=src.top+src.height*focus+src.width*16/9*(y-focus)-rect.top-rect.height/2
   el.style.visibility='visible'
   el.animate([{transform:'translate('+dx+'px,'+dy+'px) scale(.35) rotate(-45deg)',opacity:.55},{transform:'translate(0,0) scale(1) rotate(0)',opacity:1}],{duration:380,easing:'cubic-bezier(.18,.6,.28,1)'})
  }
  if(time>3.95&&label.textContent!==original){
   finish()
   if(!demo){film.pause();return}
  }
  requestAnimationFrame(draw)
 }
 reset()
 film.loop=demo
 film.play().catch(()=>{offline=true})
 requestAnimationFrame(draw)
}
new MutationObserver(()=>{
 const table=main.querySelector('.patti:not([data-host])')
 if(table){table.dataset.host='ready';runDealer(table)}
}).observe(main,{childList:true})
