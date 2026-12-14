// Cricket match centre. All figures come from the same delivery snapshot as the questions.
const localStars=new Set()
let sportText='',sportType='All',sportFilter='All',infoTab='Scorecard'
function crest(m,side){
 const name=m[side],url=m[side+'_logo'],hue=[...name].reduce((n,c)=>(n*17+c.charCodeAt(0))%360,0)
 const code=name.split(/\s+/).map(s=>s[0]).join('').slice(0,3).toUpperCase()
 return url?`<img class="team-badge" alt="" src="${esc(url)}">`:`<svg class="team-badge" viewBox="0 0 40 44" aria-hidden="true"><path d="M2 5L20 1L38 5V25L31 35L20 42L9 35L2 25Z" fill="hsl(${hue} 60% 37%)" stroke="#f2d08b" stroke-width="2"/><path d="M4 8L20 4L36 8L20 13M5 24L20 33L35 24L20 39" fill="#ffffff40"/><text x="20" y="25" font-size="13" font-weight="900" text-anchor="middle" fill="white">${esc(code)}</text></svg>`
}
const starred=m=>me&&!practice?m.favorite:localStars.has(m.id)
const favoriteMatch=m=>button(starred(m)?'★':'☆',`data-star="${m.id}" aria-pressed="${!!starred(m)}" aria-label="Favourite ${esc(m.home)} match"`,'fixture-star')
const expanded=new Set()
let inningsFilter=0
const statusOf=m=>m.interrupted?'Interrupted':fixtureTabs[m.status]
function sportRows(){
 const matches=fixtures.filter(m=>[m.home,m.away,m.venue,m.competition,m.format].join(' ').toLowerCase().includes(sportText.toLowerCase().trim())
  &&(sportType==='All'||m.format===sportType||m.competition===sportType)
  &&(sportFilter==='All'||(sportFilter==='Saved'?starred(m):sportFilter===statusOf(m))))
 if(!matches.length)return `<p class="panel">${fixtureUnavailable?'The feed is offline. Try Refresh.':'No fixtures match this view.'}</p>`
 return ['Live','Interrupted','Upcoming','Results'].map(status=>{
  const list=matches.filter(m=>statusOf(m)===status)
  if(!list.length)return ''
  return `<section class="ticker-block"><h2>${status==='Live'?'In play':status} <small>${list.length} · Practice</small></h2>
   <div class="ticker-grid headings"><span>Start</span><span>Teams</span><span>Score</span><span>Overs</span><span>Open</span></div>
   ${list.map(m=>{
    const start=new Date(m.starts),live=status==='Live',open=expanded.has(m.id)
    const row=(s,i)=>[`<span class="tteam" title="${esc(m[s.team])}">${crest(m,s.team)}<b>${esc(m[s.team])}</b></span>`,`<b class="tpoints">${s.legal||s.runs||s.wickets?s.runs+'/'+s.wickets:'—'}</b>`,`<span class="tovers">${s.legal?s.overs:'–'}</span>`]
    const [first,second]=m.scores.map(row)
    const active=m.challenges.filter(q=>q.status==='open').length
    return `<article class="trow"><a href="#match/${m.id}" class="ticker-grid">
    <time class="${live?'now':''}">${live?'● LIVE':status==='Interrupted'?'Paused':start.toLocaleDateString('en-GB',{day:'numeric',month:'short'})}<small>${start.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</small></time>
    ${first.map((v,i)=>'<div>'+v+second[i]+'</div>').join('')}
    <em>${m.interrupted||m.stopped?'Hold':m.winner?'Final':active}</em></a>
    ${favoriteMatch(m)}
    <button type="button" data-expand="${m.id}" aria-label="Details for ${esc(m.home)}" aria-expanded="${open}">${open?'−':'+'}</button>
    ${open?`<div class="more-score"><div><b>${esc(m.competition||'Practice')} · ${esc(m.format)} · ${m.overs} overs</b>
    <span>${esc(m.venue||'Venue unspecified')} · ${date(m.starts)}</span><span>${matchSummary(m)}</span>
    <span>${m.simulation?'Simulated':'Staff practice'} · ${active} open challenges</span></div><a href="#match/${m.id}">Match ›</a></div>`:''}</article>`
   }).join('')}</section>`
 }).join('')
}
function cricket(){
 const bar=(values,kind,value)=>`<nav class="quick-sports ${kind}" aria-label="${kind==='league'?'Competitions':'Match status'}">${values.map(v=>button(v,`data-${kind}="${esc(v)}" aria-pressed="${v===value}"`)).join('')}</nav>`
 const leagues=[...new Set(['All',...fixtures.flatMap(m=>[m.competition,m.format]).filter(Boolean)])]
 if(!leagues.includes(sportType))sportType='All'
 return `<section class="compact-cricket"><div class="cricket-tools"><h1>Cricket</h1><span>Simulated & staff practice</span>${button('Refresh','data-refresh')}</div>
 <div class="match-index"><div class="tour-rail"><strong>Competitions</strong>${bar(leagues,'league',sportType)}</div>
 <div class="score-list"><div class="find-team"><input type="search" placeholder="Search teams, venue or league" aria-label="Search matches" value="${esc(sportText)}" id="find-match"></div>
 ${bar(['All','Live','Upcoming','Results','Saved','Interrupted'],'status',sportFilter)}
 <div class="match-rail" id="fixtures">${sportRows()}</div>
 <h2>Cricket practice</h2>${cards(lobby.games.filter(g=>g.category==='Cricket'))}</div></div></section>`
}
function numbers(m,i){
 const balls=m.balls.filter(b=>b.innings===i),bat=new Map(),bowl=new Map()
 let extras=0
 for(const b of balls){
  const name=b.batter||'Uncredited',pitcher=b.bowler||'Uncredited'
  const p=bat.get(name)||{r:0,b:0,f:0,s:0},q=bowl.get(pitcher)||{b:0,r:0,w:0}
  if(b.extra!=='wide'){p.r+=b.runs;p.b++;p.f+=+(b.runs===4);p.s+=+(b.runs===6)}
  extras+=b.total-(b.extra==='wide'?0:b.runs)
  if(b.wicket)p.out=true
  q.b+=+(b.extra==='legal');q.w+=+b.wicket;q.r+=b.total
  bat.set(name,p);bowl.set(pitcher,q)
 }
 const last=balls.findLastIndex(b=>b.wicket)
 const pair=balls.slice(last+1)
 return {bat,bowl,extras,balls,pair:pair.reduce((n,b)=>n+b.total,0)+' ('+pair.filter(b=>b.extra==='legal').length+')',wicket:balls[last]}
}
function statsTable(stats,brief=false){
 const batters=[...stats.bat].filter(([,p])=>!brief||!p.out),list=[...stats.bowl]
 const bowlers=brief?list.filter(([n])=>n===(stats.balls.at(-1)?.bowler||'Uncredited')):list
 if(!stats.balls.length)return ''
 const table=(title,cols,rows)=>`<table class="figures"><thead><tr><th>${title}</th>${cols.split(' ').map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.map(([name,...v])=>'<tr><td>'+esc(name)+'</td>'+v.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table>`
 return table('Batting','R B 4s 6s SR',batters.map(([n,p])=>[n+(p.out?' · out':''),p.r,p.b,p.f,p.s,p.b?(p.r*100/p.b).toFixed(1):'—']))+
 table('Bowling','O R W Eco',bowlers.map(([n,p])=>[n,Math.floor(p.b/6)+'.'+p.b%6,p.r,p.w,p.b?(6*p.r/p.b).toFixed(2):'—']))
}
function matchBook(m){
 if(infoTab==='Playing XI')return `<div class="lineups">${['home','away'].map(side=>'<div><b>'+esc(m[side])+'</b><ol>'+m[side+'_xi'].map(n=>'<li>'+esc(n)+'</li>').join('')+'</ol>'+(!m[side+'_xi'].length?'Lineup not supplied':'')+'</div>').join('')}</div>`
 if(infoTab==='Info')return `<div class="venue">${esc(m.competition||'Private fixture')} · ${esc(m.format)} · ${m.overs} overs per innings<br>${esc(m.venue||'Venue not supplied')}<br>${date(m.starts)}<br>${m.toss?esc(m[m.toss])+' won the toss and chose to '+m.decision:'Awaiting toss'}<br>${m.simulation?'Automated simulation · one delivery every 25 seconds':'Staff-scored practice'}<br>${matchSummary(m)}</div>`
 const inn=`<div class="inn-selector">${['Both',m[m.scores[0].team],m[m.scores[1].team]].map((name,i)=>button(name,`data-inn="${i}" aria-pressed="${i===inningsFilter}"`)).join('')}</div>`
 return inn+m.scores.map((s,i)=>{
  if(inningsFilter&&i+1!==inningsFilter)return ''
  const stats=numbers(m,i+1),overs=new Map()
  for(const b of stats.balls){if(!overs.has(b.over))overs.set(b.over,[]);overs.get(b.over).push(b)}
  return `<h3>${esc(m[s.team])} · ${s.runs}/${s.wickets} (${s.overs})</h3>
   ${infoTab==='Scorecard'?statsTable(stats):''}
   <small>${stats.extras} extras · ${stats.balls.filter(b=>!b.runs&&!b.wicket&&b.extra==='legal').length} dots · ${stats.balls.filter(b=>b.runs>=4&&b.extra!=='wide').length} boundaries</small>
   ${[...overs].map(([n,list])=>`<div class="over-line"><b>Over ${n}</b><div>${list.map(ballMark).join('')}</div><strong>${list.at(-1).score}/${list.at(-1).wickets}</strong></div>`).join('')}`
 }).join('')
}
function liveCard(m){
 const [a,b]=m.scores,s=m.scores[m.innings-1],stats=numbers(m,m.innings),need=m.overs*6-b.legal
 const crr=s.legal?(s.runs*6/s.legal).toFixed(2):'—',rrr=need&&a.ended&&!m.winner?((a.runs+1-b.runs)*6/need).toFixed(2):'—'
 const side=x=>`<div>${crest(m,x.team)}<b>${esc(m[x.team])}</b><strong>${x.runs}/${x.wickets} <small>${x.overs}</small></strong></div>`
 return `<div class="match-top"><strong>${esc(m.home)} v ${esc(m.away)}</strong><small>${esc(m.competition||'Practice')} · ${date(m.starts)}</small></div>
 <div class="broadcast">
 <div class="on-air">${m.interrupted?'Interrupted':fixtureTabs[m.status]} · ${m.simulation?'Simulated':'Staff practice'} <span>${esc(m.format)} · Inn ${m.innings}</span>${favoriteMatch(m)}</div>
 <div class="boards">${side(a)}<div class="rates">CRR ${crr}<br>RRR ${rrr}<br>${a.ended?'Target '+(a.runs+1):m.overs+' overs'}</div>${side(b)}</div>
 <div class="result-line">${matchSummary(m)}</div>
 <div class="playing"><span>Partnership ${stats.pair}</span><span>Last wicket · ${stats.wicket?esc(stats.wicket.batter)+' '+stats.wicket.score+'/'+stats.wicket.wickets:'—'}</span></div>
 <div class="strip"><small>Recent</small>${m.balls.slice(-6).map(ballMark).join('')||'Awaiting play'}</div>
 ${statsTable(stats,true)}</div>
 ${trackerPanel(m)}
 <details class="score-details"><summary>Scorecard, timeline & playing XI</summary>
 <nav class="quick-sports">${['Scorecard','Timeline','Playing XI','Info'].map(t=>button(t,`data-book="${t}" aria-pressed="${infoTab===t}"`)).join('')}</nav>
 <div id="match-book">${matchBook(m)}</div></details>`
}
document.addEventListener('input',e=>{if(e.target.id==='find-match'){sportText=e.target.value;document.querySelector('#fixtures').innerHTML=sportRows()}})
document.addEventListener('click',async e=>{
 const btn=e.target.closest('button')
 if(!btn)return
 const d=btn.dataset
 if(d.expand){
  if(expanded.has(d.expand))expanded.delete(d.expand);else expanded.add(d.expand)
  document.querySelector('#fixtures').innerHTML=sportRows()
  return
 }
 if(d.inn!==undefined)inningsFilter=+d.inn
 if(d.status||d.league||d.book||d.inn){
  if(d.status)sportFilter=d.status
  if(d.league)sportType=d.league
  if(d.book)infoTab=d.book
  btn.parentNode.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',el===btn))
  if(d.book||d.inn)document.querySelector('#match-book').innerHTML=matchBook(fixtures[0])
  else document.querySelector('#fixtures').innerHTML=sportRows()
 }
 if(d.star){
  const m=fixtures.find(m=>m.id===d.star),favorite=!starred(m)
  try{
   if(me&&!practice){await api('/match/favorite',{match:m.id,favorite});m.favorite=favorite}
   else if(favorite)localStars.add(m.id);else localStars.delete(m.id)
   if(route()==='cricket')document.querySelector('#fixtures').innerHTML=sportRows()
   else btn.outerHTML=favoriteMatch(m)
  }catch(err){toast(err.message)}
 }
 if('replay' in d)playBall(document.querySelector('.replay canvas'),fixtures[0])
})

// Broadcast camera, 900 × 380 design coordinates. A replay has no path to scoring.

function playBall(canvas,m){
 const c=canvas.getContext('2d'),ball=m.balls.at(-1),start=performance.now()
 cancelAnimationFrame(canvas.frame)
 const detail=grade(),wide=document.body.classList.contains('big-pitch')
 const field=arenaGround(detail)
 const width=wide?field.width:Math.min(field.width,Math.ceil(canvas.clientWidth*(detail===0?1:Math.max(2,devicePixelRatio))))
 canvas.width=width;canvas.height=Math.round(width*(wide?9/16:380/900))
 canvas.dataset.source=field.width+'×'+field.height
 c.scale(width/900,width/900)
 if(wide)c.translate(0,63.125)
 let sounded=false,frameTime=0
 const line=(x,y,u,v,w,color)=>{c.beginPath();c.strokeStyle=color;c.lineWidth=w;c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
 const oval=(x,y,r,h,color)=>{c.beginPath();c.fillStyle=color;c.ellipse(x,y,r,h,0,0,Math.PI*2);c.fill()}
 function figure(x,y,z,shirt,action,phase){
  c.save();c.translate(x,y);c.scale(z,z);c.lineCap='round'
  oval(6,0,20,3,'#14210077')
  const stride=action==='run'?Math.sin(phase*15)*10:0
  for(const side of [-1,1]){
   const foot=side*(9+stride)
   const knee=foot*.54+3,ankle=-4-Math.max(0,stride*side)
   line(0,-34,knee,-19,9,shirt);line(knee,-19,foot,ankle,8,shirt)
   line(knee-2,-19,foot-2,ankle,action==='bat'?7:1.5,'#e0e8eb')
   line(foot,ankle,foot+5,ankle+1,5,'white')
  }
  c.translate(0,-34)
  c.rotate(action==='bat'?.24*Math.sin(phase*Math.PI):.08)
  line(0,0,0,-22,19,shirt);line(-6,1,-6,-19,2,'#ffffff6e')
  oval(0,-34,7,9,'#bc8156');oval(0,-39,9,6,shirt);line(-6,-37,10,-37,2,'#ffe1a7')
  c.fillStyle='white';c.textAlign='center';c.font='bold 9px system-ui';c.fillText(action==='run'?'18':'07',0,-8)
  if(action==='bat'){
   line(5,-20,14,-8,6,shirt);line(-5,-18,14,-8,5,'#b37f5a')
   c.translate(14,-8);c.rotate(.35-3.6*phase)
   line(0,0,0,36,5,'#542917');line(0,12,0,39,9,'#ffdaa0');line(2,14,2,38,2,'#fff3c0')
  }else{
   const a=action==='run'?phase*5.2:.2
   line(-6,-20,-11-22*Math.sin(a),-20+26*Math.cos(a),6,shirt)
   line(7,-18,12+10*Math.sin(a),3,6,shirt)
  }
  c.restore()
 }
 function draw(now){
  if(!canvas.isConnected)return
  const t=ball?(motion?Math.min(4.3,(now-start)/1000):4.3):0
  if(!detail&&frameTime&&now-frameTime<30&&t<4.3){canvas.frame=requestAnimationFrame(draw);return}
  frameTime=now
  const progress=Math.min(1,Math.max(0,t-1.7)),direction=ball?.id%2?1:-1
  const zoom=ball?.runs>=4?1+.17*Math.sin(progress*Math.PI):1+.13*Math.sin(t*Math.PI/4.3)
  const pan=direction*progress*(zoom-1)*410
  c.save()
  c.translate(450-pan,190);c.scale(zoom,zoom);c.translate(-450,-190)
  c.fillStyle='#14291e';c.fillRect(0,0,900,380)
  c.drawImage(field,0,-63.125,900,506.25)
  if(detail>0){
   for(let i=0;i<11;i++){
    const x=(Math.sin(i*51.3)*.49+.5)*900,y=96+(i*77%65)
    oval(x,y,1.5,1.4,'rgba(236,252,255,'+Math.max(0,Math.sin(i*3+t*5))**8+')')
   }
  }
  for(const [x,y,z] of [[271,218,.25],[185,257,.35],[603,231,.34],[756,287,.47],[671,336,.61],[288,317,.58],[557,200,.24],[367,249,.32],[449,209,.37]]){
   const drift=Math.sin(Math.min(1,progress*.95)*Math.PI*.5)*(x<400?23:31)
   figure(x+direction*drift,y+drift*.16,z,'#1556a2',progress>0?'run':'field',progress*1.2)
  }
  for(const [y,h] of [[222,17],[353,28]]){
   for(let i=-1;i<=1;i++)line(450+i*4,y,450+i*4,y-h,2,'#faf8df')
   line(450-h*1.6,y-6,450+h*1.6,y-6,2,'#fff')
   const fly=y===222&&ball?.wicket?Math.min(1,Math.max(0,(t-1.67)*2)):0
   line(444+fly*48,y-h-fly*20,456+fly*48,y-h+fly*3,3,'#fff')
  }
  const phase=Math.min(t/.97,1),swing=Math.max(0,Math.min(1,(t-1.45)*2.4))
  figure(486,371-46*phase,.88,'#004e9b','run',phase)
  figure(407,320,.73,'#c02032','field',0)
  figure(438,225,.51,'#cf263d','bat',swing)
  if(t>.92){
   if(!sounded&&t>=1.68){sounded=true;stadiumAudio(ball.wicket||ball.runs>=4)}
   const f=Math.min(1,(t-.92)/.76),p=Math.max(0,Math.min(1,(t-1.68)/1.08))
   const dx=(ball?.id%2?1:-1)*(ball.wicket?64:ball.runs===0?25:ball.runs>=4?430:196)
   const x=480-30*f+dx*p
   const y=262-45*f+Math.sin(f*Math.PI)*29+((ball.runs===6?-130:47)*p)-Math.sin(p*Math.PI)*(ball.runs===6?130:ball.wicket?52:12)
   line(x,y,x-(p?dx*.046:-4),y+(p?2:7),4,'#fffff091');oval(x,y,5,5,'#850c15');oval(x-1,y-1,3,3,'#fff')
  }
  c.restore()
  if(ball){
   if(t>2.55){
    const outcome=ball.wicket?'WICKET':ball.runs===6?'SIX':ball.runs===4?'FOUR':ball.extra==='wide'?'WIDE':ball.extra==='no-ball'?'NO BALL':ball.runs===0?'DOT BALL':ball.runs+' RUN'+(ball.runs>1?'S':'')
    c.save();c.translate(450,92);c.scale(1,Math.min(1,(t-2.55)*4))
    c.fillStyle=ball.wicket?'#b70731ee':'#0b202bec';c.fillRect(-149,-34,298,67)
    c.fillStyle='#ffdf97';c.font='900 36px system-ui';c.textAlign='center'
    c.fillText(t>3.7&&ball.ball===6&&ball.extra==='legal'?'OVER END':outcome,0,12)
    c.restore()
    if(ball.runs>=4||ball.wicket)for(let i=0;i<50;i++)oval((i*137)%900,((t-2.55)*120+i*47)%370,2,4,i%2?'#ffb337':'#ffffff')
   }
  }
  canvas.dataset.motion=t.toFixed(2)
  if(ball&&t<4.3)canvas.frame=requestAnimationFrame(draw)
 }
 canvas.frame=requestAnimationFrame(draw)
}
