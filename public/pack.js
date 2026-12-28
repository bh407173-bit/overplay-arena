// Pure rendering. The authenticated server supplies every playable outcome.
function packBoard(id,s,active,entered){
 const scene=(theme,board,label,controls='')=>[
  '<div class="playfield '+theme+'">'+board+'<div class="field-label">'+esc(label)+'</div></div>',controls]
 const deck=cards=>'<div class="fan">'+cards.map((c,i)=>{
  if(c==null)return '<span class="poker back"><i>OA</i></span>'
  const suit=Math.floor(c/13),rank=['A',2,3,4,5,6,7,8,9,10,'J','Q','K'][c%13]
  return '<span class="poker '+(suit%2?'heart':'')+'" style="animation-delay:'+i*70+'ms"><i>'+rank+'</i><b>'+['♠','♥','♣','♦'][suit]+'</b><i class="corner">'+rank+'</i></span>'
 }).join('')+'</div>'
 const mult=(s.factor||1).toFixed(2)+'×'
 const bank=s.level?move('Collect','Collect '+mult):''
 const symbol=(value,cls='')=>'<div class="mascot '+cls+'">'+esc(value)+'</div>'
 switch(id){
  case 'one-day':{
   const names=['North','South']
   return scene('day-room',`<div class="day-hands">${s.hands.map((hand,i)=>`<div class="${s.winner===i?'lit':''}"><b>${names[i]} · ${esc(s.labels?.[i]||'One up')}</b>${deck(hand)}</div>`).join('<i>VS</i>')}</div>`,
   s.labels?s.winner===2?'Tie · entry returned':names[s.winner]+' wins':'Select the stronger side',opt(...names))
  }
  case 'lucky-seven':{
   const bands=['Low','Seven','High']
   return scene('seven',`<div class="seven-halo">${deck([s.card])}</div><div class="ranks">${range(13).map((x,i)=>'<i class="'+(s.rank===i+1?'lit':'')+'">'+['A',2,3,4,5,6,7,8,9,10,'J','Q','K'][i]+'</i>').join('')}</div>`,s.rank?bands[s.result]+' · rank '+s.rank:'Low 2×  /  Seven 12×  /  High 2×',opt('Low','Seven','High'))
  }
  case 'quiz':{
   const score=s.log.filter(x=>x.ok).length
   return scene('quiz-box',`<div class="quiz-over">${[0,1,2].map(i=>'<b class="'+(s.log[i]?.ok?'good':s.log[i]?'miss':'')+'">'+(i+1)+'</b>').join('')}</div><h2>${esc(s.question||score+' / 3 correct')}</h2>${s.log.map(x=>'<small>'+(x.ok?'Correct':'Miss')+' · '+esc(x.answer)+'</small>').join('')}`,s.question?'Cricket knowledge · '+(s.log.length+1)+' of 3':'Quiz complete',opt(...(s.answers||[])))
  }
  case 'scripted':{
   const n=s.log.length
   return scene('lesson',`<strong>20% scripted success</strong><p>2 successes · 8 misses · No PTS used</p><div class="steps">${range(10).map(i=>`<i class="${i<n?s.log[i]?'good':'miss':''}">${i<n?s.log[i]?'Hit':'Miss':i+1}</i>`).join('')}</div>`,n===10?'Sequence complete':'Fixed sequence · '+n+' / 10',move('Next','Run step '+(n+1)))
  }
  case 'andar-bahar':{
   const side=n=>s.drawn?.filter((x,i)=>i%2===n).slice(-3)||[null]
   return scene('river', '<strong>Middle card</strong>'+deck([s.middle])+'<div class="duel-row"><div>Andar'+deck(side(0))+'</div><div>Bahar'+deck(side(1))+'</div></div>',s.drawn?['Andar','Bahar'][s.winner]+' · '+s.drawn.length+' cards':'Choose the first match',opt('Andar','Bahar'))
  }
  case 'patti-duel':case 'open-cards':{
   const open=id==='open-cards',names=open?['Top','Bottom']:['Red','Blue']
   return scene(open?'study table-study':'redblue table-match',s.hands.map((h,i)=>'<div class="rowhand"><b>'+names[i]+'</b>'+deck(h)+'<strong>'+esc(s.labels?.[i])+'</strong></div>').join(''),s.labels?s.winner===2?'Level hands':names[s.winner]+' wins':open?'Find the stronger hand':'Choose a seat',opt(...names))
  }
  case 'blackjack':
   return scene('felt','<strong>Dealer '+(s.dealerTotal??'')+'</strong>'+deck(s.dealer)+deck(s.hand),
    'Your hand · '+s.total+(s.total>21?' · Bust':''),s.total===21?move('Stand'):moves(['Hit','Stand']))
  case 'teen-patti':{
   const seats=s.hands.map((cards,i)=>'<div class="seat '+(s.winners?.includes(i)?'winner':'')+'"><b>'+['You','Ravi','Sneha','Arjun'][i]+'</b>'+deck(cards)+esc(s.labels?.[i])+'</div>')
   const dealing=!s.seen&&!s.winners
   const table='<div class="host-film"><video muted playsinline preload="metadata" poster="/card-studio/poster.jpg" src="'+dealerSource()+'"></video><span>Simulated · recorded</span><div class="cue"></div><div class="deal-progress"></div></div>'+
    '<div class="seats">'+seats.join('')+'</div>'+(s.winners?'<div class="patti-result">'+(s.folded?'Folded':s.winners.map(i=>['You','Ravi','Sneha','Arjun'][i]).join(' + ')+' · '+esc(s.labels[s.winners[0]]))+'</div>':'')
   return scene('patti'+(dealing?' dealing':''),table,s.folded?'You folded':s.winners?s.winners.map(i=>['You','Ravi','Sneha','Arjun'][i]).join(' + ')+' · '+s.labels[s.winners[0]]:s.seen?'Your cards · Choose Show or Fold':'Teen Patti · Four seats',moves(s.seen?['Show','Fold']:['Peek','Show']))
  }

  case 'extreme':{
   const seat=entered?s.seat:0
   const board=range(100,1).map(i=>`<i class="${i===seat?'mine ':''}${s.winners?.includes(i)?'win':''}">${i}</i>`).join('')
   return scene('draw-room',`<div class="odds-line"><b>100 seats</b>Simulated draw<b>5 winners</b></div><div class="seats100">${board}</div>`,
   s.winners?'Winners · '+s.winners.join(' / '):seat?'Seat '+seat+' · Draw locked':'Random seat · 20× base return',move('Reveal','Reveal all five'))
  }
  case 'baccarat':{
   const hand=(label,cards,pts)=>`<div class="bank-hand"><b>${label} <em>${pts??'–'}</em></b>${deck(cards||[null,null])}</div>`
   return scene('punto',hand('Player',s.player,s.p)+'<small>PUNTO BANCO</small>'+hand('Banker',s.banker,s.b),s.result? s.result+' · '+s.p+' : '+s.b:'Closest to nine',move('Player','Player 2×')+move('Tie','Tie 9×')+move('Banker','Banker 1.95×'))
  }
  case 'roulette':{
   const ring=[0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26]
   const grid=active?'<div class="number-felt">'+ring.slice().sort((a,b)=>a-b).map(x=>ring.indexOf(x)%2?button(x,'data-move="'+x+'"','red-pocket'):move(x)).join('')+'</div>':''
   return scene('europe',disc(ring,s.number==null?null:ring.indexOf(s.number),id)+grid,s.color?s.number+' · '+s.color:'1 zero · 37 pockets',moves(['Red','Black','Even','Odd']))
  }
  case 'spin':return scene('spin-hall',disc(['0',...range(12,1)],s.slot,id),s.result||'Gold 10×  /  Red or black 2×',moves(['Red','Black','Gold']))
  case 'wheel':return scene('festival',disc(range(6,1),s.slot,id),s.result?'Segment '+s.result:'Six segments · 5×',moves(range(6,1)))
  case 'dragon-tiger':
   return scene('beasts','<div class="duel-row"><div>Dragon'+deck([s.cards?.[0]])+'</div><b>VS</b><div>Tiger'+deck([s.cards?.[1]])+'</div></div>',s.result||'High card wins',moves(['Dragon','Tie','Tiger']))
  case 'slots':{
   const symbols=[sprite(0),sprite(3),sprite(1),portrait('memory'),portrait('trx'),'<b>7</b>']
   return scene('reel-game','<strong class="lucky">TRIPLE SEVEN</strong><div class="reel-box">'+(s.reels||[0,5,4]).map((n,i)=>'<span style="animation-delay:'+i*110+'ms">'+symbols[n]+'</span>').join('')+'</div><small>7 7 7 &nbsp; 50× &nbsp; • &nbsp; TRIPLE GEM &nbsp; 20×</small>',s.reels?['','Triple','Pair','No match'][new Set(s.reels).size]:'Match two or three symbols',move('Spin'))
  }
  case 'limbo':
   return scene('orbit',`<div class="capsule">${portrait('limbo')}<strong>${s.result?s.result.toFixed(2)+'×':'LIMBO'}</strong></div>`,s.target?'Target '+s.target+'×':'Choose your target',[1.5,2,3,5,10,20].map(n=>move(n,n+'×')).join(''))
  case 'coinflip':
   return scene('mint',`<div class="minted ${s.face?'flipped':''}">${portrait(s.face==='Tails'?'baccarat':'coinflip')}</div><strong>${s.face||'Heads or tails?'}</strong>`,'Streak '+s.level+' / 8',moves(['Heads','Tails'])+bank)
  case 'vortex':
   return scene('wormhole','<div class="nebula">'+portrait('vortex')+'</div><b class="warp">'+(s.failed?'Collapse':mult)+'</b>','Depth '+s.level+' / 8',move('Dive')+bank)
  case 'tower':{
   const floors=range(8).reverse().map(n=>'<div class="floor">'+range(3).map(i=>{
    if(n===s.level&&active)return move(i,'?')
    const tile=s.path?.[n]===i?portrait(s.failed&&n===s.level?'mines':'trx'):(Math.floor(100*1.45**(n+1))/100).toFixed(2)+'×'
    return '<span>'+tile+'</span>'
   }).join('')+'</div>').join('')
   return scene('towerfield',floors,s.failed?'Trap on floor '+(s.level+1):'Floor '+s.level+' / 8',bank)
  }
  case 'chicken-road-2':{
   const road=range(10).map(i=>`<div class="lane ${i<s.level?'clear':''}">${i===s.level?portrait(s.failed?'mines':id):i<s.level?i+1:'<i class="car" style="animation-delay:-'+(i*.28)+'s"></i>'}</div>`).join('')
   return scene('freeway','<div class="highway">'+road+'</div>',s.failed?'Collision':'Crossed '+s.level+' of 10 lanes',move('Cross')+bank)
  }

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
   return scene(classic?'sunset':'daylight',crash?'<strong>Grounded</strong>':plane,crash?'Flight ended':classic?(level+1)+'.00×':mult,choices)
  }

  case 'k3':
   return scene('dice-tray','<div class="cubes">'+(s.dice||[2,4,5]).map(dieFace).join('')+'</div>',s.dice?'Sum '+s.dice.reduce((a,b)=>a+b):'Choose a sum · 3 to 18',moves(range(16,3)))
  case '5d':
   return scene('draw-machine','<small>FIVE BALL DRAW</small><div class="globe">'+(s.digits||[5,8,1,6,3]).map((v,i)=>'<span style="animation-delay:'+i*100+'ms">'+v+'</span>').join('')+'</div>',entered&&!active?'Draw complete':'Pick one digit in the draw',moves(range(10)))
  case 'cricket':
   return scene('crease',stadium(s),s.last==null?'Choose your first shot':s.last<0?'Wicket':s.last+' runs',opt('Defend','Drive','Loft'))
  case 'fishing':
   return scene('reef','<div class="shoal">'+range(3).map((i)=>`<div class="${s.lane===i?'cast':''}">${s.fish===undefined||s.fish===i?portrait('fishing'):'<i class="bubbles"></i>'}<b>${['Left','Centre','Right'][i]}</b></div>`).join('')+'</div>',s.fish==null?'Cast into a lane':s.fish===s.lane?'Catch landed':'Missed the catch',opt('Left','Centre','Right'))
  case 'mines':
   return scene('gemvault',tileGrid(range(25).map(i=>({art:s.mines?.includes(i)?portrait('mines'):s.open?.includes(i)?portrait('trx'):'<i class="bevel"></i>',blocked:s.open?.includes(i),cls:s.mines?.includes(i)?'danger':s.open?.includes(i)?'revealed':''})),5,selection),s.open.length+' safe · 4 mines',s.open.length?move('Collect','Collect '+(1+s.open.length)+'×'):'')
  case 'plinko':{
   const pegs=range(9).map(row=>'<div class="peg-row">'+range(7+row).map((_,i)=>'<span class="peg '+(s.path?.[row]===i?'hit':'')+'" style="animation-delay:'+row*110+'ms"></span>').join('')+'</div>').join('')
   return scene('dropzone','<div class="plinko">'+pegs+'<div class="buckets">'+range(15).map(i=>`<b class="${s.slot===i?'landed':''}">${i<=4||i>=11?4:i===6||i===9?2:0}</b>`).join('')+'</div></div>',s.slot==null?'Choose a lane · 8 bounces':'Slot '+s.slot,[3,4,5].map((i,n)=>move(i,'Lane '+(n+1))).join(''))
  }
 }
}
