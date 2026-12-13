// Vector scenery. All timings here are cosmetic.
function nightRunway(){
 const blocks=Array.from({length:58},(_,i)=>{
  const h=4+(i*i*41+7*i)%24
  return '<rect x="'+i*6.4+'" y="'+(228-h)+'" width="6.6" height="'+(h+2)+'"/><path d="M'+(i*6.4+1)+' '+(230-h)+'v'+h+'" stroke="#f8645f" stroke-width="1" stroke-dasharray="1 4" opacity=".45"/>'
 }).join('')
 return `<svg viewBox="0 0 360 230" class="night" preserveAspectRatio="none" aria-hidden="true">
 <defs><pattern id="ticks" width="30" height="25" patternUnits="userSpaceOnUse"><path d="M30 0H0V25" stroke="#fff" stroke-opacity=".09" fill="none"/><circle cx="1" cy="1" r=".55" fill="#ffffff54"/></pattern>
 <linearGradient id="skyline" x2="0" y2="1"><stop stop-color="#060609"/><stop offset=".67" stop-color="#170e1b"/><stop offset="1" stop-color="#c02d41"/></linearGradient></defs>
 <rect width="360" height="230" fill="url(#skyline)"/><rect width="360" height="230" fill="url(#ticks)"/>
 <circle cx="307" cy="163" r="29" fill="#ff9b72" opacity=".8"/>
 <path d="M0 203L40 171 55 179 88 152 108 174 118 171 156 202 187 177 222 193 258 167 272 175 290 167 304 180 342 149 360 158V230H0Z" fill="#43132b"/>
 <path d="M0 191L35 181 65 195 108 183 147 206 200 184 230 200 253 198 276 183 312 194 360 172V230H0Z" fill="#241124"/>
 <g fill="#0b0912">${blocks}<path d="M260 219h12v-29h-4v-14h-2v14h-6z"/></g>
 </svg><div class="sky-streaks"></div><span class="timer-bar"></span>`
}
function redJet(){
 return `<svg viewBox="-35 0 165 72" class="airliner" aria-hidden="true">
 <defs><linearGradient id="jetbody" x2="0" y2="1"><stop stop-color="#ffb4a0"/><stop offset=".36" stop-color="#ff4b52"/><stop offset="1" stop-color="#a30023"/></linearGradient></defs>
 <path class="flame" d="M15 33L-33 38L16 44Z" fill="#ff7213"/><path d="M18 35L-18 38L18 41Z" fill="#fffab4"/>
 <path d="M59 30L21 3H37L96 28" fill="#d12037"/><path d="M56 28L39 15L68 28" fill="white"/>
 <path d="M8 39L0 10H11L35 30L76 26Q85 9 105 26Q123 29 128 37Q117 46 93 46H35L9 41Z" fill="url(#jetbody)" stroke="#ff9090"/>
 <path d="M79 26Q87 12 103 26Z" fill="#101423"/><path d="M82 24Q90 15 98 24Z" fill="#9ae4f2"/>
 <path d="M9 38L30 34L118 36L36 40M43 39L19 69L40 67L94 39" fill="#f8eee9"/>
 <path d="M24 68L59 40L87 40L39 66Z" fill="#ef2140"/><path d="M5 14L22 29H10Z" fill="#fff"/></svg>`
}
function immersive(on){
 document.body.classList.toggle('immersive',on)
 const area=main.querySelector('.game-layout')
 area?.classList.toggle('cinema',on)
 const b=area?.querySelector('[data-wide]')
 if(b)b.textContent=on?'Exit full screen':'Full screen'
}
document.addEventListener('fullscreenchange',()=>immersive(!!document.fullscreenElement))
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.fullscreenElement)immersive(false)})
document.addEventListener('DOMContentLoaded',()=>new MutationObserver(()=>{
 if(document.body.classList.contains('immersive')&&!main.querySelector('.cinema'))immersive(true)
}).observe(main,{childList:true}))

