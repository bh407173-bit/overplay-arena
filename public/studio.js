// Cosmetic animation uses elapsed monotonic time. The server decides every settlement.
let mixLevel=75,masterGain
try{const v=sessionStorage.getItem('sound-level');if(v!==null&&+v>=0&&+v<=100)mixLevel=+v}catch{}
function setMix(value){
 mixLevel=Math.max(0,Math.min(100,value))
 if(masterGain)masterGain.gain.setTargetAtTime(mixLevel/100,audioCtx.currentTime,.012)
 try{sessionStorage.setItem('sound-level',String(mixLevel))}catch{}
}
function audioBus(ctx){
 if(!masterGain){
  masterGain=ctx.createGain()
  masterGain.gain.value=mixLevel/100
  masterGain.connect(ctx.destination)
 }
 return masterGain
}
let sound=false,motion=!matchMedia('(prefers-reduced-motion: reduce)').matches,audioCtx
function ping(hz=660){
 if(!sound||!window.AudioContext)return
 audioCtx??=new AudioContext()
 if(audioCtx.state==='suspended')audioCtx.resume()
 const o=audioCtx.createOscillator(),g=audioCtx.createGain()
 o.type='sine';o.frequency.value=hz;o.frequency.exponentialRampToValueAtTime(hz*1.45,audioCtx.currentTime+.11);g.gain.setValueAtTime(.05,audioCtx.currentTime)
 g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+.16)
 o.connect(g).connect(audioBus(audioCtx));o.start();o.stop(audioCtx.currentTime+.17)
}
function toolSymbol(key,on){
 const paths={
  audio:'M3 9h4l5-4v14l-5-4H3z'+(on?'M16 8q4 4 0 8m3-11q7 7 0 14':'M16 10l5 5m0-5-5 5'),
  motion:'M3 8h6M1 12h6M3 16h6'+(on?'M12 5l10 7-10 7z':'M13 6v12M19 6v12'),
  wide:on?'M3 9h6V3M15 3v6h6M21 15h-6v6M9 21v-6H3':'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6'
 }
 return uiIcon(paths[key])
}
function gameTool(key,on){
 const name=key==='wide'?(on?'Exit full screen':'Full screen'):key==='audio'?'Sound':'Motion'
 const hint=key==='wide'?name:name+(on?' on':' off')
 return `<button type="button" title="${hint}" aria-label="${name}" data-${key} aria-pressed="${on}">${toolSymbol(key,on)}</button>`
}
function changeTool(button,key,on){
 const next=document.createElement('template')
 next.innerHTML=gameTool(key,on)
 const fresh=next.content.firstElementChild
 for(const name of ['title','aria-label','aria-pressed'])button.setAttribute(name,fresh.getAttribute(name))
 button.replaceChildren(...fresh.childNodes)
}
function preferences(cards=true){
 return `<div class="prefs">${renderSettings()}${gameTool('audio',sound)}${gameTool('motion',motion)}${cards?gameTool('wide',document.body.classList.contains('immersive')):''}</div>`
}
function airGame(g,r,history,last){
 const live=r&&!r.done,shown=r||last,s=shown?.state
 const record=(r?.done?[r,...history.filter(x=>x.id!==r.id)]:history).filter(x=>x.state.engine).map(x=>`<span class="${x.state.collected?'ok':''}">${(x.state.cents/100).toFixed(2)}×</span>`).join('')
 const pos=r?.state.positions, stake=live?pos?.[0].stake||r.stake:100
 const own=profile?.history.filter(x=>x.game===g.id).slice(0,8)||[]
 return `${gameHeader(g)}
 <div class="game-layout flight-deck"><div data-venue="Flight" class="game-area ${r?'':'demo'}">
 <div class="ribbon">${record||'Flight history starts after the first round'}</div>
 <div class="flight-panel" data-flight aria-live="off">${nightRunway()}<div class="fly-status">${r?r.done?'Round complete':'Your round':'Animated demo'}</div>
 <svg viewBox="0 0 360 230" preserveAspectRatio="none" class="trajectory" aria-hidden="true"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#fa2445" stop-opacity=".56"/><stop offset="1" stop-color="#fa2445" stop-opacity="0"/></linearGradient></defs><path class="shade" fill="url(#fill)"/><path class="trail" stroke="#ff3755" stroke-width="3.5" fill="none"/></svg>
 ${redJet()}
 <strong id="mult">1.00×</strong><small id="phase">Preview</small>
 </div>
 <div class="air-tools"><small>Flight controls</small>${preferences()}</div>
 <div class="air-entries">
 ${['A','B'].map((id,i)=>`<div><label>${i?'<input type="checkbox" id="dual-flight" '+(live?'disabled ':'')+(pos?'checked':'')+'> ':''}${id} · Practice PTS
 <input type="number" aria-label="Position ${id} PTS" inputmode="numeric" id="${i?'stake-b':'stake'}" min="100" max="10000" value="${i?pos?.[1].stake||100:stake}" ${live||!me||i&&!pos?'disabled':''}></label>
 <button class="cashout" data-slot="${i}" data-move="&quot;Collect${i?'B':''}&quot;" disabled><b>Collect ${id}</b><small>After takeoff</small></button></div>`).join('')}</div>
 <div class="pilot-controls"><button class="takeoff" id="play" ${live?'disabled':''}><b><svg width="15" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M2 0L16 8L2 16Z"/></svg> Start</b><small>${live?'Flight active':'Start selected positions'}</small></button>
 <div class="flight-cost"><small>${live?'Committed':'Total entry'}</small><b id="cost">${live?r.stake:pos?200:100} PTS</b><small>${live?'Collect separately':'Minimum 100 per position'}</small></div></div>
 ${r?.done?'<div class="flight-result"><strong>'+esc(outcome(r))+'</strong><small>'+((r.reward-r.stake)>0?'+':'')+(r.reward-r.stake)+' net PTS</small></div>':''}
 ${!me?'<small class="practice-note">Guest practice · 100 PTS · Resets on refresh</small>':''}
 </div><aside>
 <section class="panel"><h2>Your flights</h2>${own.map(x=>`<div class="scoreline"><span>${x.stake} PTS</span><b>${x.done?outcome(x):'In flight'}</b></div>`).join('')||'<p>Start a flight to see your history here.</p>'}</section>
 <section class="panel rules"><h2>Rules</h2><p>${esc(g.help)}</p><details><summary>Fairness & timing</summary><p>One independent draw per flight. After the 3-second countdown, the multiplier grows as exp(seconds / 6), rounded down to 2 decimals. Collect before the server deadline. Network delay counts.</p><p>${s?.draw===1?'Duration in ms = 1800 + floor(16000 × first 8 hexadecimal seed digits / 2³²).':'Read the first two 8-digit hex words A and B. Redraw if A ≥ 4294967000 or B ≥ 4294960000. When A mod 1000 is zero, duration is 24000 + B mod 1000 ms. Otherwise it is 1800 + B mod 16000 ms.'} Verify the seed as UTF-8 with SHA-256.</p>
 ${s?.commit?'<p>Commitment</p><code>'+esc(s.commit)+'</code>':''}${s?.seed?'<p>Seed · '+s.lifetime+' ms</p><code>'+esc(s.seed)+'</code>':''}</details></section></aside></div>`
}
let syncBusy=false
async function syncAir(r){
 if(syncBusy||pending||!r||r.done)return
 syncBusy=true
 try{
  const v=await api('/round/'+r.id,{version:r.version,move:'Sync'})
  if(current?.round!==r||route()!=='game/'+r.game||pending)return
  if(v.done||v.version>r.version){
   current.round=v
   ping(270)
   await identity()
   if(me)profile=await api('/profile')
   if(current?.round===v&&route()==='game/'+r.game){
    if(v.done)current.recent=[v,...current.recent.filter(x=>x.id!==v.id)].slice(0,8)
    main.innerHTML=gamePage()
   }
  }else Object.assign(r.state,v.state,{base:performance.now()})
 }catch(e){if(e.status===401)routeRender()}
 finally{syncBusy=false}
}
function animateAir(el){
 const r=current.round,origin=performance.now(),s=r?.state
 if(s)s.base??=origin
 const line=el.querySelector('.trail'),fill=el.querySelector('.shade'),jet=el.querySelector('.airliner')
 const text=el.querySelector('#mult'),status=el.querySelector('#phase'),buttons=main.querySelectorAll('.cashout'),seconds=el.querySelector('.seconds')
 let last=0,lastSync=origin,stage=''
 function frame(t){
  if(!el.isConnected)return
  if(t-last<(motion?(document.documentElement.dataset.detail==='0'?30:15):175)){requestAnimationFrame(frame);return}
  last=t
  const demo=!r,ms=demo?(motion?(t-origin+5800)%12500:5300):r.done?s.ended-s.launch:s.serverTime-s.launch+t-s.base
  const stale=!demo&&!r.done&&t-s.base>2300
  const mode=demo?'Practice preview':r.done?s.collected?'Collected · settled':'Flight ended · settled':stale?'Reconnecting…':ms<0?'Takeoff in '+Math.ceil(-ms/1000):'Running'
  const cents=r?.done?s.cents:Math.floor(100*Math.exp(Math.max(0,Math.min(ms,25000))/6000))
  if(stage!==mode){stage=mode;status.textContent=mode;el.dataset.mode=mode.split(' ')[0];if(!demo){ping(ms<0?420:800);if(mode==='Running')flyby(1);if(r.done)flyby(.45)}}
  const display=stale?'—':(cents/100).toFixed(2)+'×'
  if(text.textContent!==display)text.textContent=display
  buttons.forEach((btn,i)=>{
   const position=s?.positions?.[i],off=i===1&&!position
   const disabled=mode!=='Running'||pending||!!off||position?.paid!=null
   if(btn.disabled!==disabled)btn.disabled=disabled
   const amount=position?.paid!=null?'Saved · '+position.paid+' PTS':off?(r&&!r.done?'Inactive':'Optional'):mode==='Running'?Math.min((r.economy?.cap??1000000)-r.reward,arenaReturn.flight(r.economy,position?.stake||r.stake,Math.floor((position?.stake||r.stake)*cents/100),Math.min(24998,ms)))+' PTS':stale?'Offline':r?.done?'Settled':'After takeoff'
   if(btn.lastElementChild.textContent!==amount)btn.lastElementChild.textContent=amount
  })
  const p=Math.min(1,Math.max(0,ms/25000)),x=36+267*p,y=190-139*p*p
  seconds.style.setProperty('--elapsed',p*100+'%')
  el.querySelector('.timer-bar').style.transform='scaleX('+Math.max(0,Math.min(1,-ms/3000))+')'
  const d='M 0 190 L 36 190 Q '+(36+(x-36)*.5)+' 190 '+x+' '+y
  line.setAttribute('d',d);fill.setAttribute('d',d+' V230 H0Z')
  jet.style.cssText='left:'+x/3.6+'%;top:'+y/2.3+'%;transform:translate(-50%,-50%) rotate(-'+(3+38*p)+'deg)'
  if(!demo&&!r.done&&t-lastSync>950){lastSync=t;syncAir(r)}
  if(!r?.done)requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
document.addEventListener('DOMContentLoaded',()=>{
 const observe=()=>{
  const field=main.querySelector('[data-flight]:not([data-mounted])')
  if(field){field.dataset.mounted='yes';animateAir(field)}
 }
 new MutationObserver(observe).observe(main,{childList:true})
 observe()
 main.addEventListener('input',e=>{
  if(!e.target.closest('.air-entries'))return
  const b=main.querySelector('#stake-b'),dual=main.querySelector('#dual-flight').checked
  b.disabled=!dual||!me
  main.querySelector('#cost').textContent=(Number(main.querySelector('#stake').value)+(dual?Number(b.value):0))+' PTS'
 })
 main.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.hasAttribute('data-audio')){sound=!sound;changeTool(b,'audio',sound);ping()}
  if(b.hasAttribute('data-motion')){motion=!motion;changeTool(b,'motion',motion);document.body.classList.toggle('static',!motion)}
  if(b.hasAttribute('data-wide')){
   const on=!document.body.classList.contains('immersive')
   immersive(on)
   if(on)document.documentElement.requestFullscreen?.().catch(()=>{})
   else if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
  }
 })
 window.addEventListener('hashchange',()=>{immersive(false);if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})})
})

