// The last pass: adds the bloom, converts to screen colours, then the lens' vignette and a little grain.
import { SHARES } from './bloom.ts';

/** The picture as the screen should show it, before anything is done to its surface. */
export const DEVELOP = [
  'uniform sampler2D t,b0,b1,b2,b3,b4;uniform float strength;varying vec2 vUv;',
  'vec3 develop(){vec2 c=vUv-0.5;float d=dot(c,c);',
  ` vec3 bloom=strength*(${SHARES.map((s, i) => `${s.toFixed(3)}*texture2D(b${i},vUv).rgb`).join('+')});`,
  ' vec3 col=LinearTosRGB(vec4(texture2D(t,vUv).rgb+min(bloom,1.0),1.0)).rgb;',
  ' return col*clamp(1.0-d*1.15,0.0,1.0);}',
].join('\n');

export const FILM_FS = [
  DEVELOP,
  'uniform float time;',
  'void main(){vec3 col=develop();',
  ' vec2 gp=floor(gl_FragCoord.xy)+floor(fract(time*7.0)*64.0)*vec2(5.588238,7.0);float g=fract(52.9829189*fract(dot(gp,vec2(0.06711056,0.00583715))));',
  ' col+=(g-0.5)*0.014;',
  ' gl_FragColor=vec4(col,1.0);}',
].join('\n');
