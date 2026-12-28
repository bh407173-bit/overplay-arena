// Exercise one complete game per server engine, using each game's public state.
const {games,init,view,step}=require('../games.cjs')
const econ=require('../economy.cjs')
const {Chess}=require('chess.js')
const assert=require('node:assert/strict')
function solution(board){
 const q=[[board,[]]],keys=new Set([board.join('')])
 for(let i=0;i<q.length;i++){
  const [v,path]=q[i],n=v.indexOf(0)
  if(v.join('')==='123456780')return path
  for(const a of [n+1,n-1,n+3,n-3]){
   if(a<0||a>8||Math.abs(a-n)===1&&Math.floor(a/3)!==Math.floor(n/3))continue
   const next=v.slice();next[n]=v[a];next[a]=0
   const key=next.join('')
   if(keys.has(key))continue
   keys.add(key);q.push([next,[...path,a]])
  }
 }
 throw Error('No solution')
}
const single={k3:11,'5d':2,spin:'Gold',trx:0,fishing:0,plinko:3,snakes:'Roll',rps:1,cricket:1,'super-over':2,penalty:1,fruit:[1,2],wheel:1,limbo:2,'dragon-tiger':'Tiger',blackjack:'Stand',slots:'Spin','open-cards':0,'patti-duel':1,'andar-bahar':0,baccarat:'Banker',roulette:0,'one-day':1,'lucky-seven':1,quiz:0,scripted:'Next',extreme:'Reveal'}
const paths={flight:['Climb','Land'],'teen-patti':['Peek','Show'],'chicken-road-2':['Cross','Collect'],tower:[2,'Collect'],mines:[0,'Collect'],coinflip:['Tails','Collect'],vortex:['Dive','Collect']}
for(const id of Object.keys(games)){
 let s=init(id),end
 if(id==='puzzle')paths.puzzle=solution(s.board)
 for(let i=0;i<500&&!end;i++){
  const v=view(id,s,false)
  let a=paths[id]?.[i]??single[id]
  if(id==='chess'){
   const m=new Chess(v.fen).moves({verbose:true})[0]
   a=m.from+m.to+(m.promotion||'')
  }
  if(id==='ludo')a=v.player.findIndex(x=>x<16)
  if(id==='rummy')a=v.hand.length===3?'Draw':1
  if(id==='memory')a=v.board.findIndex(x=>x==null)
  const r=id==='aviator-spribe'?require('../flight.cjs').step(s,'Collect',s.launch+100):step(id,s,a)
  s=r.state
  if(r.multiple!==undefined){
   end=r
   for(const mode of econ.targetable(id)?['target','margin']:['margin']){
    const economy={mode,cap:221,rev:1,bps:575}
    const res=econ.compute({state:s,template:id,stake:id==='scripted'?0:100,economy,reward:0},r,a)
    assert.ok(res.done&&res.reward>=0&&res.reward<=221,id)
   }
  }
 }
 assert.ok(end&&Number.isFinite(end.multiple)&&end.multiple>=0,id)
 assert.ok([true,false,null].includes(end.win),id)
 assert.ok(view(id,end.state,true))
 console.log('PASS end state',id)
}
