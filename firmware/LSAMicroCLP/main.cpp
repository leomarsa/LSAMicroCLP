#include <Arduino.h>
#include <WiFi.h>
#include <ESPmDNS.h>
#include <ArduinoJson.h>
#include "auth.h"
#include "inicial.h"
#include "rede_privada.h"
#include <ArduinoJson.h>
String recent[16];
uint8_t cursorLog=0,logCount=0;
void eventLog(String msg){
 recent[cursorLog]=String((long)secondsNow())+" s · "+msg;
 cursorLog=(cursorLog+1)%16;
 if(logCount<16)logCount++;
}
#include "assets.h"
#include "bancada.h"
#include "medidas.h"
namespace api {void telemetry(String part);}
#include "reles.h"
#include "api.h"

template<size_t N> void asset(const uint8_t (&data)[N],const char *mime){
 web.sendHeader("Content-Encoding","gzip");
 web.send_P(200,mime,(const char*)data,N);
}
void route(){
 web.sendHeader("Cache-Control","no-store");
 web.sendHeader("X-Content-Type-Options","nosniff");
 web.sendHeader("Content-Security-Policy","default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'");
 String host=web.hostHeader();host.toLowerCase();
 if(host!=WiFi.localIP().toString()&&host!="lsa-microclp.local"&&host!=api::hostname+".local")return reply(403);
 String path=web.uri();
 if(path.startsWith("/api/v1/")){
  apiReply=true;api::serve(path);apiReply=false;return;
 }
 Session *user=current();
 if(path=="/admin/integration"){
  if(!user||user->role!=0)return reply(403,"Somente administrador.");
  if(web.method()!=HTTP_GET&&(web.method()!=HTTP_POST||web.header("Origin")!="http://"+host))return reply(403);
  return api::manage();
 }
 if(web.method()==HTTP_GET){
  if(path=="/integracoes"){
   if(!user)return asset(asset0,"text/html; charset=utf-8");
   if(user->role!=0)return reply(403,"Somente administrador.");
   return asset(asset15,"text/html; charset=utf-8");
  }
  if(path=="/integracoes.js"&&user&&user->role==0)return asset(asset16,"text/javascript");
  if(path=="/"||path=="/index.html"||path=="/reles"||path=="/agendas"||path=="/automacoes"||
     path=="/sensores"||path=="/reservatorio"||path=="/sistema"||path=="/historico"||path=="/usuarios"){
   if(path=="/usuarios"&&user&&user->role!=0)return reply(403,"Somente administrador.");
   if(user)return asset(asset10,"text/html; charset=utf-8");
   return asset(asset0,"text/html; charset=utf-8");
  }
  if(path=="/web/lsa.png")return asset(asset2,"image/png");
  if(path=="/web/login.js")return asset(asset3,"text/javascript");
  if(!user)return reply(401);
  if(path=="/painel.css")return asset(asset14,"text/css");
  if(path=="/web/menu.js")return asset(asset13,"text/javascript");if(path=="/reles.js")return asset(asset11,"text/javascript");
  if(path=="/reles.css")return asset(asset12,"text/css");
  if(path=="/api/reles")return rel::report(user);
  if(path=="/bancada")return asset(asset8,"text/html; charset=utf-8");
  if(path=="/bancada.js")return asset(asset9,"text/javascript");
  if(path=="/diagnostico")return bancada::diagnostico();
  if(path=="/eventos"){
   JsonDocument j;
   auto items=j.to<JsonArray>();
   for(int i=0;i<logCount;i++)items.add(recent[(cursorLog+15-i)%16]);
   String out;serializeJson(j,out);web.send(200,"application/json",out);return;
  }
  if(path=="/sessao")return reply(200,String((long)((user->until-secondsNow())*1000)));
  return reply(404);
 }
 if(web.method()!=HTTP_POST||web.header("Origin")!="http://"+host)return reply(403);
 if(path=="/entrar")return auth(false,user);
 if(path=="/sair"){
  if(user)user->until=0;
  web.sendHeader("Set-Cookie","lsa=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict");
  web.sendHeader("Location","/");return reply(303);
 }
 if(!user)return reply(401);
 if(path=="/api/reles")return rel::control(user);
 if(path=="/atividade"){user->until=secondsNow()+900;return reply(204);}
 if(path=="/calibracao")return medidas::configure(user);
 if(path=="/senha")return auth(true,user);
 reply(404);
}
bool ready=false,online=false;
void setup(){
 Serial.begin(115200);
 if(psa_crypto_init()!=PSA_SUCCESS||!prefs.begin("lsaclp",false))return;
 for(int i=0;i<3;i++){
  if(!prefs.isKey(roles[i])&&prefs.putBytes(roles[i],&bootstrap[i],sizeof(Credential))!=sizeof(Credential))return;
 }

 bancada::iniciar();medidas::start();
 rel::boot();eventLog("Inicialização · "+rel::lastAction);
 WiFi.persistent(false);
 WiFi.mode(WIFI_STA);api::start();WiFi.setHostname(api::hostname.c_str());WiFi.setAutoReconnect(true);
 WiFi.begin(WIFI_SSID,WIFI_PASS);
 const char *fields[]={"Cookie","Origin","X-LSA-Nonce","X-LSA-Signature","Content-Type"};
 web.collectHeaders(fields,5);web.onNotFound(route);
 ready=true;
}
void loop(){
 if(!ready){delay(1000);return;}
 rel::tick();

 if(WiFi.status()==WL_CONNECTED){
  if(!online){
   Serial.printf("LSA IP: %s\n",WiFi.localIP().toString().c_str());
   if(MDNS.begin(api::hostname.c_str()))MDNS.addService("http","tcp",80);
   web.begin();online=true;
  }
  web.handleClient();
 }else if(online){MDNS.end();web.stop();online=false;}
 delay(2);
}

