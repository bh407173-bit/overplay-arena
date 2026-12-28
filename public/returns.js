// One integer PTS calculation used by the server and by previews. A revision is frozen at entry.
function arenaReturn(terms,stake,base,model){
 if(!terms)return base
 if(!Number.isSafeInteger(base)||base<0||!Number.isSafeInteger(stake)||stake<0)throw Error('Invalid point calculation.')
 if(!base)return 0
 const {bps,cap}=terms
 // For a fixed odds choice the selected line contains the complete discrete payout distribution.
 if(terms.mode==='target'&&model){
  const w=model.weights.find(x=>x[0]===base)
  if(!w)throw Error('Unpriced outcome.')
  if(model.push&&base===stake)return stake
  const {total,weighted,push}=model
  if(Number.isSafeInteger(total)&&Number.isSafeInteger(weighted)&&Number.isSafeInteger(push)){
   const due=BigInt(base)*BigInt(stake)*(BigInt(total)*BigInt(10000-bps)-BigInt(push)*10000n)/(10000n*BigInt(weighted))
   return Math.min(cap,Number(due))
  }
  return Math.min(cap,Math.floor(base*(total*(10000-bps)-push*10000)*stake/(10000*weighted)+1e-9))
 }
 return Math.min(cap,base<=stake?base:stake+Math.floor((base-stake)*(10000-bps)/10000))
}
// Uniform accepted seeds give 16,000,000 equally weighted duration units.
// Collect succeeds strictly before expiry. The two time ranges do not overlap.
arenaReturn.survivors=function(ms){
 const t=Math.max(0,Math.floor(ms))
 return 999*Math.min(16000,Math.max(0,17799-t))+16*Math.min(1000,Math.max(0,24999-t))
}
arenaReturn.flight=function(terms,stake,base,elapsed){
 if(!base||terms?.mode!=='target')return arenaReturn(terms,stake,base)
 const hits=arenaReturn.survivors(elapsed)
 if(!hits)throw Error('Outside collection window.')
 return Math.min(terms.cap,Math.floor(stake*(10000-terms.bps)*1600/hits))
}
if(typeof module!=='undefined')module.exports=arenaReturn