// Small synthesized audio cues, instantiated only after explicit user interaction.
function gameSound(id){
 if(!sound)return
 const index=Object.keys(lobby.games).findIndex(k=>lobby.games[k].template===id)
 const base=174.61*2**((index%19)/12)
 const table=['teen-patti','patti-duel','one-day','lucky-seven','open-cards','andar-bahar','rummy','blackjack','baccarat','dragon-tiger'].includes(id)
 if(table||['roulette','wheel','spin','k3','plinko'].includes(id)){
  const duration=table?.085:.04,len=Math.floor(audioCtx.sampleRate*duration)
  const noise=audioCtx.createBuffer(1,len,audioCtx.sampleRate),data=noise.getChannelData(0)
  for(let i=0;i<len;i++)data[i]=(Math.random()-.5)*.16*(1-i/len)**2
  for(let i=0;i<(table?2:8);i++){
   const src=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter()
   filter.type='bandpass';filter.frequency.value=base*(table?9:4)
   src.buffer=noise;src.connect(filter).connect(audioBus(audioCtx))
   src.start(audioCtx.currentTime+i*.05+i*i*.006)
  }
 }else{
  ping(base);setTimeout(()=>ping(base*(index%2?1.5:1.25)),83)
 }
}
function flyby(size){
 if(!sound||!audioCtx)return
 const ctx=audioCtx,t=ctx.currentTime
 for(const hz of [69,70.4,142,283]){
  const wave=ctx.createOscillator(),gain=ctx.createGain()
  wave.type='triangle';wave.frequency.setValueAtTime(hz,t)
  wave.frequency.exponentialRampToValueAtTime(hz*(size===1?2.25:.44),t+1.18)
  gain.gain.setValueAtTime(.0001,t)
  gain.gain.exponentialRampToValueAtTime(size*.041,t+.18)
  gain.gain.exponentialRampToValueAtTime(.0001,t+1.4)
  wave.connect(gain).connect(audioBus(ctx));wave.start(t);wave.stop(t+1.45)
 }
}
