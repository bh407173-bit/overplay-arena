// Start the first reads while Chromium is still parsing the lobby stylesheet.
window.arenaReads=new Map()
for(const path of ['/me','/lobby',...(!location.hash||location.hash==='#home'?['/matches?featured=1']:[])]){
 window.arenaReads.set(path,fetch('/api'+path,{credentials:'same-origin'}).catch(()=>null))
}
setTimeout(()=>window.arenaReads.clear(),8000)
