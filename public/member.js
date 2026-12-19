// Guest play stays available while activation and recovery use the account service.
function accountAccess(mode='login'){
 const form=dialog.querySelector('form')
 const title=mode==='register'?'Activate account':mode==='recover'?'Reset password':'Player access'
 const helper=mode==='register'?'Use the single-use invitation from your admin.':mode==='recover'?'Use the private recovery code saved in your profile. Contact your admin if you don’t have one.':'Sign in to sync your history, favourites and points.'
 form.dataset.mode=mode
 form.reset()
 form.querySelector('h2').textContent=title
 form.querySelector('.signin-cover span').textContent=helper
 const field=form.elements.code
 field.disabled=field.parentElement.hidden=mode==='login'
 field.previousElementSibling.textContent=mode==='recover'?'Recovery code':'Invitation code'
 form.elements.password.type='password'
 form.elements.password.autocomplete=mode==='login'?'current-password':'new-password'
 form.querySelector('[data-caption]').textContent=mode==='login'?'Password':'New password · at least 10 characters'
 form.querySelector('#reveal').textContent='Show password'
 form.querySelector('.gold').textContent=mode==='login'?'Sign in':title
 form.querySelector('.form-error').textContent=''
 for(const el of form.querySelectorAll('[data-access]'))el.hidden=el.dataset.access===mode
 if(!dialog.open)dialog.showModal()
 form.elements.username.focus()
}
function securityPanel(){
 const detail=(icon,title,body)=>`<details><summary><i>${clubIcon(icon)}</i><span>${title}</span>${clubIcon('arrow')}</summary>${body}</details>`
 return `<section class="club-box access-panel"><h2>Security & activity</h2>
 <div class="session-tools"><span>${profile.sessions} active session${profile.sessions===1?'':'s'}</span>${profile.sessions>1?button('Sign out other devices','data-end-others'):''}</div>
 ${detail('lock','Change password',`<form data-password><label>Current password<input name="old" type="password" autocomplete="current-password" required></label><label>New password<input name="password" type="password" autocomplete="new-password" minlength="10" required></label><small>At least 10 characters. You will need to sign in again.</small><button type="submit" class="club-primary">Change password</button></form>`)}
 ${detail('clock','Recent sign-ins',profile.logins.map(x=>`<div class="scoreline">${esc(date(x.at))}</div>`).join(''))}
 ${detail('shield','Recovery code',`<form data-key><p>Generate a single-use code to reset a forgotten password. A new code replaces the previous one.</p><label>Current password<input type="password" autocomplete="current-password" required name="password"></label><button class="club-primary" type="submit">Generate recovery code</button><output role="status"></output></form>`)}</section>`
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-access],[data-end-others]')
 if(!btn)return
 if(btn.dataset.access)return accountAccess(btn.dataset.access)
 safely(async()=>{
  await api('/signout-others',{})
  await render()
  toast('Other devices signed out.')
 })
})
document.addEventListener('submit',async e=>{
 const f=e.target
 if(!f.matches('[data-key]'))return
 e.preventDefault()
 const btn=f.querySelector('button'),out=f.querySelector('output')
 if(btn.disabled)return
 btn.disabled=true
 try{
  const {code}=await api('/recovery-key',{password:f.elements.password.value})
  f.reset()
  out.textContent='Save this privately. It expires in 90 days and will only appear here once.'
  const key=document.createElement('input')
  key.setAttribute('aria-label','Private recovery code')
  key.readOnly=true;key.value=code;out.append(key);key.select()
  f.parentElement.ontoggle=()=>{if(!f.parentElement.open)out.replaceChildren()}
 }catch(err){out.textContent=err.message}
 finally{btn.disabled=false}
})

// A checksum lets the player verify an exported file against this session's record.
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-receipt]')
 if(!btn||btn.disabled)return
 const id=btn.dataset.receipt
 btn.disabled=true
 safely(async()=>{
  try{
   const {record,checksum}=await api('/receipt/'+encodeURIComponent(id))
   if(!btn.isConnected||!me||practice)return
   const result=JSON.parse(record)
   const moves=result.events.map(ev=>{
    const move=ev.expired?'Time expired':ev.flightEnded?'Flight ended':JSON.stringify(ev.move??'—')
    return `<li><span>${esc(String(move).slice(0,80))}</span><time>${ev.at?esc(date(ev.at)):''}</time></li>`
   }).join('')
   const net=result.reward-result.stake
   const file=URL.createObjectURL(new Blob([record],{type:'application/json'}))
   gameInfo.innerHTML=`<form method="dialog"><button aria-label="Close">×</button></form>
    <section class="proof-card"><h2>Round record</h2><b>${esc(lobby.games.find(x=>x.id===result.game)?.name||result.game)}</b>
    <p>${esc(date(result.at))} · ${result.events.length} event${result.events.length===1?'':'s'}</p>
    <div>${result.stake} PTS in · ${result.reward} PTS out · <strong>${net>0?'+':''}${net} net</strong></div>
    <ol>${moves}</ol><a class="pill" download="round-${esc(id)}.json" href="${file}">Save round JSON</a>
    <p>SHA-256</p><code>${esc(checksum)}</code><small>Checks the saved file for changes. It cannot prove randomness.</small></section>`
   if(installedApp){
    const link=gameInfo.querySelector('a[download]')
    const copy=document.createElement('button')
    copy.type='button';copy.textContent='Copy round JSON'
    copy.onclick=async()=>{
     try{await navigator.clipboard.writeText(record);copy.textContent='Copied'}
     catch{
      const field=document.createElement('textarea')
      field.readOnly=true;field.value=record;field.setAttribute('aria-label','Round JSON')
      copy.replaceWith(field);field.focus();field.select()
     }
    }
    link.replaceWith(copy)
   }
   gameInfo.addEventListener('close',()=>URL.revokeObjectURL(file),{once:true})
   gameInfo.showModal()
  }finally{btn.disabled=false}
 })
})
