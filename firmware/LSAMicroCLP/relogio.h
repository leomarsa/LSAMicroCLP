#pragma once
#include <Wire.h>
#include <time.h>
// O DS3231 guarda o calendário local. A representação numérica não aplica fuso duas vezes.
namespace placaRTC {
constexpr uint8_t addr=0x68;
uint8_t bcd(int n){return ((n/10)<<4)|(n%10);}
int dec(uint8_t v){return (v&15)>9?-1:10*(v>>4)+(v&15);}
bool get(uint8_t reg,uint8_t *out,uint8_t n){
 if(!bancada::bus)return false;
 Wire.beginTransmission(addr);Wire.write(reg);
 if(Wire.endTransmission(false)!=0||Wire.requestFrom(addr,n)!=n)return false;
 for(int i=0;i<n;i++)out[i]=Wire.read();
 return true;
}
bool put(uint8_t reg,uint8_t *data,uint8_t n){
 Wire.beginTransmission(addr);Wire.write(reg);Wire.write(data,n);return Wire.endTransmission()==0;
}
time_t lastValue=0;
int64_t lastTick=0;
time_t read(){
 uint8_t x[7],status;
 if(!get(15,&status,1)||(status&128)||!get(0,x,7)||(x[5]&0x80))return 0;
 int hour=dec(x[2]&63);
 if(x[2]&64){
  int h=dec(x[2]&31);
  if(h<1||h>12)return 0;
  hour=h%12+((x[2]&32)?12:0);
 }
 tm dt={};
 dt.tm_year=dec(x[6])+100;dt.tm_mon=dec(x[5])-1;dt.tm_mday=dec(x[4]);
 dt.tm_hour=hour;dt.tm_min=dec(x[1]);dt.tm_sec=dec(x[0]);
 if(dt.tm_year<124||dt.tm_year>199||dt.tm_mon<0||dt.tm_mon>11||dt.tm_mday<1||dt.tm_mday>31||hour<0||hour>23||dt.tm_min<0||dt.tm_min>59||dt.tm_sec<0||dt.tm_sec>59)return 0;
 time_t val=mktime(&dt);
 if(dt.tm_mday!=dec(x[4]))return 0;
 if(val!=lastValue){lastTick=secondsNow();lastValue=val;}
 return secondsNow()-lastTick>3?0:val;
}
bool syncTo(int64_t wall){
 if(wall<1704067200LL||wall>=4102444800LL)return false;
 time_t t=wall;tm d={};gmtime_r(&t,&d);
 uint8_t raw[]={bcd(d.tm_sec),bcd(d.tm_min),bcd(d.tm_hour),bcd(d.tm_wday+1),bcd(d.tm_mday),bcd(d.tm_mon+1),bcd(d.tm_year-100)};
 uint8_t control,status;
 if(!get(14,&control,1)||!get(15,&status,1))return false;
 control&=0x7f;status&=0x7f;
 if(!put(14,&control,1)||!put(0,raw,7)||!put(15,&status,1))return false;
 lastValue=0;
 return llabs(read()-wall)<=1;
}
}
