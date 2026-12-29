// Shared navigation for the library and the forty game boards.
const libraryIcons = {
 'Popular Games':'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 'Simulated tables':'M3 6h18v14H3zM8 2l4 4 4-4M10 10v6l5-3z',
 Cricket:'M3 16 15 4l5 5-12 12zM17.5 6.5 22 2M5 14l5 5M20 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 Arcade:'M7 6h10q4 0 5 12 0 4-6-2H8q-6 6-6 2Q3 6 7 6ZM5 11h5m-2.5-2.5v5m7.5-2h.3m2-2h.3',
 'Card Games':'M3 4l8-2 1 3M6 18 3 4m7 2 11 2-2 14-11-2zM15 11l2 3-3 3-2-4z',
 'Board Games':'M4 3h16v18H4zM4 9h16M4 15h16M9 3v18M15 3v18M5 4h3v4H5zM16 16h3v4h-3z',
 'Virtual Sports':'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7l5 4-2 5H9l-2-5zM12 3v4m5 4 4-2m-6 7 2 4M9 16l-2 4M7 11 3 9',
 'Fishing Games':'M3 12C9 5 13 5 18 12 13 19 9 19 3 12ZM18 12l4-4v8zM8 11h.2',
 'Number Puzzles':'M10 3 6 21M18 3l-4 18M4 9h17M3 15h17',
 'Skill Games':'M12 21a9 9 0 1 1 9-9M12 16a4 4 0 1 1 4-4M12 12l9-9m-4 0v4h4',
 'New Games':'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM19 2v4m-2-2h4',
 'Recently Played':'M3 11a9 9 0 1 1 2 7M3 4v7h7m2-5v7l4 2',
 'Favourite Games':'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'
}
function uiIcon(path){
 return `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75"><path d="${path}"/></svg>`
}
function categoryButton(c){
 const label=({'Popular Games':'All','Simulated tables':'Dealer','Recently Played':'Recent','Favourite Games':'Favourites','Number Puzzles':'Numbers','Virtual Sports':'Sports'})[c]||c.replace(/ Games$/,'')
 return `<button type="button" class="${c===category?'active':''}" data-category="${esc(c)}" aria-pressed="${category===c}">${uiIcon(libraryIcons[c]||libraryIcons['Popular Games'])}${esc(label)}</button>`
}
function playLoading(id){
 const game=lobby?.games.find(g=>'game/'+g.id===id)
 const text=game?game.name:id.startsWith('match/')?'Match centre':id.startsWith('game/')?'Game room':'OverPlay Arena'
 const icon=game?cover(game):uiIcon('M4 7 12 2l8 5v10l-8 5-8-5zM10 8l6 4-6 4z')
 return `<section class="opening skeleton" role="status"><div class="launch-art">${icon}</div><strong>${esc(text)}</strong><div class="load-line"></div><small>${game?collection(game)+' · ':''}Loading…</small></section>`
}
// Keep filters and scroll in memory only for a trip to a board and back.
let libraryReturn
history.scrollRestoration='manual'
document.addEventListener('click',event=>{
 const link=event.target.closest('.library a[href^="#game/"]')
 if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button)return
 rememberLibrary(link.hash.slice(1))
},true)
function rememberLibrary(game){
 libraryReturn={game,route:route(),search,studio,category,y:scrollY,
  rails:[...main.querySelectorAll('.providers,.categories')].map(rail=>rail.scrollLeft)}
}
function backRoute(){
 return libraryReturn?.game===route()?libraryReturn.route:'games'
}
function resetLibrary(next){
 if(libraryReturn?.route===next){
  ;({search,studio,category}=libraryReturn)
  return
 }
 if(libraryReturn?.game!==next)libraryReturn=null
 if(!next.startsWith('games/'))search=studio=''
 category='Popular Games'
}
function showFilter(rail,animate=false){
 const active=rail?.querySelector('[aria-pressed=true]')
 if(!active)return
 const delta=active.getBoundingClientRect().left-rail.getBoundingClientRect().left
 if(delta<0||delta+active.offsetWidth>rail.clientWidth)
  rail.scrollBy({left:delta-(rail.clientWidth-active.offsetWidth)/2,behavior:animate&&motion?'smooth':'instant'})
}
function restoreLibrary(id){
 if(libraryReturn?.route===id){
  main.querySelectorAll('.providers,.categories').forEach((rail,i)=>rail.scrollLeft=libraryReturn.rails[i])
  const y=libraryReturn.y
  if(y>0)main.querySelectorAll('.shelf .grid').forEach(grid=>grid.style.contentVisibility='visible')
  window.scrollTo({top:y,behavior:'instant'})
  libraryReturn=null
 }else showFilter(main.querySelector('.categories'))
}
// A vertical mouse wheel scrolls a long horizontal list until it reaches either edge.
document.addEventListener('wheel',e=>{
 const rail=e.target.closest('.library :is(.providers,.categories)')
 if(!rail||e.deltaX||e.ctrlKey||e.shiftKey||!e.deltaY||!e.cancelable)return
 const max=rail.scrollWidth-rail.clientWidth
 if(e.deltaY>0?rail.scrollLeft>=max-1:rail.scrollLeft<=0)return
 e.preventDefault()
 rail.scrollLeft+=e.deltaY*(e.deltaMode===1?16:1)
},{passive:false})

const railPaths=['M3 11l9-8 9 8v10h-7v-7h-4v7H3Z',libraryIcons.Arcade,libraryIcons.Cricket,libraryIcons['Simulated tables'],'M3 12l18-9-5 18-4-7zM12 14l9-11',libraryIcons['Card Games'],libraryIcons['Skill Games'],libraryIcons.Arcade,libraryIcons['Board Games'],libraryIcons['Favourite Games'],libraryIcons['Recently Played'],libraryIcons['Recently Played'],'M12 2a10 10 0 1 0 .1 0M10 18V6h3a4 4 0 0 1 0 8h-3','M4 21a8 7 0 0 1 16 0M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0']
document.querySelectorAll('#rail a').forEach((a,i)=>a.insertAdjacentHTML('afterbegin',uiIcon(railPaths[i])))
document.querySelector('.hamb').innerHTML=uiIcon('M3 6h18M3 12h18M3 18h14')
document.querySelector('#balance').insertAdjacentHTML('afterbegin',uiIcon(railPaths[12]))
