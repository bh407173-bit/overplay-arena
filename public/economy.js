async function loadEconomy(selected='aviator-spribe',filter=''){
 const root=document.querySelector('#economy-desk')
 if(!root)return
 const pct=n=>n==null?'—':Number(n.toFixed(3))+'%'
 const at=x=>new Date(x).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
 const tag=x=>x.mode==='target'?`Target edge ${pct(x.bps/100)}`:`Profit deduction ${pct(x.bps/100)}`
 const search=()=>root.querySelector('#econ-search')?.value||''
 const reload=()=>loadEconomy(selected,search())
 let data
 try{data=await api('/economy')}catch(err){
  root.innerHTML=`<p role="alert">${esc(err.message)}</p><button>Retry</button>`
  root.querySelector('button').onclick=reload
  return
 }
 if(!root.isConnected)return
 const {games,totals:t,balances,guest,audit}=data
 const tile=(name,value,sub)=>`<div><span>${name}</span><strong>${value}</strong><small>${sub}</small></div>`
 root.innerHTML=`
 <div class="ec-title"><div><h1>Game economy</h1><p>Virtual points · Snapshot ${at(data.at)}</p></div><button data-ec-refresh>${icon('Logs')} Refresh</button></div>
 <div class="ec-grid">
 ${tile('Account PTS',(BigInt(balances.players)+BigInt(balances.staff)).toLocaleString('en-US'),'Players '+fmt(balances.players)+' · Staff '+fmt(balances.staff))}
 ${tile('Settled entries',fmt(t.settled),fmt(t.pending)+' PTS in open rounds')}
 ${tile('Observed RTP',pct(t.rtp),fmt(t.returned)+' PTS returned')}
 ${tile('Observed edge',pct(t.edge),fmt(t.spent)+' PTS played')}</div>
 <div class="ec-split"><section class="ec-card">
 <div class="ec-title"><h2>Game library</h2><b class="ec-version">${games.length} listings</b></div>
 <input type="search" id="econ-search" aria-label="Search games" placeholder="Search game or category" value="${esc(filter)}">
 <div class="ec-listing ec-head"><span>Game</span><span>Settled</span><span>RTP</span><span>Edge</span></div>
 <div class="ec-list"></div>
 <p>Account rounds only. RTP is returned PTS divided by settled entries in PTS. Edge is 100% minus RTP and may be negative.</p>
 </section><section class="ec-card" id="ec-editor"></section></div>
 <section class="ec-card"><div class="ec-title"><h2>Policy history</h2><span>Latest 60 changes</span></div>
 ${audit.map(({at:stamp,detail:d,username})=>`<article class="ec-log"><div><b>${esc(games.find(g=>g.id===d.game)?.name||d.game)} · v${d.after.rev}</b><p>${at(stamp)} · ${esc(username)}</p></div><div>${tag(d.before)} → ${tag(d.after)}<p>Cap ${fmt(d.before.cap)} → ${fmt(d.after.cap)} PTS</p></div><span>${esc(d.note)}</span></article>`).join('')||'<p>No rate changes recorded.</p>'}
 </section>
 <p>Anonymous practice is tracked separately · ${fmt(guest.sessions)} sessions · ${fmt(guest.starts)} entries · ${fmt(guest.settled)} settled since journal launch</p>`
 root.querySelector('[data-ec-refresh]').onclick=reload
 const list=root.querySelector('.ec-list'),editor=root.querySelector('#ec-editor')
 function library(){
  const term=search().trim().toLowerCase()
  list.innerHTML=games.filter(g=>(g.name+' '+g.category+' '+g.id+' '+g.template).toLowerCase().includes(term)).map(g=>
   `<button class="ec-listing" data-ec-game="${esc(g.id)}" aria-pressed="${g.id===selected}">
    <span><b>${esc(g.name)}</b><small>${!g.enabled?'Disabled · ':''}${g.template==='scripted'?'Free':tag(g)}</small></span><span>${fmt(g.stats.settled)}</span><span>${pct(g.stats.rtp)}</span><span>${pct(g.stats.edge)}</span></button>`).join('')||'<p>No games match this search.</p>'
 }
 function choose(g){
  selected=g.id
  const s=g.stats
  editor.innerHTML=`
   <div class="ec-title"><div><p>${esc(g.category||g.template)}</p><h2>${esc(g.name)}</h2></div><b class="ec-version">Active v${g.rev}</b></div>
   <div class="ec-kpis">${tile('Wins',fmt(s.wins),fmt(s.losses)+' losses')}${tile('Played',fmt(s.spent),'settled PTS')}${tile('Returned',fmt(s.returned),'settled PTS')}${tile('RTP v'+g.rev,pct(g.current.rtp),fmt(g.current.settled)+' settled')}</div>
   ${g.template==='scripted'?'':`<form class="ec-config">
    <label>Pricing<select name="mode"><option value="margin">Deduct from profit</option>${g.targetable?'<option value="target">Target house edge</option>':''}</select></label>
    <label>Rate (%)<input type="number" name="rate" value="${g.bps/100}" step=".01" min="0" max="20" required></label>
    <label>Max return (PTS)<input type="number" name="cap" value="${g.cap}" min="100" max="1000000" required></label>
    <div class="ec-explain"></div>
    <label class="ec-why">Reason for change<input name="note" required maxlength="160" placeholder="Add a note for the audit log"></label>
    <div class="ec-title"><p>New entries only · Existing terms stay locked</p><button class="gold">Publish terms</button></div>
    <p class="form-error" role="alert"></p>
   </form>`}
   <h3>How outcomes work</h3><p>${esc(g.odds)}</p><div class="ec-preview"></div>`
  const form=editor.querySelector('form')
  if(!form)return
  form.elements.mode.value=g.mode
  const terms=()=>({game:g.id,rev:g.rev,mode:form.elements.mode.value,bps:Math.round(100*Number(form.elements.rate.value)),cap:Number(form.elements.cap.value),note:form.elements.note.value})
  function previewPolicy(){
   const t=terms(),view=editor.querySelector('.ec-preview')
   if(!form.elements.rate.validity.valid||!form.elements.cap.validity.valid){
    view.replaceChildren()
    form.querySelector('.ec-explain').textContent='Rate must be 0–20%. Limit must be 100–1,000,000 PTS.'
    return
   }
   form.querySelector('.ec-explain').textContent=t.mode==='target'?`Target RTP ${pct(100-t.bps/100)} before rounding and cap. The preview includes both. Draw probabilities stay fixed.${g.template==='aviator-spribe'?' The return is target RTP divided by survival probability at receipt. Early collection can pay less than entry.':''}`:`Keep the entry and ${pct(100-t.bps/100)} of profit on a win. A deduction does not guarantee a house edge. ${g.targetable?'Select Target house edge for a fixed model.':'Results depend on play or events.'}`
   const entries=g.models.map(m=>{
    const weights=m.weights.map(([base,w])=>[arenaReturn(t,100,base,m),w/m.total])
    const rtp=weights.reduce((a,[paid,p])=>a+paid*p,0)
    return `<details><summary><span>${esc(m.name)}</span><span>${pct(100*m.win/m.total)}</span><span>${pct(rtp)}</span><span>${pct(100-rtp)}</span></summary><p>${weights.filter(([,p])=>p>0).map(([n,p])=>`${fmt(n)} PTS at ${pct(p*100)}`).join(' · ')}</p></details>`
   }).join('')
   view.innerHTML=entries?`<h3>Return preview · 100 PTS</h3><div class="ec-head"><span>Choice</span><span>Hit</span><span>RTP</span><span>Edge</span></div>${entries}`:`<p>Example · A 200 PTS base return on a 100 PTS entry pays ${arenaReturn(t,100,200)} PTS. No fixed RTP.</p>`
  }
  previewPolicy()
  form.oninput=previewPolicy
  form.onsubmit=async event=>{
   event.preventDefault()
   const btn=form.querySelector('button')
   if(btn.disabled)return
   btn.disabled=true
   try{
    await api('/economy',terms())
    toast('Terms published for new entries')
    if(root.isConnected)await reload()
   }catch(err){btn.disabled=false;form.querySelector('.form-error').textContent=err.message}
  }
 }
 root.querySelector('#econ-search').oninput=library
 list.onclick=e=>{
  const row=e.target.closest('[data-ec-game]')
  if(!row)return
  choose(games.find(g=>g.id===row.dataset.ecGame))
  list.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===row)))
  if(innerWidth<=900)editor.scrollIntoView({block:'start'})
 }
 choose(games.find(g=>g.id===selected)||games[0])
 library()
 const active=list.querySelector('[aria-pressed=true]')
 if(active)list.scrollTop=active.previousElementSibling?.offsetTop||0
}
