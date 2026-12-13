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
function init(id){
 if(id==='baccarat')return baccarat(sample(52,6).map(x=>x-1))
 if(id==='roulette')return {number:randomInt(37)}
 // All 100 seats are simulated. One independent seat represents the entrant.
 const seat=randomInt(1,101),winners=sample(100,5).sort((a,b)=>a-b)
 const nonce=randomBytes(32).toString('hex')
 const commit=createHash('sha256').update([nonce,seat,...winners].join('|')).digest('hex')
 return {seat,winners,nonce,commit}
}
function view(id,state,done){
 if(done)return state
 if(id==='extreme')return {seat:state.seat,commit:state.commit}
 return {}
}
function step(id,s,a){
 const settle=multiple=>({state:{...s,pick:a},win:multiple===1?null:multiple>1,multiple})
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
module.exports={init,view,step,baccarat,supports:id=>['extreme','baccarat','roulette'].includes(id)}
