// Game-specific motion follows the accepted server move. No effect awards points.
function playEffects(game,s,move,old){
 if(!motion)return
 const nodes=q=>[...main.querySelectorAll(q)]
 const el=q=>main.querySelector(q)
 const animate=(item,frames,duration=420,delay=0)=>item?.animate(frames,{duration,delay,easing:'cubic-bezier(.24,.6,.24,1)',fill:'backwards'})
 const leap=(node,start,end)=>{if(!node||!start||!end)return
  const x=start.left-end.left,y=start.top-end.top
  animate(node,[{translate:x+'px '+y+'px'},{translate:x/2+'px '+(y/2-16)+'px',scale:1.13},{translate:'0 0'}])
 }
 const cards=nodes('.fan .poker:not(.back)')
 switch(game){
  case 'plinko':{
   const zone=el('.plinko'),pins=nodes('.peg-row .hit')
   if(!zone||!pins.length)return
   const marble=document.createElement('i')
   marble.className='marble';zone.append(marble)
   const box=zone.getBoundingClientRect()
   const points=pins.concat(el('.landed')).filter(Boolean).map(n=>{const r=n.getBoundingClientRect();return [r.left-box.left+r.width/2-6,r.top-box.top-12]})
   const path=[{transform:'translate('+points[0][0]+'px,-25px)'}]
   points.forEach(([x,y],i)=>{
    if(i)path.push({transform:'translate('+((x+points[i-1][0])/2)+'px,'+(points[i-1][1]-8)+'px)'})
    path.push({transform:'translate('+x+'px,'+y+'px)'})
   })
   marble.animate(path,{duration:1180,easing:'linear',fill:'both'})
   break
  }
  case 'snakes':case 'ludo':
   nodes('.course .token').forEach(n=>leap(n,old[n.dataset.pin],n.getBoundingClientRect()))
   break
  case 'chess':{
   const squares=nodes('.chess button')
   const from=squares.find(e=>e.ariaLabel?.startsWith(move.slice(0,2))),to=squares.find(e=>e.ariaLabel?.startsWith(move.slice(2,4)))
   leap(to?.querySelector('svg'),from?.getBoundingClientRect(),to?.getBoundingClientRect())
   break
  }
  case 'puzzle':{
   const pieces=nodes('.tiles button'),src=pieces[move],dst=pieces[old.empty]
   leap(dst,src?.getBoundingClientRect(),dst?.getBoundingClientRect())
   break
  }
  case 'fruit':{
   const pieces=nodes('.tiles button')
   for(const i of move)animate(pieces[i],[{scale:.68,opacity:.3},{scale:1.14},{scale:1}])
   break
  }
  case 'mines':case 'memory':case 'tower':
   animate(nodes('.tiles button')[move]||el('.floor .piece'),[{transform:'rotateY(100deg) scale(.7)'},{transform:'rotateY(0) scale(1)'}])
   break
  case 'rps':nodes('.faceoff b').forEach((n,i)=>animate(n,[{translate:'0 10px'},{translate:(i?-12:12)+'px -16px'},{translate:'0 0'}]));break
  case 'fishing':animate(el('.cast'),[{translate:'0 12px'},{translate:'0 -13px',rotate:'4deg'},{translate:'0 0'}]);break
  case 'flight':animate(el('.aircraft'),[{translate:'-24px 22px',rotate:'-12deg'},{translate:'0 0'}]);break
  case 'k3':nodes('.die-face').forEach((n,i)=>animate(n,[{rotate:'-160deg',translate:'0 -35px'},{rotate:'20deg',translate:'0 5px'},{rotate:'0deg',translate:'0 0'}],550,i*55));break
  case 'trx':case '5d':nodes('.digits b,.globe span').forEach((n,i)=>animate(n,[{opacity:.05,translate:'0 -20px'},{opacity:1,translate:'0 0'}],350,i*60));break
  case 'super-over':animate(el('.chase strong'),[{scale:.69,opacity:.35},{scale:1.18},{scale:1}]);break
  case 'quiz':animate(el('.quiz-box h2'),[{translate:'25px 0',opacity:.15},{translate:'0 0',opacity:1}]);break
  case 'teen-patti':break
  default:cards.forEach((n,i)=>animate(n,[{rotate:'y 95deg',translate:'0 -16px',opacity:0},{rotate:'y 0deg',translate:'0 0',opacity:1}],430,i*85))
 }
}
function snapshotPieces(r){
 const pins={empty:r.state.board?.indexOf(0)}
 for(const n of main.querySelectorAll('[data-pin]'))pins[n.dataset.pin]=n.getBoundingClientRect()
 return pins
}
