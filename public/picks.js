// Cricket practice. The server accepts the terms and settles the pick.
const slip=document.getElementById('pick-slip')
const pickMark='<svg viewBox="0 0 36 36" class="pick-mark" aria-hidden="true"><path fill="#42e994" d="M18 1 33 9.5v17L18 35 3 26.5v-17Z"/><path fill="#074d36" d="M14 10v16l13-8Z"/><path stroke="#fff" stroke-linecap="round" stroke-width="2" fill="none" d="M8 15v-2.5l9-5"/></svg>'
const pickPoints=n=>Number(n).toLocaleString('en-US')+' PTS'
const pickRate=q=>((q.mine?.rate10??q.rate10)/10).toFixed(2)+'×'
const tick=()=>uiIcon('M4 12l5 5L20 6')
let draft=null
function pickThreshold(q,side){
 if(q.kind==='exact')return (side==='yes'?'= ':'≠ ')+q.target
 return q.target?(side==='yes'?'≥ '+q.target:'≤ '+(q.target-1)):''
}
function pickNavigation(m){
 const count=m.challenges.filter(q=>q.mine&&!q.result).length
 const mine=feedTab==='My picks',comments=feedTab==='Commentary'
 return `<nav class="market-switch" aria-label="Match views">
  <button data-feed="All" aria-pressed="${!mine&&!comments}">${pickMark}Market</button>
  <button data-feed="My picks" aria-pressed="${mine}">My picks <b aria-label="${count} pending">(${count})</b></button>
  <button data-feed="Commentary" aria-pressed="${comments}">Commentary</button></nav>`
}
function pickLine(m,q){
 const rate=pickRate(q)
 const label=q.result?'Result · '+sideName(m,q.result):q.status==='locked'?'Closed':q.status==='suspended'?'On hold':q.cutoff?'Closes '+new Date(q.cutoff).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):'Choose a team'
 const locked=q.status==='locked'||q.status==='suspended'
 const header=q.mine?pickPoints(q.mine.stake)+' entry':'100 PTS entry'
 return `<div data-market="${q.kind}" class="team-lines">
  <div class="line-caption"><strong>${esc(label)}</strong><span>Rate</span><span>Return</span></div>
  ${['home','away'].map(side=>{
   const selected=q.mine?.side===side
   const reward=arenaReturn(q.economy,q.mine?.stake??100,Math.floor((q.mine?.stake??100)*(q.mine?.rate10??q.rate10)/10))
   const note=selected?'<small class="my-pick">Your pick · '+pickPoints(q.mine.stake)+'</small>':''
   return `<div class="team-line"><strong>${crest(m,side)}<span>${esc(m[side])}${note}</span></strong>
    <div class="answers ${q.status}"><button type="button" class="team-pick ${q.result===side?'correct':''}" data-predict="${q.id}" data-side="${side}" aria-pressed="${selected}" aria-label="Pick ${esc(m[side])} at ${rate}, ${header}" ${q.status==='open'?'':'disabled'}>
     ${locked?'<span class="hold">'+uiIcon('M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3')+(q.status==='locked'?'Locked':'Suspended')+'</span>':`<span>${q.result===side?'Won':selected?'Picked':rate}</span><span>${q.result?(selected?pickPoints(q.mine.reward):q.result==='refund'?'Refund':'—'):pickPoints(reward)}</span>`}
    </button></div></div>`
  }).join('')}${q.note?'<small>'+esc(q.note)+'</small>':''}</div>`
}
function pickRecord(m,q){
 const p=q.mine
 const status=!q.result?'Pending':q.result==='refund'?'Refunded':q.result===p.side?'Won':'Lost'
 return `<div class="pick-record"><div><strong>${esc(q.title)}</strong><small>${esc(sideName(m,p.side))} · ${pickPoints(p.stake)} at ${pickRate(q)}</small></div><span class="${status}">${status}<small>${q.result?pickPoints(p.reward):pickPoints(arenaReturn(q.economy,p.stake,Math.floor(p.stake*p.rate10/10)))+' if correct'}</small></span></div>`
}
function dismissPick(focus=false){
 const active=main.querySelector('[data-editing]')
 active?.removeAttribute('data-editing')
 active?.removeAttribute('aria-expanded')
 if(slip.open)slip.close()
 if(slip.parentElement!==document.body)document.body.append(slip)
 slip.onsubmit=slip.onclick=null
 slip.removeAttribute('aria-busy')
 slip.replaceChildren()
 draft=null
 if(focus)active?.focus({preventScroll:true})
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&draft&&!draft.sending)dismissPick(true)
})
function pickSnapshot(){
 if(!draft)return
 const rect=slip.getBoundingClientRect()
 return {visible:rect.bottom>0&&rect.top<innerHeight,focus:slip.contains(document.activeElement)?document.activeElement:null,top:slip.getBoundingClientRect().top}
}
// Keep the actual form, including typed PTS, through score and commentary updates.
function attachPick(previous){
 if(!draft)return
 const {entry:b}=draft
 const button=main.querySelector(`[data-predict="${b.challenge}"][data-side="${b.side}"]`)
 const row=button?.closest('.team-line,.market-row')
 if(!row||button.disabled){dismissPick();return}
 button.setAttribute('data-editing','')
 button.setAttribute('aria-expanded','true')
 row.after(slip)
 slip.open=true
 draft.update()
 if(previous){
  const offset=slip.getBoundingClientRect().top-previous.top
  if(previous.visible&&Math.abs(offset)>1)window.scrollBy({top:offset,behavior:'instant'})
  previous.focus?.focus({preventScroll:true})
 }else{
  slip.focus({preventScroll:true})
  const rect=slip.getBoundingClientRect()
  const limit=innerHeight-(document.querySelector('.bottom')?.offsetHeight||0)-14
  const top=document.querySelector('header').offsetHeight+10
  const delta=rect.height>limit-top?rect.top-top:rect.bottom>limit?rect.bottom-limit:Math.min(0,rect.top-top)
  if(delta)window.scrollBy({top:delta,behavior:motion?'smooth':'instant'})
 }
}
function checkPick(match){
 if(!draft)return
 const b=draft.entry,q=match?.challenges.find(x=>x.id===b.challenge)
 if(q?.status!=='open'||match.gate!==b.gate||q.gate!==b.marketGate||q.economy?.rev!==b.policyRev||q.mine?.version!==b.version||q.mine?.side!==draft.original){
  const sending=draft.sending
  dismissPick()
  if(!sending)toast('This selection changed. Check the latest options.')
 }
}
function choose(id,side){
 const m=fixtures.find(x=>'match/'+x.id===route()),q=m?.challenges.find(x=>x.id===id)
 if(!q||q.status!=='open')return toast('This pick has closed.')
 if(draft?.sending)return
 const same=draft?.entry.challenge===id
 if(same&&draft.entry.side===side)return dismissPick(true)
 if(q.mine?.side===side){dismissPick();return toast('This is your current pick.')}
 const stake=q.mine?.stake??(same?draft.entry.stake:100)
 dismissPick()
 const b={policyRev:q.economy?.rev,match:m.id,challenge:id,side,stake,rate10:q.mine?.rate10??q.rate10,gate:m.gate,marketGate:q.gate,request:crypto.randomUUID(),version:q.mine?.version}
 const guest=!me||practice,canEdit=!q.mine&&(!guest||me?.pts>100)
 const sideLabel=sideName(m,side)
 const threshold=!q.teams?' '+pickThreshold(q,side):''
 const input=canEdit?`<div class="entry-label"><label for="stake-pts">Entry in PTS</label><span>Min 100 · Max <b data-cap></b></span></div>
 <div class="entry-line"><div class="stepper">
 <button type="button" data-adjust="-100" aria-label="Remove 100 points">${uiIcon('M5 12h14')}</button>
 <input id="stake-pts" type="number" min="100" max="10000" inputmode="numeric" step="1" required value="${b.stake}">
 <button type="button" data-adjust="100" aria-label="Add 100 points">${uiIcon('M5 12h14M12 5v14')}</button>
 </div><button type="button" data-limit="min">Min</button><button type="button" data-limit="max">Max</button><button type="button" data-limit="clear">Clear</button></div>
 <div class="quick">${[100,200,500,1000,1500,2000,5000,10000].map(n=>button(n.toLocaleString('en-US'),'data-qty="'+n+'"')).join('')}</div>`:
 `<div class="fixed-entry"><span>${q.mine?'Change from '+esc(sideName(m,q.mine.side))+' · No extra cost':'Guest entry · Resets on refresh'}</span><strong>${pickPoints(b.stake)}</strong></div>`
 slip.setAttribute('aria-labelledby','pick-title')
 slip.dataset.tone=side==='no'?'rose':'blue'
 slip.dataset.market=id
 slip.innerHTML=`<form novalidate>
  <div class="ticket-head">${pickMark}<strong>Practice pick</strong><span>Available <b data-wallet></b></span>
  <button type="button" class="close" aria-label="Close selection">${uiIcon('M6 6l12 12M6 18 18 6')}</button></div>
  <div class="pick-body"><div class="pick-match">${esc(m.home)} v ${esc(m.away)}</div>
  <h3 id="pick-title">${esc(q.title)}</h3>
  <div class="pick-side">${q.teams?crest(m,side):tick()}<strong>${esc(sideLabel+threshold)}</strong><b>${pickRate(q)}</b></div>
  ${input}
  <div class="pick-estimate"><div class="estimate-labels"><span>Total return</span><span>Net gain</span></div>
  <div id="return" role="status"></div></div>
  <p class="pick-note">Base rate · ${(q.economy?.bps||0)/100}% off profit · Max ${pickPoints(q.economy?.cap||1000000)}. Return includes entry. A miss pays 0. Match outcomes have no fixed probability.</p>
  <p class="form-error" role="alert"></p>
  <div class="pick-actions"><button id="cancelPick" type="button">Cancel</button><button class="gold" type="submit">${tick()}<span></span></button></div>
  </div></form>`
 const field=slip.querySelector('input'),submit=slip.querySelector('[type=submit]'),error=slip.querySelector('.form-error')
 const cap=()=>Math.min(10000,q.economy?.cap??10000,me?.pts??100)
 const ticket={entry:b,original:q.mine?.side,sending:false,update}
 draft=ticket
 function update(){
  if(draft!==ticket||ticket.sending)return
  const max=cap(),balance=me?.pts??100
  slip.querySelector('[data-wallet]').textContent=pickPoints(balance)
  if(field){
   b.stake=Number(field.value)
   field.max=String(max)
   slip.querySelector('[data-cap]').textContent=max.toLocaleString('en-US')
   for(const chip of slip.querySelectorAll('[data-qty]')){
    chip.disabled=+chip.dataset.qty>max
    chip.setAttribute('aria-pressed',String(+chip.dataset.qty===b.stake))
   }
   slip.querySelector('[data-adjust="-100"]').disabled=b.stake<=100
   slip.querySelector('[data-adjust="100"]').disabled=max<100||b.stake>=max
   for(const btn of slip.querySelectorAll('[data-limit]'))btn.disabled=max<100
  }
  const valid=q.mine||Number.isSafeInteger(b.stake)&&b.stake>=100&&b.stake<=max
  const total=valid?arenaReturn(q.economy,b.stake,Math.floor(b.stake*b.rate10/10)):0
  slip.querySelector('#return').innerHTML='<strong>'+(valid?pickPoints(total):'—')+'</strong> · <b>'+(valid?'+'+pickPoints(total-b.stake):'—')+'</b>'
  submit.disabled=!valid
  submit.querySelector('span').textContent=q.mine?'Change pick':valid?'Confirm · '+b.stake+' PTS':'Confirm pick'
  field?.setAttribute('aria-invalid',String(!valid))
  error.textContent=valid?'':max<100?(guest?'Refresh to restart guest practice.':'At least 100 PTS are required.'):b.stake>balance?'Entry exceeds your balance.':'Enter 100 to '+max.toLocaleString('en-US')+' whole PTS.'
 }
 slip.onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn||ticket.sending)return
  const {qty,adjust,limit}=btn.dataset
  if(btn.matches('.close,#cancelPick'))return dismissPick(true)
  if(!field||btn.type==='submit')return
  if(qty)field.value=qty
  if(adjust)field.value=Math.min(cap(),Math.max(100,b.stake+Number(adjust)))
  if(limit)field.value=limit==='max'?cap():limit==='min'?100:''
  update()
 }
 if(field)field.oninput=update
 slip.onsubmit=async e=>{
  e.preventDefault()
  if(draft!==ticket||ticket.sending||submit.disabled)return
  ticket.sending=true
  slip.setAttribute('aria-busy','true')
  for(const el of slip.querySelectorAll('button,input'))el.disabled=true
  submit.querySelector('span').textContent='Confirming…'
  try{
   await beginPractice()
   if(ticket!==draft)return
   const result=await api('/predict',b)
   if(ticket===draft)dismissPick()
   toast('Pick confirmed · '+sideName(m,result.side)+' · '+pickPoints(result.stake))
   await identity().catch(()=>toast('Pick confirmed. Reconnect to refresh your balance.'))
   if(route()==='match/'+m.id)await routeRender()
  }catch(err){
   if(draft!==ticket)return
   ticket.sending=false
   for(const el of slip.querySelectorAll('button,input'))el.disabled=false
   update()
   error.textContent=err.message==='Failed to fetch'?'Connection interrupted. Retry to check this pick.':err.message
  }finally{if(draft===ticket||!draft)slip.removeAttribute('aria-busy')}
 }
 attachPick()
}
