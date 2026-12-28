const marks={
 Dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 Accounts:'M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M16 4a3.5 3.5 0 0 1 0 7 M18 14q4 1 4 6',
 Staff:'M12 2l9 4v6q-1 6-9 10-8-4-9-10V6z M8 12l3 3 5-6',
 Cricket:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M6 5l13 13 M4 8l12 12',
 Games:'M8 5h8q4 0 5 6l1 6q-1 4-4 2l-3-4H9l-3 4q-3 2-4-2l1-6q1-6 5-6z M6 10h4M8 8v4M15 11h.1M18 9h.1',
 Graphics:'M3 3h18v18H3z M3 17l6-6 4 4 3-3 5 5 M16 7h.1',
 Results:'M4 4v16h17 M9 15v-4 M14 15V5 M19 15V9',
 Simulation:'M4 6h10m4 0h2M4 12h2m4 0h10M4 18h9m4 0h3M14 4v4M9 10v4M15 16v4',
 Economy:'M4 18h16M4 14l5-6 4 4 7-8m-5 0h5v5',
 Ledger:'M4 7h17v13H4q-2 0-2-3V6q0-2 2-2h14v3M21 11h-6v5h6',
 Lobby:'M3 4h18v16H3z M3 9h18M9 9v11',
 Logs:'M4 10a8 8 0 1 1 1 7M4 4v6h6 M12 8v5l3 2',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',pause:'M8 5v14M16 5v14',resume:'M6 4l13 8-13 8z',
 close:'M6 6l12 12M18 6L6 18',more:'M5 12h.35 M12 12h.35 M19 12h.35',search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
 exit:'M10 4H4v16h6M10 12h12M17 7l5 5-5 5',menu:'M4 6h16M4 12h16M4 18h16'
}
function icon(name){
 return `<svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" stroke-width="${name==='more'?3:1.8}" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="${marks[name]}"/></svg>`
}
const navLabel={Staff:'Admins',Accounts:'Manage Users',Dashboard:'Overview',Results:'Game sessions',Logs:'Audit logs'}
function navigation(tabs,tab,user){
 document.querySelector('#identity').textContent=user.username+' · '+roleLabel(user.role)
 document.querySelector('#fold').hidden=false
 return `<nav class="admin-nav" aria-label="Admin">${tabs.map(x=>`<a class="pill" title="${navLabel[x]||x}" ${x.toLowerCase()===tab?'aria-current="page"':''} href="#${x.toLowerCase()}">${icon(x)}<span>${navLabel[x]||x}</span></a>`).join('')}</nav>`
}
const fmt=n=>Number(n).toLocaleString('en-US')
function wallet(d){
 return d.user.role==='operator'?`<section class="wallet">${icon('Ledger')}<span>Available balance</span><strong>${fmt(d.user.pts)} PTS</strong></section>`:''
}
function directory(d,staff){
 const owner=d.user.role==='admin'
 const users=d.players.filter(p=>staff?['operator','game_change'].includes(p.role):p.role==='player')
 const managers=d.players.filter(p=>['admin','operator'].includes(p.role))
 const counts=new Map()
 users.forEach(p=>counts.set(p.creator,1+(counts.get(p.creator)||0)))
 const options=[['all','All statuses'],['active','Active'],['paused','Suspended'],['zero','No points']]
 if(staff)options.push(['operator','Admins'],['game_change','Game managers'])
 return `<div class="directory-title"><div><h1>${staff?'Admins':'Manage Users'} <small>${users.length}</small></h1>
 <p>${staff?'Manage team access and starting points.':owner?'All players across your team.':'Only players you created are listed.'}</p></div>
 <button class="gold" type="button" data-create="${staff?'staff':'player'}">${icon('plus')}New ${staff?'admin':'player'}</button></div>
 ${wallet(d)}
 <section class="panel directory">
 <div class="filters"><label class="lookup">${icon('search')}<input type="search" aria-label="Search accounts" name="lookup" placeholder="Search name, ID or manager"></label>
 ${select('Status','scope',options)}
 ${owner&&!staff?select('Manager','managerFilter',[['','All managers'],...managers.map(p=>[p.username,p.username+' ('+(counts.get(p.username)||0)+')'])]):''}</div>
 <div class="people"><div class="columns"><span>${staff?'Admin':'Player'}</span><span>${staff?'Role':'Manager'}</span><span>Status</span><span>Balance</span><span>Actions</span></div>
 ${users.map(p=>{
  const btn=(action,name,symbol)=>`<button type="button" data-user-action="${action}" aria-label="${name} for ${esc(p.username)}" title="${name}">${icon(symbol)}${action==='more'?'':'<span>'+name+'</span>'}</button>`
  const game=p.role==='game_change'
  return `<article data-person="${esc(p.username)}" class="columns">
   <div class="person-name"><i>${esc(p.username.slice(0,2).toUpperCase())}</i><div><strong>${esc(p.username)}</strong><small>${game?'Game manager':fmt(p.received)+' PTS received'}</small></div></div>
   <span class="creator">${staff?roleLabel(p.role):esc(p.creator||'Owner')}</span>
   <div class="access-state"><span class="flag ${p.suspended?'off':''}">${p.suspended?'Suspended':'Active'}</span>${p.suspended_until?'<small>Until '+esc(date(p.suspended_until))+'</small>':''}</div>
   <b class="balance">${game?'—':fmt(p.pts)+' PTS'}</b>
   <div class="row-actions">
    ${!game&&!p.suspended?btn('add','Add','plus'):''}
    ${p.role==='player'&&p.pts?btn('remove','Remove','minus'):''}
    ${p.can_manage_status?(p.suspended?btn('resume','Reactivate','resume'):btn('suspend','Suspend','pause')):'<small>Owner hold</small>'}
    ${owner&&p.role==='operator'?chip('Players','team',p.username):''}
    ${btn('more','Account details','more')}
   </div>
  </article>`
 }).join('')}</div>
 <p id="empty-users" hidden>No matching accounts.</p>
 <div class="pagination"><small id="found"></small>${chip('Previous','page','-1')}${chip('Next','page','1')}</div></section>
 <details class="panel transfer-list"><summary>Point history</summary>
 <div class="history-tools">${input('Search activity','findTransfer','search','',true)}${chip('Export CSV','csv','1')}</div>
 ${table(['Time','From','Account','PTS change','Reason'],d.transfers.map(t=>[date(t.at),t.sender,t.recipient,t.amount,t.reason||'Grant']))}</details>
 <section id="person-report" class="panel" hidden></section><dialog id="manage" aria-labelledby="action-label"></dialog>`
}
function showAction(body){
 const modal=document.getElementById('manage')
 modal.innerHTML=`<button class="close" type="button" data-dismiss aria-label="Close">${icon('close')}</button>${body}`
 modal.querySelector('h2').id='action-label'
 if(!modal.open)modal.showModal()
}
function openAccount(staff){
 const owner=dashboard.user.role==='admin'
 const role=staff?select('Access','role',[['operator','Admin · Manage own players'],['game_change','Game manager · Games and cricket']]):hidden('role','player')
 const initial=owner&&!staff?1000:0
 showAction(form(staff?'Create admin':'Create player','/account',role+input('Username','username')+
 (staff?'':check('Let the player set their password with an invitation','invite',false))+
 '<label>Password<input autocomplete="new-password" required type="password" name="password" minlength="10" placeholder="At least 10 characters"></label>'+
 chip('Generate password','generate','1')+
 `<label>Starting points<input required name="initial" type="number" inputmode="numeric" min="0" max="${owner?1000000:Math.min(1000000,dashboard.user.pts)}" value="${initial}"><small>${owner?'Up to 1,000,000 free practice PTS.':'From your balance of '+fmt(dashboard.user.pts)+' PTS.'}</small></label>`,'Create account'))
}
function accountAction(action,p){
 const owner=dashboard.user.role==='admin'
 const label=esc(p.username),account=hidden('username',p.username)
 if(action==='more'){
  showAction(`<h2>${label}</h2><p>${roleLabel(p.role)} · ${fmt(p.pts)} PTS</p><p>Created by ${esc(p.creator||'Owner')}</p><code>${esc(p.id)}</code>
   ${owner?'<div class="chips">'+chip('View activity','person-id',p.id)+chip('Reset password','reset-id',p.id)+'</div>':''}`)
 }else if(action==='reset'){
  showAction(form('Reset password','/account/reset',account+'<p>'+label+' will be signed out on all devices.</p>'+input('New password','password','password'),'Reset password'))
 }else if(action==='suspend'||action==='resume'){
  const suspend=action==='suspend'
  const durations=[[1,'1 minute'],[5,'5 minutes'],[15,'15 minutes'],[30,'30 minutes'],[60,'1 hour'],[360,'6 hours'],[1440,'24 hours']]
  if(owner)durations.push([0,'Until manually reactivated'])
  showAction(form((suspend?'Suspend ':'Reactivate ')+p.username,'/account/status',account+hidden('status',suspend?'suspended':'active')+
    (suspend?select('Duration','minutes',durations,5)+'<p>Signs this account out immediately. Timed suspensions end automatically.</p>':'<p>This account can sign in again after you confirm.</p>'),suspend?'Suspend account':'Reactivate account'))
 }else{
  const add=action==='add'
  const limit=Math.min(1000000,add?(owner?1000000:dashboard.user.pts):p.pts)
  showAction(form(add?'Add points':'Remove points',add?'/allocate':'/reduce',hidden('recipient',p.id)+
   `<p class="recipient">${label} <b>${fmt(p.pts)} PTS</b></p>
   <label>Practice points<input name="amount" type="number" inputmode="numeric" min="1" max="${limit}" required></label>
   <div class="chips">${[100,500,1000,5000].filter(n=>n<=limit).map(n=>chip(fmt(n),'grant',n)).join('')}</div>
   ${add?'':'<label>Reason<input name="reason" maxlength="100" required></label>'}
   <output aria-live="polite"></output>
   <small>${add?(owner?'Issued as free practice points.':'Available to give · '+fmt(dashboard.user.pts)+' PTS'):'Removed points do not return to your balance.'}</small>`,add?'Add points':'Remove points'))
  if(!limit){
   const modal=app.querySelector('#manage')
   modal.querySelector('.gold').disabled=true
   modal.querySelector('output').textContent='Ask the owner for more practice points.'
  }
 }
}
