// A cutting mat: a fine grid every unit, a stronger one every five.
varying vec2 vAt;
float line(vec2 p, float size, float width) {
  vec2 d = abs(fract(p / size - 0.5) - 0.5) * size;
  vec2 w = fwidth(p);
  vec2 a = 1.0 - smoothstep(vec2(width) , vec2(width) + w, d);
  return max(a.x, a.y);
}
void main() {
  vec3 color = vec3(0.012, 0.118, 0.085);
  color = mix(color, vec3(0.10, 0.33, 0.25), line(vAt, 1.0, 0.004) * 0.16);
  color = mix(color, vec3(0.20, 0.50, 0.39), line(vAt, 5.0, 0.018) * 0.3);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
