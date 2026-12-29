#pragma once
// Tabelas de referência para exibição. Não escrevem nas saídas.
namespace medidas {
struct Curve {
 uint32_t count=0;
 int32_t mv[8]={};
 int32_t value[8]={}; // litros, décimos de % UR ou décimos de grau
};
const char* keys[]={"nivelA1","umidA2","tempA3"};
Curve table[3];
bool invalid[3]={};
uint32_t revision=1;
bool valid(const Curve& c,int i){
 if(c.count==0)return true;
 if(c.count<2||c.count>8)return false;
 for(unsigned k=0;k<c.count;k++){
  if(c.mv[k]<0||c.mv[k]>3300||c.value[k]<(i==2?-1000:0)||c.value[k]>(i==0?20000:i==1?1000:2000))return false;
  if(k&&(c.mv[k]<=c.mv[k-1]||c.value[k]==c.value[k-1]||
     ((c.value[k]>c.value[k-1])!=(c.value[1]>c.value[0]))))return false;
 }
 return true;
}
void start(){
 for(int i=0;i<3;i++){
  if(!prefs.isKey(keys[i]))continue;
  if(prefs.getBytes(keys[i],&table[i],sizeof(Curve))!=sizeof(Curve)||!valid(table[i],i)){
   invalid[i]=true;table[i]=Curve{};
  }
 }
}
void read(JsonDocument& j){
 j["calRev"]=revision;
 for(int i=0;i<4;i++){
  analogReadMilliVolts(i);uint32_t sum=0;
  for(int n=0;n<16;n++)sum+=analogReadMilliVolts(i);
  j["adc"][i]=(sum+8)/16;
  if(i==3)continue;
  auto curve=j["cal"].add<JsonArray>();
  j["invalid"][i]=invalid[i];
  for(unsigned k=0;k<table[i].count;k++){
   curve.add(table[i].mv[k]);curve.add(table[i].value[k]);
  }
 }
 j["pulses"]=uint32_t(bancada::pulsos);
}
void configure(Session* u){
 if(u->role!=0)return reply(403,"Somente administrador.");
 JsonDocument j;String body=web.arg("plain");
 if(body.length()>512||deserializeJson(j,body))return reply(400,"Pedido inválido.");
 int i=j["index"]|-1;
 if(i<0||i>2||!j["points"].is<JsonArray>()||!j["revision"].is<uint32_t>())return reply(400,"Dados inválidos.");
 if(j["revision"].as<uint32_t>()!=revision)return reply(409,"Configuração alterada. Reabra a página.");
 auto a=j["points"].as<JsonArray>();
 if(a.size()>16||a.size()%2||(!a.size()&&!(j["clear"]|false)))return reply(400,"Confira os pontos.");
 Curve c;c.count=a.size()/2;
 for(unsigned k=0;k<c.count;k++){
  if(!a[2*k].is<int32_t>()||!a[2*k+1].is<int32_t>())return reply(400,"Confira as medições.");
  c.mv[k]=a[2*k];c.value[k]=a[2*k+1];
 }
 if(!valid(c,i))return reply(400,"Ordene por mV crescentes. Os valores devem subir ou descer sem repetir.");
 Curve check;
 if(prefs.putBytes(keys[i],&c,sizeof c)!=sizeof c||prefs.getBytes(keys[i],&check,sizeof c)!=sizeof c||memcmp(&c,&check,sizeof c)){
  invalid[i]=true;table[i]=Curve{};revision++;return reply(503,"Falha na memória. Confira a calibração.");
 }
 table[i]=c;invalid[i]=false;revision++;
 eventLog(String("Admin · A")+String(i+1)+(c.count?" calibrada":" sem calibração"));
 reply(200,c.count?"Calibração salva na placa.":"Calibração removida.");
}
}
