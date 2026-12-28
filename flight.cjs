// Independent server draw. No identity, wallet, or staff setting enters the calculation.
const {randomBytes,createHash}=require('node:crypto')
const hash=x=>createHash('sha256').update(x).digest('hex')
const factor=ms=>Math.floor(100*Math.exp(Math.max(0,ms)/6000))
// Rejection sampling avoids modulo bias. These fields are independent of entries and traffic.
function duration(seed){
 const bucket=parseInt(seed.slice(0,8),16),clock=parseInt(seed.slice(8,16),16)
 if(bucket>=4294967000||clock>=4294960000)return null
 return bucket%1000===0?24000+clock%1000:1800+clock%16000
}
function create(now=Date.now()){
 let seed,lifetime
 do{seed=randomBytes(32).toString('hex');lifetime=duration(seed)}while(lifetime===null)
 return {engine:'sky1',draw:2,seed,commit:hash(seed),launch:now+3000,lifetime,phase:'WAITING'}
}
function phase(s,now){
 return s.settled?'SETTLED':now<s.launch?'WAITING':now>=s.launch+s.lifetime?'FINISHED':'RUNNING'
}
function view(s,now=Date.now()){
 const status=phase(s,now)
 return {engine:s.engine,draw:s.draw||1,serverTime:now,phase:status,launch:s.launch,commit:s.commit,positions:s.positions,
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
  const positions=s.positions.map((p,i)=>i===index&&collected?{...p,elapsed,at:cents,paid:Math.floor(p.stake*cents/100)}:p)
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
module.exports={create,view,step,phase,duration}
