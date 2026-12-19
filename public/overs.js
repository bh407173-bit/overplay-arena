/* Cricket desk. Persisted challenges are created and resolved by the server. */
const eventNames={ov_fours:'Fours',ov_sixes:'Sixes',ov_wickets:'Wickets',ov_dots:'Dot balls'}
const menu={over:'Single over',total:'Runs by over',exact:'Exact runs',boundaries:'Boundaries',...eventNames,odd:'Odd / even',ball:'Ball runs',match_runs:'Match runs',match_bounds:'Match boundaries',toss:'Toss',tie:'Tied match',fall:'Fall of wicket',runs:'Batter runs',fours:'Batter boundaries',pair:'Partnership boundaries',caught:'Caught out'}
const primary=['over','total','exact','toss']
const usesOver=k=>['over','total','exact','odd','boundaries','ball',...Object.keys(eventNames)].includes(k)
const currentFixture=()=>matches?.find(m=>m.id===selectedMatch)
const fixtureStats=m=>m.challenges.reduce((acc,q)=>({entries:acc.entries+(q.totals?.entries||0),points:acc.points+(q.totals?.points||0),open:acc.open+Number(q.status==='open')}),{entries:0,points:0,open:0})
function headerPanel(m){
 const stats=fixtureStats(m)
 const status=m.winner?'Final':m.interrupted?'Interrupted':m.stopped?'Picks paused':m.status==='live'?'In play':'Scheduled'
 const teams=m.scores.map(s=>{
  const club=m[s.team],logo=m[s.team+'_logo']
  const tag=club.trim().split(/\s+/).map(w=>w[0]).join('').slice(0,3)
  return `<div class="desk-team ${s.team}"><i>${logo?'<img alt="" src="'+attr(logo)+'">':esc(tag.length>1?tag:club.slice(0,2).toUpperCase())}</i><strong>${esc(club)}</strong><b>${s.runs}/${s.wickets}</b><span>${s.overs} ov</span></div>`
 }).join('')
 const recent=m.balls.slice(-6).map(b=>`<span class="${b.wicket?'out':b.runs===4||b.runs===6?'big':''}">${b.wicket?'W':b.total}${b.extra==='wide'?'wd':b.extra==='no-ball'?'nb':''}</span>`).join('')
 return `<section class="fixture-panel">
 <div class="fixture-picker">${select('Select match','fixture',matches.map(x=>[x.id,`${x.home} v ${x.away} · ${date(x.starts)}`]),m.id)}
 ${m.winner?'':`<button class="gate ${m.stopped?'restart':''}" type="button" data-gate="${m.gate}" data-id="${m.id}">${icon(m.stopped?'resume':'pause')}${m.stopped?'Resume picks':'Stop all picks'}</button>`}</div>
 <div class="match-band">
 <div><div class="fixture-badges"><b>${status}</b><span>${esc(m.competition||'Practice')} · ${esc(m.format)} · ${m.overs} overs</span></div>
 ${teams}<div class="score-note">${m.winner?(m.winner==='tie'?'Match tied':esc(m[m.winner])+' won'):m.toss?esc(m[m.toss])+' chose to '+esc(m.decision):'Toss pending'}${recent?'<div class="last-six">'+recent+'</div>':''}</div></div>
 <div class="fixture-info"><div class="desk-kpis"><div><strong>${stats.open}</strong>Open</div><div><strong data-entries>${fmt(stats.entries)}</strong>Entries</div><div><strong data-volume>${fmt(stats.points)}</strong>Entry PTS</div></div>
 <div class="feed-tools"><div><b>${m.simulation?'Simulated feed':'Manual scoring'}</b><small>${esc(m.venue||date(m.starts))}</small></div>${m.winner?'':chip(m.interrupted?'Resume match':'Interrupt match','interrupt',m.id)}</div></div>
 </div>${m.stopped&&!m.winner?'<div class="hold-notice">New picks are stopped. Scoring continues unless the match is interrupted.</div>':''}</section>`
}
function overStarted(m,i,n,k,ball=1){
 return m.scores[i-1].ended||m.balls.some(b=>b.innings===i&&(k==='total'||(n===b.over&&(k!=='ball'||b.ball>=ball))))
}
function nextOver(m,i,k){
 return range(m.overs).findIndex(o=>!overStarted(m,i,o+1,k))+1
}
function suggestedInnings(m,k){
 return m.innings===1&&usesOver(k)&&!nextOver(m,1,k)?2:m.innings
}
function makeOptions(){
 const sections=[['Over by over',['over','total','exact','ball','odd','boundaries',...Object.keys(eventNames)]],['Match',['toss','tie','match_runs','match_bounds']],['Players & wickets',['runs','fours','fall','pair','caught']]]
 return `<div class="type-select"><h2>${icon('Cricket')} New challenge</h2><select aria-label="Challenge type" data-type>${sections.map(([label,types])=>`<optgroup label="${label}">${types.map(k=>`<option value="${k}" ${k===kind?'selected':''}>${menu[k]}</option>`).join('')}</optgroup>`).join('')}</select></div>
 <div class="kinds">${primary.map(k=>chip(k==='over'?'Over runs':k==='total'?'By over':menu[k],'kind',k,kind===k)).join('')}</div>
 <div class="events">${[...Object.keys(eventNames),'boundaries','odd','ball'].map(k=>chip(menu[k],'kind',k,kind===k)).join('')}</div>`
}
function stepField(name,label,value,min,max){
 const title=name==='over'?'over':'target'
 return `<div class="step-field"><label for="set-${name}">${esc(label)}</label><div class="step-strip">
 <button type="button" data-tune="${name}" data-by="-1" aria-label="Decrease ${title}">−</button>
 <input type="number" inputmode="numeric" required id="set-${name}" name="${name}" min="${min}" max="${max}" value="${value}">
 <button type="button" data-tune="${name}" data-by="1" aria-label="Increase ${title}">+</button></div></div>`
}
function suggestedRuns(over){
 const n=Math.max(1,+over||1)
 return [5,6,7,8,9,10].map(v=>n*v)
}
function tuneNumber(btn){
 const f=btn.form,field=f.elements[btn.dataset.tune]
 const delta=Number(btn.dataset.by)
 const min=+field.min,max=+field.max
 let next=Math.min(max,Math.max(min,Math.trunc(Number(field.value)||0)+delta))
 if(field.name==='over'){
  const m=currentFixture(),i=+f.elements.innings.value
  while(next>=min&&next<=max&&overStarted(m,i,next,kind,+f.elements.ball?.value||1))next+=Math.sign(delta)
  if(next<min||next>max)return
 }
 field.value=next
 f.dataset.dirty='true'
 field.dispatchEvent(new Event('input',{bubbles:true}))
}
function maker(m,defaults={}){
 const whole=['match_runs','match_bounds'].includes(kind),global=whole||['toss','tie'].includes(kind)
 const i=defaults.innings||suggestedInnings(m,kind)
 const n=defaults.over||(kind==='total'?Math.min(10,m.overs):nextOver(m,i,kind)||1)
 const predefined={over:8,total:200,exact:8,match_runs:300,match_bounds:30,fours:2,pair:2,runs:30,fall:30,ov_dots:2}
 const t=defaults.target??(kind==='total'?n*8:predefined[kind]??1)
 const presets=kind==='total'?suggestedRuns(n):kind==='over'?[6,8,10,12,15,20]:kind==='exact'?[0,4,6,8,10,12]:kind==='match_runs'?[200,250,300,350,400]:kind==='match_bounds'?[15,20,25,30,40]:kind==='runs'||kind==='fall'?[20,30,50,75,100]:[1,2,3,4,5,6]
 const label={over:'Minimum runs',total:'Minimum runs',exact:'Exact runs',match_runs:'Runs in both innings',match_bounds:'Fours and sixes in both innings',runs:'Minimum runs',fall:'Runs at fall of wicket',ball:'Minimum runs',caught:'Minimum catches',pair:'Minimum boundaries',fours:'Minimum boundaries',boundaries:'Minimum boundaries'}[kind]||'Minimum '+eventNames[kind]?.toLowerCase()
 const max={ov_dots:6,ov_wickets:10}[kind]||5000
 const limit=global?'Closes at the cutoff or when play begins.':['total','runs','fours','caught'].includes(kind)?'Locks at the first delivery of this innings.':kind==='fall'?'Closes at the previous wicket or when the target is reached.':kind==='pair'?'Closes on the first delivery of this partnership.':'Locks on the first delivery of this interval, including extras.'
 const detail={over:'Count only this over, including extras.',total:'Cumulative runs from the first ball, including extras.',exact:'Only this exact total wins Yes. Extras count.',ov_dots:'Legal deliveries with zero runs, including scoreless wickets.',ov_fours:'Fours off the bat. Wides do not count.',ov_sixes:'Sixes off the bat. Wides do not count.',ov_wickets:'Count dismissals in this over.',ball:'Includes extras at this ball number.',odd:'Yes for an odd total. No for even, including zero.'}[kind]
 const fields=hidden('match',m.id)+hidden('kind',kind)+makeOptions()+
  (global?'':fieldPair(select('Innings','innings',[[1,'First'],[2,'Second']],i),
    ['runs','fours'].includes(kind)?input('Batter name','batter'):kind==='caught'?'':kind==='pair'?input('Partnership (1–10)','ball','number',1):kind==='fall'?input('Wicket number','ball','number',1):stepField('over',kind==='total'?'Through over':'Over number',n,1,m.overs)))+
  (kind==='ball'?'<label>Ball number<input type="number" min="1" max="6" name="ball" required value="1"></label>':'')+
  (usesOver(kind)?`<div class="over-picker"><div class="over-key"><b>${kind==='total'?'Through over':'Choose over'}</b><button type="button" class="next-free" data-next-free>Next free</button><span><i></i> Published</span><span>Grey · Closed</span></div><div class="over-map">${range(m.overs).map(j=>chip(j+1,'period',j+1,n===j+1)).join('')}</div></div>`:'')+
  (['odd','toss','tie'].includes(kind)?'':`<div class="target-picker">${stepField('target',label,t,kind==='exact'?0:1,max)}<div class="choices">${presets.map(n=>chip(n+(kind==='exact'?'':'+'),'target',n,n===t)).join('')}</div></div>`)+
  (['total','over'].includes(kind)?'<div class="presets" aria-label="Quick combinations">'+(kind==='total'?[[5,40],[6,50],[10,100],[10,200],[20,180]]:[[1,8],[2,10],[6,12],[10,8],[20,15]]).filter(([n])=>n<=m.overs).map(([n,t])=>chip((kind==='total'?'By ':'')+'Ov '+n+' · '+t+'+','preset',n+':'+t)).join('')+'</div>':'')+
  rateControl(defaults.rate10||20,null,'rate10',true)+
  (global?input('Close by · local time','cutoff','datetime-local',localDate(m.starts)):`<details class="cutoff"><summary>Early cutoff · optional</summary>${input('Close by · local time','cutoff','datetime-local','',true)}</details>`)+
  `<div class="sim-pick"><div class="preview" id="question" aria-live="polite"></div><div class="pick-options"></div><small>${detail?detail+' ':''}${limit}</small></div><p class="local-check" role="status"></p>`
 return `<form class="panel builder" data-endpoint="/challenge">${fields}<button class="gold">${icon('plus')}Publish challenge</button><p class="form-error" role="alert"></p></form>`
}
function preview(){
 const q=document.getElementById('question'),m=currentFixture()
 if(!q||!m)return
 const f=q.closest('form')
 const {innings:i,over:n,target:t,ball:b,rate10:r,batter,cutoff}=Object.fromEntries(new FormData(f))
const totalPreset=f.querySelector('.target-picker .choices')
 if(kind==='total'&&n&&+n<=m.overs&&totalPreset){
  const proposed=suggestedRuns(n)
  for(const [idx,el] of [...totalPreset.querySelectorAll('[data-target]')].entries()){
   el.dataset.target=proposed[idx]
   el.textContent=proposed[idx]+'+'
  }
 }
 for(const el of f.querySelectorAll('[data-tune]')){
  const field=f.elements[el.dataset.tune]
  const step=Number(el.dataset.by),v=Number(field.value)
  let a=v+step
  if(field.name==='over'){
   while(a>=+field.min&&a<=+field.max&&overStarted(m,+i,a,kind,+b||1))a+=step
  }
  el.disabled=!!field.value&&(a<+field.min||a>+field.max)
 }
 const selected=m.challenges.filter(x=>x.innings===Number(i||0)&&x.kind===kind)
 const per=eventNames[kind]
 const title=per?`Over ${n} · ${t}+ ${per.toLowerCase()}?`:({
  match_runs:`${t}+ runs · both innings`,match_bounds:`${t}+ boundaries · fours and sixes`,runs:`${batter||'Batter'} · ${t}+ runs?`,fours:`${batter||'Batter'} · ${t}+ boundaries?`,pair:`Partnership ${b} · ${t}+ boundaries?`,caught:`${t}+ catches?`,
  over:`Over ${n} only · ${t}+ runs?`,total:`${t}+ runs by ${n} ${+n===1?'over':'overs'}?`,toss:'Who will win the toss?',exact:`Over ${n} · Exactly ${t} runs?`,
  tie:'Will the scores finish level?',odd:`An odd total in over ${n}?`,ball:`Over ${n}, ball ${b} · ${t}+ runs?`,
  boundaries:`Over ${n} · ${t}+ boundaries?`,fall:`${t}+ runs at wicket ${b}?`
 })[kind]
 q.textContent=(i?'Innings '+i+' · ':'')+title
 const options=kind==='toss'?[m.home,m.away]:kind==='exact'?['No · ≠ '+t,'Yes · = '+t]:kind==='odd'?['No · Even','Yes · Odd']:!t?['No','Yes']:['No · ≤ '+(+t-1),'Yes · ≥ '+t]
 f.querySelector('.pick-options').innerHTML=options.map(o=>`<b>${esc(o)} <span>${(+r/10).toFixed(2)}×</span></b>`).join('')
 for(const btn of f.querySelectorAll('[data-period]')){
  const num=+btn.dataset.period
  btn.disabled=overStarted(m,+i,num,kind,+b||1)
  btn.classList.toggle('listed',selected.some(x=>x.over_no===num&&!x.cancelled))
  btn.setAttribute('aria-pressed',num===+n)
  btn.setAttribute('aria-label','Over '+num+(btn.disabled?' closed':'')+(btn.classList.contains('listed')?' published':''))
 }
 const next=f.querySelector('[data-next-free]')
 if(next){
  const periods=[...f.querySelectorAll('[data-period]:enabled:not(.listed)')]
  const candidate=periods.find(x=>+x.dataset.period>+n)||periods.find(x=>+x.dataset.period!==+n)
  next.disabled=!candidate
  next.textContent=candidate?'Next free · '+candidate.dataset.period:'No other free'
  next.dataset.nextFree=candidate?.dataset.period||''
 }
 for(const btn of f.querySelectorAll('[data-preset]'))btn.disabled=overStarted(m,+i,+btn.dataset.preset.split(':')[0],kind)
 for(const btn of f.querySelectorAll('[data-target]'))btn.setAttribute('aria-pressed',btn.dataset.target===t)
 for(const btn of f.querySelectorAll('[data-factor]'))btn.setAttribute('aria-pressed',btn.dataset.factor===r)
 let warning=''
 if(n!==undefined&&(!n||+n<1||+n>m.overs||!Number.isInteger(+n)))warning='Choose an over from 1 to '+m.overs+'.'
 else if(t!==undefined&&!f.elements.target.validity.valid)warning='Choose a whole number from '+f.elements.target.min+' to '+f.elements.target.max+'.'
 else if(selected.some(x=>x.over_no===Number(n||0)&&x.target===Number(t||0)&&x.ball_no===Number(b||0)&&x.batter.toLowerCase()===(batter||'').trim().toLowerCase()))warning='Already published. Manage this challenge in the list.'
 else if(n&&overStarted(m,+i,+n,kind,+b||1))warning=kind==='total'?'This innings has started. Choose the next innings.':'This interval has started. Choose a later over or innings.'
 else if(i&&['runs','fours','caught'].includes(kind)&&m.balls.some(x=>x.innings===+i))warning='Choose an innings that has not started.'
 else if(!i&&(m.balls.length||kind==='toss'&&m.toss))warning='This challenge has closed.'
 else if(cutoff&&new Date(cutoff)<=new Date())warning='Choose a future cutoff.'
 f.querySelector('.local-check').textContent=warning
 f.querySelector('.gold').disabled=!!warning
}
function changeType(k){
 const form=app.querySelector('.builder')
 if(!form)return
 const m=currentFixture(),prev=+form.elements.innings?.value
 kind=k
 const data=prev&&(!usesOver(kind)||nextOver(m,prev,kind))?{innings:prev}:{}
 if(form.elements.rate10)data.rate10=Number(form.elements.rate10.value)
 const old=form.elements.kind.value,period=+form.elements.over?.value
 if(['over','exact'].includes(old)&&['over','exact'].includes(kind)&&period&&data.innings&&!overStarted(m,prev,period,kind)){
  data.over=period
  data.target=Math.max(kind==='exact'?0:1,+form.elements.target.value)
 }
 form.outerHTML=maker(m,data)
 preview()
}
function filterChallenges(){
 const list=app.querySelector('.markets')
 if(!list)return
 const term=list.querySelector('[data-find-pick]').value.trim().toLowerCase(),state=list.querySelector('[data-marketfilter][aria-pressed=true]')?.dataset.marketfilter||'All'
 let count=0
 for(const row of list.querySelectorAll('[data-market-kind]')){
  row.hidden=(state!=='All'&&row.dataset.state!==state.toLowerCase())||!row.querySelector('strong').textContent.toLowerCase().includes(term)
  if(!row.hidden)count++
 }
 list.querySelector('.no-matches').hidden=!!count
 list.querySelector('output[data-count]').textContent=count
}
let entryRefresh
function countEntries(){
 if(!app.querySelector('[data-entries]')||entryRefresh)return
 entryRefresh=setTimeout(async()=>{
  entryRefresh=null
  const m=currentFixture()
  if(!m||!app.querySelector('[data-entries]'))return
  try{
   const [latest]=await api('/matches?id='+encodeURIComponent(m.id))
   if(!latest||m!==currentFixture()||!app.querySelector('[data-entries]'))return
   for(const row of latest.challenges){
    const old=m.challenges.find(x=>x.id===row.id)
    if(old)old.totals=row.totals
    const badge=app.querySelector('[data-totals="'+row.id+'"]')
    if(badge)badge.textContent=entrySummary(row)
   }
   const stats=fixtureStats(latest)
   app.querySelector('[data-entries]').textContent=fmt(stats.entries)
   app.querySelector('[data-volume]').textContent=fmt(stats.points)
  }catch{toast('Entry counts delayed. Refresh to retry.')}
 },600)
}
function entrySummary(q){
 const n=q.totals?.entries||0
 return fmt(n)+(n===1?' entry':' entries')+' · '+fmt(q.totals?.points||0)+' PTS'
}
function planner(f,count){
 const m=currentFixture(),i=+f.elements.innings.value,k=f.elements.measure.value
 const first=nextOver(m,i,k)
 if(!first)return toast('This innings has started. Choose another innings or a future over.')
 const rows=batchRows(f)
 if(rows.length>1&&!confirm('Replace these draft rows?'))return
 const unit=rows[0]?.target||8
 const targets=range(Math.min(count,m.overs-first+1)).map(j=>({over:first+j,t:k==='total'?(first+j)*unit:unit}))
 const available=targets.filter(row=>!m.challenges.some(q=>q.innings===i&&q.kind===k&&q.over_no===row.over&&q.target===row.t))
 if(!available.length)return toast('These targets are already published.')
 f.querySelector('.batch-list').innerHTML=available.map(row=>batchRow(row.over,row.t,m.overs)).join('')
 f.querySelector('.batch-note').textContent=available.length+' ready · '+(targets.length-available.length)+' duplicates skipped'
 f.dataset.dirty='true'
}

