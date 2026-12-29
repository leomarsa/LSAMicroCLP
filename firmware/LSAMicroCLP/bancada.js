const get=id=>document.getElementById(id)
const fmt=(v,d=1)=>v.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d})
function tile(name,value,note){
 return '<article>'+name+'<b>'+value+'</b><small>'+note+'</small></article>'
}
async function read(){
 try{
  const r=await fetch('/diagnostico',{cache:'no-store',signal:AbortSignal.timeout(5000)})
  if(r.status===401){location.replace('/');return}
  if(!r.ok)throw Error()
  const d=await r.json()
  get('analog').innerHTML=d.adcMv.map((mv,i)=>tile('A'+(i+1),fmt(mv,0)+' mV','Leitura no ADC')).join('')
  get('digital').innerHTML=d.digital.map((on,i)=>tile('D'+(i+1),on?'Alto':'Baixo','Nível lógico')).join('')
  get('bus').innerHTML=tile('D3 · Pulsos',fmt(d.pulsos,0),'Desde a partida')+tile('Expansor de relés',[d.pca1a?'0x1A':'',d.pca1b?'0x1B':''].filter(Boolean).join(' / ')||'Sem resposta','I²C · PCA9557')+tile('Relógio',d.rtc?'0x68':'Sem resposta','I²C · DS3231')
  get('dados').hidden=false
  get('status').textContent='Leitura às '+new Date().toLocaleTimeString('pt-BR')+' · '+d.uptime+' s desde a partida'
 }catch{get('dados').hidden=true;get('status').textContent='Leitura indisponível. Verifique a conexão.'}
 setTimeout(read,3000)
}
read()

