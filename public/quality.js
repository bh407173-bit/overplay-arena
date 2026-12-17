// Device-local preferences only. Server data never goes through this store.
const presets=['Standard','HD','Ultra HD']
let quality='Auto'
try{quality=sessionStorage.getItem('render-quality')||'Auto'}catch{}
function grade(){
 const choice=presets.indexOf(quality)
 if(choice>=0)return choice
 if(navigator.connection?.saveData||navigator.deviceMemory<4||matchMedia('(prefers-reduced-motion: reduce)').matches)return 0
 if(lobby?.settings?.renderDefault&&presets.includes(lobby.settings.renderDefault))return presets.indexOf(lobby.settings.renderDefault)
 return innerWidth>=1600&&navigator.deviceMemory>=8?2:1
}
function renderSettings(){
 return `<label class="quality-select"><select aria-label="Graphics quality" data-quality>${['Auto',...presets].map((name,i)=>`<option ${quality===name?'selected':''} value="${name}">${i?name:'Auto · '+['SD','HD','UHD'][grade()]}</option>`).join('')}</select></label>`
}
function applyQuality(){document.documentElement.dataset.detail=grade()}
document.addEventListener('change',e=>{
 if(!e.target.matches('[data-quality]'))return
 quality=e.target.value
 try{sessionStorage.setItem('render-quality',quality)}catch{}
 applyQuality()
 if(route().startsWith('match/'))playBall(document.querySelector('.replay canvas'),fixtures[0])
 const film=main.querySelector('.host-film video')
 if(film){
  const src=dealerSource()
  if(!film.src.endsWith(src)){
   const at=film.currentTime,running=!film.paused
   film.addEventListener('loadedmetadata',()=>{film.currentTime=at;if(running)film.play().catch(()=>{})},{once:true})
   film.src=src
  }
 }
})
document.addEventListener('DOMContentLoaded',applyQuality)
function dealerSource(){
 const locked=lobby?.settings?.dealerProfile
 const g=locked==='compact'?0:locked==='hd'?1:grade()
 return '/card-studio/'+['dealer','studio-hd','studio-fhd'][g]+'.mp4'
}
function trackerPanel(m){
 const active=m.scores[m.innings-1]
 return `<figure class="replay"><canvas width="900" height="380" aria-label="Cricket replay · ${esc(m.balls.at(-1)?.commentary||'Scheduled')}"></canvas>
 <figcaption>${!m.balls.length?'Pre-match':m.interrupted?'Interrupted':'Simulated replay'}</figcaption><strong class="tracker-score">${esc(m[active.team])} · ${active.runs}/${active.wickets} (${active.overs})</strong>
 <div class="track-tools">${m.balls.length?button('Replay','data-replay'):''}${button(sound?'Sound on':'Sound off','data-audio')}${renderSettings()}${button(document.body.classList.contains('big-pitch')?'Exit':'Full screen','data-track-size')}</div></figure>`
}
function leaveTracker(){
 document.body.classList.remove('big-pitch')
 const b=document.querySelector('[data-track-size]')
 if(b)b.textContent='Full screen'
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)leaveTracker()})
window.addEventListener('hashchange',leaveTracker)
document.addEventListener('keydown',e=>{if(e.key==='Escape')leaveTracker()})
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-track-size]')
 if(!b)return
 if(document.body.classList.toggle('big-pitch')){
  b.textContent='Exit'
  document.documentElement.requestFullscreen?.().catch(()=>{})
 }else{
  b.textContent='Full screen'
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 }
 playBall(document.querySelector('.replay canvas'),fixtures[0])
})
