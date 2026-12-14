// Procedural ground. The central 900 × 380 cut is used inline, 16:9 in the wide player.
let storedField
function arenaGround(g){
 const width=[960,1920,3840][g]
 if(storedField?.width===width)return storedField
 const field=document.createElement('canvas')
 field.width=width;field.height=width*9/16
 const c=field.getContext('2d',{alpha:false})
 c.scale(width/900,width/900);c.translate(0,63.125)
 let n=83132
 const rand=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)
 const fill=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 const grad=(y,y2,colors)=>{const a=c.createLinearGradient(0,y,0,y2);colors.forEach((color,i)=>a.addColorStop(i/(colors.length-1),color));return a}
 const glow=(x,y,r,color)=>{const light=c.createRadialGradient(x,y,0,x,y,r);light.addColorStop(0,color);light.addColorStop(1,'#5096ff00');fill(light,x-r,y-r,2*r,2*r)}
 fill(grad(-64,147,['#040815','#102141','#394875']),0,-64,900,512)
 for(let i=0;i<135;i++)fill('#ebfaff66',900*rand(),-61+rand()*145,.6,.6)
 for(let i=0;i<50;i++){
  const y=60+rand()*24
  fill('#142335',i*18,y,18,42)
  for(let j=0;j<12;j++)fill(rand()>.5?'#ffa65e':'#738eb1',i*18+rand()*17,y+rand()*26,1.4,.8)
 }
 for(const x of [77,285,615,823]){
  const y=x===77||x===823?17:39
  fill('#526779',x-1,y,2,90)
  for(let j=0;j<5;j++)for(let k=-7;k<=7;k++)fill('#e7f5ff',x+k*3,y+j*2.7,2,2)
  glow(x,y+4,86,'#a1d7ffed');glow(x,y+4,31,'#e8faffd7')
 }
 // Curved grandstands, roof trusses, LED strips and individual seats.
 const curve=x=>Math.sin(x/900*Math.PI)*24
 for(let x=0;x<900;x++){
  const top=56+curve(x),h=176-top
  fill('#071224',x,top,1,h)
  fill('#acc7d4',x,top,1,1)
  fill('#54749b',x,top+Math.abs((x%42)-21)*.32,1,.7)
  for(const f of [.11,.43,.72,.95]){
   fill('#344158',x,top+h*f,1,3)
   fill(f===.72?'#c83151':'#eabb78',x,top+h*f,1,1)
  }
 }
 for(let i=0;i<[5300,12800,23500][g];i++){
  const x=rand()*900,y=56+curve(x),t=rand()
  if(t<.13||Math.abs(t-.43)<.035||Math.abs(t-.72)<.035||t>.94||x%48<4)continue
  fill(['#627e95','#ffe090','#aa5531','#d7e5f9','#4066a0','#ffffff','#e0414d'][i%7],x,y+t*(176-y),rand()*1.25+.35,rand()*1.3+.3)
 }
 for(let x=0;x<900;x+=60){glow(x,68+curve(x),27,'#ceeaff66');fill('#deefff',x-7,68+curve(x),15,1)}
 fill('#172337',0,165,900,16)
 c.font='800 8px system-ui';c.textAlign='center'
 for(let i=0;i<10;i++){fill(i%2?'#0c2739':'#a9263c',i*90,166,89,12);c.fillStyle='#ffefd7';c.fillText('OVERPLAY  /  ARENA',45+i*90,175)}
 fill(grad(179,447,['#496f2a','#558730','#254b25']),0,179,900,270)
 c.beginPath();c.ellipse(450,304,493,119,0,0,Math.PI*2);c.strokeStyle='#eef5dd';c.lineWidth=2;c.stroke()
 for(let i=-9;i<=9;i+=2){
  c.fillStyle='#12391d34';c.beginPath();c.moveTo(450+i*48,179);c.lineTo(450+(i+1)*48,179);c.lineTo(450+(i+1)*137,445);c.lineTo(450+i*137,445);c.fill()
 }
 for(let i=0;i<[7000,26000,94000][g];i++){
  const y=rand()*270+179
  fill(i%2?'#c5e36833':'#0d230d36',rand()*900,y,.25+rand()*(y-140)/120,.6)
 }
 c.beginPath();c.moveTo(419,207);c.lineTo(481,207);c.lineTo(500,369);c.lineTo(400,369);c.closePath()
 c.fillStyle=grad(207,369,['#bf9c61','#d3b780','#b89867']);c.fill()
 c.save();c.clip()
 for(let i=0;i<7000;i++)fill(i%3?'#502f151a':'#fff6d335',400+rand()*100,207+rand()*166,rand()*2,.7)
 for(const x of [432,462])for(let j=0;j<75;j++)fill('#49300f1f',x+rand()*11,211+rand()*132,1,rand()*12)
 c.restore()
 for(const [y,w] of [[212,28],[219,35],[344,50],[356,47]]){
  fill('#fefeff',450-w,y,w*2,1.4)
  fill('#fff',451-w,y-4,1,9);fill('#fff',448+w,y-4,1,9)
 }
 storedField=field
 return field
}
function stadiumAudio(boundary){
 if(!sound||!audioCtx)return
 const ctx=audioCtx,buffer=ctx.createBuffer(1,ctx.sampleRate*1.4,ctx.sampleRate),data=buffer.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=(Math.random()-.5)
 const source=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter(),t=ctx.currentTime
 source.buffer=buffer;filter.frequency.value=boundary?1100:680
 gain.gain.setValueAtTime(.48,t);gain.gain.exponentialRampToValueAtTime(.009,t+.06)
 if(boundary){gain.gain.linearRampToValueAtTime(.18,t+.4);gain.gain.exponentialRampToValueAtTime(.0005,t+1.36)}
 source.connect(filter).connect(gain).connect(ctx.destination);source.start()
}
