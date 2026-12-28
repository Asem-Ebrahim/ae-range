// Ink that soaks into paper from the middle outwards.
varying vec2 vAt;
uniform float uSpread;
uniform float uSeed;
uniform vec3 uColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = vAt + uSeed;
  float edge = noise(p * 1.6) * 0.55 + noise(p * 4.3) * 0.26 + noise(p * 11.0) * 0.1;
  float r = length(vAt) + (edge - 0.45) * 0.95;
  float reach = uSpread * 1.75;
  float inside = 1.0 - smoothstep(reach - 0.05, reach, r);
  float rim = smoothstep(reach - 0.3, reach - 0.03, r);
  gl_FragColor = vec4(uColor * mix(0.92, 0.62, rim), inside * mix(0.8, 0.95, rim) * step(0.01, uSpread));
  #include <colorspace_fragment>
}
