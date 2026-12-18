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
   <div class="ticker-grid headings"><span>Start</span><span>Teams</span><span>Score</span><span title="Overs">Ov</span><span title="Open challenges">Open</span></div>
   ${list.map(m=>{
    const start=new Date(m.starts),live=status==='Live',open=expanded.has(m.id)
    const row=(s,i)=>[`<span class="tteam" title="${esc(m[s.team])}">${crest(m,s.team)}<b>${esc(m[s.team])}</b></span>`,`<b class="tpoints">${s.legal||s.runs||s.wickets?s.runs+'/'+s.wickets:'—'}</b>`,`<span class="tovers">${s.legal?s.overs:'–'}</span>`]
    const [first,second]=m.scores.map(row)
    const active=m.challenges.filter(q=>q.status==='open').length
    return `<article class="trow${live?' is-live':''}"><a href="#match/${m.id}" class="ticker-grid">
    <time class="${live?'now':''}">${live?'● LIVE':status==='Interrupted'?'Paused':start.toLocaleDateString('en-GB',{day:'numeric',month:'short'})}<small>${start.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</small></time>
    ${first.map((v,i)=>'<div>'+v+second[i]+'</div>').join('')}
    <em>${m.interrupted||m.stopped?'Hold':m.winner?'Final':active}</em>
    ${live||m.winner?'<span class="row-summary">'+esc(m.format)+' · '+matchSummary(m)+'</span>':''}</a>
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
 ${lobby.scoreFeed?'<a class="feed-link" href="#scores">Provider scores · View scorecards ›</a>':''}<div class="match-index"><div class="tour-rail"><strong>Competitions</strong>${bar(leagues,'league',sportType)}</div>
 <div class="score-list"><div class="find-team"><input type="search" placeholder="Search teams, venue or league" aria-label="Search matches" value="${esc(sportText)}" id="find-match"></div>
 ${bar(['All','Live','Upcoming','Results','Saved','Interrupted'],'status',sportFilter)}
 <div class="match-rail" id="fixtures">${sportRows()}</div>
 <div class="library cricket-preview"><h2>Cricket practice</h2>${cards(lobby.games.filter(g=>g.category==='Cricket'))}</div></div></div></section>`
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
 const side=x=>`<div>${crest(m,x.team)}<b>${esc(m[x.team])}</b><strong>${x.runs}/${x.wickets} <small>${x.overs} ov</small></strong></div>`
 const last=stats.balls.at(-1)
 const over=last?stats.balls.filter(x=>x.over===last.over):[]
 const overRuns=over.reduce((sum,x)=>sum+x.total,0)
 const scheduled=new Date(m.starts).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})
 return `<div class="match-top"><strong>${esc(m.home)} v ${esc(m.away)}</strong><small>${esc(m.competition||'Practice')} · ${esc(scheduled)}</small></div>
 <div class="broadcast">
 <div class="on-air">${m.interrupted?'Interrupted':fixtureTabs[m.status]} · ${m.simulation?'Simulated':'Staff practice'} <span>${esc(m.format)} · Inn ${m.innings}</span>${favoriteMatch(m)}</div>
 <div class="boards">${side(a)}<div class="rates">CRR ${crr}<br>RRR ${rrr}<br>${a.ended?'Target '+(a.runs+1):m.overs+' overs'}</div>${side(b)}</div>
 <div class="result-line">${matchSummary(m)}</div>
 <div class="playing"><span>Partnership ${stats.pair}</span><span>Last wicket · ${stats.wicket?esc(stats.wicket.batter)+' '+stats.wicket.score+'/'+stats.wicket.wickets:'—'}</span></div>
 <div class="strip"><small>Over ${last?.over||1}</small>${over.map(ballMark).join('')||'Awaiting play'}<b>${overRuns} ${overRuns===1?'run':'runs'}</b></div>
 ${last?.commentary?'<div class="delivery-note"><b>'+ (last.over-1)+'.'+last.ball+'</b>'+esc(last.commentary)+'</div>':''}
 </div>
 <details class="watch-play"><summary>Match tracker · Simulated replay</summary>${trackerPanel(m)}${statsTable(stats,true)}</details>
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
 const clamp=v=>Math.max(0,Math.min(1,v))
 const caught=!!(ball?.wicket&&ball.caught),direction=ball?.id%2?1:-1
 // Pose the two chains at hip, knee and ankle, then shoulders, elbow and wrist.
 // Coordinates are in an 83-unit standing frame with the heel on the origin.
 function figure(x,y,z,role,time,number,side=1){
  c.save();c.translate(x,y);c.scale(z*side,z);c.lineCap='round';c.lineJoin='round'
  const bat=role==='bat',pace=role==='bowl',red=bat||role==='partner'
  const reach=role==='catch'?clamp((time-.41)*3.5):0
  const roll=pace?clamp((time-.64)/.28):0,follow=pace?clamp((time-.92)/.33):0
  const sprint=pace?1-roll+Math.sin(follow*Math.PI)*.6:role==='run'||role==='catch'?Math.sin(clamp(time)*Math.PI):0
  const stride=Math.sin(time*17)*sprint
  const coil=bat?Math.sin(time*Math.PI):0,ready=pace||red?0:(1-sprint)*(1-reach)
  const dark=red?'#6a0c29':'#061e54',bright=red?'#ff4952':'#2386e1',base=red?'#c61d36':'#095ab5'
  const accent=red?'#ffe5a1':'#81e6ff',skin=number%2?'#b87248':'#915536'
  const jersey=c.createLinearGradient(-12,0,13,0)
  ;[dark,base,bright,base,dark].forEach((v,i)=>jersey.addColorStop(i/4,v))
  function polygon(fill,...a){
   c.beginPath();c.moveTo(a[0],a[1])
   for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1])
   c.closePath();c.fillStyle=fill;c.fill()
  }
  oval(4,0,21,3.2,'#1825007e');oval(1,0,14,1.4,'#0719007a')
  const hip=-37+ready*6+coil*4-Math.abs(stride)*2
  for(const s of [-1,1]){
   const gap=bat?12+time*3:pace?6+roll*6:8+ready*6
   const ankle=s*gap+stride*10,sole=-3-Math.max(0,-s*stride)*14
   const knee=s*gap*.78+stride*6+ready*3+coil*4+(s===1?1:-1)*3
   const kn=(hip+sole)/2-2-Math.max(0,stride*s)*6
   line(s*4,hip,knee,kn,9.8,dark);line(s*4,hip,knee,kn,7.8,base)
   line(knee,kn,ankle,sole,8,dark);line(knee-1,kn,ankle-1,sole,5.6,base)
   line(s*6,hip,knee+s*2.4,kn,1.25,accent)
   if(red){
    line(knee,kn,ankle,sole-1,8.4,'#8e9ba9');line(knee-1,kn-1,ankle-1,sole-1,6.4,'#f4f5eb')
    for(const k of [.28,.62]){const l=k*ankle+(1-k)*knee,h=k*sole+(1-k)*kn;line(l-3,h,l+2,h,.9,'#a7bbcd')}
   }
   const toe=ankle+(s===1?5:-3)
   line(ankle,sole+1,toe,sole+1.8,4.8,dark);line(ankle,sole,toe,sole+.9,4.1,'#f5f7f9')
  }
  c.translate(0,hip)
  c.rotate(bat?.17-coil*.27:pace?-.07-.12*roll+.29*follow:.13*stride)
  const neck=-26+ready*5
  polygon(jersey,-8,2,-9,-11,-12,neck+4,-6,neck,6,neck,12,neck+4,9,-11,8,2)
  polygon('#ffffff36',-11,neck+4,-6,neck,-2,neck+5,-7,-7)
  line(7,0,9,neck+6,1.4,accent)
  line(-7,1,7,1,1.7,dark)
  c.fillStyle=accent;c.textAlign='center';c.font='900 9px system-ui'
  c.fillText(String(number).padStart(2,'0'),0,neck+17)
  line(0,neck+2,0,neck-3,7,skin)
  line(-5,neck+1,0,neck+4,1.5,accent);line(0,neck+4,5,neck+1,1.5,accent)
  oval(0,neck-6,5.8,7.3,skin)
  oval(-4.7,neck-6,1.5,2,'#d9935a')
  if(pace||role==='partner'){
   oval(0,neck-9,6.2,6,'#181626');line(-3,neck-4,3,neck-4,2,'#271b23')
  }else{
   oval(0,neck-11,6.8,5.5,bat?'#162039':base)
   line(-5,neck-12,-1,neck-15,1.15,'#becce5')
   line(-5,neck-9,9,neck-9,2,bat?'#273451':accent)
   line(0,neck-7,3,neck-7,1.2,'#30242a')
   if(bat){
    line(-4,neck-9,-4,neck-4,3.5,'#1d2946')
    for(const k of [-6,-3,0])line(-4,neck+k,8,neck+k,.85,'#aebdc9')
    line(8,neck-6,8,neck,1,'#eaeaea')
   }
  }
  for(const s of [-1,1]){
   const shoulder=s*8
   let ex=s*(12+ready*3),ey=neck+13,hx=s*(8+ready*9),hy=ey+11
   if(bat){
    ex=s*12+4;ey=neck+13-8*time
    hx=10+9*coil;hy=-7-12*time+3*coil
   }else if(pace&&s<0){
    const twist=roll*Math.PI+follow*2.45
    ex=-10-14*Math.sin(twist);ey=neck+12*Math.cos(twist)
    hx=ex-8*Math.sin(twist);hy=ey+13*Math.cos(twist)
   }else if(reach){
    ex=s*14;ey-=reach*18;hx=s*(9-reach*7);hy-=reach*34
   }else if(pace||sprint){
    ex+=s*stride*4;ey+=s*stride*7
    hx=ex-s*9;hy=ey+3+s*stride*12-(pace?12*(roll-follow):0)
   }
   line(shoulder,neck+5,ex,ey,6.8,dark);line(shoulder,neck+4,ex,ey,5.4,bright)
   line(ex,ey,hx,hy,4.6,skin)
   line(ex-1,ey,hx-1,hy,1.25,'#efb67b')
   oval(hx,hy,red?4:3,3.3,red?'#f6f3e8':skin)
  }
  if(bat){
   c.translate(10+9*coil,-7-12*time+3*coil)
   c.rotate(1.14-3.62*time)
   line(0,-4,0,16,3.8,'#15192a')
   polygon('#e7ae68',0,8,-4,14,-4,36,4,36,4,14)
   polygon('#ffebbc',0,10,-3,14,-3,35,1,35)
   line(-2,17,2,17,3,base);line(-2,21,2,21,1.6,base)
  }
  c.restore()
 }

 function draw(now){
  if(!canvas.isConnected)return
  const t=ball?(motion?Math.min(4.3,(now-start)/1000):4.3):0
  if(!detail&&frameTime&&now-frameTime<30&&t<4.3){canvas.frame=requestAnimationFrame(draw);return}
  frameTime=now
  const progress=clamp(t-1.7)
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
  const phase=Math.min(t,1.25),swing=clamp((t-1.49)*2.4)
  const keeper=[451,198,.36]
  const outfield=[[123,260,.37],[246,222,.29],[292,318,.60],[639,325,.64],[747,279,.52],[666,214,.28],[565,247,.36],[364,238,.33],[518,204,.28],keeper]
  const catchX=450+direction*258
  for(const [i,[x,y,z]] of outfield.entries()){
   const fetch=caught&&i===(direction===1?4:0)
   const drift=ball?.runs===0||i===9?0:(x<400?23:31)
   const ease=Math.sin(progress*Math.PI*.5)
   figure(fetch?x+(catchX-x)*ease:x+direction*drift*ease,fetch?y+(264-y)*ease:y+drift*ease*.16,fetch?.49:z,fetch?'catch':progress>0&&drift?'run':'field',progress,11+3*i,direction)
  }
  for(const [y,h] of [[222,17],[353,28]]){
   for(let i=-1;i<=1;i++)line(450+i*4,y,450+i*4,y-h,2,'#faf8df')
   line(450-h*1.6,y-6,450+h*1.6,y-6,2,'#fff')
   const fly=y===222&&ball?.wicket&&!caught?clamp((t-1.68)*2):0
   line(444+fly*48,y-h-fly*20,456+fly*48,y-h+fly*3,3,'#fff')
  }
  figure(490-6*phase,372-52*phase,.93-.047*phase,'bowl',phase,18)
  figure(407,320,.73,'partner',0,7)
  figure(438,225,.51,'bat',swing,24)
  if(t>=.92){
   if(!sounded&&t>=1.68){sounded=true;stadiumAudio(ball.wicket||ball.runs>=4)}
   const f=clamp((t-.92)/.76),p=clamp((t-1.68)/1.08),six=ball.runs===6
   const travel=ball.wicket?(caught?258:8):ball.runs===0?25:six?421:ball.runs===4?515:196
   const x=463-13*f+direction*travel*p
   // The ball descends to the pitch, bounces, then follows a separate shot arc.
   const surface=325-104*f
   const bounce=f<.68?76*(1-(f/.68)**2):14*Math.sin((f-.68)*Math.PI/.42)
   const end=caught?228:six?104:ball.wicket?220:264
   const air=(six?125:caught?88:ball.wicket?0:9)*4*p*(1-p)
   const y=p===0?surface-bounce:211+(end-211)*p-air+(six||caught?0:Math.sin(Math.PI*p*4)*(1-p)*6)
   const r=caught&&p===1?2.1:4.3-1.9*f+p*1.5
   if(!six&&!caught)oval(x,p?Math.max(y+3,221+43*p):surface,4,1.5,'#09190a70')
   if(p<1)line(x,y,x-(p?direction*travel*.033:-1),y+(p?3:5),r,'#fffff0ac')
   oval(x,y,r+.65,r+.65,'#541228');oval(x,y,r,r,'#fffbe7')
   line(x-r*.6,y-r*.44,x+r*.6,y+r*.44,.7,'#e47978')
  }
  c.restore()
  if(ball){
   if(t>2.55){
    const outcome=caught?'CAUGHT':ball.wicket?'WICKET':ball.runs===6?'SIX':ball.runs===4?'FOUR':ball.extra==='wide'?'WIDE':ball.extra==='no-ball'?'NO BALL':ball.runs===0?'DOT BALL':ball.runs+' RUN'+(ball.runs>1?'S':'')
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

// Provider views never show a practice entry or use simulated fixture data.
let scoreSearch='',scoreCompetition='',scoreSnapshot,scoreTimer,scoreEpoch=0
function providerFrame(id){
 const match=id.split('/')[1]
 return `<section class="panel score-provider"><a class="breadcrumb" href="${match?'#scores':'#cricket'}">‹ ${match?'All scores':'Practice cricket'}</a>
 <div class="score-row"><h1>Match centre</h1>${button('Refresh','data-update-scores')}</div><p role="status" id="feed-status">Checking score provider…</p>
 ${match?'':'<div class="score-row"><input type="search" id="score-search" aria-label="Team or venue" placeholder="Search teams or venue"><select aria-label="Competition" id="score-competition"></select></div>'}
 <div id="score-board"></div></section>`
}
function drawProvider(){
 const board=document.querySelector('#score-board')
 if(!board||!scoreSnapshot)return
 const data=scoreSnapshot
 document.getElementById('feed-status').textContent=data.offline?'Provider disconnected. Live scores unavailable.':`${data.source} · Checked ${date(data.received)} · Read only`
 const match=route().split('/')[1]
 const select=document.querySelector('#score-competition')
 if(select){
  select.innerHTML='<option value="">All competitions</option>'+[...new Set(data.matches.map(m=>m.competition))].map(c=>`<option>${esc(c)}</option>`).join('')
  select.value=scoreCompetition
  if(!select.value)scoreCompetition=''
 }
 const list=data.matches.filter(m=>match?m.id===match:(!scoreCompetition||m.competition===scoreCompetition)&&[m.venue,...m.teams.map(t=>t.name)].join(' ').toLowerCase().includes(scoreSearch.trim().toLowerCase()))
 board.innerHTML=list.map(m=>{
  const title=`<div class="score-row"><b>${esc(m.competition)}</b><span>${esc(m.status.toUpperCase())}</span></div>`
  const sides=m.teams.map(t=>`<div class="score-row"><strong>${esc(t.name)}</strong><strong>${esc(t.score)}</strong></div>`).join('')
  const line=`${title}${sides}<small>${esc(m.venue)} · Start ${date(m.starts)}</small><p>${esc(m.summary)}</p><small>Source update ${date(m.updated)}</small>`
  if(!match)return `<a class="score-item" href="#scores/${esc(m.id)}">${line}</a>`
  return `<section class="score-item">${line}</section>`+[['Scorecard',m.scorecard],['Ball by ball',m.commentary]].map(([title,rows])=>`<h2>${title}</h2>${rows.map(v=>`<div class="provider-line">${esc(v)}</div>`).join('')||'<p>No data supplied.</p>'}`).join('')
 }).join('')||'<p>No scores available for this view.</p>'
}
async function syncProvider(){
 const epoch=++scoreEpoch
 clearTimeout(scoreTimer)
 if(!document.querySelector('#score-board'))return
 let data
 try{data=await requestAPI('/scores')}catch{data={offline:true,matches:[]}}
 if(epoch!==scoreEpoch||!document.querySelector('#score-board'))return
 scoreSnapshot=data
 drawProvider()
 scoreTimer=setTimeout(syncProvider,15000)
}
function mountProvider(){
 const query=document.querySelector('#score-search')
 if(query){
  query.value=scoreSearch
  query.oninput=()=>{scoreSearch=query.value;drawProvider()}
  document.querySelector('#score-competition').onchange=e=>{scoreCompetition=e.target.value;drawProvider()}
 }
 document.querySelector('[data-update-scores]').onclick=syncProvider
 syncProvider()
}
window.addEventListener('pageshow',()=>{if(document.querySelector('#score-board'))syncProvider()})
document.addEventListener('visibilitychange',()=>{
 if(!document.querySelector('#score-board'))return
 scoreEpoch++
 clearTimeout(scoreTimer)
 document.getElementById('score-board').replaceChildren()
 scoreSnapshot=null
 document.getElementById('feed-status').textContent='Refreshing scores…'
 if(!document.hidden)syncProvider()
})
