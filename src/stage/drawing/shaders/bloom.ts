/** Light spilling out of whatever is brighter than the threshold, at five sizes from tight to wide. */

export const QUAD_VS = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}"

export const BRIGHT_FS = `
uniform sampler2D t;varying vec2 vUv;
void main(){
  vec4 c=texture2D(t,vUv);
  gl_FragColor=mix(vec4(0.0),c,smoothstep(0.72,0.73,dot(c.rgb,vec3(0.299,0.587,0.114))));
}`

/** One direction of a Gaussian blur. The weights are worked out here, once, not for every pixel. */
export const blurFs = (radius: number) => {
  const weight = (x: number) => Math.exp((-0.5 * x * x) / (radius * radius))
  const sides = Array.from({ length: radius - 1 }, (_, i) => i + 1)
  const total = 1 + 2 * sides.reduce((sum, x) => sum + weight(x), 0)
  const share = (x: number) => (weight(x) / total).toFixed(7)
  return `
uniform sampler2D t;uniform vec2 step1;varying vec2 vUv;
void main(){
  vec3 c=texture2D(t,vUv).rgb*${share(0)};
  ${sides.map((x) => `c+=(texture2D(t,vUv+step1*${x}.0).rgb+texture2D(t,vUv-step1*${x}.0).rgb)*${share(x)};`).join("\n  ")}
  gl_FragColor=vec4(c,1.0);
}`
}

/** How much each size counts: 1 to 0.2, evened out by a spread of 0.6. */
export const SHARES = [1, 0.8, 0.6, 0.4, 0.2].map((share) => share + (1.2 - share - share) * 0.6)
