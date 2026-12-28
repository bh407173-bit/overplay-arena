function shownTerms(data){
 return data.round&&!data.round.done&&data.activeEconomy||data.economy
}
function rateBadge(data){
 const t=shownTerms(data),free=data.game.template==='scripted'
 const label=free?'Free':t.cap.toLocaleString('en-US')+' max'
 return `<button type="button" data-info="rules" class="rate-badge" aria-label="Rules, odds and returns"><span>Rules</span><small>${label}</small></button>`
}
function rateSheet(t,id){
 const pct=n=>Number(n.toFixed(4))+'%'
 const terms=t.mode==='target'?`Target edge ${pct(t.bps/100)} · Target RTP ${pct(100-t.bps/100)}`:`Profit deduction ${pct(t.bps/100)}`
 const rows=t.lines.map(line=>`<details><summary><span>${esc(line.name)}</span><b>${pct(line.win*100)}</b><b>${pct(line.rtp)}</b></summary>
 <div class="rate-bar">${line.weights.map(([pts,p])=>`<i style="flex:${p}" class="${pts===100?'even':pts>100?'gain':'miss'}"></i>`).join('')}</div>
 ${line.weights.map(([pts,p])=>`<div class="rate-pair"><span>${pts} PTS returned</span><b>${pct(100*p)}</b></div>`).join('')}<div class="rate-pair"><span>Effective edge</span><b>${pct(100-line.rtp)}</b></div></details>`).join('')
 return `<section class="rate-sheet"><div class="rate-head"><h2>Odds & returns</h2><span>v${t.rev}</span></div>
 ${id==='scripted'?'':`<strong>Max ${t.cap.toLocaleString('en-US')} PTS per entry</strong><div>${terms}</div>`}
 <p>${esc(t.odds)}</p>
 ${id==='aviator-spribe'&&t.mode==='target'?'<p>The graph shows flight progress. Collect pays entry × target RTP divided by the probability of still flying at server receipt, rounded down and capped. Early collection can return less than entry. The button shows an estimate.</p>':''}
 ${rows?`<div class="rate-cols"><span>100 PTS in</span><span>Hit</span><span>RTP</span></div>${rows}<p>Tap a row for all returns. Hit is the chance of a winning draw before limits. RTP is the expected percentage returned after limits at this entry. Timing examples assume exact server receipt.</p>`:''}
 ${id==='scripted'?'':`<p>${t.mode==='target'?'Base awards are scaled to the target for each choice. Ties that refund the entry stay unchanged.':'The deduction applies only to profit above entry. It is not a fixed house edge.'} Game multipliers show base values. Returns include entry, round down to whole PTS and stop at the limit. Terms lock when you start.</p>`}
 </section>`
}
function reviewRates(target,stake){
 const sheet=document.createElement('dialog')
 sheet.id='rate-review'
 sheet.innerHTML=`<div class="rate-scroll">${rateSheet(target.economy,target.game.template)}</div><form method="dialog"><button value="cancel">Cancel</button><button value="yes">Start · ${stake} PTS</button></form>`
 document.body.append(sheet)
 const cancel=()=>sheet.close()
 window.addEventListener('hashchange',cancel)
 return new Promise(resolve=>{
  sheet.onclose=()=>{
   window.removeEventListener('hashchange',cancel)
   sheet.remove()
   resolve(sheet.returnValue==='yes')
  }
  sheet.showModal()
 })
}