// Reuse the original studio artwork as small, precisely cropped playing pieces.
function portrait(id){
 const i=designs.indexOf(id)
 return `<i class="piece" aria-hidden="true" style="background-position:${i%6*20}% ${Math.floor(i/6)*20}%"></i>`
}
function sprite(index){
 const fills=['#e21745','#9652fb','#45bc8c','#f8cc17','#ff7c18','#ec2b60']
 const paths=[
  '<path d="M14 39Q26 26 31 8Q45 28 36 43" fill="none" stroke="#3d883a" stroke-width="3"/><circle cx="15" cy="39" r="13"/><circle cx="37" cy="43" r="12"/>',
  [20,32,44,26,38,32].map((x,i)=>`<circle cx="${x}" cy="${20+Math.floor((i+(i>2?1:0))/3)*12}" r="10" stroke="#5917a8"/>`).join(''),
  '<path d="M7 17L56 33Q44 63 18 47Q4 39 7 17Z"/><path fill="#ff4165" d="M10 17L53 31Q33 61 10 17"/><path stroke="#3b2137" stroke-width="3" d="M23 28v4m7-3v6m7-3v4"/>',
  '<path d="M8 41Q8 20 35 13Q63 9 54 31Q43 58 13 50L6 54Z"/>',
  '<circle cx="31" cy="34" r="22"/><path d="M18 42Q23 52 33 52" fill="none" stroke="#ffd471" stroke-width="3"/>',
  '<path d="M32 56Q16 47 10 27Q7 9 30 13Q57 9 53 26Q46 48 32 56Z"/><path stroke="#ffd7a0" stroke-width="3" d="M20 26v3m12-2v4m10-5v3m-16 8v3m10-3v3"/>'
 ]
 return `<svg class="vector" viewBox="0 0 64 64" aria-hidden="true" fill="${fills[index]}">${paths[index]}<path d="M31 14Q27 3 44 4Q44 15 31 14" fill="#9ada37"/><ellipse fill="white" opacity=".54" cx="19" cy="26" rx="3" ry="5" transform="rotate(35 19 26)"/></svg>`
}
function disc(numbers,index,mode){
 const n=numbers.length,d=360/n
 const colors=mode==='roulette'?['#16946c','#bf203c','#131927']:mode==='spin'?['#e8b343','#d12746','#161523']:['#e83753','#8549c7','#2876df','#0b946a','#f68a24','#b11969']
 const fill=(i)=>colors[mode==='wheel'?i:!i?0:i%2?1:2]
 return `<div class="spindle ${mode}" style="--stop:${1080-(index||0)*d}deg"><div class="dial ${index!=null?'turn':''}" style="background:conic-gradient(from ${-d/2}deg,${numbers.map((x,i)=>fill(i)+' '+(i*d)+'deg '+((i+1)*d)+'deg').join(',')})">${numbers.map((x,i)=>`<b style="transform:rotate(${i*d}deg)">${x}</b>`).join('')}</div><strong>${index==null?'OP':numbers[index]}</strong></div>`
}
function proofs(r,recent){
 const entries=[...(r?[r]:[]),...recent.filter(v=>v.id!==r?.id)]
 return entries.filter(x=>x.state?.commit).map(({state:s})=>`<details class="receipt"><summary>Seat ${s.seat} · ${s.winners?'Draw receipt':'Locked draw'}</summary><small>SHA-256 commitment</small><code>${esc(s.commit)}</code>${s.winners?`<small>Hash the UTF-8 text below to verify the seat and winners.</small><code>${esc([s.nonce,s.seat,...s.winners].join('|'))}</code>`:''}</details>`).join('')
}
function dieFace(n){
 const dots=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][n]
 return `<span class="die-face" aria-label="${n}">${range(9).map(i=>dots.includes(i)?'<b></b>':'<i></i>').join('')}</span>`
}
function stadium(s){
 return `<div class="park"><div class="boundary"></div><div class="crease-strip"><div class="stumps"></div><div class="stumps"></div><i class="cr-ball"></i><b class="bat"></b></div></div><div class="cr-score"><small>TARGET 14</small><strong>${s.runs}/${s.wickets}</strong><small>${6-s.balls} balls left</small></div>`
}
function soccer(s){
 return `<div class="stadium"><div class="net"><i class="keeper" style="left:${15+(s.keeper??1)*35}%"><svg width="84" viewBox="0 0 100 140"><circle cx="50" cy="16" r="14" fill="#d79560"/><path stroke="#11293d" stroke-width="15" d="M44 81L25 129M56 81L77 129"/><path stroke="#f2c62b" stroke-width="14" d="M43 40L25 61 5 25M57 40L75 61 95 25"/><path fill="#ffd953" d="M26 34H74L66 84H34Z"/><path stroke="#fff" stroke-width="5" fill="none" d="M44 51L51 45V68"/></svg></i></div><b class="football ${s.shots?'strike':''}" style="--target:${21+(s.target??1)*29}%"></b></div>`
}
function handArt(i){
 const forms=['M6 29L19 12L46 14L59 32L48 52H14Z','M13 5H40L52 17V58H13ZM40 5V18H52M20 29H43M20 36H43M20 43H35','M18 43L53 6L34 36L53 57L16 22M23 47A9 9 0 1 1 5 47A9 9 0 1 1 23 47M23 16A9 9 0 1 1 5 16A9 9 0 1 1 23 16']
 return `<svg viewBox="0 0 64 64" width="60" fill="${i===0?'currentColor':'none'}" stroke="currentColor" stroke-linejoin="round" stroke-width="4"><path d="${forms[i]}"/></svg>`
}


