// Pure rendering. The authenticated server supplies every playable outcome.
function packBoard(id,s,active){
 const scene=(theme,board,label,controls='')=>[
  '<div class="playfield '+theme+'">'+board+'<div class="field-label">'+esc(label)+'</div></div>',controls]
 const deck=cards=>'<div class="fan">'+cards.map((c,i)=>{
  if(c==null)return '<span class="poker back">✦</span>'
  const suit=Math.floor(c/13),rank=['A',2,3,4,5,6,7,8,9,10,'J','Q','K'][c%13]
  return '<span class="poker '+(suit%2?'heart':'')+'" style="animation-delay:'+i*70+'ms">'+rank+'<b>'+['♠','♥','♣','♦'][suit]+'</b></span>'
 }).join('')+'</div>'
 const mult=(s.factor||1).toFixed(2)+'×'
 const bank=s.level?move('Collect','Collect '+mult):''
 const symbol=(value,cls='')=>'<div class="mascot '+cls+'">'+esc(value)+'</div>'
 switch(id){
  case 'andar-bahar':{
   const side=n=>s.drawn?.filter((x,i)=>i%2===n).slice(-3)||[null]
   return scene('river', '<strong>Middle card</strong>'+deck([s.middle])+'<div class="duel-row"><div>Andar'+deck(side(0))+'</div><div>Bahar'+deck(side(1))+'</div></div>',s.drawn?['Andar','Bahar'][s.winner]+' · '+s.drawn.length+' cards':'Choose the first match',opt('Andar','Bahar'))
  }
  case 'patti-duel':case 'open-cards':{
   const open=id==='open-cards',names=open?['Top','Bottom']:['Red','Blue']
   return scene(open?'study':'redblue',s.hands.map((h,i)=>'<div class="rowhand"><b>'+names[i]+'</b>'+deck(h)+'<strong>'+esc(s.labels?.[i])+'</strong></div>').join(''),s.labels?s.winner===2?'Level hands':names[s.winner]+' wins':open?'Find the stronger hand':'Choose a seat',opt(...names))
  }
  case 'blackjack':
   return scene('felt','<strong>Dealer '+(s.dealerTotal??'')+'</strong>'+deck(s.dealer)+deck(s.hand),
    'Your hand · '+s.total+(s.total>21?' · Bust':''),s.total===21?move('Stand'):moves(['Hit','Stand']))
  case 'teen-patti':{
   const seats=s.hands.map((cards,i)=>'<div class="seat '+(s.winners?.includes(i)?'winner':'')+'"><b>'+['You','Ravi','Sneha','Arjun'][i]+'</b>'+deck(cards)+esc(s.labels?.[i])+'</div>')
   const dealing=!s.seen&&!s.winners
   const table='<div class="host-film"><video muted playsinline preload="metadata" poster="/card-studio/poster.jpg" src="/card-studio/dealer.mp4"></video><span>Simulated · recorded</span></div>'+
    '<div class="seats">'+seats.join('')+'</div>'
   return scene('patti'+(dealing?' dealing':''),table,s.folded?'You folded':s.winners?'Best hand · '+s.labels[s.winners[0]]:s.seen?'Your cards · Choose Show or Fold':'Teen Patti · Four seats',moves(s.seen?['Show','Fold']:['Peek','Show']))
  }
  case 'dragon-tiger':
   return scene('duel','<div class="duel-row"><div>🐉 Dragon'+deck([s.cards?.[0]])+'</div><b>VS</b><div>🐯 Tiger'+deck([s.cards?.[1]])+'</div></div>',s.result||'High card wins',moves(['Dragon','Tie','Tiger']))
  case 'slots':{
   const symbols=['🍒','🍋','🔔','⭐','💎','7️⃣']
   return scene('reel-game','<div class="reel-box">'+(s.reels||[0,3,4]).map((n,i)=>'<span style="animation-delay:'+i*110+'ms">'+symbols[n]+'</span>').join('')+'</div>',s.reels?['','Triple','Pair','No match'][new Set(s.reels).size]:'Match two or three symbols',move('Spin'))
  }
  case 'limbo':
   return scene('sky',symbol('🚀','rocket'),s.result?s.result.toFixed(2)+'× · Target '+s.target+'×':'Choose your target',[1.5,2,3,5,10,20].map(n=>move(n,n+'×')).join(''))
  case 'coinflip':
   return scene('coinfield',symbol(s.face==='Tails'?'🦁':'👑','medallion'),(s.face||'Call the coin')+' · Streak '+s.level,moves(['Heads','Tails'])+bank)
  case 'vortex':
   return scene('sky','<div class="rings"></div>'+symbol(s.failed?'✧':mult,'core'),s.failed?'Vortex collapsed':'Depth '+s.level+' / 8',move('Dive')+bank)
  case 'tower':{
   const floors=range(8).reverse().map(n=>'<div class="floor">'+range(3).map(i=>{
    if(n===s.level&&active)return move(i,'?')
    const tile=s.path[n]===i?(s.failed&&n===s.level?'💥':'💎'):(1.45**(n+1)).toFixed(2)+'×'
    return '<span>'+tile+'</span>'
   }).join('')+'</div>').join('')
   return scene('towerfield',floors,s.failed?'Trap on floor '+(s.level+1):'Floor '+s.level+' / 8',bank)
  }
  case 'chicken-road-2':
   return scene('road','<div class="crossing">'+range(10).map(i=>'<span class="'+(i<s.level?'safe':i===s.level?'chicken':'')+'">'+(i<s.level?'✓':i===s.level?(s.failed?'💥':'🐔'):'🚗')+'</span>').join('')+'</div>',s.failed?'Collision':'Lane '+s.level+' / 10',move('Cross')+bank)
  case 'flight':case 'aviator-spribe':{
   const classic=id==='flight',level=s.level||0,crash=s.crashed||s.failed
   if(!classic){
    const x=18+level*6.4,y=79-39*(level/10)**1.3
    const graph=`<svg class="air-route" viewBox="0 0 360 300" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="wake" x2="0" y2="1"><stop stop-color="#ff3c60" stop-opacity=".65"/><stop offset="1" stop-color="#ff4561" stop-opacity="0"/></linearGradient></defs>
    ${Array.from({length:70},(_,i)=>'<circle fill="white" opacity="'+(.15+i%5*.12)+'" cx="'+(i*139%360)+'" cy="'+(i*i*53%189)+'" r="'+(.35+i%4*.21)+'"/>').join('')}
    <circle cx="282" cy="211" r="37" fill="#ffbd86"/>
    <path fill="#874968" d="M0 202L40 172 62 191 80 187 122 219 172 205 193 212 221 196 252 215 298 199 309 203 360 167V300H0Z"/>
    <path fill="#422e58" d="M0 187L34 199 67 220 88 213 139 239 198 215 225 226 266 209 297 218 346 193 360 197V300H0Z"/>
    <path fill="#231f40" d="M0 232L49 213 75 230 93 229 155 257 196 251 265 221 289 231 330 213 360 216V300H0Z"/>
    <path fill="#101427" d="M0 240L50 251 93 245 159 271 222 254 270 260 360 223V300H0Z"/>
    <path d="M0 271 Q${x*2.2} 256 ${x*3.6} ${y*3}V300H0Z" fill="url(#wake)"/>
    <path d="M0 271 Q${x*2.2} 256 ${x*3.6} ${y*3}" fill="none" stroke="#ff4861" stroke-width="4"/></svg>`
    const jet=`<svg class="jet" style="left:${x}%;top:${y}%" viewBox="0 0 120 72" aria-hidden="true"><path fill="#fe354e" d="M4 39L0 12L12 14L28 32L88 28Q112 28 118 38Q116 46 85 47L35 45Z"/><path fill="#fff" d="M40 34L24 3L38 4L76 32ZM20 39L98 35L114 38L60 41Z"/><path fill="#ff6473" d="M80 40L37 69L22 68L48 40Z"/><path fill="#93e1fc" d="M84 29Q92 9 105 30Z"/></svg>`
    return scene('runway'+(crash?' down':''),graph+(crash?'':jet)+'<span class="altitude">STAGE '+level+' / 10</span><div class="flight-meter">'+Array.from({length:10},(_,i)=>'<i class="'+(i<level?'lit':'')+'"></i>').join('')+'</div>',crash?'Flight ended':mult,move('Glide')+(level<9?move('Boost'):'')+bank)
   }
   const plane='<img class="aircraft" src="/art/'+id+'.svg" alt="" style="left:'+(5+level*(classic?9:4.5))+'%;bottom:'+(24+level*(classic?7:3.5))+'%">'
   const choices=classic?move('Climb')+(level?move('Land','Land '+(level+1)+'×'):''):move('Glide')+(level<9?move('Boost'):'')+bank
   return scene(classic?'sunset':'daylight',crash?symbol('💥'):plane,crash?'Flight ended':classic?(level+1)+'.00×':mult,choices)
  }
  case 'k3':case '5d':{
   const dice=id==='k3'
   const row=(dice?s.dice||[2,4,5]:s.digits||[5,8,1,6,3]).map((v,i)=>'<span style="animation-delay:'+i*65+'ms">'+(dice?'⚀⚁⚂⚃⚄⚅'[v-1]:v)+'</span>').join('')
   return scene('felt','<div class="'+(dice?'cubes':'globe')+'">'+row+'</div>',dice?(s.dice?'Sum '+s.dice.reduce((a,b)=>a+b):'Choose a sum'):'Pick a digit in the draw',moves(dice?range(16,3):range(10)))
  }
  case 'cricket':
   return scene('pitch','<div class="innings"><b>'+s.runs+'<small> / 14</small></b><div>'+range(6).map(i=>'<i class="'+(i<s.balls?'bowled':'')+'"></i>').join('')+'</div><strong>'+(s.last===undefined?'First delivery':s.last===-1?'Wicket':s.last+' runs')+'</strong></div><span class="delivery"></span>',s.runs+'/'+s.wickets+' · '+s.balls+'/6 balls · Target 14',opt('Defend','Drive','Loft'))
  case 'fishing':
   return scene('ocean','<div class="shoal">'+range(3).map((i)=>'<span>'+(s.fish===undefined?['🐠','🐟','🐡'][i]:s.fish===i?'🐟':s.lane===i?'🫧':'≈')+'</span>').join('')+'</div>','Cast into a lane',opt('Left','Center','Right'))
  case 'mines':case 'plinko':case 'spin':{
   const [board,actions]=renderBoard(id,s,active)
   return scene({mines:'cavern',plinko:'sky',spin:'felt'}[id],board,id==='mines'?s.open.length+' safe tiles':id==='spin'?'Red · Black · Gold':'Eight rows of pegs',actions)
  }
 }
}
