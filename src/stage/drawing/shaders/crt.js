// The picture tube: scanlines, phosphor mask, bloom, breathing, jitter and degauss.
export var CRT_VS =
  'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
export var CRT_FS = [
  'uniform sampler2D t;uniform float time,vs,hs,fl,st,gli,apl,abl,field,deg,jit,roll;varying vec2 vUv;',
  'const vec2 TS=vec2(320.0,240.0);',
  'float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}',
  'vec3 samp(vec2 uv){if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0)return vec3(0.0);',
  ' vec2 tc=uv*TS-0.5;vec2 i=floor(tc);vec2 f=tc-i;',
  ' f.x=clamp((f.x-0.5)*2.2+0.5,0.0,1.0);f.y=clamp((f.y-0.5)*5.0+0.5,0.0,1.0);',
  ' return texture2D(t,(i+f+0.5)/TS).rgb;}',
  // one scanline over `rows` rows of the picture: 1 in its middle, dark between
  'float scan(float y,float rows){float w=0.5-0.5*cos(6.28318*y*TS.y/rows);return 0.1+0.9*w;}',
  'void main(){',
  ' vec2 uv=vec2(vUv.x,1.0-vUv.y);',
  ' vec2 cc=uv-0.5;float dd=dot(cc,cc);',
  ' vec2 bu=uv+cc*dd*(0.08+0.1*st);',
  // breathing: a bright picture pulls the high voltage down and the raster grows
  ' vec2 cu=(bu-0.5)/(0.94*(1.0+0.016*apl))+0.5;vec2 pc=cu-0.5;',
  ' bool beam=abs(pc.y)<=vs*0.5&&abs(pc.x)<=hs*0.5;',
  ' cu.y=0.5+pc.y/max(vs,0.001);cu.x=0.5+pc.x/max(hs,0.001);',
  // lost vertical hold: the frame rolls, with the black blanking bar passing through
  ' float vb=1.0;if(roll>0.0&&cu.y>=0.0&&cu.y<=1.0){cu.y=fract(cu.y+roll);vb=smoothstep(0.0,0.04,cu.y)*(1.0-smoothstep(0.96,1.0,cu.y));}',
  // horizontal sync: per-line jitter on a weak signal, plus a slow tracking wave
  ' float line=floor(cu.y*TS.y);',
  ' cu.x+=jit*((hash(vec2(line,floor(time*60.0)))-0.5)*0.005+sin(cu.y*13.0+time*4.0)*0.0022);',
  ' cu.x+=gli*(hash(vec2(floor(cu.y*48.0),floor(time*30.0)))-0.5)*0.08;',
  // degaussing at switch-on: the picture swims and the colours swirl for a moment
  ' cu+=deg*vec2(sin(cu.y*22.0+time*27.0),cos(cu.x*17.0+time*23.0))*0.008;',
  ' vec2 ca=cc*(0.002+0.004*st)+vec2(deg*0.007,0.0);',
  ' vec3 col=vec3(samp(cu+ca).r,samp(cu).g,samp(cu-ca).b);',
  // phosphor bloom: hard-driven dots spill into their neighbours
  ' vec2 o=vec2(1.5)/TS;vec3 bl=vec3(0.0);',
  ' bl+=samp(cu+vec2(o.x,0.0));bl+=samp(cu-vec2(o.x,0.0));bl+=samp(cu+vec2(0.0,o.y));bl+=samp(cu-vec2(0.0,o.y));',
  ' bl+=samp(cu+o*2.0);bl+=samp(cu-o*2.0);bl+=samp(cu+vec2(o.x,-o.y)*2.0);bl+=samp(cu+vec2(-o.x,o.y)*2.0);',
  ' bl/=8.0;col+=max(bl-0.15,0.0)*(0.35+0.4*st);',
  // halation: light scattering inside the thick faceplate glass
  ' vec2 h=vec2(7.0)/TS;vec3 ha=samp(cu+vec2(h.x,0.0))+samp(cu-vec2(h.x,0.0))+samp(cu+vec2(0.0,h.y))+samp(cu-vec2(0.0,h.y))+samp(cu+h)+samp(cu-h)+samp(cu+vec2(h.x,-h.y))+samp(cu+vec2(-h.x,h.y));',
  ' col+=ha/8.0*0.16*st;',
  // scanlines, with the interlaced field alternating line brightness
  // a line is never thinner than about four and a half pixels, or a small screen would blur them away
  ' float rows=max(1.0,fwidth(vUv.y)*TS.y*4.6);float whole=floor(rows);',
  ' float ln=mix(scan(cu.y,whole),scan(cu.y,whole+1.0),smoothstep(0.35,0.65,rows-whole));',
  ' float lum=clamp(dot(col,vec3(0.3,0.59,0.11)),0.0,1.0);',
  // the beam is never quite off, so black is a dim blue-grey raster
  ' col+=vec3(0.14,0.16,0.21)*st*float(beam)*(1.0-0.55*smoothstep(0.0,0.35,dd));',
  ' col*=mix(1.0,ln,st*(1.0-0.3*lum))*(1.0+0.75*st);',
  ' col*=1.0+0.07*st*(mod(line,2.0)==field?1.0:-1.0);',
  ' float px=vUv.x*960.0;px/=max(1.0,ceil(fwidth(px)*1.05));float mk=st*0.85;',
  ' float mx=mod(floor(px),3.0);vec3 m=vec3(1.0-0.4*mk);',
  ' if(mx<1.0)m.r=1.0;else if(mx<2.0)m.g=1.0;else m.b=1.0;',
  ' col*=m*(1.0+0.15*mk);',
  ' col=mix(col,vec3(col.g,col.b,col.r),deg*0.45*(0.5+0.5*sin(uv.x*9.0+uv.y*7.0+time*6.0)));',
  ' col*=vb;',
  // automatic brightness limiting holds bright scenes back a little
  ' col*=1.0-0.16*abl;',
  ' if(beam)col+=vec3(fl)*vec3(0.85,1.0,0.95);',
  ' col*=1.0+(1.0-vs)*1.5;',
  // mains hum bar: a faint milky band creeping up the screen
  ' float hb=fract(-time*0.045);float hum=exp(-pow((uv.y-hb)*5.5,2.0));col=col*(1.0+0.05*hum)+0.01*hum;',
  ' col*=0.985+0.015*hash(vec2(floor(time*60.0),3.0));',
  ' col+=(hash(uv*480.0+fract(time)*100.0)-0.5)*0.03*st;',
  ' float vig=pow(clamp(16.0*uv.x*uv.y*(1.0-uv.x)*(1.0-uv.y),0.0,1.0),0.3);col*=mix(1.0,vig,0.85);',
  ' col=max(col,vec3(0.012,0.014,0.02));',
  ' gl_FragColor=vec4(pow(col,vec3(2.2))*1.35,1.0);}',
].join('\n');
