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
 app.innerHTML=`<div class="admin-login"><div class="eyebrow">OverPlay Arena</div>${form('Admin sign in','/login',input('Username','username')+input('Password','password','password'),'Sign in')}<p class="muted">For administrators and operators only.</p></div>`
 app.querySelector('[name=username]').autocomplete='username'
 app.querySelector('[name=password]').autocomplete='current-password'
}
function paint(){
 logout.hidden=false
 const d=dashboard,owner=d.user.role==='admin'
 const tab=(location.hash||'#dashboard').slice(1)
 const tabs=['Dashboard','Accounts','Cricket',...(owner?['Games','Results','Lobby','Logs']:[])]
 let content=''
 if(tab==='accounts'){
  content=`<h1>Accounts</h1><div class="forms">${form('Create account','/account',input('Username','username')+input('Temporary password','password','password')+select('Role','role',[['player','Player'],...(owner?[['operator','Restricted operator']]:[])]),'Create')}${owner?form('Grant virtual points','/points',input('Player username','username')+input('Points','amount','number'),'Grant')+form('Account status','/account/status',input('Username','username')+select('Status','status',[['suspended','Suspend'],['active','Reactivate']]))+form('Reset password','/account/reset',input('Username','username')+input('New password','password','password')):''}</div><section class="panel">${table(['Username','Role','Points','Status'],d.players.map(p=>[p.username,p.role,p.pts,p.suspended?'Suspended':'Active']))}</section>`
 }else if(tab==='cricket'){
  content=`<h1>Cricket match management</h1><div class="forms">${form('Schedule a match','/match',input('Home team','home')+input('Away team','away')+input('Home logo URL','homeLogo','url','',true)+input('Away logo URL','awayLogo','url','',true)+select('Format','format',[['T20','T20'],['ODI','ODI'],['T10','T10'],['Custom','Custom']])+input('Overs per innings','overs','number',20)+input('Local start time','starts','datetime-local'),'Schedule')}${matches.filter(m=>m.status!=='completed').map(m=>form(m.home+' vs '+m.away,'/ball',`<input type="hidden" name="match" value="${attr(m.id)}"><input type="hidden" name="expected" value="${m.balls.length}"><small>${esc(m.status)} · ${m.balls.length} balls</small>`+input('Runs','runs','number',0)+check('Wicket','wicket',false)+input('Commentary','commentary'),'Record ball')).join('')}</div><div class="panel">${table(['Home','Away','Start','Status','Balls','Winner'],matches.map(m=>[m.home,m.away,date(m.starts),m.status,m.balls.length,m.winner||'']))}</div>`
 }else if(tab==='games'&&owner){
  const templates=[...new Set(d.games.map(g=>g.template))].map(k=>[k,d.games.find(x=>x.id===k)?.name||k])
  const fields=g=>input('Game ID','id','text',g.id)+select('Template','template',templates,g.template)+input('Display name','name','text',g.name)+input('Homepage position','position','number',g.position)+check('Enabled','enabled',g.enabled)+input('Available from','starts','datetime-local',localDate(g.starts),true)+input('Available until','ends','datetime-local',localDate(g.ends),true)+input('Round duration (seconds)','duration','number',g.duration_seconds||'',true)+`<input name="art" type="hidden" value="${attr(g.art||'')}">`+image('Thumbnail')
  content=`<h1>Games</h1><div class="forms">${form('Create from template','/catalog',fields({position:d.games.length,enabled:true}),'Create')}${d.games.map(g=>form(g.name,'/catalog',fields(g))).join('')}</div>`
 }else if(tab==='lobby'&&owner){
  const banners=d.settings.banners||[]
  content=`<h1>Lobby settings</h1>${form('Announcements and carousel','/settings',check('Maintenance mode','maintenance',d.settings.maintenance)+input('Announcement','announcement','text',d.settings.announcement||'',true)+range(3).map(i=>{const b=banners[i]||{};return `<fieldset><legend>Banner ${i+1}</legend>${input('Title','title'+i,'text',b.title||'',true)}${input('Subtitle','subtitle'+i,'text',b.subtitle||'',true)}${select('Game','game'+i,d.games.map(g=>[g.id,g.name]),b.game)}<input name="art${i}" type="hidden" value="${attr(b.art||'')}"><label>Banner image<input type="file" name="banner${i}" accept="image/png,image/jpeg,image/webp"></label></fieldset>`}).join(''))}`
 }else if(tab==='results'&&owner){
  const completed=d.rounds.filter(r=>r.done)
  const options=completed.map(r=>[r.id,[date(r.at),r.username,r.game,r.won===null?'Returned':r.won?'Win':'Loss',r.reward+' PTS',r.id.slice(0,8)].join(' · ')])
  content='<h1>Correct a result</h1><p>Review recent completed rounds. Your reason, original result and point adjustment are recorded in Logs. Players see the correction in History.</p>'+
   (options.length?form('Completed rounds','/results',select('Round','round',options)+select('Corrected result','result',[['refund','Void and refund stake'],['win','Win'],['loss','Loss']])+input('Total reward in PTS for a win, including stake','reward','number','',true)+input('Reason for correction','reason'),'Review correction'):'<p>No completed rounds in recent activity.</p>')
 }else if(tab==='logs'&&owner){
  content=`<h1>Audit and history</h1><div class="panel"><h2>Activity</h2>${table(['Time','User','Action','Details'],d.logs.map(x=>[date(x.at),x.username,x.action,JSON.stringify(x.detail)]))}</div><div class="panel"><h2>Login history</h2>${table(['Time','User','Site'],d.loginHistory.map(x=>[date(x.at),x.username,x.surface]))}</div><div class="panel"><h2>Game rounds</h2>${table(['Time','Player','Game','Stake','Reward','Result','Round ID'],d.rounds.map(x=>[date(x.at),x.username,x.game,x.stake,x.reward,x.done?(x.corrected?'Corrected · ':'')+(x.won===null?'Returned':x.won?'Win':'Loss'):'Active',x.id]))}</div>`
 }else{
  const shortcuts=[['Accounts','Create a player',owner?'Grant PTS and manage access':'Set up a player account'],['Cricket','Match centre','Schedule fixtures and record scores']]
  if(owner)shortcuts.push(['Games','Game library','Manage availability and thumbnails'],['Results','Review results','Correct a completed round with a reason'])
  content=`<h1>Overview</h1><p class="muted">Signed in as ${esc(d.user.username)}</p>
  <div class="stats">${Object.entries(d.totals).map(([k,v])=>`<div class="panel"><strong>${esc(v)}</strong>${esc(k)}</div>`).join('')}</div>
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
}
const range=n=>Array.from({length:n},(_,i)=>i)
async function load(){
 const me=await api('/me')
 if(!me.id)return login()
 ;[dashboard,matches]=await Promise.all([api('/dashboard'),api('/matches')])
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
 const submit=f.querySelector('button');submit.disabled=true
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
  for(const key of ['amount','position','overs','runs','expected','duration'])if(key in b)b[key]=Number(b[key])
  for(const key of ['starts','ends'])if(b[key])b[key]=new Date(b[key]).toISOString()
  if(endpoint==='/points')b.request=f.dataset.request||=request()
  if(endpoint==='/account/status')b.suspended=b.status==='suspended'
  if(endpoint==='/ball')b.wicket=b.wicket==='on'
  if(endpoint==='/catalog'){b.enabled=b.enabled==='on';b.art=await upload(b.image)||b.art;delete b.image}
  if(endpoint==='/settings'){
   b.maintenance=b.maintenance==='on'
   b.banners=[]
   for(let i=0;i<3;i++)if(b['title'+i])b.banners.push({title:b['title'+i],subtitle:b['subtitle'+i],game:b['game'+i],art:await upload(b['banner'+i])||b['art'+i]||null})
   for(const key of Object.keys(b))if(!['maintenance','announcement','banners'].includes(key))delete b[key]
  }
  await api(endpoint,b)
  await load()
  if(endpoint==='/login')document.getElementById('toast').textContent=''
  else toast('Saved.')
 }catch(err){error.textContent=err.message;if(err.status===401&&endpoint!=='/login')login()}
 finally{submit.disabled=false}
}
logout.onclick=async()=>{await api('/logout',{});login()}
window.onhashchange=()=>{if(dashboard)paint()}
load().catch(e=>app.innerHTML=`<p class="error">${esc(e.message)}</p>`)
