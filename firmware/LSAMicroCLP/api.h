#pragma once
#include <esp_mac.h>
namespace api {
constexpr uint8_t eligible=0x16; // bits 1, 2 e 4: Q2, Q3 e Q5
struct Config {
 uint32_t format=0x4C534101;
 uint8_t enabled=0,manual=0,schedules=0,hasKey=0;
 char name[49]={},site[65]={},project[49]={};
 uint8_t key[32]={};
};
Config cfg;
String id,hostname,boot;
uint32_t configRev=1;
int64_t last=-1;
struct Ticket {String nonce;int64_t until=0;};
Ticket tickets[8];
uint8_t cursor=0;
void start(){
 uint8_t mac[6];
 if(esp_read_mac(mac,ESP_MAC_WIFI_STA)!=ESP_OK)return;
 char buf[24];snprintf(buf,sizeof(buf),"lsa-%02x%02x%02x%02x%02x%02x",mac[0],mac[1],mac[2],mac[3],mac[4],mac[5]);
 id=buf;hostname=id;boot=randomText(16);
 Config tmp;
 if(prefs.getBytesLength("integracao")==sizeof tmp&&prefs.getBytes("integracao",&tmp,sizeof tmp)==sizeof tmp&&
    tmp.format==cfg.format&&tmp.enabled<=tmp.hasKey&&tmp.hasKey<=1&&
    !((tmp.manual|tmp.schedules)&~eligible)&&!tmp.name[48]&&!tmp.project[48]&&!tmp.site[64])cfg=tmp;
}
String hex(const uint8_t* p,int n){
 const char* h="0123456789abcdef";String v;v.reserve(n*2);
 for(int i=0;i<n;i++){v+=h[p[i]>>4];v+=h[p[i]&15];}
 return v;
}
void send(JsonDocument& j,int code=200){
 if(j.overflowed())return reply(503,"memory");
 String s;serializeJson(j,s);web.send(code,"application/json; charset=utf-8",s);
}
void identity(JsonDocument& j){
 j["id"]=id;j["name"]=cfg.name;j["location"]=cfg.site;j["project"]=cfg.project;
 j["host"]=hostname+".local";j["version"]=1;j["boot"]=boot;j["rev"]=rel::version;
 j["uptime"]=secondsNow();
}
void info(bool reveal=false){
 JsonDocument j;identity(j);
 j["enabled"]=bool(cfg.enabled);j["hasKey"]=bool(cfg.hasKey);
 j["manual"]=cfg.manual;j["schedules"]=cfg.schedules;j["configRev"]=configRev;
 if(last>=0)j["lastAccessAgo"]=secondsNow()-last;
 if(reveal)j["secret"]=hex(cfg.key,32);
 send(j);
}
bool label(JsonVariantConst v,char* dest,size_t len){
 if(!v.is<const char*>())return false;
 String s=v.as<String>();s.trim();
 if(s.length()>=len)return false;
 for(unsigned i=0;i<s.length();i++)if((uint8_t)s[i]<32)return false;
 s.toCharArray(dest,len);return true;
}
void manage(){
 if(!id.length())return reply(503,"Identificação indisponível.");
 if(web.method()==HTTP_GET)return info();
 JsonDocument d;String body=web.arg("plain");
 if(body.length()>768||deserializeJson(d,body))return reply(400,"Dados inválidos.");
 if(!d["configRev"].is<uint32_t>()||d["configRev"].as<uint32_t>()!=configRev||d["boot"].as<String>()!=boot)return reply(409,"A placa mudou. Reabra a página.");
 Config next=cfg;String op=d["op"]|"";
 if(op=="rotate"||op=="revoke"){
  next.enabled=next.manual=next.schedules=0;next.hasKey=op=="rotate";
  memset(next.key,0,sizeof next.key);
  if(next.hasKey)esp_fill_random(next.key,sizeof next.key);
 }else if(op=="save"){
  if(!label(d["name"],next.name,sizeof next.name)||!label(d["location"],next.site,sizeof next.site)||!label(d["project"],next.project,sizeof next.project)||
     !d["manual"].is<uint8_t>()||!d["schedules"].is<uint8_t>()||!d["enabled"].is<bool>())return reply(400,"Confira os campos e o tamanho dos nomes.");
  next.enabled=d["enabled"].as<bool>();
  next.manual=d["manual"].as<uint8_t>();next.schedules=d["schedules"].as<uint8_t>();
  if((next.manual|next.schedules)&~eligible)return reply(403,"Canal protegido.");
  if(next.enabled&&!next.hasKey)return reply(409,"Gere a chave primeiro.");
  if(!next.enabled)next.manual=next.schedules=0;
 }else return reply(400,"Operação inválida.");
 Config check;
 if(prefs.putBytes("integracao",&next,sizeof next)!=sizeof next||prefs.getBytes("integracao",&check,sizeof check)!=sizeof check||memcmp(&check,&next,sizeof next)){
  cfg.enabled=0;return reply(503,"Erro ao gravar. Verifique antes de reiniciar.");
 }
 cfg=next;configRev++;
 for(auto &t:tickets)t.until=0;
 if(op!="save")last=-1;
 eventLog("Admin · integração · "+op);
 info(op=="rotate");
}
void challenge(){
 auto &t=tickets[cursor++%8];
 t.nonce=randomText(16);t.until=secondsNow()+10;
 JsonDocument j;j["id"]=id;j["nonce"]=t.nonce;j["boot"]=boot;j["ttl"]=10;
 send(j);
}
int digit(char c){return c>='0'&&c<='9'?c-'0':c>='a'&&c<='f'?c-'a'+10:-1;}
bool authenticated(const String& path,const String& body){
 String nonce=web.header("X-LSA-Nonce"),sig=web.header("X-LSA-Signature");
 if(nonce.length()!=32||sig.length()!=64)return false;
 Ticket* found=nullptr;
 for(auto &t:tickets)if(t.until>secondsNow()&&t.nonce==nonce){found=&t;break;}
 if(!found)return false;
 found->until=0;
 uint8_t mac[32];
 for(int i=0;i<32;i++){
  int a=digit(sig[i*2]),b=digit(sig[i*2+1]);if(a<0||b<0)return false;
  mac[i]=(a<<4)|b;
 }
 String msg=id+"\n"+boot+"\n"+nonce+"\n"+(web.method()==HTTP_GET?"GET":"PUT")+"\n"+path+"\n"+body;
 psa_key_attributes_t attr=PSA_KEY_ATTRIBUTES_INIT;
 psa_set_key_type(&attr,PSA_KEY_TYPE_HMAC);
 psa_set_key_usage_flags(&attr,PSA_KEY_USAGE_VERIFY_MESSAGE);
 const psa_algorithm_t alg=PSA_ALG_HMAC(PSA_ALG_SHA_256);
 psa_set_key_algorithm(&attr,alg);
 psa_key_id_t key=0;
 psa_status_t status=psa_import_key(&attr,cfg.key,sizeof cfg.key,&key);
 psa_reset_key_attributes(&attr);
 if(status!=PSA_SUCCESS)return false;
 status=psa_mac_verify(key,alg,(const uint8_t*)msg.c_str(),msg.length(),mac,sizeof mac);
 psa_destroy_key(key);
 return status==PSA_SUCCESS;
}
void telemetry(String part){
 JsonDocument j;identity(j);
 bool all=part=="status";
 if(part=="events"){
  auto a=j["events"].to<JsonArray>();
  for(int i=0;i<logCount;i++)a.add(recent[(cursorLog+15-i)%16]);
 }else if(part=="device"){
  j["manualMask"]=cfg.manual;j["scheduleMask"]=cfg.schedules;
 }else if(!all&&part!="health"&&part!="inputs"&&part!="sensors"&&part!="relays"&&part!="schedules")return reply(404,"unknown_resource");
 if(all||part=="health"||part=="relays"||part=="schedules"){
  if(rel::ok&&!rel::matches())rel::fail();
  j["rev"]=rel::version;j["expander"]=rel::ok;j["storage"]=rel::storage;
  j["clockReady"]=rel::clockReady;
  if(rel::clockReady)j["localEpoch"]=rel::wall;
 }
 if(all||part=="health"){
  j["wifiDbm"]=WiFi.RSSI();j["freeBytes"]=ESP.getFreeHeap();j["heapBytes"]=ESP.getHeapSize();
  float t=temperatureRead();if(isfinite(t))j["chipC"]=t;
 }
 if(all||part=="inputs"||part=="sensors"){
  JsonDocument data;medidas::read(data);
  if(all||part=="inputs"){
   j["adcMv"]=data["adc"];j["pulses"]=data["pulses"];
   for(int i=0;i<4;i++)j["digital"][i]=digitalRead(bancada::digitais[i])==HIGH;
  }
  if(all||part=="sensors"){
   const char* units[]={"liters","humidityPct","ambientC"};
   for(int i=0;i<3;i++){
    auto &c=medidas::table[i];int x=data["adc"][i];
    auto out=j["sensors"].add<JsonObject>();out["input"]=i+1;out["adcMv"]=x;out["unit"]=units[i];out["value"]=nullptr;
    out["state"]=medidas::invalid[i]?"invalid":c.count?"out_of_range":"uncalibrated";
    for(unsigned k=1;k<c.count;k++)if(c.mv[k-1]<=x&&x<=c.mv[k]){
     double v=c.value[k-1]+double(x-c.mv[k-1])*(c.value[k]-c.value[k-1])/(c.mv[k]-c.mv[k-1]);
     out["value"]=v/(i?10:1);out["state"]="ok";break;
    }
   }
  }
 }
 for(int i=0;i<6;i++){
  auto &m=rel::settings[i];auto &a=rel::plans[i];
  if(all||part=="relays"){
   auto c=j["relays"].add<JsonObject>();c["q"]=i+1;c["on"]=nullptr;
   if(rel::ok)c["on"]=bool(rel::mask&(2<<i));
   c["mode"]=m.input?"input":a.enabled?"schedule":"manual";c["input"]=m.input;c["minutes"]=m.minutes;c["restore"]=bool(m.restore);
  }
  if(all||part=="schedules"){
   auto p=j["schedules"].add<JsonObject>();p["q"]=i+1;p["saved"]=bool(a.saved);p["enabled"]=bool(a.enabled);
   if(a.saved){p["start"]=a.start;p["end"]=a.end;p["days"]=a.days;p["resume"]=bool(a.resume);}
  }
 }
 send(j);
}
void update(const String &part,const String &body){
 bool timer=part.startsWith("schedules/");
 if(!timer&&!part.startsWith("relays/"))return reply(404,"unknown_resource");
 int i=part.charAt(part.length()-1)-'1';
 if(i<0||i>=6||part.length()!=(timer?11:8))return reply(404,"unknown_channel");
 if(!((timer?cfg.schedules:cfg.manual)&(1<<i))||!rel::allowed(i))return reply(403,"channel_denied");
 JsonDocument in;
 if(deserializeJson(in,body)||!in.is<JsonObject>())return reply(400,"invalid_json");
 if(in["id"].as<String>()!=id||in["boot"].as<String>()!=boot||!in["rev"].is<uint32_t>()||in["rev"].as<uint32_t>()!=rel::version)return reply(409,"refresh_state");
 if(!rel::ok||!rel::storage||!rel::matches())return reply(503,"hardware_unavailable");
 auto &m=rel::settings[i];auto &a=rel::plans[i];bool on=rel::mask&(2<<i);
 if(m.input||(!timer&&a.enabled)||(timer&&!a.enabled&&(on||m.deadline)))return reply(409,"mode_conflict");
 JsonDocument cmd;
 cmd["q"]=i+1;cmd["rev"]=rel::version;cmd["persist"]=true;cmd["policy"]=3;
 if(!timer){
  if(!in["on"].is<bool>()||in.size()!=4)return reply(400,"expected_on");
  bool want=in["on"];
  if(want==on&&!m.deadline)return telemetry("status");
  if(want&&(m.restore||m.minutes==0||m.minutes>15))return reply(409,"manual_limit");
  cmd["cmd"]=want?"on":"off";
 }else{
  if(!in["enabled"].is<bool>())return reply(400,"expected_enabled");
  if(!in["enabled"].as<bool>()){
   if(in.size()!=4)return reply(400,"unexpected_fields");
   if(!a.enabled)return telemetry("status");
   cmd["cmd"]="off";
  }else{
   if(in.size()!=8||!in["start"].is<int>()||!in["end"].is<int>()||!in["days"].is<int>()||!in["resume"].is<bool>())return reply(400,"invalid_schedule");
   if(!rel::clockReady)return reply(409,"clock_unavailable");
   cmd["cmd"]="timer";cmd["start"]=in["start"];cmd["end"]=in["end"];cmd["days"]=in["days"];cmd["resume"]=in["resume"];cmd["time"]=rel::wall;
  }
 }
 rel::execute(nullptr,cmd);
}
void serve(const String &path){
 if(!cfg.enabled||!cfg.hasKey)return reply(404,"disabled");
 if(web.method()!=HTTP_GET&&web.method()!=HTTP_PUT)return reply(405,"method_not_allowed");
 if(web.header("Origin").length()||web.header("Cookie").length())return reply(403,"server_only");
 String part=path.substring(8);
 if(part=="challenge"&&web.method()==HTTP_GET)return challenge();
 String body=web.arg("plain");
 if(body.length()>512)return reply(413,"body_too_large");
 if(web.method()==HTTP_GET&&web.args())return reply(400,"unexpected_parameters");
 if(!authenticated(path,body))return reply(401,"authentication_required");
 last=secondsNow();
 if(web.method()==HTTP_GET)return telemetry(part);
 if(!web.header("Content-Type").startsWith("application/json")||web.args()!=1)return reply(400,"json_required");
 update(part,body);
}
}
