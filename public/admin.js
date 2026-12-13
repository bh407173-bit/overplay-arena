const app=document.querySelector('#admin'),logout=document.querySelector('#logout')
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const attr=esc
let dashboard,matches,toastTimer
function toast(text){const el=document.querySelector('#toast');el.textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.textContent='',4000)}
async function api(path,body){
 const r=await fetch('/api'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const v=await r.json()
 if(!r.ok)throw Object.assign(new Error(v.error),{status:r.status})
 return v
}
const input=(label,name,type='text',value='',optional=false)=>`<label>${esc(label)}<input name="${name}" type="${type}" value="${attr(value)}" ${optional?'':'required'}></label>`
const image=label=>`<label>${label}<input name="image" type="file" accept="image/png,image/jpeg,image/webp"></label>`
const select=(label,name,options,value)=>`<label>${esc(label)}<select name="${name}">${options.map(([a,b])=>`<option value="${attr(a)}" ${a===value?'selected':''}>${esc(b)}</option>`).join('')}</select></label>`
const check=(label,name,value)=>`<label><span><input type="checkbox" name="${name}" ${value?'checked':''}> ${esc(label)}</span></label>`
const form=(title,endpoint,fields,action='Save')=>`<form class="panel" data-endpoint="${endpoint}"><h2>${esc(title)}</h2>${fields}<button class="gold">${esc(action)}</button><p class="form-error" role="alert"></p></form>`
const table=(cols,rows)=>`<div class="responsive-table"><table><thead><tr>${cols.map(c=>'<th>'+esc(c)+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(s=>'<td>'+esc(s)+'</td>').join('')}</tr>`).join('')}</tbody></table></div>`
const localDate=d=>{if(!d)return '';const dt=new Date(d);return new Date(+dt-dt.getTimezoneOffset()*60000).toISOString().slice(0,16)}
const date=d=>new Date(d).toLocaleString()
const request=()=>crypto.randomUUID()
function login(){
 dashboard=null
 logout.hidden=true
 app.innerHTML=`<div class="admin-login"><div class="eyebrow">OverPlay Arena</div>${form('Admin sign in','/login',input('Username','username')+input('Password','password','password'),'Sign in')}<p class="muted">Staff access only · Use your assigned account.</p></div>`
 app.querySelector('[name=username]').autocomplete='username'
 app.querySelector('[name=password]').autocomplete='current-password'
}
let selectedMatch,deskTab='questions',kind='over'
const hidden=(key,value)=>`<input type="hidden" name="${key}" value="${attr(value)}">`
const fieldPair=(...fields)=>`<div class="pair">${fields.join('')}</div>`
const chip=(label,key,value,active=false)=>`<button type="button" data-${key}="${attr(value)}" aria-pressed="${active}">${esc(label)}</button>`
const roleLabel=r=>({admin:'Owner',operator:'Sub-admin',game_change:'Game Change',player:'Player'})[r]
const menu={over:'Single over',total:'Session total',toss:'Toss',odd:'Odd runs',boundaries:'Boundaries',ball:'Ball runs',fall:'Fall of wicket',tie:'Tied match',runs:'Batter runs',fours:'Batter boundaries',pair:'Partnership boundaries',caught:'Caught out'}
function schedule(){
 return form('Schedule a match','/match',fieldPair(input('Home team','home'),input('Away team','away'))+
  fieldPair(select('Format','format',[['T20','T20'],['ODI','ODI'],['T10','T10'],['Custom','Custom']]),input('Overs per innings','overs','number',20))+
  input('Start · '+Intl.DateTimeFormat().resolvedOptions().timeZone,'starts','datetime-local')+
  '<details><summary>Team logos</summary>'+input('Home logo URL','homeLogo','url','',true)+input('Away logo URL','awayLogo','url','',true)+'</details>'+
  '<small>Match winner opens automatically until the scheduled start.</small>','Create match')
}
function rateControl(rate=20,q=null){
 return `<div class="ratebox"><div class="ratehead"><b>Return multiplier</b><output>100 → ${rate*10} PTS</output></div>
 <div class="ratebar"><button type="button" data-step="-1" aria-label="Lower rate">−</button><input name="rate10" type="hidden" value="${rate}"><strong>${(rate/10).toFixed(1)}×</strong><button type="button" data-step="1" aria-label="Raise rate">+</button>${q?`<button type="button" data-save-rate="${q.id}" data-revision="${q.gate}" disabled>Save rate</button>`:''}</div>
 <small>${q?'New entries only. Existing picks keep their rate.':'Applies to either side. Includes entry PTS.'}</small></div>`
}
function batch(m){
 return `<details class="panel batch"><summary>＋ Publish multiple overs</summary><form data-endpoint="/challenge/batch">
 ${hidden('match',m.id)}${fieldPair(select('Innings','innings',[[1,'First'],[2,'Second']],m.innings),select('Measure','measure',[['over','Each over only'],['total','Total by over']]))}
 <small>Add one or more targets. Only future intervals are accepted.</small>
 <div class="batch-list">${batchRow(1,8,m.overs)}</div>
 <div class="chips">${chip('+ Next over','more',m.overs)}${chip('Fill 1–'+Math.min(6,m.overs),'fill',m.overs)}</div>
 ${input('Optional earlier cutoff','cutoff','datetime-local','',true)}
 ${rateControl()}<p class="batch-note"></p><button class="gold">Review & publish</button><p class="form-error" role="alert"></p>
 </form></details>`
}
function batchRow(n,t,max){
 return `<div class="target-line"><label>Over<input required type="number" min="1" max="${max}" value="${n}"></label><label>Runs ≥<input required type="number" min="1" max="5000" value="${t}"></label><button type="button" aria-label="Remove over" data-remove="1">×</button></div>`
}
function batchRows(f){
 return [...f.querySelectorAll('.target-line')].map(line=>({kind:f.elements.measure.value,over:+line.children[0].firstElementChild.value,target:+line.children[1].firstElementChild.value}))
}
function maker(m){
 const global=['toss','tie'].includes(kind),isBall=kind==='ball',fall=kind==='fall'
 const fields=hidden('match',m.id)+hidden('kind',kind)+
  `<div class="chips">${Object.entries(menu).map(([id,name])=>chip(name,'kind',id,kind===id)).join('')}</div>`+
  (global?'':fieldPair(select('Innings','innings',[[1,'First'],[2,'Second']],m.innings),
    ['runs','fours'].includes(kind)?input('Batter name','batter'):kind==='caught'?'':kind==='pair'?input('Partnership (1–10)','ball','number',1):fall?input('Wicket number','ball','number',1):input('Over (1–'+m.overs+')','over','number',kind==='total'?Math.min(10,m.overs):Math.min(m.overs,Math.floor(m.scores[m.innings-1].legal/6)+1+(m.balls.some(b=>b.innings===m.innings&&b.over===Math.floor(m.scores[m.innings-1].legal/6)+1)?1:0))))+
    fieldPair(isBall?input('Ball (1–6)','ball','number',1):'',kind==='odd'?'':input(kind==='caught'?'Minimum catches':['boundaries','pair','fours'].includes(kind)?'Minimum boundaries':'Minimum runs','target','number',({total:200,caught:1,fours:2,pair:2,runs:30,boundaries:1,ball:1,fall:30})[kind]||8)))+
  (['over','total'].includes(kind)?'<div class="chips">'+(kind==='over'?[6,8,10,12,15]:[50,100,150,200]).map(n=>chip(n+'+','target',n)).join('')+'</div>':'')+
  (['total','over'].includes(kind)?'<div class="chips">'+(kind==='total'?[[5,40],[6,50],[10,100],[10,200],[20,180]]:[[1,8],[2,10],[6,12],[10,8],[20,15]]).filter(([n])=>n<=m.overs).map(([n,t])=>chip((kind==='total'?'By ':'Only ')+'Ov '+n+' · '+t+'+','preset',n+':'+t)).join('')+'</div>':'')+
  '<div class="preview" id="question"></div>'+rateControl()+
  input(global?'Close by · local time':'Earlier cutoff · optional','cutoff','datetime-local',global?localDate(m.starts):'',!global)+
  `<small>${global?'Closes at the cutoff or when the result is entered.':['total','runs','fours','caught'].includes(kind)?'Locks on the first delivery of this innings.':fall?'Closes when the previous wicket falls, the target is reached or at the first delivery for wicket 1.':'Locks at the first delivery of this interval, including extras.'} Entry range · 100–10,000 PTS.</small>`
 return form('Create a challenge','/challenge',fields,'Publish challenge')
}
function preview(){
 const q=document.getElementById('question')
 if(!q)return
 const {innings:i,over:n,target:t,ball:b}=Object.fromEntries(new FormData(q.closest('form')))
 q.textContent=(i?'Innings '+i+'  ·  ':'')+({
  runs:t+'+ batter runs?',fours:t+'+ batter boundaries?',pair:'Partnership '+b+' · '+t+'+ boundaries?',caught:t+'+ catches?',
  over:`Over ${n} only • ${t}+ runs?`,total:`${t}+ runs by the end of over ${n}?`,toss:'Who will win the toss?',
  tie:'Will the scores finish level?',odd:`An odd total in over ${n}?`,ball:`Over ${n}, ball ${b} • ${t}+ runs?`,
  boundaries:`Over ${n} • ${t}+ boundaries?`,fall:`${t}+ runs at wicket ${b}?`
 })[kind]
}
const deskAction=(q,action,name)=>`<button type="button" data-action="${action}" data-question="${q.id}">${name}</button>`
function revise(m,q){
 if(q.replaced_by)return '<small>Previous target · existing picks only</small>'
 if(q.result||m.winner||!['over','total'].includes(q.kind))return ''
 if(!m.stopped&&!q.paused)return '<small>Stop all or suspend to edit the target.</small>'
 const balls=m.balls.filter(x=>x.innings===q.innings&&(q.kind==='total'?x.over<=q.over_no:x.over===q.over_no))
 const runs=balls.reduce((n,x)=>n+x.total,0)
 return `<details class="revision"><summary>Edit target · ${runs} runs so far</summary>${form('Replace '+q.target+'+ runs','/challenge/revise',
 hidden('match',m.id)+hidden('challenge',q.id)+hidden('revision',m.revision)+hidden('matchGate',m.gate)+hidden('marketGate',q.gate)+
 input('New target · minimum '+(runs+1),'target','number',Math.max(q.target+1,runs+1))+rateControl(q.rate10)+
 '<small>Old picks keep their target and rate. '+(balls.length?'New entries close on the next delivery. ':'')+(m.stopped?'Resume predictions after saving.':'Publishing reopens this market.')+'</small>',
 m.stopped?'Save for resume':'Publish new target')}</details>`
}
function published(m){
 return `<section class="panel markets"><h2>Challenges · ${m.challenges.length}</h2><div class="chips">${['All','Open','Suspended','Locked','Settled','Refunded'].map(x=>chip(x,'marketfilter',x,x==='All')).join('')}</div>${m.challenges.map(q=>`<div class="managed" data-state="${q.status}">
  <div><span class="state ${q.status}">${esc(q.status)}</span> ${q.result?esc(m[q.result]||q.result):''}</div>
  <strong>${esc(q.title)}</strong>${q.cutoff?`<small>Cutoff ${esc(date(q.cutoff))}</small>`:''}
  ${['open','suspended'].includes(q.status)?rateControl(q.rate10,q):`<small>${(q.rate10/10).toFixed(1)}×</small>`}
  ${revise(m,q)}
  ${q.note?`<small>${esc(q.note)}</small>`:''}
  <div>${q.status==='open'?deskAction(q,'pause','Suspend'):q.status==='suspended'&&!m.stopped?deskAction(q,'resume','Resume'):''}
  ${!m.winner&&['over','total'].includes(q.kind)?chip('Copy target','reuse',q.id):''}
  ${!q.result&&!q.locked?deskAction(q,'lock','Lock permanently'):''}${!q.result?deskAction(q,'void','Void & refund'):''}</div></div>`).join('')}</section>`
}
function scoring(m){
 const last=m.balls.at(-1),base=hidden('match',m.id)+hidden('revision',m.revision)
 const toss=!last?form(m.toss?'Correct toss':'Record toss','/toss',base+
  select('Winner','side',[['home',m.home],['away',m.away]],m.toss)+select('Decision','decision',[['bat','Bat first'],['field','Field first']],m.decision)+
  (m.toss?input('Reason for correction','reason'):'<small>This settles toss picks and sets the batting order.</small>'),m.toss?'Correct toss':'Confirm toss'):''
 const ball=correct=>form(correct?'Correct last delivery':'Record delivery','/ball',
  base+hidden('expected',m.balls.length)+(correct?hidden('correct','yes'):'')+
  `<div class="chips">${[0,1,2,3,4,5,6].map(r=>chip(r,'runs',r,(correct?last.runs:0)===r)).join('')}</div>`+
  hidden('runs',correct?last.runs:0)+select('Delivery','extra',[['legal','Legal ball'],['wide','Wide (+1)'],['no-ball','No-ball (+1)']],correct?last.extra:'legal')+
  '<small>Tap runs above. Wide and no-ball add one more run automatically.</small>'+check('Wicket','wicket',correct&&last.wicket)+
  input('Striker · required for batter markets','batter','text',correct?last.batter:'',true)+check('Caught (also select Wicket)','caught',correct&&last.caught)+
  input('Commentary','commentary','text',correct?last.commentary:'',true)+
  (correct?input('Public reason','reason')+'<small>Recalculates scores and PTS. Changes appear in the audit log.</small>':''),
  correct?'Review correction':'Record ball')
 const recent=`<section class="panel"><h2>Recent deliveries</h2>${m.balls.slice(-8).reverse().map(b=>`<div class="managed"><strong>${b.innings} INN · ${b.over-1}.${b.ball} · ${b.score}/${b.wickets}</strong><small>${esc(b.commentary)}</small></div>`).join('')}</section>`
 return `<div>${!m.winner?ball(false):''}${last?`<details class="panel"><summary>Correct last delivery</summary>${ball(true)}</details>`:''}</div><div>${toss||recent}</div>`
}
function desk(){
 const m=matches.find(x=>x.id===selectedMatch)||matches[0]
 selectedMatch=m?.id
 return `<div class="desk-header"><h1>Cricket desk</h1>${chip('Refresh','reload','1')}</div>
 <div id="fresh" hidden>Scores or questions changed. Refresh before saving.</div>
 <details class="panel schedule" ${!m?'open':''}><summary>＋ Schedule a match</summary>${schedule()}</details>
 ${!m?'':`<div class="desk-match">${select('Fixture','fixture',matches.map(x=>[x.id,`${x.home} v ${x.away} · ${date(x.starts)}`]),m.id)}
  ${!m.winner?`<button class="gate" type="button" data-gate="${m.gate}" data-id="${m.id}">${m.stopped?'Stopped · Resume predictions':'Stop all predictions'}</button><small>Applies to this fixture. Scoring continues. Individually suspended markets stay paused.</small>`:''}
 <div class="eyebrow">${esc(m.status)} · ${esc(m.format)} · ${m.overs} OVERS</div>
 ${m.scores.map(s=>`<div class="desk-score"><strong>${esc(m[s.team])}</strong><b>${s.runs}/${s.wickets}</b><span>${s.overs} ov</span></div>`).join('')}
 <small>${m.toss?esc(m[m.toss])+' chose to '+esc(m.decision):'Toss not recorded'}${m.winner?' · '+(m.winner==='tie'?'Tied':esc(m[m.winner])+' won'):''}</small></div>
 <div class="chips desk-tabs">${chip('Challenges','desk','questions',deskTab==='questions')}${chip('Toss & scoring','desk','scoring',deskTab==='scoring')}</div>
 <div class="desk-columns">${deskTab==='questions'?(m.winner?'':'<div>'+maker(m)+batch(m)+'</div>')+published(m):scoring(m)}</div>`}`
}
app.oninput=e=>{
 if(['lookup','scope','findTransfer','findGame','availability'].includes(e.target.name))filterList()
 if(e.target.form)delete e.target.form.dataset.request
 if(e.target.closest('form')?.dataset.endpoint==='/challenge')preview()
}
app.onchange=e=>{
 const el=e.target
 if(el.name==='role'){
  const user=el.form.elements.username
  if(el.value==='game_change'&&!user.value)user.value='game_change'
  else if(el.value!=='game_change'&&user.value==='game_change')user.value=''
 }
 if(el.name==='format'&&el.value!=='Custom')el.form.elements.overs.value={T10:10,T20:20,ODI:50}[el.value]
 if(el.name==='fixture'){selectedMatch=el.value;deskTab='questions';paint()}
}
app.onclick=async e=>{
 const btn=e.target.closest('button[type=button]')
 if(!btn||!dashboard)return
 const d=btn.dataset
 try{
  if(d.preset){
   const [n,t]=d.preset.split(':')
   btn.form.elements.over.value=n
   btn.form.elements.target.value=t
   btn.form.dataset.dirty='true'
   preview()
  }
  if(d.step){
   const box=btn.closest('.ratebox'),field=box.querySelector('input')
   const rate=Math.max(11,Math.min(100,Number(field.value)+Number(d.step)))
   field.value=rate
   box.querySelector('strong').textContent=(rate/10).toFixed(1)+'×'
   box.querySelector('output').textContent='100 → '+rate*10+' PTS'
   const save=box.querySelector('[data-save-rate]')
   if(save)save.disabled=false
   if(btn.form)btn.form.dataset.dirty='true'
  }
  if(d.saveRate){
   const rate10=Number(btn.closest('.ratebox').querySelector('input').value)
   await api('/challenge/rate',{match:selectedMatch,challenge:d.saveRate,gate:Number(d.revision),rate10})
   await load();toast('Saved · '+(rate10/10).toFixed(1)+'× for new entries')
  }
  if(d.focus)app.querySelector('[name="'+d.focus+'"]').focus()
  if(d.formlink)app.querySelector('[data-endpoint="/account"] [name=username]').focus()
  if(d.generate){
   const field=btn.form.elements.password
   field.value=crypto.randomUUID().replaceAll('-','').slice(0,18)
   field.type='text';field.select()
  }
  if(d.grant){btn.form.elements.amount.value=d.grant;delete btn.form.dataset.request}
  if(d.duplicate){
   const dest=app.querySelector('[data-endpoint="/catalog"]')
   for(const key of ['template','duration','art'])dest.elements[key].value=btn.form.elements[key].value
   dest.elements.name.value=btn.form.elements.name.value+' copy'
   dest.elements.id.value=d.duplicate.slice(0,30)+'-'+request().slice(0,6)
   dest.elements.enabled.checked=false
   dest.elements.id.focus();toast('Disabled draft. Review and create.')
  }
  if(d.jump){
   const name=btn.closest('[data-person]').dataset.person
   const f=app.querySelector('[data-endpoint="'+d.jump+'"]')
   f.elements.username.value=name;delete f.dataset.request
   const field=f.elements.amount||f.elements.password||f.elements.status
   if(f.elements.status)field.value=dashboard.players.find(p=>p.username===name).suspended?'active':'suspended'
   else field.value=''
   field.focus()
  }
  if(d.history){
   const field=app.querySelector('[name=findTransfer]')
   field.value=d.history;filterList();field.focus()
  }
  if(d.csv){
   const rows=[...app.querySelectorAll('.transfer-list tr:not([hidden])')]
   const data=rows.map(row=>[...row.cells].map(cell=>'"'+cell.textContent.replaceAll('"','""')+'"').join(',')).join('\n')
   const link=document.createElement('a')
   link.href=URL.createObjectURL(new Blob([data],{type:'text/csv'}));link.download='transfers.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  if(d.marketfilter){
   app.querySelectorAll('[data-state]').forEach(el=>el.hidden=d.marketfilter!=='All'&&el.dataset.state!==d.marketfilter.toLowerCase())
   btn.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===btn))
  }
  if(d.reuse){
   const m=matches.find(x=>x.id===selectedMatch),q=m.challenges.find(x=>x.id===d.reuse)
   kind=q.kind
   const selector='form[data-endpoint="/challenge"]'
   app.querySelector(selector).outerHTML=maker(m)
   const f=app.querySelector(selector)
   f.elements.innings.value=q.innings
   f.elements.over.value=Math.min(q.over_no+1,m.overs)
   f.elements.target.value=q.target
   preview();f.elements.over.focus()
  }
  if(d.target){btn.form.elements.target.value=d.target;preview()}
  if(d.remove||d.more||d.fill){
   const f=btn.form,list=f.querySelector('.batch-list'),rows=batchRows(f),last=rows.at(-1)
   if(d.remove)btn.closest('.target-line').remove()
   if(d.more){
    if(last&&last.over>=+d.more)return toast('Last over reached.')
    list.insertAdjacentHTML('beforeend',batchRow((last?.over||0)+1,last?.target||8,+d.more))
   }
   if(d.fill){
    if(rows.length>1&&!confirm('Replace draft rows?'))return
    list.innerHTML=range(Math.min(6,+d.fill)).map(i=>batchRow(i+1,(rows[0]?.target||8)*(f.elements.measure.value==='total'?i+1:1),+d.fill)).join('')
   }
   f.dataset.dirty='true'
  }
  if(d.runs){
   btn.form.elements.runs.value=d.runs
   btn.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===btn))
  }
  if(d.reload)await load()
  if(d.desk){deskTab=d.desk;paint()}
  if(d.kind){kind=d.kind;btn.form.outerHTML=maker(matches.find(m=>m.id===selectedMatch));preview()}
  if(d.gate!==undefined){
   const m=matches.find(x=>x.id===d.id)
   if(m.stopped&&!confirm('Resume eligible markets?'))return
   await api('/match/gate',{match:m.id,stop:!m.stopped,gate:Number(d.gate)})
   await load()
  }
  if(d.action){
   if(d.action==='lock'&&!confirm('Permanently close entries? Existing picks will settle from scores.'))return
   const reason=d.action==='void'?prompt('Public reason for cancelling and refunding all picks'):''
   if(d.action==='void'&&!reason)return
   await api('/challenge/status',{match:selectedMatch,action:d.action,challenge:d.question,reason})
   await load()
  }
 }catch(err){toast(err.message)}
}

function wallet(d){
 return d.user.role==='operator'?`<section class="wallet"><span>Available to distribute</span><strong>${d.user.pts} PTS</strong>${d.players.length} players · ${d.players.reduce((n,p)=>n+Number(p.received),0)} PTS sent</section>`:''
}
function directory(users){
 return `<section class="panel directory"><h2>Directory · ${users.length}</h2>
 ${fieldPair(input('Search username or creator','lookup','search','',true),select('Show','scope',[['all','All accounts'],['active','Active'],['paused','Suspended'],['zero','No PTS'],['player','Players'],['operator','Sub-admins'],['game_change','Game Change']]))}
 <small id="found"></small><div class="people">${users.map(p=>`<article data-person="${esc(p.username)}">
 <div class="person-row"><strong>${esc(p.username)}</strong><b>${p.pts} PTS</b></div>
 <small>${roleLabel(p.role)} · ${p.suspended?'Suspended':'Active'} · ${p.received} PTS allocated</small>
 <small>Created by ${esc(p.creator||'Owner')}</small>
 <div class="chips">${!p.suspended&&p.role!=='game_change'?chip('Send PTS','jump','/points'):''}${dashboard.user.role==='admin'&&p.role!=='game_change'?chip('Deduct PTS','jump','/deduct'):''}${chip('Reset password','jump','/account/reset')}${chip(p.suspended?'Reactivate':'Suspend','jump','/account/status')}${chip('Transfers','history',p.username)}</div></article>`).join('')}</div></section>`
}
function filterList(){
 const val=name=>app.querySelector('[name="'+name+'"]')?.value.toLowerCase().trim()||''
 const query=val('lookup'),scope=val('scope')
 let count=0
 const index=new Map((dashboard.players||[]).map(x=>[x.username,x]))
 for(const el of app.querySelectorAll('[data-person]')){
  const p=index.get(el.dataset.person)
  el.hidden=!(p.username+' '+(p.creator||'')).toLowerCase().includes(query)||!(scope==='all'||scope===p.role||scope==='active'&&!p.suspended||scope==='paused'&&p.suspended||scope==='zero'&&!p.pts)
  if(!el.hidden)count++
 }
 if(app.querySelector('#found'))app.querySelector('#found').textContent=count+' accounts shown'
 app.querySelectorAll('.transfer-list tbody tr').forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(val('findTransfer')))
 for(const f of app.querySelectorAll('[data-endpoint="/catalog"]')){
  const id=f.elements.id.defaultValue,enabled=f.elements.enabled.checked
  if(id)f.hidden=!(id+' '+f.elements.name.value).toLowerCase().includes(val('findGame'))||val('availability')==='on'&&!enabled||val('availability')==='off'&&enabled
 }
}
function paint(){
 logout.hidden=false
 const d=dashboard,owner=d.user.role==='admin',manager=d.user.role==='game_change'
 const tabs=['Dashboard',...(!manager?['Accounts']:[]),...(owner||manager?['Cricket','Games','Results']:[]),...(owner?['Staff','Lobby','Logs']:[])]
 const desired=(location.hash||'#dashboard').slice(1)
 const tab=tabs.some(x=>x.toLowerCase()===desired)?desired:'dashboard'
 let content=''
 if(tab==='accounts'||tab==='staff'){
  const staff=tab==='staff'
  const role=staff?select('Staff access','role',[['operator','Sub-admin · Manage own players'],['game_change','Game Change · Manage games']])+`<p class="role-help"><b>Sub-admin</b> can manage their players and distribute their available PTS.<br><b>Game Change</b> manages games, cricket and result corrections. Only the owner can fund sub-admins.</p>`:hidden('role','player')
  const users=d.players.filter(p=>staff?['operator','game_change'].includes(p.role):p.role==='player')
  const debit=users.filter(p=>p.role!=='game_change')
  const chooseUser=(list)=>select('Account','username',list.map(p=>[p.username,p.username+' · '+roleLabel(p.role)+' · '+p.pts+' PTS']))
  const active=users.filter(p=>!p.suspended&&p.role!=='game_change')
  content=`<div class="section-intro"><span>${owner?'Owner':'Sub-admin'} / ${staff?'Access':'Directory'}</span><h1>${staff?'Staff management':'User management'}</h1><p>${staff?'Create sub-admins and Game Change accounts. Manage staff access and allocate PTS.':'Find a player, adjust points or manage access.'}</p></div>${wallet(d)}<div class="chips shortcuts">${chip(staff?'＋ Create admin':'＋ New player','formlink','/account')}${chip('Find user','focus','lookup')}${chip('Transfers','focus','findTransfer')}</div>${directory(users)}<div class="forms">
  ${form(staff?'Create staff account':'Create player','/account',role+input('Username','username')+input('Password · 10+ characters','password','password')+chip('Generate password','generate','1'),'Create')}
  ${active.length?form(owner?'Grant virtual points':'Send PTS','/points',chooseUser(active)+input('Virtual PTS','amount','number')+'<div class="chips">'+[50,100,250,500].map(n=>chip(n,'grant',n)).join('')+'</div>','Send PTS'):''}
  ${owner&&debit.length?form('Deduct virtual points','/deduct',chooseUser(debit)+input('PTS to remove','amount','number')+input('Reason shown in history','reason'),'Deduct PTS'):''}
  ${users.length?form('Account status','/account/status',chooseUser(users)+select('Status','status',[['suspended','Suspend'],['active','Reactivate']]))+form('Reset password','/account/reset',chooseUser(users)+input('New password','password','password')):''}</div>
  <section class="panel transfer-list"><h2>Recent transfers</h2>${input('Search sender, recipient or date','findTransfer','search','',true)}${chip('Export visible CSV','csv','1')}${table(['Time','Actor','Account','PTS change','Reason'],d.transfers.map(t=>[date(t.at),t.sender,t.recipient,t.amount,t.reason||'Grant']))}</section>`
 }else if(tab==='cricket'){
  content=desk()
 }else if(tab==='games'){
  const templates=[...new Set(d.games.map(g=>g.template))].map(k=>[k,d.games.find(x=>x.id===k)?.name||k])
  const fields=g=>input('Game ID','id','text',g.id)+select('Template','template',templates,g.template)+input('Display name','name','text',g.name)+input('Homepage position','position','number',g.position)+check('Enabled','enabled',g.enabled)+input('Available from','starts','datetime-local',localDate(g.starts),true)+input('Available until','ends','datetime-local',localDate(g.ends),true)+input('Round duration (seconds)','duration','number',g.duration_seconds||'',true)+`<input name="art" type="hidden" value="${attr(g.art||'')}">`+image('Thumbnail')+(g.id?chip('Duplicate as draft','duplicate',g.id):'')
  content=`<h1>Games</h1>${fieldPair(input('Search title or ID','findGame','search','',true),select('Availability','availability',[['all','All games'],['on','Enabled'],['off','Disabled']]))}<div class="forms">${form('Create from template','/catalog',fields({position:d.games.length,enabled:true}),'Create')}${d.games.map(g=>form(g.name,'/catalog',fields(g))).join('')}</div>`
 }else if(tab==='lobby'&&owner){
  const banners=d.settings.banners||[]
  content=`<h1>Lobby settings</h1>${form('Announcements and carousel','/settings',check('Maintenance mode','maintenance',d.settings.maintenance)+input('Announcement','announcement','text',d.settings.announcement||'',true)+range(3).map(i=>{const b=banners[i]||{};return `<fieldset><legend>Banner ${i+1}</legend>${input('Title','title'+i,'text',b.title||'',true)}${input('Subtitle','subtitle'+i,'text',b.subtitle||'',true)}${select('Game','game'+i,d.games.map(g=>[g.id,g.name]),b.game)}<input name="art${i}" type="hidden" value="${attr(b.art||'')}"><label>Banner image<input type="file" name="banner${i}" accept="image/png,image/jpeg,image/webp"></label></fieldset>`}).join(''))}`
 }else if(tab==='results'){
  const completed=d.rounds.filter(r=>r.done)
  const options=completed.map(r=>[r.id,[date(r.at),r.username,r.game,r.won===null?'Returned':r.won?'Win':'Loss',r.reward+' PTS',r.id.slice(0,8)].join(' · ')])
  content='<h1>Correct a result</h1><p>Review recent completed rounds. Your reason, original result and point adjustment are recorded in the owner’s audit log. Players see the correction in History.</p>'+
   (options.length?form('Completed rounds','/results',select('Round','round',options)+select('Corrected result','result',[['refund','Void and refund stake'],['win','Win'],['loss','Loss']])+input('Total reward in PTS for a win, including stake','reward','number','',true)+input('Reason for correction','reason'),'Review correction'):'<p>No completed rounds in recent activity.</p>')
 }else if(tab==='logs'&&owner){
  content=`<h1>Audit and history</h1><div class="panel"><h2>Activity</h2>${table(['Time','User','Action','Details'],d.logs.map(x=>[date(x.at),x.username,x.action,JSON.stringify(x.detail)]))}</div><div class="panel"><h2>Login history</h2>${table(['Time','User','Site'],d.loginHistory.map(x=>[date(x.at),x.username,x.surface]))}</div><div class="panel"><h2>Game rounds</h2>${table(['Time','Player','Game','Stake','Reward','Result','Round ID'],d.rounds.map(x=>[date(x.at),x.username,x.game,x.stake,x.reward,x.done?(x.corrected?'Corrected · ':'')+(x.won===null?'Returned':x.won?'Win':'Loss'):'Active',x.id]))}</div>`
 }else{
  const shortcuts=[]
  if(owner)shortcuts.push(['Staff','Staff management','Create sub-admins and Game Change accounts'])
  if(!manager)shortcuts.push(['Accounts',owner?'User management':'Players & transfers',owner?'Create players, grant or deduct PTS':'Set up a player account'])
  if(owner||manager)shortcuts.push(['Cricket','Cricket desk','Create challenges and record the toss'],['Games','Game library','Manage availability and thumbnails'],['Results','Review results','Correct a round with a reason'])
  content=`<h1>Overview</h1>${wallet(d)}<p class="muted">${esc(d.user.username)} · ${roleLabel(d.user.role)}</p>
  ${d.totals?`<div class="stats">${Object.entries(d.totals).map(([k,v])=>`<div class="panel"><strong>${esc(v)}</strong>${esc(k)}</div>`).join('')}</div>`:''}
  <div class="admin-actions">${shortcuts.map(([path,title,info])=>`<a class="panel" href="#${path.toLowerCase()}"><strong>${title}</strong><small>${info}</small></a>`).join('')}</div>
  <details class="admin-security panel"><summary>Change my password</summary>
   <form data-endpoint="/password">
    <label>Current password<input type="password" name="old" autocomplete="current-password" required></label>
    <label>New password<input type="password" name="password" autocomplete="new-password" minlength="10" required></label>
    <label>Confirm new password<input type="password" name="confirm" autocomplete="new-password" required></label>
    <p class="muted">Use at least 10 characters. Changing your password signs you out on all devices.</p>
    <button class="gold">Save and sign out</button><p class="form-error" role="alert"></p>
   </form>
  </details>`
 }
 app.innerHTML=`<nav class="admin-nav" aria-label="Admin">${tabs.map(x=>`<a class="pill" ${x.toLowerCase()===tab?'aria-current="page"':''} href="#${x.toLowerCase()}">${esc(x)}</a>`).join('')}</nav>${content}`
 preview()
}
const range=n=>Array.from({length:n},(_,i)=>i)
async function load(){
 const me=await api('/me')
 if(!me.id)return login()
 ;[dashboard,matches]=await Promise.all([api('/dashboard'),me.role==='operator'?[]:api('/matches')])
 paint()
}
async function upload(file){
 if(!file?.size)return null
 if(file.size>2000000)throw new Error('Image exceeds 2 MB.')
 const image=await new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(file)})
 return (await api('/media',{image})).url
}
app.onsubmit=async e=>{
 const f=e.target
 if(!f.dataset.endpoint)return
 e.preventDefault()
 const endpoint=f.dataset.endpoint
 const error=f.querySelector('.form-error')
 error.textContent=''
 const submit=f.querySelector('button.gold');submit.disabled=true
 try{
  const b=Object.fromEntries(new FormData(f))
  if(endpoint==='/password'){
   if(b.confirm!==b.password)throw Error('New passwords do not match.')
   if(b.old===b.password)throw Error('Choose a different password.')
   await api(endpoint,{old:b.old,password:b.password})
   login()
   toast('Password changed. Sign in again.')
   return
  }
  if(endpoint==='/results'){
   const row=dashboard.rounds.find(x=>x.id===b.round)
   const reward=b.result==='refund'?row.stake:b.result==='win'?Number(b.reward):0
   if(!confirm(row.username+' · '+row.game+' · '+b.result+'\nReward '+row.reward+' → '+reward+' PTS\nBalance change '+(reward-row.reward)+' PTS\nApply this correction?'))return
   b.request=f.dataset.request||=request()
   b.version=row.version
   b.reward=reward
  }
  for(const key of ['marketGate','matchGate','rate10','amount','position','overs','runs','expected','duration','revision','target','ball','over','innings'])if(key in b)b[key]=Number(b[key])
  for(const key of ['starts','ends','cutoff'])if(b[key])b[key]=new Date(b[key]).toISOString()
  if(endpoint==='/challenge/revise'&&!confirm('Replace with '+b.target+'+ at '+(b.rate10/10).toFixed(1)+'×? Old picks remain unchanged.'))return
  if(endpoint==='/challenge/batch'){
   b.rows=batchRows(f)
   if(!b.rows.length)throw Error('Add an over.')
   if(!confirm('Innings '+b.innings+' · '+(b.measure==='total'?'Cumulative totals':'Single overs')+'\n'+b.rows.map(x=>'Over '+x.over+' · '+x.target+'+ runs').join('\n')+'\nPublish all?'))return
  }
  if(endpoint==='/deduct'){
   if(!confirm('Remove '+b.amount+' PTS from '+b.username+'? This is logged.'))return
   b.request=f.dataset.request||=request()
  }
  if(endpoint==='/points'){
   if(!confirm('Send '+b.amount+' virtual PTS to '+b.username+'?'))return
   b.request=f.dataset.request||=request()
  }
  if(['/account/reset','/account/status'].includes(endpoint)&&!confirm((endpoint==='/account/reset'?'Reset password for':b.status==='active'?'Reactivate':'Suspend')+' '+b.username+'?'))return
  if(endpoint==='/account/status')b.suspended=b.status==='suspended'
  if(endpoint==='/ball'){
   b.wicket=b.wicket==='on';b.caught=b.caught==='on'
   b.correct=b.correct==='yes'
   b.commentary=b.commentary.trim()||[b.runs+' run(s)',b.extra==='legal'?'':b.extra,b.wicket?'Wicket':''].filter(Boolean).join(' · ')
  }
  if((endpoint==='/ball'&&b.correct||endpoint==='/toss')&&!confirm('Apply this score and settle affected predictions?'))return
  if(endpoint==='/catalog'){b.enabled=b.enabled==='on';b.art=await upload(b.image)||b.art;delete b.image}
  if(endpoint==='/settings'){
   b.maintenance=b.maintenance==='on'
   b.banners=[]
   for(let i=0;i<3;i++)if(b['title'+i])b.banners.push({title:b['title'+i],subtitle:b['subtitle'+i],game:b['game'+i],art:await upload(b['banner'+i])||b['art'+i]||null})
   for(const key of Object.keys(b))if(!['maintenance','announcement','banners'].includes(key))delete b[key]
  }
  const response=await api(endpoint,b)
  if(endpoint==='/match'){selectedMatch=response.id;deskTab='questions';kind='over'}
  await load()
  if(endpoint==='/login')document.getElementById('toast').textContent=''
  else toast('Saved.')
 }catch(err){error.textContent=err.message;if(err.status===401&&endpoint!=='/login')login()}
 finally{submit.disabled=false}
}
logout.onclick=async()=>{await api('/logout',{});login()}
window.onhashchange=()=>{if(dashboard)paint()}
load().catch(e=>app.innerHTML=`<p class="error">${esc(e.message)}</p>`)

const updates=io()
updates.on('refresh',type=>{
 if(type==='points'&&dashboard?.user.role==='operator')api('/dashboard').then(d=>{if(dashboard?.user.id===d.user.id){dashboard=d;const el=document.querySelector('.wallet');if(el)el.outerHTML=wallet(d)}}).catch(()=>{})
 const fresh=document.getElementById('fresh')
 if(type==='matches'&&fresh){
  if(app.querySelector('form:focus-within')||app.querySelector('form[data-dirty]'))fresh.hidden=false
  else load().catch(e=>toast(e.message))
 }
})
app.addEventListener('input',e=>{if(e.target.form)e.target.form.dataset.dirty='true'})
app.addEventListener('click',e=>{if(e.target.closest('[data-runs]'))e.target.form.dataset.dirty='true'})
