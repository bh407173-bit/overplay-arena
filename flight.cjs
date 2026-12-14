// Independent server draw. No identity, wallet, or staff setting enters the calculation.
const {randomBytes,createHash}=require('node:crypto')
const hash=x=>createHash('sha256').update(x).digest('hex')
const factor=ms=>Math.floor(100*Math.exp(Math.max(0,ms)/6000))
function create(now=Date.now()){
 const seed=randomBytes(32).toString('hex')
 const lifetime=1800+Math.floor(parseInt(seed.slice(0,8),16)/2**32*16000)
 return {engine:'sky1',seed,commit:hash(seed),launch:now+3000,lifetime,phase:'WAITING'}
}
function phase(s,now){
 return s.settled?'SETTLED':now<s.launch?'WAITING':now>=s.launch+s.lifetime?'FINISHED':'RUNNING'
}
function view(s,now=Date.now()){
 const status=phase(s,now)
 return {engine:s.engine,serverTime:now,phase:status,launch:s.launch,commit:s.commit,positions:s.positions,
  cents:s.cents??factor(Math.min(now-s.launch,s.lifetime)),
  ...(s.settled?{seed:s.seed,lifetime:s.lifetime,collected:s.collected,ended:s.ended}:{})}
}
function step(s,move,now=Date.now()){
 const status=phase(s,now)
 if(!['Sync','Collect',...(s.positions?['CollectB']:[])].includes(move)||status==='SETTLED')throw Error('Invalid flight action.')
 if(move!=='Sync'&&status==='WAITING')throw Error('Wait for takeoff.')
 if(status!=='FINISHED'&&move==='Sync')return {state:s,sync:true}
 const collected=status==='RUNNING'
 const elapsed=collected?now-s.launch:s.lifetime
 const cents=factor(elapsed)
 if(s.positions){
  const index=move==='CollectB'?1:0
  if(collected&&s.positions[index].paid!=null)throw Error('Already collected.')
  const positions=s.positions.map((p,i)=>i===index&&collected?{...p,at:cents,paid:Math.floor(p.stake*cents/100)}:p)
  const paid=positions.reduce((n,p)=>n+(p.paid||0),0)
  const total=positions[0].stake+positions[1].stake
  const state={...s,positions}
  if(collected&&positions.some(p=>p.paid==null))return {state,paid}
  return {state:{...state,settled:true,phase:'SETTLED',cents,ended:s.launch+elapsed,collected:paid>0,
   timeline:['WAITING','RUNNING','FINISHED','SETTLED']},paid,multiple:paid/total,win:paid===total?null:paid>total}
 }
 return {state:{...s,collected,cents,ended:s.launch+elapsed,phase:'SETTLED',settled:true,
   timeline:['WAITING','RUNNING','FINISHED','SETTLED']},multiple:collected?cents/100:0,win:collected}
}
module.exports={create,view,step,phase}
