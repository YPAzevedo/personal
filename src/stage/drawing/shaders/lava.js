// Metaball wax inside a tinted glass tube.
import { LAVA_R, LAVA_HT } from '../models/lamp-size.js';
const LAVA_ASP = LAVA_R / LAVA_HT;
export var LAVA_VS = [
  'uniform float rTop, rBot, hh, sc;varying vec2 vP;varying float vEdge;',
  'void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vec4 cen=modelViewMatrix*vec4(0.0,position.y,0.0,1.0);',
  ' float yn=position.y/hh+0.5;float r=mix(rBot,rTop,yn)*sc;vP=vec2((mv.x-cen.x)/r,yn);',
  ' vec3 n=normalize(normalMatrix*normal);vEdge=1.0-abs(n.z);gl_Position=projectionMatrix*mv;}',
].join('\n');
export var LAVA_FS = [
  'uniform vec4 B[9];uniform vec3 wax,liquid,heat;uniform float glow,clear;varying vec2 vP;varying float vEdge;',
  'void main(){',
  ' vec2 p=vec2(vP.x*' + LAVA_ASP.toFixed(4) + ',vP.y);float f=0.0;',
  ' for(int i=0;i<9;i++){vec2 d=p-B[i].xy;d.y/=B[i].w;float R=B[i].z*1.6;float k=clamp(1.0-dot(d,d)/(R*R),0.0,1.0);f+=k*k*k;}',
  ' float m=smoothstep(0.27,0.33,f);float bulb=pow(clamp(1.0-vP.y,0.0,1.0),3.0);',
  ' vec3 liq=liquid*mix(0.3+0.9*bulb,0.22+0.5*bulb,clear)+heat*0.3*bulb;',
  ' float la=mix(0.9,0.14+0.45*bulb,clear);',
  ' float core=smoothstep(0.3,0.95,f);vec3 wc=wax*(0.62+0.55*core)*(1.12-0.42*vP.y)+heat*0.16*(1.0-vP.y);',
  ' vec3 col=mix(liq,wc,m);float a=mix(la,1.0,m);',
  ' col*=1.0-vEdge*0.45;',
  ' float st=smoothstep(-0.72,-0.6,vP.x)*(1.0-smoothstep(-0.5,-0.38,vP.x))+0.5*smoothstep(0.52,0.6,vP.x)*(1.0-smoothstep(0.62,0.7,vP.x));',
  ' col+=vec3(0.2)*st;a=max(a,st*0.45);',
  ' gl_FragColor=vec4(col*glow,a);}',
].join('\n');
