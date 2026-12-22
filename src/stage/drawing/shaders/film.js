// Final camera pass: a little grain.
export var FX_FS = [
  'uniform sampler2D tDiffuse;uniform float time,vig;uniform vec2 res;varying vec2 vUv;',
  'float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}',
  'void main(){vec2 c=vUv-0.5;float d=dot(c,c);',
  ' vec3 col=texture2D(tDiffuse,vUv).rgb;',
  ' col*=clamp(1.0-d*(1.15+0.6*vig),0.0,1.0);',
  ' vec2 gp=floor(gl_FragCoord.xy)+floor(fract(time*7.0)*64.0)*vec2(5.588238,7.0);float g=fract(52.9829189*fract(dot(gp,vec2(0.06711056,0.00583715))));',
  ' col+=(g-0.5)*0.014*(1.0-vig);',
  ' gl_FragColor=vec4(col,1.0);}',
].join('\n');
