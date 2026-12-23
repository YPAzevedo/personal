import { DEVELOP } from "./film.js"
import { PALETTE } from "./palette.ts"

/**
 * Draws the picture with the palette alone. A fixed 4 by 4 pattern makes each pixel a little
 * lighter or darker before the nearest colour is picked, so two colours mix by eye.
 */
export const DITHER_FS = `
${DEVELOP}
uniform float dither;uniform vec3 lab[${PALETTE.length}];uniform vec3 rgb[${PALETTE.length}];
float pair(vec2 at){at=floor(at);return fract(at.x*0.5+at.y*at.y*0.75);}
float pattern(vec2 at){return pair(at*0.5)*0.25+pair(at)+0.03125;}
vec3 oklab(vec3 c){
  c=mix(c/12.92,pow((c+0.055)/1.055,vec3(2.4)),step(0.04045,c));
  vec3 q=pow(vec3(
    dot(c,vec3(0.4122214708,0.5363325363,0.0514459929)),
    dot(c,vec3(0.2119034982,0.6806995451,0.1073969566)),
    dot(c,vec3(0.0883024619,0.2817188376,0.6299787005))),vec3(1.0/3.0));
  return vec3(
    dot(q,vec3(0.2104542553,0.7936177850,-0.0040720468)),
    dot(q,vec3(1.9779984951,-2.4285922050,0.4505937099)),
    dot(q,vec3(0.0259040371,0.7827717662,-0.8086757660)));
}
void main(){
  vec3 want=oklab(clamp(develop(),0.0,1.0));
  want.x+=(pattern(gl_FragCoord.xy)-0.5)*dither;
  float nearest=1e9;vec3 pick=vec3(0.0);
  for(int i=0;i<${PALETTE.length};i++){
    vec3 off=(want-lab[i])*vec3(1.0,1.6,1.6); // a wrong hue shows more than a wrong shade
    float d=dot(off,off);
    if(d<nearest){nearest=d;pick=rgb[i];}
  }
  gl_FragColor=vec4(pick,1.0);
}`

/** Prints each small pixel as a hard square. */
export const ENLARGE_FS = `
uniform sampler2D t;uniform vec2 grid;uniform float cell;
void main(){gl_FragColor=texture2D(t,(floor(gl_FragCoord.xy/cell)+0.5)/grid);}`
