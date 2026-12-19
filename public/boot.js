// Start the first reads while Chromium is still parsing the lobby stylesheet.
window.arenaReads=new Map()
for(const path of ['/me','/lobby',...(!location.hash||location.hash==='#home'?['/matches?featured=1']:[])]){
 window.arenaReads.set(path,fetch('/api'+path,{credentials:'same-origin'}).catch(()=>null))
}
setTimeout(()=>window.arenaReads.clear(),8000)

// Keep recovery available even if the larger player script cannot load.
window.launchTimeout=setTimeout(()=>{
 const retry=document.getElementById('retry-launch')
 if(!retry)return
 document.getElementById('launch-note').textContent='Still connecting to OverPlay…'
 retry.hidden=false
 retry.onclick=()=>location.reload()
},9500)
