'use strict'
const { randomInt, randomUUID, createHash } = require('node:crypto')

// Only return internal game ids. The catalogue is metadata, never executable content.
const challenges = new Map([
  ['gems', 'Gem Circuit'], ['higher', 'High or Low'], ['grid', 'Number Constellation']
])
const names = [
  [/aviator|aviamasters|crash|^aero|redbaron|spacexy|balloon|^rocket$/, 'aviator-spribe'],
  [/chicken(road|route|pirate)/,'chicken-road-2'], [/vortex/,'vortex'],
  [/blackjack|^21$/,'blackjack'], [/bacca|bacara|baccar|^baca|bacc?rat/,'baccarat'],
  [/roulette|ruleta|roleta/,'roulette'], [/dragon.*tiger|tiger.*dragon/,'dragon-tiger'],
  [/andar|bahar/,'andar-bahar'], [/2020|20patti/,'patti-duel'], [/openteen|openpatti/,'open-cards'],
  [/oneday/,'one-day'], [/patti|threecard|threeface|3card/,'teen-patti'],
  [/7up|7down|lucky7/,'lucky-seven'], [/rummy|thirteencard|13card/,'rummy'],
  [/rockpaper|clashofhands/,'rps'], [/sicbo|bacbo|dice|craps|taixiu|prawn|shrimp|jhandi/,'k3'],
  [/mine|bomb|treasure/,'mines'], [/plinko|pachinko/,'plinko'], [/limbo/,'limbo'],
  [/fish/,'fishing'], [/coin|head(s)?andtail|redblack/,'coinflip'], [/tower|stairs/,'tower'],
  [/keno|bingo|megaball|crazyballs|bigballer/,'grid'], [/hilo|highlow|topcard|^war$|ace(s)?up/,'higher'],
  [/snakes/,'snakes'], [/goal|penalty|football|soccer/,'penalty'], [/cricket|wicket|fielder/,'cricket'],
  [/wheel|crazytime|dreamcatcher|spin|fantan|marble|race|racing/,'wheel'],
  [/poker|card|bull|holdem|stud|pokdeng|landlord|^ox|threepic/,'open-cards'],
  [/mahjong|match|tiles|thimbles/,'memory'], [/fruit|jewel|gems|bubble/,'fruit'],
  [/scratch|vault|rush|moneycoming|treasure/,'gems']
]
function matchPractice(game) {
  const key = game.name.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'')
  if (game.category==='Fish Games') return 'fishing'
  if (game.category==='Sports') return key.includes('wicket')?'super-over':'penalty'
  if (game.category==='Slots' && !/blackjack|baccarat|aviator|roulette/.test(key)) return 'gems'
  return names.find(([pattern])=>pattern.test(key))?.[1] ||
    ({'Live Casino':'wheel','Table Games':'open-cards','Mini Games':'gems'}[game.category] || 'gems')
}

function newChallenge(kind,id) {
  const theme = createHash('sha256').update(id).digest().readUInt32BE()
  const state = {kind,theme,turn:0,done:false,score:0}
  if (kind==='gems') {
    // Only the brief and artwork are tied to the listing. Every spin uses fresh randomness.
    state.target = theme%6
    state.goal = 16
    state.reels = []
  } else if(kind==='higher') {
    state.card = randomInt(13)+1
  } else if(kind!=='grid') throw Error('Unknown challenge')
  return state
}
function advance(state,action,fail) {
  if(state.done) fail('Challenge complete. Start a new round.',409)
  const s = {...state,turn:state.turn+1}
  if(s.kind==='gems'){
    if(action!==null && (!state.turn || !Number.isInteger(action) || action<0 || action>4))
      fail('Choose one reel to hold or spin all five.')
    s.reels=Array.from({length:5},(_,column)=>column===action ? state.reels[column] :
      Array.from({length:3},()=>randomInt(6)))
    s.hits=s.reels.flat().filter(x=>x===s.target).length
    s.lines=[0,1,2].filter(row=>new Set(s.reels.map(reel=>reel[row])).size<=3 &&
      s.reels.some(reel=>s.reels.filter(other=>other[row]===reel[row]).length>=3))
    s.score+=s.hits+2*s.lines.length
    s.done=s.turn===5 || s.score>=s.goal
    if(s.done)s.won=s.score>=s.goal
  } else if(s.kind==='higher') {
    if(!['higher','lower'].includes(action))fail('Choose higher or lower.')
    // Uniform over the twelve ranks other than the face-up rank.
    const rank=randomInt(12)+1
    s.card=rank>=state.card?rank+1:rank
    s.previous=state.card
    s.correct=(s.card>state.card)===(action==='higher')
    s.score+=Number(s.correct)
    s.done=s.turn===5
    if(s.done)s.won=s.score>=4
  } else {
    if(!Array.isArray(action)||action.length!==5||new Set(action).size!==5||
      !action.every(x=>Number.isInteger(x)&&x>=1&&x<=30))fail('Choose five different numbers from 1 to 30.')
    const pool=Array.from({length:30},(_,i)=>i+1)
    s.draw=Array.from({length:10},()=>pool.splice(randomInt(pool.length),1)[0])
    s.picks=action
    s.score=s.draw.filter(x=>action.includes(x)).length
    s.won=s.score>=3
    s.done=true
  }
  return s
}

// Free single-process sessions. No player identifiers, PTS or ledger access.
function challengeStore(fail) {
  const rooms=new Map()
  return {
    open(id,kind) {
      const token=randomUUID(), state=newChallenge(kind,id)
      if(rooms.size>=5000)rooms.delete(rooms.keys().next().value)
      rooms.set(token,{id,state,until:Date.now()+1800000})
      return {token,state}
    },
    lookup(token) {
      const room=rooms.get(token)
      if(!room || room.until<Date.now())fail('Practice expired. Start a new round.',410)
      return room
    },
    move(room,{turn,action}) {
      // Retry after a dropped response returns that result without another draw.
      if(turn===room.state.turn-1 && room.last===JSON.stringify(action))return room.state
      if(turn!==room.state.turn)fail('This round has moved on. Reopen practice.',409)
      room.state=advance(room.state,action,fail)
      room.last=JSON.stringify(action)
      return room.state
    }
  }
}
module.exports={challenges,matchPractice,challengeStore}
