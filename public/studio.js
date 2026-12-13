// Cosmetic animation uses elapsed monotonic time. The server decides every settlement.
let sound=false,motion=!matchMedia('(prefers-reduced-motion: reduce)').matches,audioCtx
function ping(hz=660){
 if(!sound||!window.AudioContext)return
 audioCtx??=new AudioContext()
 const o=audioCtx.createOscillator(),g=audioCtx.createGain()
 o.frequency.value=hz;g.gain.setValueAtTime(.05,audioCtx.currentTime)
 g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+.16)
 o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.17)
}
function preferences(cards=false){
 return `<div class="prefs">${button(sound?'Sound on':'Sound off','data-audio')}${button(motion?'Motion on':'Motion off','data-motion')}${cards?button('Full screen','data-wide'):''}</div>`
}
function airGame(g,r,history,last){
 const live=r&&!r.done,shown=r||last,s=shown?.state
 const record=history.filter(x=>x.state.engine).map(x=>`<span class="${x.state.collected?'ok':''}">${(x.state.cents/100).toFixed(2)}×</span>`).join('')
 const stake=live?r.stake:100
 const own=profile?.history.filter(x=>x.game===g.id).slice(0,8)||[]
 return `<a class="breadcrumb" href="#games">‹ All games</a><div class="game-title"><h1>${esc(g.name)}</h1>${me&&!practice?button(profile?.favorites.includes(g.id)?'★ Favourite':'☆ Favourite','data-favorite'):''}</div>
 <div class="game-layout flight-deck"><div class="game-area ${r?'':'demo'}">
 <div class="ribbon">${record||'Flight history starts after the first round'}</div>
 <div class="flight-panel" data-flight aria-live="off"><div class="fly-status">${r?r.done?'Round complete':'Your round':'Animated demo'}</div>
 <svg viewBox="0 0 360 230" preserveAspectRatio="none" class="trajectory" aria-hidden="true"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#fa2445" stop-opacity=".56"/><stop offset="1" stop-color="#fa2445" stop-opacity="0"/></linearGradient></defs><path class="shade" fill="url(#fill)"/><path class="trail" stroke="#ff3755" stroke-width="3.5" fill="none"/></svg>
 <svg viewBox="0 0 118 62" class="airliner" aria-hidden="true"><path fill="#f9314c" d="M1 11L14 12L31 27L94 23Q109 23 117 34Q97 46 7 35Z"/><path fill="#ffb298" d="M47 27L26 1L40 1L77 26Z"/><path fill="white" d="M12 31L113 30L74 35L38 60H20L43 34Z"/><path fill="#7acbff" d="M82 25Q91 7 105 25Z"/></svg>
 <strong id="mult">1.00×</strong><small id="phase">Preview</small>
 </div>
 <div class="flight-entry"><label>Practice PTS<input id="stake" aria-label="Practice PTS" type="number" inputmode="numeric" min="100" max="10000" value="${stake}" ${live?'disabled':''}></label>${preferences()}</div>
 <div class="pilot-controls"><button class="takeoff" id="play" ${live?'disabled':''}><b>Start</b><small>${live?'Flight active':'100–10,000 PTS'}</small></button>
 <button class="cashout" data-move="&quot;Collect&quot;" disabled><b>Collect</b><small>After takeoff</small></button></div>
 ${r?.done?'<strong>'+esc(outcome(r))+'</strong>':''}
 ${!me?button('Try without an account','data-demo'):''}
 </div><aside>
 <section class="panel"><h2>Your flights</h2>${own.map(x=>`<div class="scoreline"><span>${x.stake} PTS</span><b>${x.done?outcome(x):'In flight'}</b></div>`).join('')||'<p>Start a flight to see your history here.</p>'}</section>
 <section class="panel"><h2>How to play</h2><p>${esc(g.help)}</p><details><summary>Fairness & timing</summary><p>One independent draw per flight. After the 3-second countdown, the multiplier grows as exp(seconds / 6), rounded down to 2 decimals. Collect before the server deadline. Network delay counts.</p><p>Duration in ms = 1800 + floor(16000 × first 8 hexadecimal seed digits / 2³²). Verify the seed as UTF-8 with SHA-256.</p>
 ${s?.commit?'<p>Commitment</p><code>'+esc(s.commit)+'</code>':''}${s?.seed?'<p>Seed · '+s.lifetime+' ms</p><code>'+esc(s.seed)+'</code>':''}</details></section></aside></div>`
}
let syncBusy=false
async function syncAir(r){
 if(syncBusy||pending||!r||r.done)return
 syncBusy=true
 try{
  const v=await api('/round/'+r.id,{version:r.version,move:'Sync'})
  if(current?.round!==r||route()!=='game/'+r.game||pending)return
  if(v.done){
   current.round=v
   ping(270)
   await identity()
   if(me)profile=await api('/profile')
   if(current?.round===v&&route()==='game/'+r.game){
    current.recent=[v,...current.recent.filter(x=>x.id!==v.id)].slice(0,8)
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
 const text=el.querySelector('#mult'),status=el.querySelector('#phase'),btn=main.querySelector('.cashout')
 let last=0,lastSync=origin,stage=''
 function frame(t){
  if(!el.isConnected)return
  if(t-last<(motion?32:175)){requestAnimationFrame(frame);return}
  last=t
  const demo=!r,ms=demo?(motion?(t-origin+5800)%12500:5300):r.done?s.ended-s.launch:s.serverTime-s.launch+t-s.base
  const stale=!demo&&!r.done&&t-s.base>2300
  const mode=demo?'Practice preview':r.done?s.collected?'Collected · settled':'Flight ended · settled':stale?'Reconnecting…':ms<0?'Takeoff in '+Math.ceil(-ms/1000):'Running'
  const cents=r?.done?s.cents:Math.floor(100*Math.exp(Math.max(0,Math.min(ms,17800))/6000))
  if(stage!==mode){stage=mode;status.textContent=mode;if(!demo)ping(ms<0?420:800)}
  const display=stale?'—':(cents/100).toFixed(2)+'×'
  if(text.textContent!==display)text.textContent=display
  const disabled=mode!=='Running'||pending
  if(btn.disabled!==disabled)btn.disabled=disabled
  btn.querySelector('small').textContent=mode==='Running'?Math.floor(r.stake*cents/100)+' PTS':stale?'Offline':r?.done?'Settled':'After takeoff'
  const p=motion?Math.min(1,Math.max(0,ms/17800)):.7,x=48+260*p,y=193-144*p*p
  const d='M 0 211 Q '+(x*.66)+' 204 '+x+' '+y
  line.setAttribute('d',d);fill.setAttribute('d',d+' V230 H0Z')
  jet.style.cssText='left:'+x/3.6+'%;top:'+y/2.3+'%;transform:translate(-50%,-50%) rotate(-'+(12+28*p)+'deg)'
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
 main.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.hasAttribute('data-audio')){sound=!sound;b.textContent=sound?'Sound on':'Sound off';ping()}
  if(b.hasAttribute('data-motion')){motion=!motion;b.textContent=motion?'Motion on':'Motion off';document.body.classList.toggle('static',!motion)}
  if(b.hasAttribute('data-wide')){
   const area=b.closest('.game-layout')
   area.classList.toggle('cinema')
   document.body.classList.toggle('immersive',area.classList.contains('cinema'))
   b.textContent=area.classList.contains('cinema')?'Exit full screen':'Full screen'
  }
 })
 window.addEventListener('hashchange',()=>document.body.classList.remove('immersive'))
})
