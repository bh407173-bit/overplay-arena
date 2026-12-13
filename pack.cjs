const {randomInt}=require('node:crypto')
const previousAliases={
 'aviator-spribe':'flight','teen-patti':'rummy',limbo:'wheel','chicken-road-2':'flight',
 vortex:'spin','dragon-tiger':'spin',blackjack:'rummy',slots:'spin',coinflip:'spin',tower:'flight'
}
const variants=['patti-duel','andar-bahar','open-cards']
const supports=id=>variants.includes(id)||Object.hasOwn(previousAliases,id)
function draw(n){
 const deck=Array.from({length:52},(_,i)=>i)
 return Array.from({length:n},()=>deck.splice(randomInt(deck.length),1)[0])
}
function init(id){
 if(id==='andar-bahar')return {middle:randomInt(52)}
 if(variants.includes(id)){const d=draw(6);return {hands:[d.slice(0,3),d.slice(3)]}}
 switch(id){
  case 'blackjack':{
   const [one,two,up,down]=draw(4)
   return {hand:[one,two],dealer:[up,down]}
  }
  case 'teen-patti':{
   const cards=draw(12)
   return {hands:[0,3,6,9].map(i=>cards.slice(i,i+3)),seen:false}
  }
  case 'tower':case 'coinflip':case 'chicken-road-2':case 'aviator-spribe':case 'vortex':
   return {path:[],level:0,factor:1}
  default:return {}
 }
}
function total(hand){
 let aces=hand.filter(x=>x%13===0).length
 let score=hand.reduce((n,x)=>n+Math.min(10,x%13+1),0)
 return aces&&score<=11?score+10:score
}
function view(id,s,done){
 if(id==='patti-duel'&&!done)return {hands:[[null,null,null],[null,null,null]]}
 if(id==='blackjack')return {hand:s.hand,total:total(s.hand),dealer:done?s.dealer:[s.dealer[0],null],dealerTotal:done?total(s.dealer):null,push:s.push}
 if(id==='teen-patti'&&!done)return {seen:s.seen,hands:s.hands.map((hand,i)=>i===0&&s.seen?hand:[null,null,null])}
 return s
}
function rank(hand){
 const values=hand.map(x=>x%13===0?14:x%13+1).sort((a,b)=>b-a)
 const [a,b,c]=values
 const flush=hand.every(x=>Math.floor(x/13)===Math.floor(hand[0]/13))
 const run=a===14&&b===3&&c===2?3:a===b+1&&b===c+1?a:0
 const pair=a===b||b===c
 const kind=a===c?5:run&&flush?4:run?3:flush?2:pair?1:0
 const tie=run?[run]:pair?[b,a===b?c:a]:values
 return {name:['High card','Pair','Flush','Sequence','Pure sequence','Trail'][kind],
  value:kind*4096+tie[0]*256+(tie[1]||0)*16+(tie[2]||0)}
}
function end(state,multiple){
 return {state,win:multiple===1?null:multiple>1,multiple}
}
function check(ok){if(!ok)throw new Error('Choose an available move.')}
function step(id,s,a){
 if(variants.includes(id)){
  check(a===0||a===1)
  if(id==='andar-bahar'){
   const d=draw(52).filter(n=>n!==s.middle)
   const ix=d.findIndex(n=>n%13===s.middle%13)
   return end({...s,drawn:d.slice(0,ix+1),winner:ix%2,pick:a},ix%2===a?2:0)
  }
  const ranks=s.hands.map(rank)
  const delta=ranks[0].value-ranks[1].value
  const winner=delta>0?0:delta<0?1:2
  return end({...s,labels:ranks.map(r=>r.name),winner,pick:a},winner===2?(id==='open-cards'?2:1):winner===a?2:0)
 }
 switch(id){
  case 'teen-patti':{
   if(a==='Peek'&&!s.seen){s.seen=true;return {state:s}}
   check(['Show','Fold'].includes(a))
   const ranks=s.hands.map(rank),best=Math.max(...ranks.map(r=>r.value))
   s.labels=ranks.map(r=>r.name)
   s.winners=ranks.flatMap((r,i)=>r.value===best?[i]:[])
   s.folded=a==='Fold'
   return end(s,!s.folded&&s.winners.includes(0)?4/s.winners.length:0)
  }
  case 'blackjack':{
   check(a==='Stand'||(a==='Hit'&&total(s.hand)<21))
   const deck=Array.from({length:52},(_,i)=>i).filter(c=>!s.hand.includes(c)&&!s.dealer.includes(c))
   const take=()=>deck.splice(randomInt(deck.length),1)[0]
   if(a==='Hit'){
    s.hand.push(take())
    if(total(s.hand)<21)return {state:s}
   }
   const player=total(s.hand)
   if(player>21)return end(s,0)
   while(total(s.dealer)<17)s.dealer.push(take())
   const house=total(s.dealer)
   s.push=house===player
   return end(s,s.push?1:house>21||player>house?2:0)
  }
  case 'dragon-tiger':{
   check(['Dragon','Tiger','Tie'].includes(a))
   const cards=draw(2),delta=cards[0]%13-cards[1]%13
   const result=delta===0?'Tie':delta>0?'Dragon':'Tiger'
   return end({cards,result},result===a?(a==='Tie'?8:2):0)
  }
  case 'slots':{
   check(a==='Spin')
   const reels=[randomInt(6),randomInt(6),randomInt(6)]
   const different=new Set(reels).size
   return end({reels},different===3?0:different===2?2:reels[0]===5?50:reels[0]===4?20:10)
  }
  case 'limbo':{
   check([1.5,2,3,5,10,20].includes(a))
   const result=Math.min(100,Math.max(1,Math.floor(97_000_000/randomInt(1,1_000_001))/100))
   return end({target:a,result},result>=a?a:0)
  }
 }
 if(a==='Collect'&&s.level>0)return end(s,s.factor)
 const rules={
  tower:[[0,1,2],1.45,8],
  coinflip:[['Heads','Tails'],1.95,8],
  'chicken-road-2':[['Cross'],1.32,10],
  vortex:[['Dive'],1.5,8],
  'aviator-spribe':[['Glide','Boost'],1.35,10]
 }
 const [options,base,max]=rules[id]
 check(options.includes(a))
 const distance=a==='Boost'?2:1
 check(s.level+distance<=max)
 let failed
 if(id==='tower'){
  s.trap=randomInt(3)
  failed=s.trap===a
 }else if(id==='coinflip'){
  s.face=options[randomInt(2)]
  failed=s.face!==a
 }else if(id==='chicken-road-2')failed=randomInt(5)===0
 else if(id==='vortex')failed=randomInt(100)<35
 else failed=randomInt(10000)>=(distance===1?7300:5329)
 s.path.push(a)
 if(failed)return end({...s,failed:true},0)
 s.level+=distance
 s.factor=Math.floor(base**s.level*100)/100
 return s.level===max?end(s,s.factor):{state:s}
}
module.exports={previousAliases,supports,init,view,step}
