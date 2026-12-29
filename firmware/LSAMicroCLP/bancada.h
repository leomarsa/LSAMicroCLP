#pragma once
#include <Wire.h>
// Diagnóstico dos bornes e acesso ao PCA9557.
namespace bancada {
const uint8_t digitais[]={4,5,10,11};
volatile uint32_t pulsos=0, ultimaBorda=0;
bool bus=false;
void ARDUINO_ISR_ATTR pulso(){
 uint32_t us=micros();
 if(us-ultimaBorda>=20000){++pulsos;ultimaBorda=us;}
}
void iniciar(){
 for(uint8_t p:digitais)pinMode(p,INPUT);
 for(int p=0;p<4;++p){pinMode(p,INPUT);analogSetPinAttenuation(p,ADC_11db);}
 attachInterrupt(digitalPinToInterrupt(digitais[2]),pulso,RISING);
 bus=Wire.begin(6,7,100000);
 if(bus)Wire.setTimeOut(25);
}
bool responde(uint8_t addr){
 if(!bus)return false;
 Wire.beginTransmission(addr);
 return Wire.endTransmission()==0;
}
constexpr uint8_t pca=0x1a;
bool writeReg(uint8_t reg,uint8_t value){
 Wire.beginTransmission(pca);Wire.write(reg);Wire.write(value);return Wire.endTransmission()==0;
}
int readReg(uint8_t reg){
 Wire.beginTransmission(pca);Wire.write(reg);
 if(Wire.endTransmission()!=0||Wire.requestFrom(pca,(uint8_t)1)!=1)return -1;
 return Wire.read();
}
bool confirm(uint8_t mask){
 int output=readReg(1),input=readReg(0);
 return output>=0&&input>=0&&(output&0x7e)==mask&&(input&0x7e)==mask;
}
bool off(){
 for(int n=0;n<4;n++){
  if(writeReg(1,0)){delay(15);if(confirm(0))return true;}
 }
 return false;
}
void diagnostico(){
 JsonDocument d;
 d["pca1a"]=responde(0x1A);d["pca1b"]=responde(0x1B);
 d["rtc"]=responde(0x68);
 d["uptime"]=secondsNow();
 for(int i=0;i<4;i++){
  uint32_t soma=0;
  analogReadMilliVolts(i);
  for(int n=0;n<16;n++){soma+=analogReadMilliVolts(i);delay(1);}
  d["adcMv"][i]=(soma+8)/16;
  d["digital"][i]=digitalRead(digitais[i])==HIGH;
 }
 d["pulsos"]=uint32_t(pulsos);
 String json;serializeJson(d,json);
 web.send(200,"application/json",json);
}
}

