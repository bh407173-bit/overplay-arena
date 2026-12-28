const {randomInt} = require('node:crypto')
const {Chess} = require('chess.js')

const rows = [
 ['k3','K3 Dice','Number Puzzles','⚄','Pick the sum of three dice.','logo-k333.webp'],
 ['5d','5D Numbers','Number Puzzles','5','Choose a digit that will appear in the five reels.'],
 ['flight','Flight Challenge','Arcade','✈','Keep climbing or land. Each climb puts your run at risk.','aviator.png'],
 ['spin','Spin Challenge','Arcade','◉','Choose red, black or gold before the roulette wheel spins.','rou.png'],
 ['trx','TRX Number Challenge','Number Puzzles','◇','Pick the final digit of the generated round code.','trxh.webp'],
 ['fishing','Fishing','Fishing Games','🐟','Cast into a lane and reel in the catch.','fishing.webp'],
 ['rummy','Rummy','Card Games','♠','Draw a card, then discard to make a three-card run or set.'],
 ['ludo','Ludo','Board Games','♟','Race two tokens to the finish before your opponent.'],
 ['mines','Mines','Arcade','◆','Reveal safe tiles, then collect before uncovering a mine.'],
 ['plinko','Plinko','Arcade','●','Choose a drop lane. Follow the ball through eight rows of pegs.'],
 ['snakes','Snakes and Ladders','Board Games','🐍','Roll the dice and race the computer to square 36.'],
 ['chess','Chess','Board Games','♞','Play white against the computer. Select a piece and its destination.'],
 ['rps','Rock Paper Scissors','Skill Games','✊','Win two hands before your opponent does.'],
 ['cricket','Cricket Challenge','Cricket','🏏','Chase 14 runs in six balls. Choose a shot for each delivery.'],
 ['super-over','Super Over','Cricket','⚡','Score 20 off six balls. Two wickets end the chase.'],
 ['penalty','Penalty Shootout','Virtual Sports','⚽','Place five shots. Score three goals to win.'],
 ['fruit','Fruit Matching','Arcade','🍒','Select adjacent fruit to make three in a row. Make three matches.'],
 ['memory','Memory Cards','Card Games','▦','Find all six pairs within 16 flips.'],
 ['puzzle','Number Puzzle','Number Puzzles','▩','Slide tiles to restore the numbered board.'],
 ['wheel','Wheel Challenge','Arcade','✺','Pick one of six numbered wheel segments.'],
 ['aviator-spribe','Flight Multiplier','Arcade','✈','Start a timed flight. Collect after launch and before the flight ends. The server receives your action before awarding PTS. 99.9% last 1.8–17.799 seconds. 0.1% last 24–24.999 seconds and reach 50× if still running.','aviator.png'],
 ['teen-patti','Teen Patti','Card Games','♠','Play three cards against three virtual seats. Peek, then show or fold. Trail beats pure sequence, sequence, flush, pair and high card. A-K-Q is highest, A-2-3 lowest.'],
 ['limbo','Limbo','Arcade','🚀','Choose a target. If the rocket reaches it, collect the target multiplier.'],
 ['chicken-road-2','Chicken Road 2','Arcade','🐔','Cross up to ten lanes. Each has a 20% risk of collision. Collect between crossings.'],
 ['vortex','Vortex','Arcade','🌀','Dive through the rings. Each dive can collapse the vortex. Collect your multiplier before it closes.'],
 ['dragon-tiger','Dragon Tiger','Card Games','🐉','Choose the higher card or a tie. Aces are low and suits do not break ties.'],
 ['blackjack','Blackjack','Card Games','♣','Hit or stand. Beat the dealer without going above 21. Dealer stands on 17. Equal totals return the stake.'],
 ['slots','Slots','Arcade','🎰','Spin three reels. A pair returns 2×, a triple 10×, three diamonds 20× and three sevens 50×.'],
 ['coinflip','Coin Flip','Arcade','🪙','Call heads or tails. Collect after a correct call or continue your streak for up to eight flips.'],
 ['tower','Tower','Arcade','🏰','Pick one of three tiles on each floor. Avoid the trap, then collect or climb up to eight floors.']
,['patti-duel','Teen Patti 20–20','Card Games','','Choose either seat before reveal. Best three-card hand wins 2×. Ties return the entry.'],
 ['open-cards','Open Cards','Card Games','','Compare the face-up hands and pick the stronger one. Either is valid on a tie. A correct pick returns 2×.'],
 ['andar-bahar','Andar Bahar','Card Games','','Choose a side. Cards alternate from Andar. The first card matching the middle rank wins 2×.'],
 ['one-day','One Day Teen Patti','Card Games','','Two three-card hands, with one card visible per side. Predict the stronger hand before the final two cards turn. Classic hand rankings. A win returns 2×, a tie returns the entry.'],
 ['lucky-seven','Lucky 7','Card Games','','Predict the rank of one uniformly drawn card. Ace counts as 1 and King as 13. Low (A–6) or High (8–K) returns 2×. A seven returns 12× on Seven only.'],
 ['quiz','Cricket Knowledge','Cricket','','Face three questions. Answer at least two correctly for a 2× return. After each choice the correct answer appears on the board.'],
 ['scripted','Scripted Ten','Skill Games','','Free demonstration. A fixed ten-round sequence succeeds twice, on rounds 3 and 8. Eight rounds miss. This is a 20% scripted example with zero points at risk.'],
 ['extreme','Extreme 100','Arcade','','Optional tournament. Five winning seats are drawn uniformly without replacement among 100 simulated seats. Your random seat wins 20× including entry, or loses the entry. Win 5%, loss 95%. The draw is fixed on entry.'],
 ['baccarat','Baccarat','Card Games','','Pick the hand closest to 9, or a tie. Aces count 1, tens and faces 0. Only the last digit counts. Third cards are automatic. Player returns 2×, Banker 1.95×, Tie 9×. A tie returns other entries.'],
 ['roulette','European Roulette','Arcade','','Pick a number from 0 to 36 for a 36× return, or a colour or parity for 2×. Zero loses all colour and parity picks. One independent spin per round.']
]
const tables = require('./tables.cjs')
const pack = require('./pack.cjs')
const games = Object.fromEntries(rows.map(([id,name,category,icon,help,art])=>[id,{id,name,category,icon,help,art}]))
const shuffle = items => {
 const copy = [...items]
 for(let i=copy.length-1;i>0;i--){
   const j=randomInt(i+1)
   ;[copy[i],copy[j]]=[copy[j],copy[i]]
 }
 return copy
}
const range = (n,start=0)=>Array.from({length:n},(_,i)=>i+start)
const die = ()=>randomInt(1,7)
const fruit = ['🍒','🍋','🍇','🍊','🍉']
function adjacent(a,b,width){
 return Math.abs(Math.floor(a/width)-Math.floor(b/width))+Math.abs(a%width-b%width)===1
}
function matches(board){
 const found=new Set()
 for(let i=0;i<board.length;i++){
  if(i%5<3 && board[i]===board[i+1] && board[i]===board[i+2]) [i,i+1,i+2].forEach(x=>found.add(x))
  if(i<15 && board[i]===board[i+5] && board[i]===board[i+10]) [i,i+5,i+10].forEach(x=>found.add(x))
 }
 return found
}
function fruitBoard(){
 let board
 do { board=range(25).map(()=>fruit[randomInt(fruit.length)]) } while(matches(board).size)
 return board
}
function init(id){
 if(id==='aviator-spribe')return require('./flight.cjs').create()
 if(tables.supports(id))return tables.init(id)
 if(pack.supports(id))return pack.init(id)
 switch(id){
  case 'flight': return {level:0}
  case 'mines': return {mines:shuffle(range(25)).slice(0,4),open:[]}
  case 'memory': return {deck:shuffle([...range(6),...range(6)]), open:[], matched:[], flips:0}
  case 'puzzle': {
   const board=[1,2,3,4,5,6,7,8,0]
   let current=8, previous
   for(let i=0;i<35;i++){
    const next=shuffle(range(9).filter(x=>x!==previous && adjacent(x,current,3)))[0]
    ;[board[current],board[next]]=[board[next],board[current]]
    previous=current
    current=next
   }
   return {board,moves:0}
  }
  case 'fruit': return {board:fruitBoard(),score:0,moves:0}
  case 'chess': return {fen:new Chess().fen(),moves:0}
  case 'ludo': return {player:[0,0],cpu:[0,0],roll:die()}
  case 'snakes': return {player:0,cpu:0}
  case 'rummy': {
   const deck=shuffle(range(52))
   return {hand:deck.splice(0,3), deck, discard:deck.pop(), turn:0}
  }
  case 'rps': return {player:0,cpu:0, turns:0}
  case 'cricket': case 'super-over': return {runs:0,wickets:0,balls:0}
  case 'penalty': return {goals:0,shots:0}
  default: return {}
 }
}
function view(id,s,done){
 if(s.engine==='sky1')return require('./flight.cjs').view(s)
 if(tables.supports(id))return tables.view(id,s,done)
 if(pack.supports(id))return pack.view(id,s,done)
 const {mines,deck,...rest}=s
 if(id==='memory') return {...rest,board:deck.map((v,i)=>s.open.includes(i)||s.matched.includes(i)?v:null)}
 if(id==='mines' && done) return {...rest,mines}
 return rest
}
const ongoing = (state)=>({state})
const finish = (state,win,multiple=2)=>({state,win,multiple:win?multiple:0})
function requireChoice(options,choice){
 if(!options.includes(choice)) throw new Error('Choose a valid move.')
}
function step(id,s,a){
 if(s.engine==='sky1')return require('./flight.cjs').step(s,a)
 if(tables.supports(id))return tables.step(id,s,a)
 if(pack.supports(id))return pack.step(id,s,a)
 switch(id){
  case 'k3': {
   requireChoice(range(16,3),a)
   const dice=[die(),die(),die()]
   return finish({dice},dice.reduce((x,y)=>x+y,0)===a,5)
  }
  case '5d': case 'trx': {
   requireChoice(range(10),a)
   const digits=range(id==='5d'?5:8).map(()=>randomInt(10))
   return finish({digits},id==='5d'?digits.includes(a):digits.at(-1)===a,id==='5d'?2:8)
  }
  case 'wheel': case 'spin': {
   const options=id==='wheel'?range(6,1):['Red','Black','Gold']
   requireChoice(options,a)
   const slot=randomInt(id==='wheel'?6:13)
   const result=id==='wheel'?slot+1:slot===0?'Gold':slot%2?'Red':'Black'
   return finish({result,slot},result===a,id==='wheel'?5:a==='Gold'?10:2)
  }
  case 'flight':
   requireChoice(['Climb','Land'],a)
   if(a==='Land') {
    if(!s.level) throw new Error('Climb before landing.')
    return finish(s,true,s.level+1)
   }
   if(randomInt(100)<25+s.level*7) return finish({...s,crashed:true},false)
   s.level++
   return s.level===5?finish(s,true,6):ongoing(s)
  case 'fishing': {
   requireChoice(range(3),a)
   const fish=randomInt(3)
   return finish({fish,lane:a},fish===a,3)
  }
  case 'plinko': {
   requireChoice(range(3,3),a)
   const path=[a]
   for(let i=0;i<8;i++) path.push(path.at(-1)+randomInt(2))
   const slot=path.at(-1)
   return finish({path,slot},slot===6 || slot===9 || slot<=4 || slot>=11,slot<=4||slot>=11?4:2)
  }
  case 'mines':
   if(a==='Collect' && s.open.length) return finish(s,true,s.open.length+1)
   requireChoice(range(25).filter(x=>!s.open.includes(x)),a)
   if(s.mines.includes(a)) return finish({...s,hit:a},false)
   s.open.push(a)
   return s.open.length===21?finish(s,true,22):ongoing(s)
  case 'memory': {
   if(s.open.length===2) s.open=[]
   requireChoice(range(12).filter(x=>!s.open.includes(x)&&!s.matched.includes(x)),a)
   s.open.push(a)
   s.flips++
   if(s.open.length===2 && s.deck[s.open[0]]===s.deck[s.open[1]]) s.matched.push(...s.open)
   if(s.matched.length===12) return finish(s,true)
   return s.flips>=16?finish(s,false):ongoing(s)
  }
  case 'puzzle': {
   const blank=s.board.indexOf(0)
   requireChoice(range(9).filter(x=>adjacent(x,blank,3)),a)
   ;[s.board[a],s.board[blank]]=[s.board[blank],s.board[a]]
   s.moves++
   return s.board.join('')==='123456780'?finish(s,true):ongoing(s)
  }
  case 'fruit': {
   if(!Array.isArray(a)||a.length!==2||a.some(x=>!Number.isInteger(x)||x<0||x>=25)||!adjacent(...a,5)) throw new Error('Choose adjacent fruit.')
   const [x,y]=a
   ;[s.board[x],s.board[y]]=[s.board[y],s.board[x]]
   const found=matches(s.board)
   s.moves++
   if(!found.size) [s.board[x],s.board[y]]=[s.board[y],s.board[x]]
   else {
    s.score++
    let clear=found
    for(let pass=0;clear.size && pass<10;pass++){
     clear.forEach(i=>s.board[i]=fruit[randomInt(fruit.length)])
     clear=matches(s.board)
    }
    if(clear.size) s.board=fruitBoard()
   }
   return s.score>=3?finish(s,true):s.moves>=15?finish(s,false):ongoing(s)
  }
  case 'rummy':
   if(s.hand.length===3){
    requireChoice(['Draw','Take discard'],a)
    s.hand.push(a==='Draw'?s.deck.pop():s.discard)
   } else {
    requireChoice(range(4),a)
    s.discard=s.hand.splice(a,1)[0]
    const ranks=s.hand.map(x=>x%13).sort((x,y)=>x-y)
    const suits=s.hand.map(x=>Math.floor(x/13))
    const won=ranks[0]===ranks[2] || (suits.every(x=>x===suits[0])&&ranks[1]===ranks[0]+1&&ranks[2]===ranks[0]+2)
    if(won) return finish(s,true)
    if(++s.turn>=8) return finish(s,false)
   }
   return ongoing(s)
  case 'rps': {
   requireChoice(range(3),a)
   const opponent=randomInt(3)
   s.last=[a,opponent]
   s.turns++
   if((a-opponent+3)%3===1) s.player++
   if((opponent-a+3)%3===1) s.cpu++
   return s.player===2?finish(s,true):s.cpu===2||s.turns===12?finish(s,false):ongoing(s)
  }
  case 'cricket': case 'super-over': {
   requireChoice(range(3),a)
   const pools=[[0,1,1,2,2,3,-1],[0,2,2,4,4,6,-1],[0,4,6,6,6,-1,-1]]
   const pool=pools[a]
   s.last=pool[randomInt(pool.length)]
   s.balls++
   if(s.last<0)s.wickets++
   else s.runs+=s.last
   return s.runs>=(id==='cricket'?14:20)?finish(s,true):s.balls>=6||s.wickets>=2?finish(s,false):ongoing(s)
  }
  case 'penalty':
   requireChoice(range(3),a)
   s.keeper=randomInt(3)
   s.target=a
   s.shots++
   if(a!==s.keeper)s.goals++
   return s.shots===5?finish(s,s.goals>=3):ongoing(s)
  case 'snakes': {
   requireChoice(['Roll'],a)
   const jumps={3:12,8:18,15:27,24:34,17:7,22:11,29:19,33:23}
   const move=(pos,roll)=>pos+roll>36?pos:jumps[pos+roll]??pos+roll
   s.rolls=[die(),die()]
   s.player=move(s.player,s.rolls[0])
   if(s.player===36)return finish(s,true)
   s.cpu=move(s.cpu,s.rolls[1])
   return s.cpu===36?finish(s,false):ongoing(s)
  }
  case 'ludo': {
   requireChoice([0,1],a)
   if(s.player[a]>=16)throw new Error('That token is home.')
   s.player[a]=Math.min(16,s.player[a]+s.roll)
   if(s.player[a]<16) s.cpu=s.cpu.map(x=>x===s.player[a]?0:x)
   if(s.player.every(x=>x===16))return finish(s,true)
   const available=[0,1].filter(i=>s.cpu[i]<16)
   const idx=available[randomInt(available.length)]
   s.cpu[idx]=Math.min(16,s.cpu[idx]+die())
   if(s.cpu[idx]<16) s.player=s.player.map(x=>x===s.cpu[idx]?0:x)
   s.roll=die()
   return s.cpu.every(x=>x===16)?finish(s,false):ongoing(s)
  }
  case 'chess': {
   const game=new Chess(s.fen)
   if(typeof a!=='string'||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(a))throw new Error('Select a piece and a destination.')
   try {game.move({from:a.slice(0,2),to:a.slice(2,4),promotion:a[4]||'q'})}
   catch {throw new Error('Illegal chess move.')}
   s.moves++
   if(game.isGameOver()) return finish({...s,fen:game.fen()},game.isCheckmate())
   const moves=game.moves({verbose:true})
   game.move(moves[randomInt(moves.length)])
   s.fen=game.fen()
   return game.isGameOver()||s.moves>=150?finish(s,false):ongoing(s)
  }
  default: throw new Error('Game unavailable.')
 }
}
module.exports={games,init,view,step}
