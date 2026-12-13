const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {init,view,step,baccarat}=require('../tables.cjs')
let hits=0
for(let i=0;i<10000;i++){
 const d=init('extreme')
 assert.equal(d.winners.length,5)
 assert.equal(new Set(d.winners).size,5)
 assert.ok(d.winners.every(x=>x>=1&&x<=100))
 assert.equal(view('extreme',d,false).winners,undefined)
 assert.equal(d.commit,createHash('sha256').update([d.nonce,d.seat,...d.winners].join('|')).digest('hex'))
 const result=step('extreme',d,'Reveal')
 assert.equal(result.multiple,d.winners.includes(d.seat)?20:0)
 hits+=Number(result.win)
}
console.log('PASS 10,000 draws, 50,000 winners, entrant wins',hits)
for(let n=0;n<37;n++){
 assert.equal(step('roulette',{number:n},n).multiple,36)
 assert.equal(step('roulette',{number:n},n%2?'Odd':'Even').multiple,n?2:0)
}
assert.throws(()=>step('roulette',{number:1},37))
assert.throws(()=>step('extreme',init('extreme'),'change'))
for(let p=0;p<=9;p++)for(let b=0;b<=9;b++)for(let z=0;z<=9;z++){
 const draw=baccarat([p||10,b||10,10,10,z||10,4].map((v,i)=>v-1+(i>1?13:0)))
 // Use ten-valued second cards to keep the starting total unchanged.
 const expected=p>=8||b>=8?false:p>5?b<=5:b<3||[[],[],[],[0,1,2,3,4,5,6,7,9],[2,3,4,5,6,7],[4,5,6,7],[6,7],[]][b].includes(z)
 assert.equal(draw.banker.length===3,expected)
 assert.equal(draw.player.length===3,p<=5&&b<8)
}
console.log('PASS 37 roulette pockets and 1,000 baccarat third-card cases')
