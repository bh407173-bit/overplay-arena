// The server supplies the profile, accepted entries and ledger. Only view preferences live here.
const clubIcons={
 user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2q0-6 8-6t8 6v2',
 pts:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM10 17V7h3a3 3 0 1 1 0 6h-3',
 clock:libraryIcons['Recently Played'],play:libraryIcons.Arcade,star:libraryIcons['Favourite Games'],bat:libraryIcons.Cricket,
 trophy:'M6 3h12v5c0 11-12 11-12 0zM6 5H2q0 6 5 6M18 5h4q0 6-5 6M12 16v5M7 21h10',
 copy:'M9 9h12v12H9ZM15 6V3H3v12h3',edit:'M15 5l4 4M4 20l1-5L17 3q1-1 3 1t1 3L9 19z',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
 shield:'M12 2l9 4q0 12-9 16Q3 18 3 6ZM8 12l3 3 5-6',
 logout:'M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5',arrow:'M8 5l7 7-7 7',plus:'M12 4v16M4 12h16',
 credit:'M18 6 6 18M6 7v11h11',debit:'M6 18 18 6M7 6h11v11',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 medal:'M5 2h5l3 6M15 2h4l-4 7M19 15a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM12 12v6',
 list:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 16v-5h-1M12 7v.2'
}
const clubIcon=k=>uiIcon(clubIcons[k])
const ptsNumber=n=>Number(n).toLocaleString('en-IN')
const signedPTS=n=>(n>0?'+':'')+ptsNumber(n)+' PTS'
const dateLabel=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'})
const timeLabel=new Intl.DateTimeFormat('en-IN',{hour:'numeric',minute:'2-digit',hour12:true})
const clubTime=at=>timeLabel.format(new Date(at))
const clubAvatars=[
 ['⚡','Volt','#5c49be','M50 13 19 51H41L34 77 68 38H46Z'],
 ['👑','Crown','#047a69','M13 28 31 40 44 18 57 40 75 28 67 59H21ZM23 64H65V70H23Z'],
 ['🎯','Aim','#206fac','M44 14a30 30 0 1 1 0 60 30 30 0 1 1 0-60m0 8a22 22 0 1 0 0 44 22 22 0 1 0 0-44M44 30a14 14 0 1 1 0 28 14 14 0 1 1 0-28m0 8a6 6 0 1 0 0 12 6 6 0 1 0 0-12'],
 ['🦊','Fox','#ad530c','M15 16 35 28H53L73 16 68 43 75 53 44 74 13 53 20 43ZM24 43 37 47 39 54ZM64 43 51 47 49 54ZM39 62 44 67 49 62Z'],
 ['🐉','Dragon','#126083','M12 62 27 31 17 36 37 13 38 24 58 16 55 29 75 48 68 57 43 48 52 58 64 62 35 71 23 72 39 48ZM44 33 50 40H56Z'],
 ['⭐','Star','#993d87','M44 12 54 33 77 36 60 52 64 74 44 63 24 74 28 52 11 36 34 33Z']
]
function clubBadge(value){
 const [,name,color,shape]=clubAvatars.find(x=>x[0]===value)||clubAvatars[0]
 return `<svg role="img" aria-label="${name}" viewBox="0 0 88 88"><rect width="88" height="88" rx="44" fill="${color}"/><path d="M7 50C-2 3 64-18 82 36Q50 21 7 55Z" fill="#fff" opacity=".15"/><path d="${shape}" fill="#553508" opacity=".32" transform="translate(0 3)"/><path d="${shape}" fill-rule="evenodd" fill="#ffdc62" stroke="#fff8c5" stroke-width="1.4"/></svg>`
}
function clubLink(icon,name,url,sub=''){
 return `<a class="club-link" href="${url}"><i>${clubIcon(icon)}</i><span>${name}${sub?`<small>${sub}</small>`:''}</span>${clubIcon('arrow')}</a>`
}
function clubShelf(title,rows,href){
 if(!rows.length)return ''
 return `<section class="club-box saved-games"><h2>${esc(title)}<a href="${href}">View all ${clubIcon('arrow')}</a></h2><div>${rows.slice(0,4).map(g=>`<a href="#game/${esc(g.id)}"><span>${cover(g)}</span>${esc(g.name)}</a>`).join('')}</div></section>`
}
function featuredShelf(){
 const picks=['super-over','teen-patti','ludo','k3'].map(id=>lobby.games.find(g=>g.id===id)).filter(Boolean)
 return clubShelf('Quick play',picks,'#games')
}
function clubAccount(guest,balance,rounds){
 const name=guest?'Guest player':me.username
 const wins=guest?0:profile.stats.wins
 const losses=guest?0:profile.stats.losses
 const avatar=guest?`<div class="club-avatar">${clubIcon('user')}</div>`:
 `<button class="club-avatar" type="button" aria-label="Change avatar" aria-controls="avatar-list" aria-expanded="false" data-pick-avatar>${clubBadge(me.avatar)}<i>${clubIcon('edit')}</i></button>`
 const favourites=guest?[]:lobby.games.filter(g=>profile.favorites.includes(g.id))
 const card=`<section class="club-pass identity-pass">
 <div class="club-id">${avatar}<div><b>${esc(name)}</b>${guest?'<small>Demo session</small>':`<button data-copy-id type="button" title="Copy full player ID" aria-label="Copy full player ID">ID ${esc(me.id.slice(0,8))}${clubIcon('copy')}</button><input hidden readonly id="full-id" aria-label="Player ID" value="${esc(me.id)}">`}</div></div>
 ${guest?'':`<div id="avatar-list" hidden>${clubAvatars.map(([id,label])=>`<button data-avatar="${id}" aria-label="${label}" aria-pressed="${id===me.avatar}">${clubBadge(id)}</button>`).join('')}</div>`}
 <a class="pass-balance" href="#points"><span>Available points<b>${ptsNumber(balance)} <small>PTS</small></b></span><i aria-hidden="true">${clubIcon('arrow')}</i></a></section>`
 const quick=[['clock','History','#history'],['pts','Points','#points'],['bat','Cricket','#cricket'],['play','Games','#games']]
 const shortcuts=`<nav aria-label="Player shortcuts" class="account-jumps">${quick.map(([icon,label,link])=>`<a href="${link}"><i>${clubIcon(icon)}</i>${label}</a>`).join('')}</nav>`
 const menu=`<section class="club-box club-menu">${guest?clubLink('bat','Cricket centre','#cricket','Matches and practice picks'):clubLink('clock','Recently played','#games/Recently%20Played')}${guest?'':clubLink('star','Favourite games','#games/Favourite%20Games',`${favourites.length} saved`)}${clubLink('info','Privacy & practice rules','#privacy')}</section>`
 const access=`<section class="club-box enter-account"><div><i>${clubIcon('shield')}</i><h2>Keep your progress</h2></div><p>Sign in to save your points, game history and favourites. Guest activity resets on refresh.</p><button data-login class="club-primary">Use my player account ${clubIcon('arrow')}</button><div class="club-secondary"><button data-access="register">Activate account</button><button data-access="recover">Forgot password?</button></div></section>`
 const progress=`<div class="player-progress" aria-label="Game performance"><div><span><b>${ptsNumber(wins)}</b>Wins</span><span><b>${ptsNumber(losses)}</b>Losses</span><span><b>${wins+losses?Math.round(100*wins/(wins+losses))+'%':'—'}</b>Win rate</span></div></div>`
 const milestones=guest?'':`<a href="#history" class="club-milestone"><i>${clubIcon('medal')}</i><div><strong>${wins>=10?'Ten wins':wins?'First win':rounds.some(x=>x.done)?'First round':'First win'}</strong><small>${wins>=10?'Achievement unlocked':wins?`${10-wins} more ${wins===9?'win':'wins'} to reach ten`:rounds.some(x=>x.done)?'Achievement unlocked':'Win a game to earn this badge'}</small></div>${clubIcon('arrow')}</a>`
 if(guest)return `<div class="club-columns guest-profile"><div class="club-feature">${card}${shortcuts}</div>${access}${featuredShelf()}${menu}${me?`<button class="club-exit" data-logout>${clubIcon('logout')}Exit demo</button>`:''}</div>`
 const saved=clubShelf('Favourites',favourites,'#games/Favourite%20Games')
 return `<div class="club-columns profile-columns"><div><div class="club-feature">${card}${progress}</div>${shortcuts}${milestones}${saved}</div><div>${securityPanel()}${menu}<button class="club-exit" data-logout>${clubIcon('logout')}Log out</button></div></div>`
}
let clubFilter
function clubItems(id){
 if(!me||id==='profile')return []
 if(id==='points')return profile.ledger.map(x=>{
  const label=x.reason.replace(/^Reward (\S+)$/,(_,g)=>'Reward · '+(lobby.games.find(item=>item.id===g)?.name||g))
  return {...x,label,group:x.delta>=0?'Credits':'Debits'}
 })
 const rounds=profile.history.map(x=>{
  const game=lobby.games.find(g=>g.id===x.game)
  const status=!x.done?'Pending':x.stake===0?'Scripted':x.won?'Won':x.won===null?'Returned':'Lost'
  return {...x,group:'Games',gameInfo:game,label:game?.name||x.game,status}
 })
 const picks=profile.cricket.map(x=>({...x,group:'Cricket',label:x.home+' v '+x.away,
  status:!x.result?'Pending':x.result==='refund'?'Refund':x.result===x.side?'Won':'Lost'}))
 return [...rounds,...picks].sort((a,b)=>new Date(b.at)-new Date(a.at))
}
function movementChart(items){
 if(!items.length)return ''
 const visible=items.slice(0,20).reverse()
 const amounts=visible.map(r=>Number(r.balance))
 if(amounts.length===1)amounts.unshift(amounts[0]-visible[0].delta)
 const low=Math.min(...amounts),range=Math.max(...amounts)-low||1
 const points=amounts.map((n,i)=>[Math.round(i*300/(amounts.length-1)),Math.round(52-(n-low)*43/range)])
 const path='M'+points.map(p=>p.join(',')).join('L')
 const dots=points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i===points.length-1?3.6:2.5}" fill="#05715b" stroke="white" stroke-width="1"><title>${ptsNumber(amounts[i])} PTS</title></circle>`).join('')
 return `<figure class="club-chart"><figcaption><small>Last ${visible.length} ${visible.length===1?'entry':'entries'}</small></figcaption>
 <svg viewBox="-4 0 308 60" role="img" aria-label="Balance from ${ptsNumber(amounts[0])} to ${ptsNumber(amounts.at(-1))} points">
 <defs><linearGradient id="trend-fill" x2="0" y2="1"><stop stop-color="#1ebd94" stop-opacity=".28"/><stop offset="1" stop-color="#1ebd94" stop-opacity=".02"/></linearGradient></defs>
 <path d="M0 10H300M0 31H300M0 52H300" stroke="#dfebe7" stroke-dasharray="3 3"/><path d="${path}L300 59H0Z" fill="url(#trend-fill)"/><path d="${path}" fill="none" stroke="#018062" stroke-width="2.4" stroke-linejoin="round"/>${dots}</svg>
 <div><small>${ptsNumber(amounts[0])} PTS</small><small>${ptsNumber(amounts.at(-1))} PTS</small></div></figure>`
}
function clubSummary(points,items,balance,guest){
 if(points){
  const total=positive=>items.reduce((sum,x)=>sum+((x.delta>0)===positive?Math.abs(x.delta):0),0)
  const refill=!guest&&balance<100?me.managed_pts?'<p class="club-note">Ask your admin for more practice PTS.</p>':button('Refill to 1,000 PTS','data-refill','club-primary'):''
  const flows=items.length?`<div class="club-flows"><span><i>${clubIcon('credit')}</i><span>Credits<b>+${ptsNumber(total(true))}</b></span></span><span><i>${clubIcon('debit')}</i><span>Debits<b>−${ptsNumber(total(false))}</b></span></span></div>`:''
  const graph=items.length?`<details class="club-guide club-trend" ${innerWidth>=800?'open':''}><summary>${clubIcon('list')}Balance trend${clubIcon('arrow')}</summary><div><small>Totals cover ${items.length} recent ${items.length===1?'entry':'entries'}.</small>${movementChart(items)}</div></details>`:''
  return `<div class="points-summary"><div class="club-feature"><section class="club-pass wallet-pass"><div><span>${guest?'Demo balance':'Available balance'}</span><strong>${ptsNumber(balance)} <small>PTS</small></strong><small>Practice only · No cash value</small></div></section>${flows}</div>
  ${refill}<div class="club-box point-guides">${graph}<details class="club-guide"><summary>${clubIcon('info')}How points work${clubIcon('arrow')}</summary><p>Each entry deducts the PTS shown before you play. A return includes your entry. Practice points cannot be bought, transferred or redeemed.${guest?' Refreshing resets your guest session.':''}</p></details></div></div>`
 }
 const wins=items.filter(x=>x.status==='Won').length
 const pending=items.filter(x=>x.status==='Pending').length
 return `<div class="history-summary"><section class="club-pass history-pass">
 <div>${clubIcon('trophy')}${items.length?'Recent activity':'Game history'}</div>
 ${items.length?`<strong>${items.length} <small>${items.length===1?'entry':'entries'}</small></strong><div class="club-counts"><span>${wins} won</span><span>${pending} pending</span></div>`:`<strong>Start a streak</strong><small>Track rounds and cricket picks.</small>`}</section>
 ${guest?'<p class="club-note">Guest history resets on refresh.</p>':''}</div>`
}
function clubRow(x,points){
 if(points)return `<div class="club-row ${x.delta>=0?'added':'used'}"><i>${clubIcon(x.delta>=0?'credit':'debit')}</i>
 <div><strong>${esc(x.label)}</strong><small>${clubTime(x.at)}</small></div><div><b>${signedPTS(x.delta)}</b><small>Balance ${ptsNumber(x.balance)}</small></div></div>`
 const cricket=x.group==='Cricket',pending=x.status==='Pending'
 const subtitle=cricket?`${esc(x.title)} · ${esc(sideName(x,x.side))}`:x.corrected?'Corrected result':''
 const badge=cricket?clubIcon('bat'):x.gameInfo?cover(x.gameInfo):clubIcon('play')
 const href=cricket?'#match/'+encodeURIComponent(x.match):x.gameInfo?'#game/'+encodeURIComponent(x.game):null
 const more=cricket&&x.rate10?' · '+(x.rate10/10).toFixed(2)+'×':''
 const record=x.done&&!practice&&x.id?`<button type="button" class="club-record" data-receipt="${esc(x.id)}">Round record ${clubIcon('arrow')}</button>`:''
 return `<div class="club-round${cricket?' pick-history':''}"><${href?'a href="'+href+'"':'div'} class="club-row"><i>${badge}</i>
 <div><strong>${esc(x.label)}</strong>${subtitle?`<small>${subtitle}</small>`:''}<small>${clubTime(x.at)}${more}</small>${cricket&&x.note?`<small>${esc(x.note)}</small>`:''}</div>
 <div><em class="out-${x.status}">${x.status}</em><b>${pending?ptsNumber(x.stake)+' PTS in':signedPTS(x.reward-x.stake)}</b></div></${href?'a':'div'}>
 <div class="club-meta"><span>Entry ${ptsNumber(x.stake)} · ${pending?'Awaiting result':'Return '+ptsNumber(x.reward)}</span>${record}</div></div>`
}
function clubEmpty(points){
 return `<div class="club-empty"><div><i>${clubIcon(points?'pts':'clock')}</i><span><strong>${points?'No transactions yet':'No rounds yet'}</strong><small>${points?'Entries and returns will appear here.':'Play a game or make your first pick.'}</small></span></div>
 <div><a class="club-primary" href="#games">${clubIcon('play')}Browse games</a><a class="club-outline" href="#cricket">${clubIcon('bat')}Cricket</a></div></div>`
}
function clubResults(items,points){
 const {group,term,period,limit}=clubFilter
 const start=new Date()
 start.setHours(0,0,0,0)
 if(period==='week')start.setDate(start.getDate()-6)
 const rows=items.filter(x=>(group==='All'||group===x.group||group===x.status)&&
  (!period||new Date(x.at)>=start)&&[x.label,x.status,x.title,x.note].join(' ').toLowerCase().includes(term.trim().toLowerCase()))
 let last=''
 const list=rows.slice(0,limit).map(row=>{
  const day=dateLabel.format(new Date(row.at))
  const heading=day===last?'':`<h3>${day}</h3>`
  last=day
  return heading+clubRow(row,points)
 }).join('')
 return (list||`<div class="club-empty"><p>No matching entries</p>${button('Clear filters','data-club-reset','club-outline')}</div>`)+(rows.length>limit?button(`Show more (${rows.length-limit})`,'data-club-more','club-more'):'')
}
function clubList(points,items,guest){
 if(!items.length)return `<div class="guest-activity"><section class="club-box club-feed"><h2>${points?'Transactions':'Recent activity'}</h2>${clubEmpty(points)}</section>${featuredShelf()}${guest?`<button type="button" class="club-sign" data-access="login">${clubIcon('shield')}Sign in to view saved activity ${clubIcon('arrow')}</button>`:''}</div>`
 const modes=points?['All','Credits','Debits']:['All','Games','Cricket','Pending']
 return `<section class="club-box club-feed"><h2>${points?'Transactions':'Game history'}<small>${items.length} recent</small></h2>
 <div class="club-controls"><label>${clubIcon('search')}<input type="search" value="${esc(clubFilter.term)}" maxlength="70" placeholder="${points?'Search ledger':'Game or match'}" aria-label="Search activity" data-club-query></label>
 <select data-club-period aria-label="Activity period">${[['','All dates'],['today','Today'],['week','7 days']].map(([key,label])=>`<option value="${key}" ${clubFilter.period===key?'selected':''}>${label}</option>`).join('')}</select></div>
 <div class="club-groups">${modes.map(k=>button(k,`data-club-group="${k}" aria-pressed="${clubFilter.group===k}"`)).join('')}</div>
 <div id="club-results">${clubResults(items,points)}</div>${!guest?`<p class="club-note">${points?'Latest 100 transactions':'Latest 100 rounds and 100 cricket picks'} · Local time</p>`:''}</section>`
}
function userSection(id){
 const guest=!me||!!practice, balance=me?.pts??100
 const title={profile:'My profile',history:'History',points:'My points'}[id]
 const filterKey=id+'/'+(me?.id||'guest')
 if(clubFilter?.key!==filterKey)clubFilter={key:filterKey,term:'',period:'',group:'All',limit:12}
 const items=clubItems(id),points=id==='points'
 const content=id==='profile'?clubAccount(guest,balance,me?profile.history:[]):`<div class="club-columns">${clubSummary(points,items,balance,guest)}${clubList(points,items,guest)}</div>`
 return `<section class="club" data-club="${id}"><div class="club-heading"><h1>${title}</h1><span>${clubIcon(guest?'user':'shield')}${guest?'Guest mode':'Player account'}</span></div>${content}</section>`
}
function updateClubList(){
 const el=document.getElementById('club-results')
 if(!el)return
 for(const btn of main.querySelectorAll('[data-club-group]'))btn.setAttribute('aria-pressed',String(clubFilter.group===btn.dataset.clubGroup))
 el.innerHTML=clubResults(clubItems(route()),route()==='points')
}
document.addEventListener('click',async e=>{
 const btn=e.target.closest('.club button')
 if(!btn)return
 const d=btn.dataset
 if('pickAvatar' in d){
  const list=document.getElementById('avatar-list')
  list.hidden=!list.hidden
  btn.setAttribute('aria-expanded',String(!list.hidden))
 }
 if('copyId' in d){
  const field=document.getElementById('full-id')
  try{await navigator.clipboard.writeText(field.value);toast('Player ID copied')}
  catch{field.hidden=false;field.focus();field.select()}
 }
 if(d.clubGroup||'clubMore' in d||'clubReset' in d){
  if('clubReset' in d){
   clubFilter.term=clubFilter.period=''
   main.querySelector('[data-club-query]').value=''
   main.querySelector('[data-club-period]').value=''
   clubFilter.group='All'
  }
  if(d.clubGroup)clubFilter.group=d.clubGroup
  clubFilter.limit='clubMore' in d?clubFilter.limit+12:12
  updateClubList()
 }
})
function applyClubFilter(e){
 if(e.target.matches('[data-club-query]'))clubFilter.term=e.target.value
 else if(e.target.matches('[data-club-period]'))clubFilter.period=e.target.value
 else return
 clubFilter.limit=12
 updateClubList()
}
document.addEventListener('input',applyClubFilter)
