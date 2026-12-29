#pragma once
#include "relogio.h"
// Relés de bancada. Somente esta camada escreve nas portas P1..P6.
namespace rel {
using bancada::writeReg;
using bancada::readReg;
// Registro único para que uma pausa geral seja atômica. Nunca gravar o estado do expansor.
struct Plan {
 int32_t start=360,end=390,days=127;
 uint8_t enabled=0,resume=0,saved=0,reserved=0;
};
struct Legacy {
 uint32_t format=0x4c534102;
 uint32_t manualQ5=0;
 Plan channels[6];
};
// Zero = desligado. O prazo absoluto evita renovar o tempo no retorno da energia.
constexpr uint32_t indefinite=UINT32_MAX;
struct Manual {
 uint32_t deadline=0;
 uint16_t minutes=15;
 uint8_t restore=0,input=0;
};
struct Record {
 uint32_t format=0x4c534103;
 Plan channels[6];
 Manual settings[6];
};
Manual settings[6];
uint8_t samples[6]={};
bool storage=true,clockReady=false;
int64_t previous=0;
bool allowed(int i){return i==1||i==2||i==4;}
bool validPlan(const Plan& p,int i){
 return p.start>=0&&p.start<1440&&p.end>=0&&p.end<1440&&p.start!=p.end&&
 p.days>0&&p.days<=127&&p.saved<=1&&p.enabled<=p.saved&&p.resume<=1&&
 (!p.resume||allowed(i))&&!p.reserved;
}
Plan plans[6];
uint8_t mask=0;
uint32_t version=0;
bool ok=false;
int64_t wall=0,lastCheck=-1;
String lastAction="Partida · saídas em repouso";
int64_t until[6]={};
bool save(){
 Record r,check;
 memcpy(r.channels,plans,sizeof plans);memcpy(r.settings,settings,sizeof settings);
 if(prefs.putBytes("relayV2",&r,sizeof r)!=sizeof r||
    prefs.getBytes("relayV2",&check,sizeof check)!=sizeof check||
    memcmp(&r,&check,sizeof r))return storage=false;
 return storage=true;
}
void clearModes(){
 for(int i=0;i<6;i++){
  plans[i].enabled=false;until[i]=0;samples[i]=0;
  settings[i].deadline=0;settings[i].input=0;
 }
}
void fail(){
 ok=false;clearModes();mask=0;version++;
 lastAction="Falha de leitura. Verifique a placa e a alimentação.";
 if(bancada::bus)bancada::off();
 if(storage&&!save())lastAction="Falha na memória. Verifique as saídas antes de reiniciar.";
}
bool validManual(const Manual& m,int i,const Plan& a){
 if(m.restore>1||m.minutes>1440||m.input>4||m.input==3)return false;
 if(!allowed(i)&&(m.restore||!m.minutes||m.minutes>15||m.input))return false;
 if(a.enabled&&(m.deadline||m.input))return false;
 if(m.input&&m.deadline)return false;
 if(!m.deadline)return true;
 if(!m.restore)return false;
 return m.minutes?(m.deadline>=1704067200u&&m.deadline<4102444800u):m.deadline==indefinite;
}
void load(){
 if(!prefs.isKey("relayV2"))return;
 Record r;
 storage=false;
 size_t len=prefs.getBytesLength("relayV2");
 if(len==sizeof(Legacy)){
  Legacy old;
  if(prefs.getBytes("relayV2",&old,sizeof old)!=sizeof old||old.format!=Legacy{}.format)return;
  memcpy(r.channels,old.channels,sizeof old.channels);
  if(old.manualQ5){r.settings[4].restore=1;r.settings[4].deadline=old.manualQ5;}
 }else if(len!=sizeof r||prefs.getBytes("relayV2",&r,sizeof r)!=sizeof r||r.format!=Record{}.format)return;
 for(int i=0;i<6;i++)if(!validPlan(r.channels[i],i)||!validManual(r.settings[i],i,r.channels[i]))return;
 storage=true;
 memcpy(plans,r.channels,sizeof plans);
 memcpy(settings,r.settings,sizeof settings);
 for(auto &a:plans)if(!a.resume)a.enabled=0;
 lastAction="Configuração carregada · verificando relógio";
}
void init(){
 clearModes();mask=0;version++;ok=false;
 if(!bancada::bus||!bancada::responde(0x1a)||bancada::responde(0x1b)){
  lastAction="Verifique o expansor no endereço 0x1A.";return;
 }
 if(!writeReg(1,0)||!writeReg(2,0)||!writeReg(3,0x81)||readReg(3)!=0x81||!bancada::off())return fail();
 ok=true;lastAction="PCA9557 verificado · todas desligadas";
}
bool matches(){
 return readReg(3)==0x81&&readReg(2)==0&&bancada::confirm(mask);
}
bool apply(uint8_t next,String action){
 if(!ok||!matches()||!writeReg(1,next)){fail();return false;}
 delay(15);mask=next;
 if(!matches()){fail();return false;}
 version++;lastAction=action;return true;
}
bool due(Plan a,int64_t now){
 int m=(now/60)%1440,day=(now/86400+4)%7;
 bool overnight=a.end<a.start;
 if(overnight&&m<a.end)day=(day+6)%7;
 return (a.days&(1<<day))&&(overnight?(m>=a.start||m<a.end):(m>=a.start&&m<a.end));
}
// Dois instantes consecutivos evitam religar com calendário parado na partida.

void boot(){
 init();
 if(!ok)return;
 load();

 if(!storage)lastAction="Memória inválida · saídas bloqueadas";
}
void tick(){
 int64_t now=secondsNow();
 if(lastCheck==now)return;
 lastCheck=now;
 wall=placaRTC::read();
 clockReady=wall&&previous&&(wall>previous||(clockReady&&wall==previous))&&wall-previous<=4;
 previous=wall;
 if(!ok||!storage)return;
 if(!matches())return fail();
 uint8_t next=mask;
 bool lost=WiFi.status()!=WL_CONNECTED;
 bool dirty=false;
 for(int i=0;i<6;i++){
  int bit=2<<i;
  Manual &m=settings[i];
  if(m.input){
   // Só energizar após duas leituras altas consecutivas. Baixa desliga na primeira leitura.
   if(digitalRead(bancada::digitais[m.input-1])==HIGH){
    if(samples[i]<2)++samples[i];
   }else samples[i]=0;
   if(samples[i]>=2)next|=bit;else next&=~bit;
   continue;
  }
  if(plans[i].enabled){
   bool run=clockReady&&due(plans[i],wall);
   if(!plans[i].resume&&(lost||!wall)){
    plans[i].enabled=0;version++;run=false;
   }
   if(run)next|=bit;else next&=~bit;
  }else if(m.deadline){
   if(m.deadline==indefinite){next|=bit;continue;}
   if(!until[i]&&!clockReady){next&=~bit;continue;}
   int64_t left=int64_t(m.deadline)-wall;
   if(!until[i]&&left>0&&left<=60*m.minutes)until[i]=now+left;
   if(!clockReady||left<=0||left>60*m.minutes||now>=until[i]){
    until[i]=0;m.deadline=0;dirty=true;next&=~bit;
   }else next|=bit;
  }else if(lost||!until[i]||now>=until[i]){until[i]=0;next&=~bit;}
 }
 if(dirty){version++;if(!save()){fail();return;}}
 if(next!=mask){
  uint8_t changed=next^mask;
  if(apply(next,"Saídas atualizadas pelo controlador")){
   for(int i=0;i<6;i++)if(changed&(2<<i))eventLog(String("Q")+String(i+1)+(next&(2<<i)?" ligada":" desligada")+" · controlador");
  }else eventLog(lastAction);
 }
}
void report(Session *u){
 if(ok&&!matches())fail();
 JsonDocument j;
 j["ok"]=ok;j["rev"]=version;j["role"]=roles[u->role];j["last"]=lastAction;
 j["wall"]=wall;j["ready"]=clockReady;j["storage"]=storage;j["policy"]=3;
 j["rssi"]=WiFi.RSSI();
 medidas::read(j);
 for(int k=0;k<4;k++)j["di"][k]=digitalRead(bancada::digitais[k])==HIGH;
 j["free"]=ESP.getFreeHeap();j["total"]=ESP.getHeapSize();j["up"]=secondsNow();
 float temp=temperatureRead();if(isfinite(temp))j["temp"]=temp;
 j["channels"].to<JsonArray>();
 for(int i=0;i<6;i++){
  auto c=j["channels"].add<JsonObject>();
  c["on"]=bool(mask&(2<<i));c["timer"]=bool(plans[i].enabled);c["saved"]=bool(plans[i].saved);c["resume"]=bool(plans[i].resume);c["allowed"]=allowed(i);
  c["start"]=plans[i].start;c["end"]=plans[i].end;c["days"]=plans[i].days;
  auto &m=settings[i];
  c["minutes"]=m.minutes;c["restore"]=bool(m.restore);c["input"]=m.input;
  c["pending"]=bool(m.deadline&&!(mask&(2<<i)));
  c["left"]=until[i]&&m.minutes?int(until[i]-secondsNow()):0;
 }
 String s;serializeJson(j,s);web.send(200,"application/json",s);
}
void execute(Session *u,JsonDocument &d);
void control(Session *u){
 if(u->role==2)return reply(403,"Perfil de leitura.");
 JsonDocument d;
 String body=web.arg("plain");
 if(body.length()>512||deserializeJson(d,body))return reply(400,"Pedido inválido.");
 execute(u,d);
}
void execute(Session *u,JsonDocument &d){
 String cmd=d["cmd"]|"";
 if(!u&&cmd!="on"&&cmd!="off"&&cmd!="timer")return reply(403,"not_allowed");
 if(cmd=="stop"){
  clearModes();init();eventLog(String(roles[u->role])+" · desligar todos · "+lastAction);
  if(!save())return reply(503,"Falha ao gravar pausa. Não reinicie sem verificar as saídas.");
  if(!ok)return reply(503,"Falha no expansor. Confira fisicamente as saídas.");
  return report(u);
 }
 if(!ok||!storage)return reply(503,"Confira o expansor e a memória.");
 if(cmd!="off"&&(!d["persist"].is<bool>()||!d["persist"].as<bool>()))return reply(409,"Atualize a página antes de comandar.");
 if(cmd=="clock"){
  if(u->role!=0)return reply(403,"Ajuste restrito ao administrador.");
  for(auto &m:settings)if(m.deadline&&m.minutes)return reply(409,"Desligue os comandos com prazo antes de sincronizar.");
  for(auto &a:plans)if(a.enabled)return reply(409,"Cancele as agendas antes de ajustar o relógio.");
  if(!placaRTC::syncTo(d["time"]|int64_t(0)))return reply(503,"Ajuste recusado pelo DS3231.");
  wall=placaRTC::read();previous=0;clockReady=false;version++;lastAction="Relógio DS3231 sincronizado";return report(u);
 }
 int i=(d["q"]|0)-1;
 if(i<0||i>5)return reply(400,"Canal inválido.");
 if(cmd!="off"&&(!d["rev"].is<uint32_t>()||d["rev"].as<uint32_t>()!=version))return reply(409,"Estado alterado. Confira e tente novamente.");
 Plan &a=plans[i];int bit=2<<i;bool on=false;
 Manual &m=settings[i];
 if(cmd!="off"&&(d["policy"]|0)!=3)return reply(409,"Atualize o painel.");
 if(cmd=="config"){
  if(u->role!=0)return reply(403,"Somente administrador.");
  if(a.enabled||(mask&bit)||m.deadline||m.input)return reply(409,"Desligue ou pause antes de configurar.");
  if(!d["minutes"].is<uint16_t>()||!d["restore"].is<bool>()||!d["input"].is<uint8_t>())return reply(400,"Dados inválidos.");
  Manual candidate={0,d["minutes"].as<uint16_t>(),uint8_t(d["restore"].as<bool>()),d["input"].as<uint8_t>()};
  if(!validManual(candidate,i,a))return reply(400,"Modo ou prazo não permitido.");
  m=candidate;until[i]=0;samples[i]=0;
  if(!save()){fail();return reply(503,"Erro ao gravar configuração.");}
  version++;lastAction="Configuração salva · Q"+String(i+1);eventLog(lastAction);return report(u);
 }
 bool dirty=false;
 if(cmd!="off"&&m.input)return reply(409,"Pause a automação primeiro.");
 if(cmd=="erase"){
  if(u->role!=0||a.enabled||(mask&bit)||m.deadline)return reply(409,"Pause a agenda antes de excluir.");
  a=Plan{};dirty=true;
 }else if(cmd=="off"){
  dirty=a.enabled||m.deadline||m.input;
  a.enabled=0;until[i]=0;
  m.deadline=0;m.input=0;samples[i]=0;
 }
 else if(cmd=="on"){
  if(a.enabled)return reply(409,"Desative a agenda primeiro.");
  if(m.deadline||(mask&bit))return reply(409,"O comando já está ativo.");
  if(m.restore){
   if(m.minutes&&(!clockReady||wall+60*m.minutes>=4102444800LL))return reply(409,"Confira o relógio.");
   m.deadline=m.minutes?uint32_t(wall+60*m.minutes):indefinite;dirty=true;
  }
  until[i]=m.minutes?secondsNow()+60*m.minutes:INT64_MAX;on=true;
 }else if(cmd=="timer"){
  if(u&&u->role!=0)return reply(403,"Agenda restrita ao administrador.");
  int begin=d["start"]|-1,end=d["end"]|-1,days=d["days"]|0;
  int64_t t=d["time"]|int64_t(0);
  if(t<1700000000LL||t>4102444800LL||begin<0||begin>=1440||end<0||end>=1440||begin==end||days<1||days>127)return reply(400,"Revise os horários e os dias.");
  wall=placaRTC::read();
  if(!wall||llabs(wall-t)>90)return reply(409,"Confira a hora da placa e sincronize o DS3231.");
  bool resume=d["resume"]|false;
  if(!clockReady||(resume&&!allowed(i)))return reply(409,"Verifique o relógio e o modo de retorno.");
  a={begin,end,days,1,uint8_t(resume),1,0};until[i]=0;on=due(a,wall);dirty=true;
  m.deadline=0;m.input=0;samples[i]=0;
 }else return reply(400,"Comando inválido.");
 if(!on&&dirty&&!apply(mask&~bit,"Pausa"))return reply(503,"Confira a saída.");
 if(dirty&&!save()){
  fail();return reply(503,"Erro na memória. Verifique as saídas antes de reiniciar.");
 }
 String message=String(u?roles[u->role]:"API")+" · Q"+String(i+1)+(on?" ligada":" desligada")+(a.enabled?" · agenda":" · manual");
 if(cmd=="erase")message="Agenda excluída · Q"+String(i+1);
 if(!on&&dirty)lastAction=message;
 else if(!apply(on?mask|bit:mask&~bit,message))return reply(503,"Falha no retorno. Verifique a placa.");
 eventLog(message);if(!u)return api::telemetry("status");report(u);
}
}
