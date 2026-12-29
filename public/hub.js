// Shared catalogue on Home and Game Hub. No third-party scripts or launch URLs.
;(()=>{
 'use strict'
 let cache,read
 const fresh=()=>({category:'',vendor:'',practice:'',query:'',sort:'featured',shown:0})
 const filter=fresh()
 const triangle='<svg viewBox="0 0 18 18" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M4 2v14l12-7Z"/></svg>'
 const diamonds='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M5 3h14l4 6-11 13L1 9zm1 2L4 8h4l2-3zm8 0 2 3h4l-2-3zm-2 0-2 3h4zm-8 5 6 7-2-7zm6 0 2 8 2-8zm6 0-2 7 6-7z" fill-rule="evenodd"/></svg>'
 function options(rows,value){
  return rows.map(([key,name])=>`<option value="${esc(key)}" ${key===value?'selected':''}>${esc(name)}</option>`).join('')
 }
 const format=n=>n.toLocaleString('en-US')
 class Hub extends HTMLElement {
  static refresh(redraw=true){
   cache=read=null
   if(redraw)document.querySelector('arena-hub')?.load()
  }
  connectedCallback(){
   this.full=this.hasAttribute('expanded')
   this.load()
  }
  async load(){
   if(!cache){
    this.innerHTML='<div class="oh-load" role="status">Loading Game Hub…</div>'
    const job=read??=requestAPI('/hub')
    try{
     const result=await job
     if(read!==job)return
     cache=result
    }catch{
     if(read!==job)return
     read=null
     this.innerHTML='<div class="oh-load">Game Hub is offline. <button>Retry</button></div>'
     this.querySelector('button').onclick=()=>this.load()
     return
    }
   }
   if(!this.isConnected)return
   this.data=cache
   this.setup()
  }
  setup(){
   const {settings:s,categories,vendors,total,practice}=this.data
   const modes=Object.entries(practice).filter(([,name])=>name).sort((a,b)=>a[1].localeCompare(b[1]))
   if(!categories.some(c=>c.id===filter.category))filter.category=''
   if(!vendors.some(v=>v.code===filter.vendor))filter.vendor=''
   if(!practice[filter.practice])filter.practice=''
   this.style.setProperty('--tag',s.accent)
   this.innerHTML=`<div class="oh-bar">
     <h2>${diamonds}${esc(s.headline)} <small>${format(total)}</small></h2>
     <a href="${this.full?'#home':'#hub'}">${this.full?'Home':'View all'} <span>›</span></a></div>
    ${this.full?`<small class="oh-meta">${esc(s.brand)} ${esc(s.subheading)}</small>`:''}
    ${s.announcement?`<p class="oh-note">${esc(s.announcement)}</p>`:''}
    <p class="oh-disclosure">Play OverPlay practice games. Provider titles are catalogue references only.</p>
    ${me?.id==='demo'&&me.pts<100?'<p class="oh-note">Out of demo PTS. <button class="oh-new-demo">Reset guest session</button> to play again. This clears temporary progress.</p>':''}
    <div class="oh-tools">
     <label>${uiIcon('M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6')}<input type="search" placeholder="Search Game Hub" aria-label="Search Game Hub" value="${esc(filter.query)}"></label>
     <select aria-label="Hub provider" data-field="vendor">${options([['','All providers'],...vendors.map(v=>[v.code,v.name])],filter.vendor)}</select>
     <select aria-label="Practice game" data-field="practice">${options([['','All practice games'],...modes],filter.practice)}</select>
     <select aria-label="Sort listings" data-field="sort">${options([['featured','Featured'],['alpha','A to Z']],filter.sort)}</select>
    </div>
    <div class="oh-tabs" role="group" aria-label="Game Hub categories">${[{id:'',name:'All'},...categories].map(c=>`<button data-cat="${esc(c.id)}" aria-pressed="${c.id===filter.category}">${esc(c.name)}</button>`).join('')}</div>
    <div class="oh-count"><span aria-live="polite"></span><button>Reset filters</button></div>
    <div class="oh-grid"></div><button class="oh-more"></button>`
   const reset=this.querySelector('.oh-new-demo')
   if(reset)reset.onclick=()=>location.reload()
   this.querySelector('input').oninput=e=>{filter.query=e.target.value;this.list()}
   for(const select of this.querySelectorAll('select'))select.onchange=()=>{filter[select.dataset.field]=select.value;this.list()}
   this.querySelector('.oh-tabs').onclick=e=>{
    if(!e.target.hasAttribute('data-cat'))return
    filter.category=e.target.dataset.cat
    for(const tab of this.querySelectorAll('[data-cat]'))tab.setAttribute('aria-pressed',String(tab===e.target))
    this.align(e.target)
    this.list()
   }
   this.align(this.querySelector('[aria-pressed=true]'))
   this.querySelector('.oh-count button').onclick=()=>{Object.assign(filter,fresh());this.setup()}
   this.querySelector('.oh-more').onclick=()=>this.appendPage(36)
   this.list(true)
  }
  align(tab){tab.parentNode.scrollLeft=tab.offsetLeft-12}
  list(restore=false){
   const {category,vendor,practice,query,sort}=filter
   const term=query.toLowerCase().trim()
   this.items=this.data.games.filter(g=>(!category||g.category===category)&&(!vendor||g.vendor===vendor)&&(!practice||g.practice===practice)&&
     (!term||[g.name,g.vendorName,g.id,this.data.practice[g.practice]].join(' ').toLowerCase().includes(term)))
   if(sort==='alpha')this.items.sort((a,b)=>a.name.localeCompare(b.name))
   else this.items.sort((a,b)=>Number(b.featured)-Number(a.featured))
   const count=this.querySelector('.oh-count')
   count.hidden=!category&&!vendor&&!practice&&!term&&sort==='featured'&&!!this.items.length
   count.querySelector('span').textContent=this.items.length?format(this.items.length)+' matches':'No matching listings'
   this.querySelector('.oh-grid').replaceChildren()
   const initial=this.full?36:6
   const n=restore?Math.max(initial,filter.shown):initial
   filter.shown=0
   this.appendPage(n)
  }
  appendPage(n){
   const grid=this.querySelector('.oh-grid')
   const next=this.items.slice(filter.shown,filter.shown+n)
   const frag=document.createDocumentFragment()
   for(const g of next){
    const name=this.data.practice[g.practice]
    const card=document.createElement('button')
    card.className='oh-card'
    card.disabled=!name
    card.title=g.name+' · '+g.vendorName+' — '+(name?'OverPlay practice · '+name:'Practice paused')
    card.setAttribute('aria-label',card.title)
    card.innerHTML=`<span class="oh-media">${cover({template:this.data.free.includes(g.practice)?({gems:'slots',grid:'5d',higher:'blackjack'})[g.practice]:g.practice})}
      ${g.featured?'<b>HOT</b>':''}<i>${triangle}</i></span>
      <strong>${esc(g.name)}</strong><small>${esc(g.vendorName)}</small>
      <span class="oh-play"><em>${this.data.free.includes(g.practice)?'FREE PRACTICE':'PTS PRACTICE'}</em>${esc(name||'Paused')}</span>`
    const img=new Image()
    img.alt='';img.decoding='async';img.loading='lazy';img.referrerPolicy='no-referrer'
    img.className='oh-img'
    img.onload=()=>img.classList.add('oh-ready')
    img.onerror=()=>img.remove()
    if(g.image){img.src=g.image;card.firstChild.append(img)}
    card.onclick=()=>this.launch(g,card)
    frag.append(card)
   }
   grid.append(frag)
   filter.shown+=next.length
   const more=this.querySelector('.oh-more')
   more.hidden=filter.shown>=this.items.length
   more.textContent=`Show more  ·  ${format(filter.shown)} of ${format(this.items.length)}`
  }
  async launch(g,card){
   if(this.busy)return
   this.busy=true
   card.setAttribute('aria-busy','true')
   const from=location.hash
   try{
    const start=await requestAPI('/hub/play',{id:g.id})
    if(!card.isConnected||from!==location.hash)return
    if(start.practice!==g.practice)return Hub.refresh()
    if(start.state)openTable(g,this.data.practice[g.practice],start)
    else {
     const next='game/'+start.practice
     rememberLibrary(next)
     location.hash=next
    }
   }catch(err){
    toast(err.message==='Failed to fetch'?'Connection lost. Tap again to reconnect.':err.message)
    if(err.status===404)Hub.refresh()
   }finally{this.busy=false;card.removeAttribute('aria-busy')}
  }
 }
 customElements.define('arena-hub',Hub)

 // Vector-cut stones. The symbol silhouettes and internal facets stay legible without colour.
 const stones=['Ruby','Topaz','Emerald','Ice','Amethyst','Rose']
 const colors=['#fe594c','#ffca47','#23dfa0','#47c7ff','#a98aff','#ff71b2']
 const cuts=['50,4 93,34 50,96 7,34','27,10 73,10 95,44 50,94 5,44','30,8 70,8 89,26 89,74 70,92 30,92 11,74 11,26','50,4 90,28 90,72 50,96 10,72 10,28','50,4 62,32 94,36 70,58 77,90 50,74 23,90 30,58 6,36 38,32','50,5 92,43 78,86 22,86 8,43']
 function gem(i){
  const pts=cuts[i].split(' ')
  return `<svg role="img" aria-label="${stones[i]}" viewBox="0 0 100 100" fill="${colors[i]}"><polygon points="${cuts[i]}" stroke="#ffffffbb" stroke-width="3"/>${pts.map((p,j)=>`<polygon points="${p} ${pts[(j+1)%pts.length]} 50,50" fill="${j%2?'#170e38':'#fff'}" opacity="${[.42,.22,.12,.48][j%4]}"/>`).join('')}<polygon points="${cuts[i]}" transform="translate(23,23) scale(.54)" stroke="#fff8" stroke-width="3"/><path fill="#fffc" d="M35 14l3 11 11 3-11 3-3 11-3-11-11-3 11-3Z"/></svg>`
 }
 function rank(n){return ['','A',2,3,4,5,6,7,8,9,10,'J','Q','K'][n]}
 function openTable(g,name,session){
  const panel=document.createElement('dialog')
  panel.className='oh-table'
  panel.setAttribute('aria-label',name)
  panel.innerHTML=`<div class="oh-pane"><div class="oh-top"><div><small>OVERPLAY &nbsp; / &nbsp; FREE PRACTICE</small><h2>${esc(name)}</h2></div><button aria-label="Close practice">×</button></div>
   <div class="oh-stage"></div><p class="oh-msg" role="status"></p><div class="oh-cta"></div>
   <div class="oh-credit">No PTS used or awarded · OverPlay original</div></div>`
  document.body.append(panel)
  panel.showModal()
  const close=()=>panel.close()
  panel.querySelector('button').onclick=close
  window.addEventListener('hashchange',close,{once:true})
  panel.onclose=()=>{window.removeEventListener('hashchange',close);panel.remove()}
  const stage=panel.querySelector('.oh-stage'), msg=panel.querySelector('.oh-msg'), bar=panel.querySelector('.oh-cta')
  let hold=null,picks=[],locked=false,previousMove
  const redraw=(animate=false)=>{
   const s=session.state
   const fin=s.done
   panel.style.setProperty('--hue',s.theme%360)
   if(s.kind==='gems'){
    const offset=s.theme%6
    const reels=s.turn?s.reels:range(5).map(i=>range(3).map(j=>(2*i+j*3+offset+i*j)%6))
    stage.innerHTML=`<div class="oh-score"><span>${gem(s.target)}${stones[s.target]} <strong>${s.score} / ${s.goal}</strong></span><span>${5-s.turn} spins left</span></div>
     <progress max="${s.goal}" value="${s.score}" aria-label="Gem score"></progress>
     <div class="oh-reels">${reels.map((col,i)=>`<button aria-label="Hold reel ${i+1}" aria-pressed="${hold===i}" ${!s.turn||fin?'disabled':''} data-reel="${i}" style="--column:${i}"><span class="${animate&&hold!==i?'oh-spin':''}">${col.map((v,j)=>`<span class="${s.lines?.includes(j)?'oh-line':s.turn&&v===s.target?'oh-hit':''}">${gem(v)}</span>`).join('')}</span><small>${hold===i?'HELD':'HOLD'}</small></button>`).join('')}</div>
     <p>Collect ${s.goal} marks in five spins. Each ${stones[s.target]} adds one. Three or more alike on a row add two. Hold one reel between spins.</p>`
    msg.textContent=s.turn?`+${s.hits} gems  ·  +${s.lines.length*2} line bonus`:'Spin to begin'
    bar.innerHTML='<button data-action="spin">Spin reels</button>'
   }else if(s.kind==='higher'){
    stage.innerHTML=`<div class="oh-score"><span>Correct &nbsp; ${s.score} / 4</span><span>${5-s.turn} guesses left</span></div>
     <div class="oh-hand">${s.previous?`<span>${rank(s.previous)}</span>`:''}<b class="${animate?'oh-flip':''}">${rank(s.card)}${diamonds}</b><i>${diamonds}</i></div>
     <p>Will the next card be higher or lower? Call four of five correctly. Ace is low. All other ranks are equally likely. No ties.</p>`
    msg.textContent=s.turn?(s.correct?'Correct call':'Missed this one'):'Choose the next rank'
    bar.innerHTML='<button data-action="lower">Lower</button><button data-action="higher">Higher</button>'
   }else{
    stage.innerHTML=`<div class="oh-score"><span>${fin?'Matches':'Your numbers'}</span><span>${fin?s.score:picks.length} / 5</span></div>
     <div class="oh-nums">${range(30,1).map(i=>`<button data-num="${i}" aria-pressed="${picks.includes(i)}" class="${s.draw?.includes(i)?'oh-drawn':''}" ${fin?'disabled':''}>${i}</button>`).join('')}</div><p>Pick five numbers. Ten distinct numbers light up in the draw. Match at least three of yours to win.</p>`
    msg.textContent=fin?`${s.score} matched`:(picks.length<5?`Select ${5-picks.length} more`:'Ready to draw')
    bar.innerHTML=`<button data-action="draw" ${picks.length<5?'disabled':''}>Draw numbers</button>`
   }
   if(fin){
    msg.textContent=(s.won?'Challenge won':'Challenge ended')+' · '+s.score+(s.kind==='gems'?' marks':s.kind==='higher'?' correct':' matches')
    bar.innerHTML='<button data-action="again">Play again</button>'
   }
  }
  panel.onclick=async event=>{
   const b=event.target.closest('button')
   if(!b||locked||b.disabled)return
   if(b.dataset.reel){
    hold=hold===+b.dataset.reel?null:+b.dataset.reel
    redraw()
    return
   }
   if(b.dataset.num){
    const n=+b.dataset.num
    if(picks.includes(n))picks=picks.filter(x=>x!==n)
    else if(picks.length<5)picks.push(n)
    redraw()
    return
   }
   const choice=b.dataset.action
   if(!choice)return
   locked=true
   stage.inert=true
   bar.inert=true
   bar.setAttribute('aria-busy','true')
   try{
    if(choice==='again'){
     session=await requestAPI('/hub/play',{id:g.id})
     picks=[];hold=null;previousMove=null
     redraw()
    }else{
     const action=choice==='spin'?hold:choice==='draw'?picks:choice
     previousMove??={token:session.token,turn:session.state.turn,action}
     const {state}=await requestAPI('/hub/move',previousMove)
     previousMove=null
     session.state=state
     redraw(true)
     if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      await new Promise(done=>setTimeout(done,session.state.kind==='gems'?650:340))
    }
   }catch(e){
    msg.textContent=e.message==='Failed to fetch'?'Connection lost. Retry the same move.':e.message
    if(!e.status&&previousMove)bar.innerHTML='<button data-action="retry">Retry last move</button>'
    if(e.status&&e.status!==429)previousMove=null
    if([404,409,410].includes(e.status))bar.innerHTML='<button data-action="again">Restart practice</button>'
   }finally{
    locked=false;stage.inert=!!previousMove;bar.inert=false;bar.removeAttribute('aria-busy')
   }
  }
  redraw()
 }
})()