let overInnings
function overReport(m){
 const i=overInnings||m.innings,s=m.scores[i-1]
 const deliveries=m.balls.filter(b=>b.innings===i)
 const total=balls=>balls.reduce((n,b)=>n+b.total,0)
 const dots=balls=>balls.filter(b=>b.extra==='legal'&&!b.total).length
 const hits=(balls,n)=>balls.filter(b=>b.extra!=='wide'&&b.runs===n).length
 const extras=deliveries.filter(x=>x.extra!=='legal').reduce((sum,x)=>sum+(x.extra==='wide'?x.total:1),0)
 const list=range(m.overs).map(j=>{
  const over=j+1,balls=deliveries.filter(b=>b.over===over),last=balls.at(-1)
  const questions=m.challenges.filter(q=>q.innings===i&&q.over_no===over&&!q.replaced_by&&q.kind==='over'&&q.status!=='refunded')
  const label=questions.map(q=>q.target+'+').join(', ')
  const picks=questions.reduce((n,q)=>n+(q.totals?.entries||0),0)
  const open=!s.ended&&!balls.length&&!m.winner
  return `<div class="report-line ${last?'played':''}">
  <b>${over}</b>
  <div>${last?balls.map(b=>`<i class="${b.wicket?'out':[4,6].includes(b.runs)?'big':''}">${b.wicket?'W':b.total}${b.extra==='wide'?'wd':b.extra==='no-ball'?'nb':''}</i>`).join(''):`<small>${open?'Upcoming':'Not played'}</small>`}</div>
  <strong>${last?total(balls):'–'}</strong><span>${last?last.score+'/'+last.wickets:'–'}</span>
  <span class="report-bounds">${last?hits(balls,4)+' / '+hits(balls,6):'–'}</span>
  <span class="over-targets">${esc(label)||'–'}${picks?'<small>'+fmt(picks)+' picked</small>':''}</span>
  ${open?`<button type="button" data-build-over="${over}" aria-label="Add runs for over ${over}">${icon('plus')}Target</button>`:`<small>${!last||s.ended||s.legal>=over*6?'Closed':'In play'}</small>`}</div>`
 }).join('')
 return `<section class="panel over-report"><div class="report-header"><h2>${icon('Results')} Over tracker</h2><div class="chips">${[1,2].map(n=>chip('Innings '+n,'report',n,n===i)).join('')}</div></div>
 <div class="report-measures">${[['Runs',s.runs],['Wickets',s.wickets],['Fours',hits(deliveries,4)],['Sixes',hits(deliveries,6)],['Dot balls',dots(deliveries)],['Extras',extras]].map(([name,v])=>`<div>${name}<strong>${v}</strong></div>`).join('')}</div>
 <div class="report-line columns"><span>Ov</span><span>Deliveries</span><span>Runs</span><span>Score</span><span class="report-bounds">4s / 6s</span><span>Runs ≥</span><span>Action</span></div>
 ${list}</section>`
}
