#pragma once
#include <esp_random.h>
#include <esp_timer.h>
#include <psa/crypto.h>
#include <Preferences.h>
#include <WebServer.h>
Preferences prefs;
WebServer web(80);
const char* roles[]={"admin","operador","monitor"};
struct Credential { uint8_t salt[16], digest[32]; };
struct Session { String id; int role; int64_t until; };
Session sessions[6];
int64_t secondsNow(){return esp_timer_get_time()/1000000;}
String randomText(size_t bytes){
 String s; s.reserve(bytes*2);
 for(size_t i=0;i<bytes;i++){
  char buf[3]; snprintf(buf,3,"%02x",(unsigned)(esp_random()&255));s+=buf;
 }
 return s;
}
bool derive(const String &pw,Credential &c){
 psa_key_derivation_operation_t op=PSA_KEY_DERIVATION_OPERATION_INIT;
 bool ok=psa_key_derivation_setup(&op,PSA_ALG_PBKDF2_HMAC(PSA_ALG_SHA_256))==PSA_SUCCESS &&
  psa_key_derivation_input_integer(&op,PSA_KEY_DERIVATION_INPUT_COST,15000)==PSA_SUCCESS &&
  psa_key_derivation_input_bytes(&op,PSA_KEY_DERIVATION_INPUT_SALT,c.salt,sizeof(c.salt))==PSA_SUCCESS &&
  psa_key_derivation_input_bytes(&op,PSA_KEY_DERIVATION_INPUT_PASSWORD,(const uint8_t*)pw.c_str(),pw.length())==PSA_SUCCESS &&
  psa_key_derivation_output_bytes(&op,c.digest,sizeof(c.digest))==PSA_SUCCESS;
 psa_key_derivation_abort(&op);return ok;
}
bool changePassword(int r,const String &pw){
 Credential c; esp_fill_random(c.salt,sizeof(c.salt));
 return derive(pw,c)&&prefs.putBytes(roles[r],&c,sizeof(c))==sizeof(c);
}
bool verify(int r,const String &pw){
 Credential c;
 if(prefs.getBytes(roles[r],&c,sizeof(c))!=sizeof(c))return false;
 Credential test=c;
 if(!derive(pw,test))return false;
 volatile unsigned diff=0;
 for(int i=0;i<32;i++)diff=diff|(c.digest[i]^test.digest[i]);
 return diff==0;
}
int roleFor(String u){for(int i=0;i<3;i++)if(u==roles[i])return i;return -1;}
Session* current(){
 String cookie="; "+web.header("Cookie")+";";
 for(auto &s:sessions)if(s.until>secondsNow()&&cookie.indexOf("; lsa="+s.id+";")>=0)return &s;
 return nullptr;
}
bool apiReply=false;
void reply(int code,String text=""){
 if(apiReply){JsonDocument d;d["error"]=text;String out;serializeJson(d,out);web.send(code,"application/json",out);return;}
 web.send(code,"text/plain; charset=utf-8",text);}
int failures=0;int64_t lockedUntil=0;
void auth(bool change,Session *session){
 if(change&&(!session||session->role!=0))return reply(403,"Acesso restrito.");
 if(secondsNow()<lockedUntil)return reply(429,"Aguarde um minuto.");
 int r=roleFor(web.arg(change?"role":"user"));
 String pw=web.arg(change?"current":"pass");
 if(pw.length()>128||!verify(change?0:max(r,0),pw)||r<0){
  if(++failures>=5){lockedUntil=secondsNow()+60;failures=0;}
  return reply(change?403:401,"Usuário ou senha incorretos.");
 }
 failures=0;
 if(change){
  String next=web.arg("next");
  if(next.length()<12||next.length()>128||next!=web.arg("confirm")||next==pw)
   return reply(400,"Confirme uma nova senha de 12 a 128 bytes.");
  if(!changePassword(r,next))return reply(500,"Falha ao salvar.");
  for(auto &s:sessions)if(s.role==r)s.until=0;
  if(!r)return reply(205);
  return reply(200,"Senha atualizada.");
 }
 Session *slot=sessions;
 for(auto &s:sessions)if(s.until<slot->until)slot=&s;
 *slot={randomText(32),r,secondsNow()+900};
 web.sendHeader("Set-Cookie","lsa="+slot->id+"; HttpOnly; SameSite=Strict; Path=/");
 reply(204);
}
