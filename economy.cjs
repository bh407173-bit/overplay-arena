const price=require('./public/returns.js')
const PICK='@picks'
const fallback=Object.freeze({rev:0,bps:0,cap:1000000,mode:'margin'})
const info={
 k3:'Three fair dice. Sums 3–18 have 1, 3, 6, 10, 15, 21, 25, 27, 27, 25, 21, 15, 10, 6, 3, 1 chances in 216 respectively.',
 '5d':'Five independent digits, each 0–9 equally likely. At least one match has probability 1 − 0.9⁵.',
 trx:'All ten final digits are equally likely. One pick wins 1 in 10.',
 spin:'13 equally likely slots. Six red, six black and one gold.',
 wheel:'Six equally likely wheel segments.',
 fishing:'Each of three lanes has a 1 in 3 chance of a catch.',
 plinko:'Eight fair left/right steps. For k right steps there are C(8,k) paths out of 256. Outer slots ≤4 or ≥11 pay more. Slots 6 and 9 also win.',
 flight:'Crash risks for climbs 1–5 are 25%, 32%, 39%, 46% and 53%. Land after a successful climb. The chance of surviving n climbs is the product of their survival rates.',
 'aviator-spribe':'A new independent draw per round. 999/1000 durations are uniform from 1,800 to 17,799 ms. 1/1000 are uniform from 24,000 to 24,999 ms and can reach 50×. Collect before the server deadline. All positions share the same flight and total cap. The animated preview never settles points.',
 mines:'Four mines among 25 tiles, uniformly placed without replacement. With k safe tiles open, the next safe probability is (21−k)/(25−k).',
 tower:'Each floor has one of three possible traps. Survival through n floors is (2/3)ⁿ.',
 coinflip:'Heads and tails are equally likely. The chance of n correct calls is (1/2)ⁿ.',
 'chicken-road-2':'Each lane independently has a 20% collision risk. Survival through n lanes is 0.8ⁿ.',
 vortex:'Each dive has a 35% collapse risk. Survival through n dives is 0.65ⁿ.',
 limbo:'For a target x, win probability is floor(970000/x)/1000000 from one uniform integer draw.',
 slots:'Three independent reels with six symbols each. Of 216 combinations, 90 are pairs, 4 ordinary triples, 1 diamond triple, 1 seven triple and 120 misses.',
 'dragon-tiger':'Two cards from one shuffled deck. Dragon and Tiger each win 8/17. Tie wins 1/17.',
 'lucky-seven':'Uniform rank. Low and high each occur 6/13. Seven occurs 1/13.',
 roulette:'37 equally likely pockets. A number wins 1/37. A colour or parity wins 18/37. Zero loses all outside choices.',
 extreme:'Exactly five different simulated seats out of 100 are selected uniformly. Your independent seat wins 5%, misses 95%.',
 scripted:'Free teaching sequence. Steps 3 and 8 succeed. Two of ten, scripted, with no PTS.',
 'teen-patti':'Twelve cards dealt without replacement to four equal seats. Showing every hand has an expected quarter share of the top prize before rounding. Ties share 4× equally. Folding returns zero.',
 'patti-duel':'Two equally likely seats. Each wins (1 − tie probability)/2. Equal ranked hands return the entry. One shuffled 52-card deck.',
 'one-day':'One card is visible per seat. The other four are a uniform sample without replacement from the remaining 50 cards. Strength depends on the cards shown. A tie returns the entry.',
 'open-cards':'Both hands visible. Picking the stronger hand always succeeds. On a tie either hand wins. Fresh shuffled deck for each deal.',
 'andar-bahar':'Three matching ranks among 51 positions. Andar wins on the first odd position and Bahar on even. Every set of three positions is equally likely.',
 blackjack:'Single 52-card deck without replacement. Each remaining card is equally likely. The dealer stands on 17. A push returns the entry. Strategy changes the win rate.',
 baccarat:'One shuffled 52-card deck with standard third-card rules. A tie refunds Player and Banker. Probabilities below enumerate all ordered deals.',
 quiz:'Three distinct questions sampled uniformly from eight. Two correct answers win. Blind random guessing succeeds 7/27. Skill changes that probability.',
 rummy:'One shuffled 52-card deck. Every remaining draw is equally likely. Discards and drawing choices affect success. Make a run or set in eight discards.',
 chess:'The opponent samples one legal move uniformly. Checkmate within 150 moves wins. No fixed win probability.',
 ludo:'Fair six-sided dice. The computer chooses uniformly among its unfinished tokens. Movement choices and captures affect the result.',
 snakes:'Two independent fair six-sided dice. You move first. Exact landing on 36 is required. Winning depends on the sequence of rolls.',
 rps:'Each opposing hand has probability 1/3. First to two wins. A game unresolved after 12 hands is lost.',
 cricket:'For each shot the seven equally likely results are listed below. Reach 14 before the second wicket or the end of six balls. Shot choices change your chances.',
 'super-over':'Choose a shot for each ball. Reach 20 in six balls with fewer than two wickets. Outcomes are sampled from the seven equally likely results for that shot.',
 penalty:'Keeper picks one of three directions uniformly. Score chance 2/3 each shot. At least three goals in five shots wins.',
 fruit:'Five equally probable symbols. Initial boards with starting matches are rejected. Cleared cells are sampled afresh. Swaps and cascades affect success.',
 memory:'Six pairs shuffled uniformly. A named unseen card is equally likely at any unseen location. Your memory and choices matter.',
 puzzle:'35 uniformly chosen legal moves from the solved board, excluding immediate reversals. Restore the board to succeed.',
 [PICK]:'Practice match results are determined by the recorded deliveries and toss. The displayed rate is a base return, not a prediction of probability. No fixed win probability. A void returns the full entry.'
}
for(const k of ['cricket','super-over'])info[k]+=' Shot 1 [0,1,1,2,2,3,W], shot 2 [0,2,2,4,4,6,W], shot 3 [0,4,6,6,6,W,W].'
const distributions={}
function line(id,name,key,weights,normalize=false){
 const total=weights.reduce((v,x)=>v+x[1],0)
 const push=weights.find(x=>x[0]===100)?.[1]||0
 const weighted=weights.reduce((v,[base,w])=>v+(base===100?0:base*w),0)
 const win=weights.reduce((v,[base,w])=>v+(base>100?w:0),0)
 ;(distributions[id]??=[]).push({name,key,weights,total,push,weighted,win,normalize})
}
function single(id,name,key,hits,total,base,normalize=true){
 line(id,name,key,[[base,hits],[0,total-hits]],normalize)
}
const dice=[1,3,6,10,15,21,25,27,27,25,21,15,10,6,3,1]
dice.forEach((n,i)=>single('k3','Sum '+(i+3),i+3,n,216,500))
single('5d','Any digit',null,40951,100000,200)
single('trx','Any digit',null,1,10,800)
single('spin','Red or black',null,6,13,200)
single('spin','Gold','Gold',1,13,1000)
single('wheel','Any segment',null,1,6,500)
single('fishing','Any lane',null,1,3,300)
single('extreme','Your seat',null,5,100,2000)
single('dragon-tiger','Either side',null,8,17,200)
single('dragon-tiger','Tie','Tie',1,17,800)
single('lucky-seven','High or low',null,6,13,200)
single('lucky-seven','Seven',1,1,13,1200)
single('roulette','Colour or parity',null,18,37,200)
single('roulette','Single number','number',1,37,3600)
single('penalty','Five shots',null,192,243,200)
line('slots','Single spin',null,[[0,120],[200,90],[1000,4],[2000,1],[5000,1]],true)
for(const x of [1.5,2,3,5,10,20])single('limbo',x+'× target',x,Math.floor(970000/x),1000000,100*x)
for(const x of [3,4,5]){
 const buckets=[0,0,0]
 ;[1,8,28,56,70,56,28,8,1].forEach((n,i)=>{
  const k=x+i
  buckets[k<=4||k>=11?2:k===6||k===9?1:0]+=n
 })
 line('plinko','Lane '+(x-2),x,buckets.map((n,i)=>[i*200,n]),true)
}
let odd=0
for(let i=1;i<=49;i+=2)odd+=(51-i)*(50-i)/2
single('andar-bahar','Andar',0,odd,20825,200)
single('andar-bahar','Bahar',1,20825-odd,20825,200)
// Two disjoint hands. For each distinct rank triple there are 1,536 equal
// flush-status suit assignments. A pair and kicker has 72 per ordered rank pair.
const tied=286*1536+13*12*72, decisive=(22100*18424-tied)/2
line('patti-duel','Either seat',null,[[200,decisive],[100,tied],[0,decisive]],true)
let survive=1
for(let n=1;n<=5;n++){
 survive*=75-(n-1)*7
 single('flight','Land at '+n,n,survive,100**n,100*(n+1))
}
const chooseFour=n=>n*(n-1)*(n-2)*(n-3)/24
for(let n=1;n<=21;n++){
 single('mines','Collect at '+n,n,chooseFour(25-n),chooseFour(25),100*(n+1))
}
for(const [id,num,den,b,max] of [['tower',2,3,1.45,8],['coinflip',1,2,1.95,8],['chicken-road-2',4,5,1.32,10],['vortex',13,20,1.5,8]]){
 for(let n=1;n<=max;n++)single(id,'Collect at '+n,n,num**n,den**n,Math.floor(b**n*100))
}
for(const t of [1200,4200,6600,9700,13850,17799,23473,24500]){
 single('aviator-spribe','Collect at '+(t/1000)+' s',t,price.survivors(t),16000000,Math.floor(100*Math.exp(t/6000)))
}
single('quiz','Blind guesses',null,7,27,200,false)
let rps=0
for(let n=2;n<=12;n++)rps+=(n-1)**2*3**(12-n)
single('rps','Up to 12 hands',null,rps,3**12,200)
// Enumerated from all 52P6 orders with the one-deck third-card rules.
const bank=6737232640,player=6548674432,tie=1372227328
line('baccarat','Player','Player',[[200,player],[100,tie],[0,bank]],true)
line('baccarat','Banker','Banker',[[195,bank],[100,tie],[0,player]],true)
line('baccarat','Tie','Tie',[[900,tie],[0,player+bank]],true)
function targetable(id){return !!distributions[id]?.every(x=>x.normalize)}
function rules(id,terms){
 const models=distributions[id]||[]
 return {...terms,odds:info[id]||'Outcome depends on play. No fixed probability model published.',targetable:targetable(id),
  lines:models.map(m=>{
   const weights=m.weights.filter(x=>x[1]>0).map(([base,w])=>[price(terms,100,base,m),w/m.total])
   const rtp=weights.reduce((a,[p,f])=>a+p*f,0)
   return {name:m.name,win:m.win/m.total,rtp,weights}
  })}
}
function calculate(round,result,move){
 const {stake,template:id,economy:t}=round
 const done=result.multiple!==undefined
 if(result.state.positions&&t){
  let paid=0
  // A second collection can consume only the remaining shared cap.
  for(const [i,x] of result.state.positions.entries()){
   const previous=round.state.positions[i]
   if(previous.paid!=null)paid+=previous.paid
   else if(x.paid!=null){
    x.base=x.paid
    x.paid=Math.min(t.cap-round.reward,price.flight(t,x.stake,x.base,x.elapsed))
    paid+=x.paid
   }
  }
  return {reward:paid,done,base:result.state.positions.reduce((a,x)=>a+(x.base??x.paid??0),0)}
 }
 const base=result.paid??(done?Math.floor(stake*result.multiple+1e-9):round.reward)
 if(!done)return {reward:base,done,base}
 if(id==='aviator-spribe'&&round.state.engine){
  const elapsed=result.state.ended-result.state.launch
  return {reward:price.flight(t,stake,base,elapsed),done,base}
 }
 const key=id==='mines'?result.state.open.length:id==='flight'||['coinflip','tower','chicken-road-2','vortex'].includes(id)?result.state.level:id==='roulette'&&typeof move==='number'?'number':move
 const lines=distributions[id]||[]
 const model=lines.find(x=>x.key===key)||lines.find(x=>x.key===null)
 if(base&&t?.mode==='target'&&(!model||stake!==100))throw Error('Missing payout model.')
 return {reward:price(t,stake,base,model),done,base}
}
function compute(round,result,move){
 const priced=calculate(round,result,move)
 const {done,reward}=priced
 const won=!done?null:round.economy&&round.stake?(reward===round.stake?null:reward>round.stake):result.win
 return {...priced,won}
}
module.exports={price,PICK,fallback,rules,compute,targetable,info,distributions,line}