function chessMan(c){
 const kind=c.toLowerCase(),light=kind!==c
 const paths={
  p:'M20 25C9 16 15 5 24 5S39 16 28 25L34 38H14Z',
  n:'M11 39Q28 30 24 19L12 26L5 20L18 8L15 3Q40 5 37 39ZM19 13L22 13',
  b:'M14 36Q6 22 24 5Q42 22 34 36ZM17 13L25 24',
  r:'M10 37L14 19L8 15V5H15V11H21V5H27V11H33V5H40V15L34 19L38 37ZM14 19H34',
  q:'M12 37L6 9L16 20L24 4L32 20L42 9L36 37ZM13 31H35',
  k:'M24 2V14M18 7H30M13 37L6 20Q7 10 24 15Q41 10 42 20L35 37ZM24 15V27M13 31H35'}
 return `<svg class="chessman" viewBox="0 0 48 48" fill="${light?'#fff8de':'#182137'}" stroke="${light?'#44382b':'#0b0d16'}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[kind]}"/><path d="M11 35H37L41 43H7Z"/><path d="M16 38H32" stroke="${light?'#cf9c65':'#899bb0'}"/></svg>`
}
function raceBoard(s,snake){
 const a=snake?[s.player||0]:s.player||[0,0],b=snake?[s.cpu||0]:s.cpu||[0,0]
 const pos=v=>v.map(n=>n||'Start').join(' · ')
 const tag=(v,n,cls)=>v.map((x,i)=>x===n?`<i class="token ${cls}">${snake?'':i?'B':'A'}</i>`:'').join('')
 const order=snake?range(36).map(i=>36-Math.floor(i/6)*6-(Math.floor(i/6)%2?5-i%6:i%6)):[1,2,3,4,5,16,0,0,0,6,15,0,0,0,7,14,0,0,0,8,13,12,11,10,9]
 const cells=order.map(n=>n?`<span><small>${n}</small>${tag(a,n,'gold-pin')}${tag(b,n,'pink-pin')}</span>`:'<div></div>').join('')
 const point=n=>{const k=order.indexOf(n);return [k%6*60+34,Math.floor(k/6)*60+35]}
 const tracks=snake?'<svg class="jumps" viewBox="0 0 360 360">'+[[3,12],[8,18],[15,27],[24,34],[17,7],[22,11],[29,19],[33,23]].map(([start,end])=>{
  const [x,y]=point(start),[u,v]=point(end)
  if(end<start)return `<path stroke="#ff6282" stroke-width="8" d="M${x} ${y}C${x+36} ${y+25} ${u-30} ${v-36} ${u} ${v}"/><circle fill="#ff6282" cx="${x}" cy="${y}" r="7"/><circle fill="#3c0611" cx="${x+3}" cy="${y}" r="2"/>`
  return `<path stroke="#ffce72" stroke-width="12" d="M${x} ${y}L${u} ${v}"/><path stroke="#27433c" stroke-linecap="butt" stroke-dasharray="7 3" stroke-width="8" d="M${x} ${y}L${u} ${v}"/>`
 }).join('')+'</svg>':`<div class="ludo-hub">${dieFace(s.roll||5)}<small>HOME · 16</small></div>`
 const action=snake?move('Roll'):[0,1].map(i=>a[i]<16?move(i,'Move token '+(i?'B':'A')):'').join('')
 return [`<div class="race"><div class="runners"><strong>You &nbsp; ${pos(a)}</strong><strong>CPU &nbsp; ${pos(b)}</strong></div><div class="course">${cells}${tracks}</div><b>${snake?s.rolls?'Rolled '+s.rolls.join(' / '):'First to 36':'Roll '+(s.roll||5)+' · Choose a token'}</b></div>`,action]
}
