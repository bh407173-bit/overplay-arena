const {randomInt, randomBytes, createHash}=require('node:crypto')
const sequence=n=>Array.from({length:n},(_,i)=>i+1)
function sample(n,k){
 const pool=sequence(n)
 return Array.from({length:k},()=>pool.splice(randomInt(pool.length),1)[0])
}
const reds=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36])
function baccarat(shoe){
 // One shuffled deck, zero-based card indices. Standard punto banco drawing rules.
 const player=[shoe[0],shoe[2]], banker=[shoe[1],shoe[3]]
 const value=c=>Math.min(10,1+c%13)%10
 const total=hand=>hand.reduce((a,c)=>a+value(c),0)%10
 const x=total(player),y=total(banker)
 if(Math.max(x,y)<8){
  if(x<=5)player.push(shoe[4])
  const z=player.length===3?value(shoe[4]):null
  const draw=z===null?y<=5:y<3||(y===3&&z!==8)||(y===4&&z>=2&&z<=7)||(y===5&&z>=4&&z<=7)||(y===6&&(z===6||z===7))
  if(draw)banker.push(shoe[player.length+2])
 }
 const p=total(player),b=total(banker)
 return {player,banker,p,b,result:p>b?'Player':p<b?'Banker':'Tie'}
}
const quiz=[
 ['How many legal deliveries make a standard over?',['Five','Six','Eight'],1],
 ['A ball clears the rope off the bat on the full. How many runs?',['Four','Five','Six'],2],
 ['What ends a partnership?',['A dot ball','A wicket','A wide'],1],
 ['How many wickets normally end an eleven-player innings?',['Ten','Eleven','Nine'],0],
 ['Which delivery does not count in the over?',['A wide','A single','A dot'],0],
 ['What is a hat-trick?',['Three sixes','Three maidens','Three wickets in consecutive deliveries'],2],
 ['How many overs per innings in a full T20?',['Ten','Twenty','Fifty'],1],
 ['Which statistic is measured in runs per 100 balls?',['Batting strike rate','Economy','Run rate'],0]
]
function init(id){
 if(id==='scripted')return {log:[]}
 if(id==='quiz')return {ids:sample(quiz.length,3).map(i=>i-1),log:[]}
 if(id==='lucky-seven')return {card:randomInt(52)}
 if(id==='one-day')return require('./pack.cjs').init('patti-duel')
 if(id==='baccarat')return baccarat(sample(52,6).map(x=>x-1))
 if(id==='roulette')return {number:randomInt(37)}
 // All 100 seats are simulated. One independent seat represents the entrant.
 const seat=randomInt(1,101),winners=sample(100,5).sort((a,b)=>a-b)
 const nonce=randomBytes(32).toString('hex')
 const commit=createHash('sha256').update([nonce,seat,...winners].join('|')).digest('hex')
 return {seat,winners,nonce,commit}
}
function view(id,state,done){
 if(id==='quiz'){
  const q=quiz[state.ids[state.log.length]]
  return {log:state.log,question:q?.[0],answers:q?.[1]}
 }
 if(done||id==='scripted')return state
 if(id==='one-day')return {hands:state.hands.map(([a])=>[a,null,null])}
 if(id==='extreme')return {seat:state.seat,commit:state.commit}
 return {}
}
function step(id,s,a){
 const settle=multiple=>({state:{...s,pick:a},win:multiple===1?null:multiple>1,multiple})
 if(id==='one-day')return require('./pack.cjs').step('patti-duel',s,a)
 if(id==='lucky-seven'&&[0,1,2].includes(a)){
  s.rank=s.card%13+1
  s.result=s.rank<7?0:s.rank===7?1:2
  return settle(s.result===a?a===1?12:2:0)
 }
 if(id==='quiz'&&[0,1,2].includes(a)&&s.log.length<3){
  const [question,answers,correct]=quiz[s.ids[s.log.length]]
  s.log.push({question,answer:answers[correct],ok:a===correct})
  return s.log.length===3?settle(s.log.filter(r=>r.ok).length>=2?2:0):{state:s}
 }
 if(id==='scripted'&&a==='Next'&&s.log.length<10){
  s.log.push([2,7].includes(s.log.length))
  return s.log.length===10?settle(1):{state:s}
 }
 if(id==='extreme'&&a==='Reveal')return settle(s.winners.includes(s.seat)?20:0)
 if(id==='baccarat'&&['Player','Tie','Banker'].includes(a))return settle(a===s.result?({Player:2,Tie:9,Banker:1.95})[a]:s.result==='Tie'?1:0)
 if(id==='roulette'){
  const n=s.number
  s.color=n===0?'Green':reds.has(n)?'Red':'Black'
  if(Number.isInteger(a)&&a>=0&&a<=36)return settle(a===n?36:0)
  if(['Black','Red','Even','Odd'].includes(a))return settle(n>0&&(a===s.color||a===(n%2?'Odd':'Even'))?2:0)
 }
 throw Error('Choose a valid move.')
}
module.exports={init,view,step,baccarat,supports:id=>['one-day','lucky-seven','quiz','scripted','extreme','baccarat','roulette'].includes(id)}
