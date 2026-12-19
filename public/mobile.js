// The Android client already displays its own loading animation.
const installedApp=/OverPlayAndroid\//.test(navigator.userAgent)
const promo=document.getElementById('app-promo')
const intro=document.getElementById('startup')
const appGuide=document.getElementById('get-app')
if(installedApp){
 document.body.classList.add('android-app')
 intro.remove()
}
try{promo.hidden=installedApp||sessionStorage.getItem('promo-closed')==='yes'}catch{promo.hidden=installedApp}
document.getElementById('dismiss-app').onclick=()=>{
 promo.hidden=true
 try{sessionStorage.setItem('promo-closed','yes')}catch{}
}
document.getElementById('app-info').onclick=()=>appGuide.showModal()
if(/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)){
 document.querySelector('.apk-link strong').textContent='Add to Home'
 document.querySelector('.app-copy b').textContent='Install OverPlay'
 document.querySelector('.app-copy small').textContent='Home screen shortcut'
 document.querySelector('.android').textContent='+'
 document.querySelector('.apk-link').onclick=e=>{e.preventDefault();appGuide.showModal()}
}
const openingAt=performance.now()
function finishIntro(){
 if(!intro.isConnected||intro.classList.contains('leaving'))return
 clearTimeout(window.launchTimeout)
 const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?0:Math.max(0,1050-performance.now()+openingAt)
 setTimeout(()=>{
  intro.classList.add('leaving')
  setTimeout(()=>intro.remove(),275)
 },delay)
}
const introObserver=new MutationObserver(()=>{
 if(!document.querySelector('#main .opening')){
  introObserver.disconnect()
  finishIntro()
 }
})
introObserver.observe(document.querySelector('#main'),{childList:true})
