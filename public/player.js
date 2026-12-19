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
let me,lobby,profile,current,selection,pending=false,page=0,category='Popular Games',banner=0,toastTimer
let fixtures=[], fixtureUnavailable=false, fixtureTime=0
const categories=['Popular Games','Simulated tables','Cricket','Arcade','Card Games','Board Games','Virtual Sports','Fishing Games','Number Puzzles','Skill Games','New Games','Recently Played','Favourite Games']
const fixtureTabs={live:'Live',scheduled:'Upcoming',completed:'Results'}
function toast(text){const el=document.querySelector('#toast');el.textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.textContent='',3500)}
let practice=null
let demoStarting
async function beginPractice(){
 if(me)return
 demoStarting??=requestAPI('/practice',{create:true})
 try{
  const demo=await demoStarting
  if(me)return
  practice={token:demo.token,user:{id:'demo',username:'Demo',pts:demo.pts},history:[],ledger:[],favorites:[],cricket:[],rounds:new Map(),picks:new Map()}
  me=practice.user
  profile=practice
  await identity()
 }finally{demoStarting=null}
}
async function demoRequest(d,path,b){
 const update=(balance,reason)=>{
  const delta=balance-d.user.pts
  d.user.pts=balance
  d.ledger.unshift({delta,reason,balance:d.user.pts,at:new Date()})
  if(d===practice)document.querySelector('#balance span').textContent=d.user.pts+' PTS'
 }
 if(path==='/me')return d.user
 if(path==='/profile')return d
 if(path==='/logout'){practice=null;return {}}
 if(path.endsWith('/start')){
  if(d.user.pts<b.stake&&current.game.template!=='scripted')throw Error('Not enough demo PTS. Refresh to exit.')
  const game=path.split('/')[2]
  const round=await requestAPI('/practice',{game,token:d.token,request:b.request,stake:b.stake,second:b.second})
  d.rounds.set(game,round);d.history.unshift({...round,at:new Date()});update(round.pts,'Practice · '+game)
  return round
 }
 if(path.startsWith('/round/')){
  const id=path.split('/')[2]
  const round=await requestAPI('/practice',{...b,id,token:d.token})
  const entry=d.history.find(x=>x.id===id)
  if(!entry.done&&round.reward!==entry.reward)update(round.pts,'Practice reward')
  Object.assign(entry,round);d.rounds.set(round.game,round)
  return round
 }
 if(path==='/predict'){
  const [m]=await requestAPI('/matches?id='+b.match)
  const q=m?.challenges.find(x=>x.id===b.challenge)
  if(q?.status!=='open'||q.gate!==b.marketGate||m.gate!==b.gate)throw Error('Market changed.')
  const confirmed=await requestAPI('/practice',{...b,pick:true,token:d.token})
  const entry=d.picks.get(q.id)
  if(entry){entry.side=b.side;return entry}
  if(b.stake<100||b.stake>d.user.pts)throw Error('Not enough demo PTS.')
  const pick={...b,home:m.home,away:m.away,title:q.title,at:new Date(),reward:0}
  d.picks.set(q.id,pick);d.cricket.unshift(pick);update(confirmed.pts,'Practice · '+q.title)
  return pick
 }
 if(b)throw Error('Unavailable in practice mode.')
 const data=await requestAPI(path)
 if(path.startsWith('/game/')){
  const round=d.rounds.get(data.game.id)
  data.round=round&&!round.done?round:null
  if(data.round?.state.engine)data.round=await demoRequest(d,'/round/'+round.id,{version:round.version,move:'Sync'})
 }
 if(path.startsWith('/matches'))for(const m of data)for(const q of m.challenges){
  const p=d.picks.get(q.id)
  if(!p)continue
  q.mine=p
  if(q.result&&!p.result){
   const paid=await requestAPI('/practice',{token:d.token,settle:q.id})
   Object.assign(p,paid)
   if(paid.reward)update(paid.pts,'Practice · '+p.title)
  }
 }
 return data
}
function api(path,body){return practice?demoRequest(practice,path,body):requestAPI(path,body)}
async function requestAPI(path,body,accountAccess=false){
 const early=body===undefined&&!practice&&window.arenaReads?.get(path)
 window.arenaReads?.delete(path)
 const r=(early&&await early)||await fetch('/api'+path,body===undefined?{credentials:practice&&!accountAccess?'omit':'same-origin'}:{credentials:practice&&!accountAccess?'omit':'same-origin',method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const value=await r.json().catch(()=>{throw Error('Service unavailable. Please retry.')})
 if(!r.ok)throw Object.assign(new Error(value.error),{status:r.status})
 return value
}
async function identity(){
 const u=await api('/me')
 me=u.id?u:null
 account.textContent=practice?'Demo':'Profile'
 document.querySelector('#balance span').textContent=me?me.pts.toLocaleString()+' PTS':'100 PTS demo'
}
function signIn(){
 if(route()!=='profile'){location.hash='profile';return}
 accountAccess()
}
document.getElementById('reveal').onclick=e=>{
 const field=dialog.querySelector('[name=password]')
 field.type=field.type==='password'?'text':'password'
 e.target.textContent=field.type==='password'?'Show password':'Hide password'
}
account.onclick=()=>location.hash='profile'
dialog.querySelector('.close').onclick=()=>dialog.close()
document.querySelector('#login-form').onsubmit=async e=>{
 e.preventDefault()
 const submit=e.target.querySelector('.gold')
 if(submit.disabled)return
 submit.disabled=true
 try{
  const {username,password,code}=Object.fromEntries(new FormData(e.target))
  if(code!==undefined){
   await requestAPI('/'+e.target.dataset.mode,{username,password,code:code.trim().toLowerCase()},true)
   accountAccess()
   e.target.elements.username.value=username
   e.target.elements.password.focus()
   toast('Password saved. Sign in to continue.')
   return
  }
  await requestAPI('/login',{username,password},true)
  practice=null;profile=null
  skipConnect=true;socket.once('connect',()=>{skipConnect=false});socket.disconnect().connect()
  e.target.reset();dialog.querySelector('[name=password]').type='password';document.getElementById('reveal').textContent='Show password';dialog.close();await identity()
  await render()
 }catch(err){dialog.querySelector('.form-error').textContent=err.message}finally{submit.disabled=false}
}
const hamburger=document.querySelector('.hamb'),drawer=document.querySelector('.drawer')
function menuOpen(on){drawer.hidden=!on;hamburger.setAttribute('aria-expanded',String(on))}
hamburger.onclick=()=>{if(innerWidth>=1060){document.body.classList.toggle('collapsed');hamburger.setAttribute('aria-expanded',String(!document.body.classList.contains('collapsed')))}else menuOpen(drawer.hidden)}
document.addEventListener('click',e=>{if(!hamburger.contains(e.target))menuOpen(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')menuOpen(false)})
const designs='k3 5d flight spin trx fishing rummy ludo mines plinko snakes chess rps cricket super-over penalty fruit memory puzzle wheel aviator-spribe teen-patti limbo chicken-road-2 vortex dragon-tiger blackjack slots coinflip tower patti-duel one-day open-cards andar-bahar extreme baccarat roulette'.split(' ')
const collection=g=>['teen-patti','patti-duel','andar-bahar','open-cards','one-day'].includes(g.template)?'Card Studio':['cricket','super-over','penalty','quiz'].includes(g.template)?'Arena Sports':['chess','puzzle','memory','rummy','ludo','snakes','rps'].includes(g.template)?'Classics':'Arcade Lab'
const altCovers=['roulette','one-day','memory','lucky-seven','quiz','scripted','aviator-spribe','baccarat','spin']
function cover(g,bannerArt){
 const custom=bannerArt||(g.art?.startsWith('/media/')?g.art:null)
 if(custom)return `<img class="custom-art" src="${esc(art(custom))}" alt="" loading="lazy" decoding="async">`
 const special=altCovers.indexOf(g.template),size=special>=0?3:6
 const i=special>=0?special:designs.indexOf(g.template)
 const atlas=size===3?'collection':'studio'
 return `<span class="tile-art" aria-hidden="true"><img width="1254" height="1254" alt="" src="/art/${atlas}.webp" srcset="/art/${atlas}-compact.webp 720w, /art/${atlas}.webp 1254w" sizes="(max-width: 550px) min(48vw, 260px), 1100px" style="--side:${size};--col:${i%size};--row:${Math.floor(i/size)}"></span>`
}
function cards(list){
 return `<div class="grid">${list.map(g=>`<a href="#game/${esc(g.id)}" class="card" data-design="${esc(g.template)}"><div class="thumb">${cover(g)}<i class="enter">${uiIcon('M7 4v16l13-8Z')}</i></div><strong>${esc(g.name)}</strong><small>${collection(g)}</small></a>`).join('')}</div>`
}
const defaults=[
 {title:'Flight Multiplier',subtitle:'Start a flight. Collect before departure.',game:'aviator-spribe'},
 {title:'Teen Patti',subtitle:'Four seats, three cards and a simulated dealer.',game:'teen-patti'},
 {title:'Super Over',subtitle:'Chase 20 runs in six deliveries.',game:'super-over'}
]
let carouselPaused=false
function hero(){
 const items=(lobby.settings.banners?.length?lobby.settings.banners:defaults).filter(b=>lobby.games.some(g=>g.id===b.game))
 if(!items.length)return ''
 const b=items[banner%items.length],game=lobby.games.find(x=>x.id===b.game)
 const photo=b.art?null:({'aviator-spribe':'sky','teen-patti':'deal','super-over':'bat'})[game.template]
 const background=photo==='sky'?'<img class="splash-art" fetchpriority="high" src="/art/sky-1620.webp" srcset="/art/sky-810.webp 810w, /art/sky-1620.webp 1620w, /art/sky-2172.webp 2172w" sizes="(max-width:950px) 100vw, 70vw" width="2172" height="724" alt="">':photo?`<span class="atlas ${photo}"></span>`:`<div class="splash-alt">${cover(game,b.art)}</div>`
 const label=game.template==='teen-patti'?'Simulated table':collection(game)
 return `<section class="showcase" aria-label="Featured games">${background}
 <div class="headline"><span>${uiIcon('M13 2 4 14h7l-1 8 10-13h-8z')} Featured <i></i> ${esc(label)}</span>
 <h1>${esc(b.title)}</h1><p>${esc(b.subtitle)}</p><a class="play-link" href="#game/${esc(game.id)}">${uiIcon('M7 4v16l13-8Z')}Play now</a></div>
 ${items.length>1?`<div class="slider">${items.map((x,i)=>`<button aria-label="Show ${esc(x.title)}" type="button" data-banner="${i}" aria-pressed="${i===banner%items.length}"></button>`).join('')}<button type="button" data-rotate aria-label="${carouselPaused?'Resume banners':'Pause banners'}">${uiIcon(carouselPaused?'M7 4v16l13-8Z':'M8 5v14M16 5v14')}</button></div>`:''}</section>`
}
function updateBanner(){
 const active=document.activeElement,old=main.querySelector('.showcase')
 const focus=active?.matches('[data-banner],[data-rotate]')&&(active.hasAttribute('data-rotate')?'[data-rotate]':'[data-banner="'+active.dataset.banner+'"]')
 if(old)old.outerHTML=hero()
 if(focus)main.querySelector(focus)?.focus({preventScroll:true})
}
function matchFeature(){
 const m=fixtures.find(x=>x.status==='live'&&!x.interrupted)||fixtures.find(x=>x.status==='scheduled')||fixtures[0]
 if(!m)return ''
 const active=m.status==='live'&&!m.interrupted&&!fixtureUnavailable
 const status=fixtureUnavailable?'Offline':m.interrupted?'Interrupted':active?'In play':m.winner?'Final':'Upcoming'
 const recent=m.balls.slice(-6)
 return `<section class="match-feature"><div><a href="#cricket">${uiIcon(libraryIcons.Cricket)} Cricket</a><span>${status} · Practice</span></div>
 <a class="featured-score" href="#match/${m.id}"><small>${esc(m.competition||'Cricket')} · ${esc(m.format)}</small>
 ${m.scores.map((s,i)=>`<div>${crest(m,s.team)}<strong>${esc(m[s.team])}</strong><b>${s.legal||s.runs||s.wickets?s.runs+'/'+s.wickets:'–'}</b><small>${s.overs} ov</small></div>`).join('')}
 <div class="last-play">${recent.length?recent.map(ballMark).join(''):esc(date(m.starts))}</div>
 <span>Match centre ${uiIcon('M4 12h16m-6-6 6 6-6 6')}</span></a></section>`
}
function highlights(){
 const spotlight=hero()
 return `<div class="highlights">${spotlight}${matchFeature()}</div>`
}
let search='',studio=''
function contentList(all){
 const list=lobby.games.filter(g=>(!studio||collection(g)===studio)&&[g.name,g.category,g.template,collection(g)].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
 const recent=[...new Set(profile?.history.map(r=>r.game)||[])].map(id=>list.find(g=>g.id===id)).filter(Boolean)
 const pick=names=>names.split(' ').map(id=>list.find(g=>g.id===id)).filter(Boolean)
 const group=(title,rows,href='')=>!rows.length?'':`<section class="shelf"><div class="section-heading"><h2>${esc(title)}</h2>${href?`<a href="${href}">View all &nbsp;›</a>`:'<small>'+rows.length+' games</small>'}</div>${cards(rows)}</section>`
 const fav=list.filter(g=>profile?.favorites.includes(g.id))
 const cat=c=>list.filter(g=>g.category===c)
 if(category!=='Popular Games'||all||search||studio){
  const rows=category==='Popular Games'?list:category==='Recently Played'?recent:category==='Favourite Games'?fav:category==='New Games'?[...list].reverse().slice(0,6):category==='Simulated tables'?pick('teen-patti patti-duel one-day andar-bahar open-cards blackjack dragon-tiger baccarat'):cat(category)
  return group(category==='Popular Games'?(studio||'All games'):category,rows)||`<p class="panel">${category==='Favourite Games'?'Open a game and mark it as a favourite.':category==='Recently Played'?'Your recent rounds will appear here.':'No games match these filters.'} ${button('Clear filters','data-clear')}</p>`
 }
 const top=pick('aviator-spribe teen-patti super-over roulette mines lucky-seven')
 return group('Popular games',top,'#games')+group('Recently played',recent.slice(0,6),'#games/Recently%20Played')+group('Favourites',fav.slice(0,6),'#games/Favourite%20Games')+
 group('Simulated tables',pick('patti-duel one-day open-cards andar-bahar dragon-tiger baccarat'),'#games/Simulated%20tables')+
 group('Cricket practice',cat('Cricket'),'#cricket')+
 [...new Set(list.map(g=>g.category))].filter(c=>c!=='Cricket').map(c=>group(c,cat(c),'#games/'+encodeURIComponent(c))).join('')
}
function home(all){
 const prefs=lobby.settings
 if(prefs.brand&&prefs.brand!=='OverPlay Arena')document.querySelector('.brand span:last-child').textContent=prefs.brand
 const notices=(prefs.maintenance?'<p class="notice">Maintenance in progress. You can still preview games.</p>':'')+(prefs.announcement?`<p class="notice">${esc(prefs.announcement)}</p>`:'')
 const studios=['',...new Set(lobby.games.map(collection))]
 return `<div class="library ${all?'all-titles':''}">${notices}${all?'':highlights()}
 <div class="browse-tools">
 <nav class="providers" aria-label="Studios">${studios.map(v=>button(v||'All studios',`data-provider="${esc(v)}" aria-pressed="${v===studio}"`)).join('')}</nav>
 <select hidden aria-label="Filter by studio" id="studio">${studios.map(v=>`<option value="${esc(v)}" ${studio===v?'selected':''}>${v||'All studios'}</option>`).join('')}</select>
 <label class="find-game">${uiIcon('M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6')}<input type="search" id="search" aria-label="Search games" placeholder="Search ${lobby.games.length} games" value="${esc(search)}"></label></div>
 <nav class="categories" aria-label="Game categories">${categories.map(categoryButton).join('')}</nav>
 <div id="shelves">${contentList(all)}</div></div>`
}
function filterGames(e){
 if(e.target.id==='search'){
  // Blur fires change before the first click on a result. Keep the clicked link alive.
  if(search===e.target.value)return
  search=e.target.value
 }
 else if(e.target.id==='studio'){
  studio=e.target.value
  const providers=main.querySelector(".providers")
  main.querySelectorAll('[data-provider]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.provider===studio)))
  showFilter(providers,true)
 }
 else return
 document.querySelector('#shelves').innerHTML=contentList(route()!=='home')
}
main.addEventListener('input',filterGames)
main.addEventListener('change',filterGames)

const icons=['\u{1f352}','\u{1f347}','\u{1f349}','\u{1f34b}','\u{1f34a}','\u{1f353}']
function tileGrid(cells,cols,selected,cls=''){
 return `<div class="tiles ${cls}" style="--cols:${cols}">${cells.map((cell,i)=>`<button type="button" aria-label="${esc(cell.label||'Tile '+(i+1))}" data-tile="${i}" ${cell.blocked?'disabled':''} class="${esc((cell.cls||'')+(selected===i?' chosen':''))}">${cell.art||esc(cell.text)}</button>`).join('')}</div>`
}
function renderBoard(id,s,playing){
 const big=(text)=>`<div class="big">${esc(text)}</div>`
 const read=(text)=>`<div class="readout">${esc(text)}</div>`
 const simple=(text,choices='',status='')=>[big(text)+(status?read(status):''),choices]
 switch(id){
  case 'trx': return [`<div class="digits">${(s.digits||range(8)).map(n=>'<b>'+n+'</b>').join('')}</div>`+read('Last digit wins'),moves(range(10))]
  case 'penalty':return [soccer(s)+read((s.goals||0)+' goals · '+(s.shots||0)+'/5 shots'),opt('Shoot left','Shoot centre','Shoot right')]
  case 'super-over':return [`<div class="chase"><small>SUPER OVER &nbsp; / &nbsp; 20 TO WIN</small><strong>${s.runs||0}/${s.wickets||0}</strong><div>${Math.max(0,20-(s.runs||0))} needed off ${6-(s.balls||0)} balls</div><progress max="20" value="${s.runs||0}"></progress><b>${s.last==null?'Choose your opening shot':s.last<0?'Wicket':s.last+' runs'}</b></div>`,opt('Defend','Drive','Loft')]
  case 'rps': return [`<div class="faceoff">${[0,1].map(i=>`<div><small>${i?'CPU':'You'} · ${i?s.cpu||0:s.player||0}</small><b>${handArt(s.last?s.last[i]:i+1)}</b>${s.last?['Rock','Paper','Scissors'][s.last[i]]:'Ready'}</div>`).join('<strong>VS</strong>')}</div>`,opt('Rock','Paper','Scissors')]
  case 'memory': return [tileGrid((s.board||range(12).map(()=>null)).map((x,i)=>({art:x===null?'<i class="foil-back">OP</i>':portrait(['memory','coinflip','limbo','chess','trx','fishing'][x]),blocked:s.matched?.includes(i)||s.open?.length===1&&s.open[0]===i,cls:s.matched?.includes(i)?'revealed':''})),4,selection)+read((s.flips||0)+'/16 flips'), '']
  case 'puzzle': return [tileGrid((s.board||[1,2,3,4,6,0,7,5,8]).map(x=>({text:x||'',blocked:!x,cls:x?'':'blank',label:x?'Tile '+x:'Empty'})),3,selection)+read((s.moves||0)+' moves'),'']
  case 'fruit': return [tileGrid((s.board||range(25).map(i=>i%6)).map(x=>({art:sprite(typeof x==='number'?x:Math.max(0,icons.indexOf(x)))})),5,selection)+read((s.score||0)+'/3 matches · '+(s.moves||0)+'/15 moves'),'']
  case 'rummy': {
   const rank=['A','2','3','4','5','6','7','8','9','10','J','Q','K']
   const suit=['♠','♥','♣','♦']
   const hand=s.hand||[9,26,43]
   const face=(x,i,interactive)=>`<button type="button" ${interactive?`data-move="${i}"`:'disabled'} class="playing-card ${Math.floor(x/13)%2?'red':''}">${rank[x%13]}<b>${suit[Math.floor(x/13)]}</b></button>`
   return [`<small>RUMMY · ${Math.min((s.turn||0)+1,8)} / 8</small><div class="hand">${hand.map((x,i)=>face(x,i,hand.length===4)).join('')}</div>`+read(s.discard===undefined?'Your hand':'Discard '+rank[s.discard%13]+suit[Math.floor(s.discard/13)]),hand.length===3?moves(['Draw','Take discard']):'']
  }
  case 'chess': {
   const fen=(s.fen||'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR').split(' ')[0]

   const cells=fen.split('/').flatMap(row=>[...row].flatMap(c=>Number(c)?range(+c).map(()=>null):[c]))
   return [tileGrid(cells.map((c,i)=>({art:c?chessMan(c):'',label:square(i)+(c?' '+c:''),cls:((Math.floor(i/8)+i%8)%2?'dark':'light')+(c===c?.toUpperCase()?' chess-white':' chess-black')})),8,selection,'chess'),'']
  }
  case 'snakes': case 'ludo':return raceBoard(s,id==='snakes',current?.round?.done)
  default:return simple('◈')
 }
}
function square(i){return 'abcdefgh'[i%8]+(8-Math.floor(i/8))}
function outcome(r){
 if(r.stake===0)return 'Scripted · no points used'
 return (r.corrected?'Corrected · ':'')+(r.won===null?'Returned '+r.reward+' PTS':r.won?'Won '+r.reward+' PTS':r.reward?'Returned '+r.reward+' PTS':'Round lost')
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
// Keep the game and controls together. Do not shrink below usable tap targets.
let fittingBoard
function fitGame(){
 const layout=fittingBoard?.parentElement
 if(!layout?.isConnected)return
 const bottom=layout.classList.contains('cinema')?10:6
 const available=Math.floor(innerHeight-layout.getBoundingClientRect().top-scrollY-bottom)
 const scale=available/fittingBoard.offsetHeight
 layout.classList.toggle('fit-height',scale<1&&scale>=.78)
 layout.style.setProperty('--fit',String(scale))
 layout.style.setProperty('--room',available+'px')
}
const fitObserver=new ResizeObserver(fitGame)
new MutationObserver(()=>{
 const board=main.querySelector('.game-layout>.game-area')
 if(board===fittingBoard)return
 fittingBoard=board
 fitObserver.disconnect()
 if(board){fitObserver.observe(board);fitObserver.observe(main.querySelector('.game-title'))}
}).observe(main,{childList:true})
window.addEventListener('resize',fitGame)
document.addEventListener('fullscreenchange',()=>requestAnimationFrame(fitGame))
function gameHeader(game){
 const fav=profile?.favorites.includes(game.id)
 return `<div class="game-title"><a href="#${esc(backRoute())}" aria-label="Back to games">${uiIcon("M14 5l-7 7 7 7")}</a><h1>${esc(game.name)}</h1>${me&&!practice?button(fav?'★':'☆','aria-label="Favourite" aria-pressed="'+fav+'" data-favorite'):''}${button('Rules','data-info="rules"')}${button('History','data-info="history"')}</div>`
}
const gameInfo=document.createElement('dialog')
gameInfo.id='game-info'
document.body.append(gameInfo)
window.addEventListener('hashchange',()=>gameInfo.close())
main.addEventListener('click',event=>{
 const btn=event.target.closest('[data-info]')
 if(!btn)return
 const rules=btn.dataset.info==='rules'
 const items=[...main.querySelectorAll('.game-layout aside>section')].filter(el=>el.classList.contains('rules')===rules)
 gameInfo.innerHTML='<form method="dialog"><button aria-label="Close">×</button></form>'
 gameInfo.append(...items.map(el=>el.cloneNode(true)))
 if(rules){
  gameInfo.insertAdjacentHTML('beforeend','<label class="volume">Effects volume <input aria-label="Effects volume" type="range" min="0" max="100" value="'+mixLevel+'"><output>'+mixLevel+'%</output></label>')
  gameInfo.querySelector('.volume input').oninput=e=>{
   setMix(+e.target.value)
   gameInfo.querySelector('.volume output').textContent=mixLevel+'%'
  }
 }
 gameInfo.showModal()
})
function gamePage(){
 const {game,round,demo,recent}=current
 if(game.template==='aviator-spribe'&&(!round||round.state.engine))return airGame(game,round,recent,current.last)
 const state=round?.state||samples[game.template]?.[0]||demo
 const active=round&&!round.done
 const special=packBoard(game.template,state,active,!!round)
 const [stage,choices]=special||renderBoard(game.template,state,active)
 return `${gameHeader(game)}<div class="game-layout ${game.template==='aviator-spribe'?'sky-room':''}"><div data-venue="${collection(game)}" data-board="${esc(game.template)}" class="game-area ${special?'pack-game':''} ${!round?'demo':''}"><div class="board-tools"><div class="round-status"><span class="eyebrow">${active?'Your round':round?'Round complete':'Animated demo'}</span>${active&&round.expiresAt?'<small id="clock"></small>':''}</div>${preferences(true)}</div><div class="stage" ${round?'':'inert aria-hidden="true"'}>${stage}</div>${game.template==='aviator-spribe'?pilotControls(round):active?`<div class="choices">${choices}</div>`:`<div class="actions">${game.template==='extreme'?'<b class="odds">Extreme · 5% win · 95% loss</b>':''}${round?`<div class="finish-bar ${round.won?'success':''}"><strong>${outcome(round)}</strong><small>${game.template==='scripted'?'2 of 10 successful':round.stake+' in · '+round.reward+' out · '+(round.reward-round.stake>0?'+':'')+(round.reward-round.stake)+' net PTS'}</small></div>`:''}<button id="play" class="gold">${round?'Play again':'Play'} · ${game.template==='scripted'?'Free':'100 PTS'}</button></div>`}${!me?'<small class="practice-note">Guest practice · 100 PTS · Resets on refresh</small>':''}</div><aside><section class="panel rules"><h2>Rules</h2><p class="muted">${esc(game.help)}</p><small>${game.template==='scripted'?'Scripted 20% success · zero points used':'Use virtual points to start a round.'}</small>${['teen-patti','patti-duel','open-cards','one-day'].includes(game.template)?'<details class="rank-help"><summary>Hand strengths</summary><p>Strongest first</p><ol><li>Trail · three equal ranks</li><li>Pure sequence · consecutive cards in one suit</li><li>Sequence · consecutive ranks</li><li>Flush · all one suit</li><li>Pair · two equal ranks</li><li>High card · compare ranks from highest to lowest</li></ol><small>A-K-Q ranks highest and A-2-3 lowest among sequences. Suits never break a tie.</small></details>':''}</section><section class="panel"><h2>Your recent rounds</h2>${profile?.history.filter(x=>x.game===game.id).slice(0,5).map(x=>`<div class="scoreline"><small>${esc(date(x.at))}</small><b>${x.done?outcome(x):'Playing'}</b></div>`).join('')||'<small>Start a round to track your progress.</small>'}</section><section class="panel"><h2>Previous results</h2>${game.template==='extreme'?proofs(round,recent):''}${recent.length?recent.map(r=>`<div class="scoreline"><small>${esc(date(r.at))}</small><b>${outcome(r)}</b></div>`).join(''):'<p class="muted">No completed rounds yet.</p>'}</section></aside></div>`
}
function userSection(id){
 if(id==='profile'&&(!me||practice))return `<section class="panel"><h1>Guest practice</h1><p>${practice?practice.user.pts:100} PTS · Refresh to reset your demo.</p><div class="actions"><a class="pill gold" href="#games">Browse games</a>${practice?button('Exit demo','data-logout'):''}</div></section><section class="panel"><h2>Player account</h2><p>Accounts are issued by your admin.</p><div class="actions">${button('Use my player account','data-login','gold')}${button('Activate account','data-access="register"')}</div></section>`
 if(!me)return `<section class="panel"><h1>${id==='history'?'Game history':'Practice points'}</h1><p>Start a game with 100 free practice PTS. Guest progress resets on refresh.</p><a href="#games" class="pill gold">Browse games</a></section>`
 if(id==='history')return `<h1>Game history</h1>${pickHistory()}<div class="panel">${profile.history.map(x=>`<div class="scoreline"><div><a href="#game/${esc(x.game)}">${esc(lobby.games.find(g=>g.id===x.game)?.name||x.game)}</a><br><small class="muted">${esc(date(x.at))}</small></div><span>${x.done?(outcome(x)):'In progress'}${x.done&&!practice?`<button type="button" class="proof-link" data-receipt="${esc(x.id)}">Round record</button>`:''}</span></div>`).join('')||'No rounds played yet.'}</div>`
 if(id==='points')return `<h1>Points</h1><p>Free practice only. No purchase, transfer or redemption.</p>${!practice&&me.pts<100?me.managed_pts?'<p>Ask your admin for more practice PTS.</p>':button('Refill to 1,000 PTS','data-refill','gold'):''}<div class="stats"><div class="panel"><strong>${me.pts} PTS</strong>Available balance</div></div><div class="panel"><h2>Transactions</h2>${profile.ledger.map(x=>`<div class="scoreline"><div>${esc(x.reason)}<br><small class="muted">${esc(date(x.at))}</small></div><div>${x.delta>0?'+':''}${x.delta} PTS<br><small>Balance ${x.balance}</small></div></div>`).join('')||'No point transactions yet.'}</div>`
 return `<div class="panel"><div class="profile-avatar">${esc(me.avatar)}</div><h1>${esc(me.username)}</h1><p class="muted">Player ID ${esc(me.id)}</p><div class="actions">${['⚡','👑','🎯','🦊','🐉','⭐'].map(i=>button(i,`data-avatar="${i}"`)).join('')}</div><div class="stats"><div class="panel"><strong>${me.pts}</strong>PTS</div><div class="panel"><strong>${profile.stats.wins}</strong>Wins</div><div class="panel"><strong>${profile.stats.losses}</strong>Losses</div></div><h2>Achievements</h2><p>${profile.stats.wins>=10?'🏆 Ten wins':profile.stats.wins?'🥇 First win':profile.history.length?'🎮 First round':'Play a round to start earning achievements.'}</p><h2>Favourite games</h2>${profile.favorites.length?cards(lobby.games.filter(g=>profile.favorites.includes(g.id))):'<p class="muted">No favourites yet.</p>'}<form data-password><h2>Change password</h2><label>Current password<input name="old" type="password" required></label><label>New password<input name="password" type="password" minlength="10" required></label><button class="gold">Change password</button></form><p>${button('Log out','data-logout')}</p></div>${securityPanel()}`
}
let feedTab='All'
const groups={exact:'Sessions',ov_fours:'Over events',ov_sixes:'Over events',ov_wickets:'Over events',ov_dots:'Over events',match_runs:'Match totals',match_bounds:'Match totals',runs:'W/P Market',fours:'W/P Market',pair:'W/P Market',caught:'Extra Market',winner:'Match winner',tie:'Match tie',toss:'Toss',over:'Sessions',total:'Sessions',odd:'Odd/Even',boundaries:'Extra Market',ball:'Ball by ball',fall:'W/P Market'}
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
function pickRow(m,q){
 if(q.teams)return pickLine(m,q)
 const sides=['no','yes']
 const label=({over:'Over '+q.over_no+' · Runs',total:q.over_no===1?'First over · Total':'First '+q.over_no+' overs · Total',exact:'Over '+q.over_no+' · Exact runs',ov_fours:'Over '+q.over_no+' · Fours',ov_sixes:'Over '+q.over_no+' · Sixes',ov_wickets:'Over '+q.over_no+' · Wickets',ov_dots:'Over '+q.over_no+' · Dot balls',fall:'Fall of Wicket '+q.ball_no+' Runs',odd:'Over '+q.over_no+' · Odd Runs',runs:q.batter+' Runs',fours:q.batter+' Boundaries',pair:'Partnership '+q.ball_no+' Boundaries',caught:'Caught Out',boundaries:'Over '+q.over_no+' Boundaries'})[q.kind]||q.title.replace(/^Innings [12] · /,'')
 const context=q.innings?`<small class="inning">Innings ${q.innings}${m.toss||m.balls.length?' · '+esc(m[m.scores[q.innings-1].team]):''}</small>`:''
 const tracked=['over','total'].includes(q.kind)
 const deliveries=tracked?m.balls.filter(b=>b.innings===q.innings&&(q.kind==='over'?b.over===q.over_no:b.over<=q.over_no)):[]
 const runs=deliveries.reduce((sum,b)=>sum+b.total,0)
 const full=q.kind==='match_runs'||q.kind==='match_bounds'
 const progress=q.measured!=null?'<small class="run-progress">'+(q.result?'Final':'So far')+' · '+q.measured+'</small>':full?`<small class="run-progress">Both innings · ${q.kind==='match_runs'?m.scores.reduce((v,x)=>v+x.runs,0)+' runs':m.balls.filter(x=>x.extra!=='wide'&&[4,6].includes(x.runs)).length+' boundaries'}</small>`:deliveries.length?`<small class="run-progress">${runs} runs · ${q.result||q.status==='refunded'?'Final':runs>=q.target?'Target reached':(q.target-runs)+' needed'}</small>`:''
 const open=q.status==='open'
 const info=q.result?'Result · '+sideName(m,q.result):!open?q.status:q.cutoff?'Closes '+date(q.cutoff):['total','runs','fours','caught'].includes(q.kind)?'Closes at innings start':q.kind==='fall'?'Closes before the wicket':'Closes on first delivery'
 return `<div class="market-row" data-market="${q.kind}">
 <div class="question"><strong>${esc(label)}</strong>${context}${q.replaced_by?'<small>Original target · your pick stands</small>':q.opening_balls&&open?'<small>Updated · closes next delivery</small>':''}${progress}${open&&!q.mine?'<small class="projection">100 → '+q.rate10*10+' PTS</small>':''}
 <small class="${q.status}" title="${esc(info)}">${open?q.kind==='total'?q.target+'+ runs by '+q.over_no+(q.over_no===1?' over':' overs'):q.cutoff?'Until '+new Date(q.cutoff).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):'':q.result?esc(info):''}</small>${q.mine?`<small class="my-pick">You · ${esc(sideName(m,q.mine.side))}${q.result?' · '+q.mine.reward+' PTS returned':''}</small>`:''}
 ${q.note?`<small>${esc(q.note)}</small>`:''}</div>
 <div class="answers ${q.status}">${sides.map(side=>`<button type="button" data-predict="${q.id}" data-side="${side}" aria-label="${esc(q.title)} · ${esc(sideName(m,side))} at ${pickRate(q)}" aria-pressed="${q.mine?.side===side}" ${!open?'disabled':''} class="${q.result===side?'correct':''}">${pickThreshold(q,side)||esc(sideName(m,side))}<small>${(pickThreshold(q,side)?(side==='yes'?'Yes ':'No '):'')+pickRate(q)}</small></button>`).join('')}${q.status==='suspended'?'<b>Suspended</b>':q.status==='locked'?'<b>Locked</b>':''}</div></div>`
}
function marketFeed(m){
 const opened=m.challenges.filter(q=>q.status==='open').length
 const types=['All',...['Match winner','Toss','Sessions','Over events','Match totals','Match tie','Ball by ball','W/P Market','Odd/Even','Extra Market'].filter(t=>m.challenges.some(q=>groups[q.kind]===t)),'Commentary']
 if(!types.includes(feedTab)&&!['Open','My picks'].includes(feedTab))feedTab='All'
 const tabs=['All','Open',...types.slice(1,-1)].map(x=>button(x==='Open'?'Open ('+opened+')':x==='Sessions'?'Fancy · Runs':x,`data-feed="${x}" aria-pressed="${feedTab===x}"`)).join('')
 const comments=m.balls.slice().reverse().map(b=>`<article class="comment"><b>${b.over-1}.${b.ball}</b>${ballMark(b)}<div>${b.batter?esc(b.batter)+' · ':''}${esc(b.commentary)}<small>Innings ${b.innings} · ${b.score}/${b.wickets}${b.extra!=='legal'?' · '+b.extra:''}</small></div></article>`).join('')
 const teamTabs=['Match winner','Toss']
 const shelves=team=>types.slice(1,-1).filter(x=>teamTabs.includes(x)===team).filter(x=>['All','Open','My picks'].includes(feedTab)||feedTab===x).map(group=>{
  const rows=m.challenges.filter(q=>groups[q.kind]===group&&(feedTab!=='Open'||q.status==='open')&&(feedTab!=='My picks'||q.mine)).sort((a,b)=>Number(!!a.result)-Number(!!b.result)||a.innings-b.innings||a.over_no-b.over_no||a.ball_no-b.ball_no||a.target-b.target)
  if(!rows.length)return ''
  if(feedTab==='My picks')return `<section class="market"><h2>${group}</h2>${rows.map(q=>pickRecord(m,q)).join('')}</section>`
  const title=group==='Sessions'?'Over runs':group
  return `<section class="market ${rows[0].teams?'team-market':'run-market'}"><h2><span>${title}</span>${rows[0].teams?'<b>Rate</b><b>Return</b>':'<b>No</b><b>Yes</b>'}</h2>${rows.filter(q=>!q.result||q.mine).map(q=>pickRow(m,q)).join('')}${rows.some(q=>q.result&&!q.mine)?'<details class="settled-list"><summary>Previous results</summary>'+rows.filter(q=>q.result&&!q.mine).reverse().map(q=>pickRow(m,q)).join('')+'</details>':''}</section>`
 }).join('')
 const teams=shelves(true),other=shelves(false)
 const shelfTabs=['Commentary','My picks'].includes(feedTab)?'':'<nav class="market-tabs" aria-label="Cricket markets">'+tabs+'</nav>'
 const empty=feedTab==='My picks'?'Your confirmed picks for this match will appear here.':'No open predictions right now.'
 return `<div id="market-feed">${pickNavigation(m)}
 ${feedTab==='Commentary'?`<section class="market"><h2>Ball by ball</h2>${comments||'<p class="board-empty">No deliveries yet.</p>'}</section>`:teams+shelfTabs+other+(!teams&&!other?'<p class="empty-picks">'+empty+'</p>':'')}</div>`
}
let scoreExpanded=innerWidth>=900
function matchCard(m){
 const s=m.scores[m.innings-1]
 const state=m.interrupted?'Paused':m.status==='live'?'In-Play':m.winner?'Final':'Upcoming'
 const score=m.balls.length?esc(m[s.team])+' '+s.runs+'/'+s.wickets+' ('+s.overs+')':esc(m.home)+' v '+esc(m.away)
 return `<div class="cricket-layout"><div>
 <div class="fixture-strip"><a href="#cricket">${state}</a><button type="button" data-show-score aria-label="Toggle scoreboard" aria-expanded="${scoreExpanded}"><span><b>${score}</b><small>${m.simulation?'Simulated':'Practice'} · ${esc(m.format)} · ${m.overs} overs</small></span>${uiIcon('M5 9l7 7 7-7')}</button>${favoriteMatch(m)}</div>
 ${liveCard(m)}
 <details class="pick-help"><summary>Practice rules</summary>
 <p>100–10,000 PTS per pick. Choose a team or Yes / No. The displayed multiplier includes your entry. Fractional PTS round down. Your accepted rate stays fixed. Switching before close is free.</p>
 <p>8+ includes 8. Single overs count only that over. Sessions start at ball one of the innings. Both include extras and close on the first delivery of their interval or an earlier cutoff.</p>
 <p>Ball picks include any extras before that legal ball. Wides and no-balls add a penalty run. Boundary picks count fours and sixes off the bat. Wicket picks close at the previous wicket or target, whichever comes first. Wicket 1 closes when play begins.</p>
 <p>Batter runs and boundaries count deliveries credited to that striker, excluding wides. An absent batter is refunded. Partnerships are numbered from one. Catches count across the innings.</p>
 <p>Incomplete intervals, missed wickets, voids and tied winner picks are refunded. Automated matches use a simulated feed. Other practice scores are recorded by staff. PTS have no cash value.</p></details></div>
 ${marketFeed(m)}</div>`
}
const fixtureCache=new Map()
async function loadFixtures(version){
 const featured=route()==='home'&&!practice
 const key=(me?.id||'guest')+':'+(featured?'feature':route().startsWith('match/')?route():'list')
 try{
  const matches=await api('/matches'+(featured?'?featured=1':route().startsWith('match/')?'?id='+encodeURIComponent(route().slice(6)):''))
  if(version===page){
   fixtures=matches;fixtureUnavailable=false;fixtureTime=Date.now()
   if(fixtureCache.size>12)fixtureCache.delete(fixtureCache.keys().next().value)
   fixtureCache.set(key,{data:matches,time:Date.now()})
  }
 }catch{
  if(version===page){
   const saved=fixtureCache.get(key)
   fixtures=saved&&Date.now()-saved.time<120000?structuredClone(saved.data):[]
   fixtureUnavailable=true
   for(const m of fixtures)for(const q of m.challenges)if(q.status==='open')q.status='suspended'
  }
 }
}
async function render(){
 const id=route(), version=++page
 if(!lobby)lobby=await api('/lobby')
 if(version!==page)return
 if(main.querySelector('.opening')&&id.startsWith('game/'))main.innerHTML=playLoading(id)
 for(const g of lobby.games)if(!categories.includes(g.category))categories.push(g.category)

 if(!id.startsWith('game/'))current=null
 document.querySelectorAll('#rail a').forEach(x=>x.classList.toggle('selected',x.hash==='#'+id))
 const sport=id==='home'||id==='cricket'||id.startsWith('match/')
 const user=me?.id
 const [personal]=await Promise.all([me&&(!profile||!sport||id==='home')?api('/profile'):null,sport?loadFixtures(version):null])
 if(page!==version||user!==me?.id)return
 if(personal)profile=personal
 const allGames=id==='games'||id.startsWith('games/')
 let markup
 if(id.startsWith('game/')){
  const game=await api('/game/'+encodeURIComponent(id.slice(5)))
  if(version!==page)return
  current=game;selection=undefined;markup=gamePage()
 }else if(lobby.scoreFeed&&(id==='scores'||id.startsWith('scores/')))markup=providerFrame(id)
 else if(id==='cricket')markup=cricket()
 else if(id.startsWith('match/')){
  const match=fixtures.find(m=>m.id===id.slice(6))
  if(version!==page)return
  checkPick(match)
  markup=match?matchCard(match):'<a href="#cricket">‹ Cricket</a><p class="panel">Match unavailable.</p>'
 }
 else if(id==='privacy')markup='<article class="panel privacy"><h1>Privacy & practice rules</h1><h2>Practice points</h2><p>PTS are for entertainment only. No payments, transfers, prizes or cash redemption. Confirming a pick spends the displayed points. Returns include the original entry. Open the rules in each game to see how it works.</p><h2>Simulations</h2><p>Dealer footage, sports practice, and preview rounds are simulated. Extreme 100 randomly selects five of 100 computer seats. Scripted Ten demonstrates two successes in ten rounds. Neither sets your odds in other games.</p><h2>Your account</h2><p>The service stores your username, password hash, sign-in times, play history, favourites and point ledger. Authorized staff can review account activity. An essential cookie keeps you signed in. Device preferences are saved in the current browser session.</p><p>Refreshing a guest tab removes access to its temporary progress. Server-side practice sessions expire after 30 minutes. Aggregate draw records may remain. Never share your password or recovery code.</p><a href="#profile">Account settings</a></article>'
 else if(['history','points','profile'].includes(id))markup=userSection(id)
 else{
  if(allGames)category=categories.find(c=>id==='games/'+encodeURIComponent(c))||'Popular Games'
  markup=home(allGames)
 }
 if(version!==page)return
 const typing=document.activeElement?.id==='find-match'
 const watchOpen=main.querySelector('.watch-play')?.open??(innerWidth>=900)
 const scoreOpen=main.querySelector('.score-details')?.open
 const helpOpen=document.querySelector('.pick-help')?.open
 if(fixtureUnavailable&&(id==='cricket'||id.startsWith('match/')))markup='<p class="notice">Feed disconnected · '+(fixtures.length?'Last known score. Entries paused.':'No recent scores.')+' '+button('Retry','data-refresh')+'</p>'+markup
 const savedPick=pickSnapshot()
 applyQuality()
 main.innerHTML=markup
 if(main.querySelector("#score-board"))mountProvider()
 if(allGames||id==='home'&&libraryReturn)restoreLibrary(id)
 if(typing)document.querySelector('#find-match')?.focus({preventScroll:true})
 const canvas=main.querySelector('.replay canvas')
 if(canvas){
  const tracker=canvas.closest('.watch-play')
  tracker.open=watchOpen
  tracker.ontoggle=()=>{if(tracker.open&&canvas.isConnected)playBall(canvas,fixtures[0])}
 }
 if(scoreOpen&&main.querySelector('.score-details'))main.querySelector('.score-details').open=true
 if(helpOpen&&main.querySelector('.pick-help'))main.querySelector('.pick-help').open=true
 if(savedPick)attachPick(savedPick)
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
async function safely(fn){try{await fn()}catch(e){if(e.status===401)signIn();else toast(e.message==='Failed to fetch'?'Connection interrupted. Reconnect and try again.':e.message)}}
function loadFailure(e){
 const message=e.message==='Failed to fetch'?'Connection interrupted. Check your connection and retry.':e.message
 main.innerHTML=`<div class="panel error load-error" role="alert">${uiIcon('M3 3l18 18M4 8 1 10m6 3-2 2m5 2-1 1m1-13q7-1 13 5m-9 0q3 0 6 3M12 20h.1')}<h2>Unable to load this view</h2><p>${esc(message)}</p>${button('Retry','data-retry')} <a class="pill" href="#home">Back to lobby</a></div>`
}
function routeRender(){
 const previous=route(),version=page+1
 return render().catch(e=>{
  if(previous===route()&&version===page){dismissPick();loadFailure(e)}
 })
}
async function openSession(){
 const version=page
 try{const [,catalog]=await Promise.all([identity(),api('/lobby')]);if(version===page){lobby=catalog;await routeRender()}}
 catch(e){if(version===page)loadFailure(e)}
}
main.addEventListener('click',e=>{
 if(e.target.closest('[data-retry]')){
  main.innerHTML=playLoading(route())
  openSession()
 }
})
window.onhashchange=()=>{
 const next=route()
 scoreExpanded=innerWidth>=900
 inningsFilter=0;infoTab='Scorecard';feedTab='All';dialog.close();dismissPick()
 current=null
 resetLibrary(next)
 window.scrollTo({top:0,behavior:'instant'})
 if(next.startsWith('game/')||next.startsWith('match/'))main.innerHTML=playLoading(next)
 routeRender()
}
async function play(){
 if(pending)return
 pending=true
 const start=main.querySelector('#play')
 start?.setAttribute('aria-busy','true')
 try{
  const target=current
  const stake=Number(document.querySelector('#stake')?.value??100)
  if(!Number.isInteger(stake)||stake<100||stake>10000)throw Error('Choose 100–10,000 PTS.')
  const second=main.querySelector('#dual-flight')?.checked?Number(main.querySelector('#stake-b').value):undefined
  if(second!==undefined&&(!Number.isInteger(second)||second<100||second>10000))throw Error('Choose 100–10,000 PTS for position B.')
  if(!me&&stake!==100)throw Error('Guest practice starts with 100 PTS.')
  await beginPractice()
  if(target!==current||route()!=='game/'+target.game.id)return
  const round=await api('/game/'+target.game.id+'/start',{stake,second,request:target.request??=crypto.randomUUID()})
  if(current!==target||route()!=='game/'+target.game.id)return identity()
  target.request=null
  current.round=round
  selection=undefined;main.innerHTML=gamePage();await identity()
 }finally{pending=false;start?.removeAttribute('aria-busy')}
}
async function makeMove(move){
 if(!current.round||current.round.done||pending)return
 pending=true
 const id=current.round.id
 try{
  const old=snapshotPieces(current.round)
  gameSound(current.game.template)
  const value=await api('/round/'+id,{version:current.round.version,move})
  if(!route().startsWith('game/')||current?.round?.id!==id)return
  current.round=value
  if(!value.done&&value.state.positions){await identity();profile=await api('/profile');if(current?.round?.id!==id)return}
  if(value.done){
   ping(value.reward?850:300)
   if(me)profile=await api('/profile')
   if(current?.round!==value||route()!=='game/'+value.game)return
  }
  selection=undefined;main.innerHTML=gamePage()
  playEffects(current.game.template,value.state,move,old)
  if(value.done){
   await identity()
   if(current?.round?.id===id&&route()==='game/'+current.game.id){
    const fresh=await api('/game/'+current.game.id)
    if(current?.round?.id===id&&route()==='game/'+current.game.id){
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
 if('provider' in d){const field=main.querySelector('#studio');field.value=d.provider;filterGames({target:field});return}
 if('clear' in d){search=studio='';category='Popular Games';if(route().startsWith('games/'))location.hash='games';else routeRender();return}
 if('refill' in d){await api('/refill',{});await identity();await render()}
 if(d.banner!==undefined){banner=+d.banner;updateBanner();return}
 if('rotate' in d){carouselPaused=!carouselPaused;updateBanner();return}
 if(d.category){
  const providerLeft=main.querySelector('.providers').scrollLeft
  const rail=main.querySelector('.categories').scrollLeft
  if(route().startsWith('games')){category=d.category; history.replaceState(null,'','#'+(d.category==='Popular Games'?'games':'games/'+encodeURIComponent(d.category)));main.innerHTML=home(true);main.querySelector('.categories').scrollLeft=rail}
  else{
   category=d.category
   if(category!=='Popular Games'){
    history.pushState(null,'','#games/'+encodeURIComponent(category))
    main.innerHTML=home(true)
    window.scrollTo({top:0,behavior:'instant'})
    document.querySelectorAll('.bottom a').forEach(a=>a.classList.toggle('current',a.hash==='#games'))
   }else main.innerHTML=home(false)
   main.querySelector('.categories').scrollLeft=rail;main.querySelector('.categories .active')?.focus({preventScroll:true})
  }
  main.querySelector('.providers').scrollLeft=providerLeft
  showFilter(main.querySelector('.categories'),true)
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
 if('logout' in d){await api('/logout',{});socket.disconnect().connect();await identity();profile=null;location.hash='home';await render()}
 if(d.predict)choose(d.predict,d.side)
 if(d.refresh!==undefined)await render()
 if('showScore' in d){
  scoreExpanded=!scoreExpanded
  e.target.closest('[data-show-score]').setAttribute('aria-expanded',scoreExpanded)
 }
 if(d.feed){
  if(draft?.sending)return
  dismissPick()
  feedTab=d.feed
  document.querySelector('#market-feed').outerHTML=marketFeed(fixtures.find(m=>'match/'+m.id===route()))
  const nav=main.querySelector('.market-tabs')
  const tab=nav?.querySelector('[aria-pressed=true]')
  if(tab)nav.scrollLeft=tab.offsetLeft-nav.offsetLeft-24
  if(nav&&d.feed!=='All'&&nav.getBoundingClientRect().bottom>innerHeight-65)nav.scrollIntoView({block:'start'})
 }
})
main.onsubmit=e=>safely(async()=>{
 if(!e.target.matches('[data-password]'))return
 e.preventDefault()
 await api('/password',Object.fromEntries(new FormData(e.target)));await identity();await render();signIn()
})
setInterval(()=>{if(route()==='home'&&lobby&&motion&&!carouselPaused&&!document.hidden&&!main.querySelector('.showcase:focus-within,.showcase:hover')){banner++;updateBanner()}},9500)
setInterval(()=>{
 const el=document.querySelector('#clock')
 if(!el||!current?.round?.expiresAt)return
 const left=Math.max(0,Math.ceil((new Date(current.round.expiresAt)-Date.now())/1000))
 el.textContent=left?left+' seconds left':'Time expired'
 if(!left&&!pending)safely(()=>makeMove(null))
},1000)
let skipConnect=false
const socket=io()
socket.on('refresh',type=>{
 if(type==='demo-reset'&&practice){
  practice=null;profile=null;current=null
  identity().then(routeRender).catch(()=>{})
  toast('Demo session reset. Start another practice session.')
 }
 if(type==='progress'&&me&&!practice){
  identity().then(async()=>{
   if(!me){profile=null;return routeRender()}
   if(['history','profile','points'].includes(route()))return routeRender()
   if(route()==='cricket'||route().startsWith('match/'))return routeRender()
   if(!current||pending||route()!=='game/'+current.game.id)return
   const previous=current,next=await api('/game/'+current.game.id)
   if(previous!==current||pending||route()!=='game/'+previous.game.id)return
   const record=next.round||next.last
   if(!record||previous.round?.id===record.id&&previous.round.version>=record.version)return
   if(!previous.round&&!next.round&&next.last?.id===previous.last?.id)return
   current={...next,round:record};selection=undefined
   main.innerHTML=gamePage()
  }).catch(()=>{})
 }

 if(type==='matches'&&route()==='home'&&main.querySelector('.highlights')){
  const version=page
  loadFixtures(version).then(()=>{
   if(page!==version||route()!=='home')return
   const spot=main.querySelector('.match-feature')
   if(spot)spot.outerHTML=matchFeature()
   else main.querySelector('.highlights')?.insertAdjacentHTML('beforeend',matchFeature())
  })
  return
 }
 if(type==='matches'&&/^(cricket|match\/)/.test(route())||type==='lobby'){
  if(type==='lobby')lobby=null
  routeRender()
 }
 if(type==='results'&&me&&['history','profile'].includes(route()))routeRender()
 if(type==='points'&&me)identity().then(()=>{draft?.update();if(['points','history'].includes(route()))routeRender()}).catch(()=>{})
 if(type==='matches'&&practice&&!/^(home|cricket|match\/)/.test(route()))api('/matches').then(()=>{if(['points','history','profile'].includes(route()))routeRender()}).catch(()=>{})
 if(type==='matches'&&me&&route()==='history')routeRender()
})
window.addEventListener('online',()=>{if(route()==='cricket'||route().startsWith('match/'))routeRender()})
socket.on('disconnect',()=>{if(!navigator.onLine&&route().startsWith('match/'))routeRender()})
let connectedOnce=false
socket.on('connect',()=>{if(!connectedOnce){connectedOnce=true;return}if(lobby&&!pending&&!dialog.open&&!skipConnect){lobby=null;identity().then(routeRender).catch(()=>{})}})
setInterval(()=>{
 if(route().startsWith('match/')&&fixtures.some(m=>m.challenges.some(q=>q.cutoff&&['open','suspended'].includes(q.status)&&Date.parse(q.cutoff)<=Date.now()))){
  routeRender()
 }
},3000)
openSession()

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
 const selector='.tiles button,.course span,.playing-card,.lanes>div,.big'
 const before=[...stage.querySelectorAll(selector)].map(el=>el.innerHTML)
 stage.innerHTML=(id==='aviator-spribe'?packBoard:renderBoard)(id,frames[frame],false)[0]
 stage.dataset.frame=frame
 stage.querySelectorAll(selector).forEach((el,i)=>{
  if(el.innerHTML!==before[i])el.classList.add('sample-move')
 })
},1450)

// Follow the recorded sweep of the dealer's hands. Only the server assigns cards.
function runDealer(table){
 const film=table.querySelector('video')
 const hand=table.querySelector('.host-film')
 const demo=!!table.closest('.demo')
 const controls=table.closest('.game-area').querySelectorAll('.choices button')
 const cards=[...table.querySelectorAll('.poker')]
 const still=!motion
 film.muted=true
 const cue=hand.querySelector('.cue'),progress=hand.querySelector('.deal-progress')
 cue.textContent='Waiting'
 film.addEventListener('error',()=>{
  if(!film.src.endsWith('/dealer.mp4')){film.src='/card-studio/dealer.mp4';if(!still)film.play().catch(()=>{})}
  else cue.textContent='Recording unavailable'
 })
 if(!still&&table.classList.contains('dealing'))hand.insertAdjacentHTML('beforeend','<div class="shuffle-pack"><i></i><i></i><i></i></div>')
 if(still||!table.classList.contains('dealing')){
  cue.textContent=table.querySelector('.winner')?'Revealing':'Your turn'
  if(!still&&table.querySelector('.winner')){
   setTimeout(()=>{cue.textContent='Result'},820)
   film.addEventListener('loadedmetadata',()=>{film.style.objectPosition='50% 19%';film.currentTime=4.3;film.play().catch(()=>{})},{once:true})
   ping(820)
   return
  }
  table.classList.remove('dealing')
  if(!still)film.addEventListener('loadedmetadata',()=>{film.style.objectPosition='50% 35%';film.currentTime=3.2;film.play().catch(()=>{})},{once:true})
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
  label.textContent=original;cue.textContent=demo?'Next deal':'Your turn'
 }
 function draw(now){
  if(!table.isConnected){film.pause();return}
  if(now-started>4900&&!demo){finish();film.pause();return}
  if(!film.currentTime&&now-started>700)offline=true
  const time=offline?(now-started)/1000%7.95:film.currentTime
  const focus=.65-.48*Math.min(1,time/5)
  film.style.objectPosition='50% '+focus*100+'%'
  if(time<previous-.5)reset()
  if(time<3.95){
   label.textContent=time<.74?'Shuffling…':'Dealing · '+Math.ceil(3.95-time)+'s'
   cue.textContent=time<.74?'Shuffle':'Deal '+Math.min(12,last+2)+' / 12'
   progress.style.transform='scaleX('+time/3.95+')'
  }
  previous=time
  while(last<11&&time>=.72+(last+1)*.26){
   const n=++last,el=cards[order[n%4]*3+Math.floor(n/4)]
   const rect=el.getBoundingClientRect(),src=film.getBoundingClientRect()
   const [x,y]=positions[n]
   const dx=src.left+src.width*x-rect.left-rect.width/2
   const dy=src.top+src.height*focus+src.width*16/9*(y-focus)-rect.top-rect.height/2
   if(!demo)ping(360+n*20)
   el.style.visibility='visible'
   el.animate([{transform:'translate('+dx+'px,'+dy+'px) scale(.35) rotate(-45deg)',opacity:.55},{transform:'translate(0,0) scale(1) rotate(0)',opacity:1}],{duration:380,easing:'cubic-bezier(.18,.6,.28,1)'})
  }
  if(time>3.95&&label.textContent!==original){
   finish()
   if(!demo)return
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
