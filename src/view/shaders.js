// 島・海面・側面の 3 種類のシェーダー。mode は config.js の LAYERS の並び順。

/** 標高 (m) を空間の高さに直す倍率。横方向の約 3.3 倍に強調している。 */
export const HEIGHT_SCALE = 3.3 / 12800;
/** 模型の底の高さ (m) */
const FLOOR = -400;

export const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D A, B;        // surface.js の a, b
uniform mat4 vp;
uniform float n, sl, cut, row; // 格子数, 海面, 切り取り位置, 断面線の位置
uniform int mode;
uniform vec3 pal[4], kinds[6], eye;

const float EX = ${HEIGHT_SCALE.toFixed(9)};
const vec3 SUN = vec3(-.55, .62, -.55);

vec4 bil(sampler2D t, vec2 p) {
  p = clamp(p, vec2(0.), vec2(n - 1.001));
  ivec2 i = ivec2(p); vec2 f = p - vec2(i);
  return mix(mix(texelFetch(t, i, 0), texelFetch(t, i + ivec2(1, 0), 0), f.x),
             mix(texelFetch(t, i + ivec2(0, 1), 0), texelFetch(t, i + ivec2(1, 1), 0), f.x), f.y);
}
vec3 ramp(float t) {
  t = clamp(t, 0., 1.) * 3.;
  return t < 1. ? mix(pal[0], pal[1], t) : t < 2. ? mix(pal[1], pal[2], t - 1.) : mix(pal[2], pal[3], t - 2.);
}
vec3 diverge(float t) { return mix(pal[1], t < 0. ? pal[0] : pal[3], pow(min(1., abs(t)), .7)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

export const TERRAIN = {
  vertex: `
out vec2 g; out vec3 nr;
#define H(o) texelFetch(A, clamp(c + o, ivec2(0), ivec2(w - 1)), 0).r
void main() {
  int w = int(n); ivec2 c = ivec2(gl_VertexID % w, gl_VertexID / w);
  vec4 a = texelFetch(A, c, 0);
  g = vec2(c);
  float k = EX * n * .5;
  nr = vec3((H(ivec2(-1, 0)) - H(ivec2(1, 0))) * k * .5, 1., (H(ivec2(0, -1)) - H(ivec2(0, 1))) * k * .5);
  vec2 p = g / (n - 1.) * 2. - 1.;
  gl_Position = vp * vec4(p.x, (a.r + a.a) * EX, p.y, 1.);
}`,
  fragment: `
in vec2 g; in vec3 nr; out vec4 o;

vec3 natural(float h, float sed, float slope, float wet) {
  vec3 forest = mix(vec3(.25, .42, .22), vec3(.42, .55, .28), smoothstep(100., 700., h));
  vec3 rock = mix(vec3(.55, .50, .43), vec3(.72, .69, .63), smoothstep(300., 1100., h));
  vec3 plain = mix(vec3(.62, .72, .33), vec3(.83, .74, .45), smoothstep(.012, .07, slope));
  vec3 beach = vec3(.93, .86, .66);
  vec3 seabed = mix(vec3(.86, .80, .60), vec3(.30, .42, .45), smoothstep(0., 160., -h));
  vec3 c = mix(forest, rock, smoothstep(.30, .62, slope + h / 2600.));
  c = mix(c, plain, smoothstep(.5, 5., sed) * (1. - smoothstep(.2, .4, slope)));
  c = mix(c, beach, (1. - smoothstep(1., 4., h)) * (1. - smoothstep(.02, .1, slope)));
  c = mix(c, seabed, wet);
  return c * (1. + (hash(floor(g * 2.)) - .5) * .07);
}

vec3 elevation(float h, float wet) {
  vec3 c = wet > .5 ? mix(vec3(.72, .85, .86), vec3(.25, .48, .56), smoothstep(0., 200., -h)) : ramp(h / 1000.);
  float q = h / (h < 60. ? 10. : 50.), l = abs(fract(q - .5) - .5) / max(fwidth(q), 1e-4); // 低地は 10 m、山地は 50 m 間隔
  return h > -200. ? mix(c * .55, c, smoothstep(.4, 1.3, l)) : c;
}

void main() {
  if (g.y > cut + .001) discard;
  vec4 a = bil(A, g), b = bil(B, g);
  float h = a.r - sl, slope = length(nr.xz) / 1.2, wet = step(h, 0.);
  bool real = mode == 0;

  vec3 c = real ? natural(h, a.g, slope, wet)
    : mode == 1 ? elevation(h, wet)
    : mode == 2 ? ramp(a.g / 60.)
    : mode == 3 ? diverge(b.b)
    : mode == 4 ? diverge(b.a / 40.)
    : mode == 5 ? ramp((a.b - .22) / .68)
    : kinds[int(texelFetch(B, ivec2(g + .5), 0).g + .5)];

  float lit = max(0., dot(normalize(nr), normalize(SUN))), sun = mix(1., b.r, wet > .5 ? 0. : .75);
  c *= (real ? .42 : .55) + (real ? .95 : .62) * lit * sun;

  if (real || mode == 6) { // 川
    float river = smoothstep(.40, .56, a.b) * (1. - wet);
    c = mix(c, vec3(.16, .44, .62) * (.75 + .3 * sun), river * (real ? .92 : .7));
  }
  c = mix(c, vec3(.18, .46, .60), smoothstep(.3, 1.2, a.a) * .9); // 湖
  if (cut > n - 1.5) { // 断面の位置を示す線
    float l = abs(g.y - row) / max(fwidth(g.y), 1e-4);
    c = mix(vec3(.85, .22, .12), c, smoothstep(.5, 1.5, l) * .8 + .2);
  }
  o = vec4(c, 1.);
}`,
};

export const WATER = {
  vertex: `
in vec2 q; out vec2 g; out vec3 w;
void main() {
  g = q * (n - 1.);
  vec2 p = q * 2. - 1.;
  w = vec3(p.x, sl * EX, p.y);
  gl_Position = vp * vec4(w, 1.);
}`,
  fragment: `
in vec2 g; in vec3 w; out vec4 o;
void main() {
  if (g.y > cut + .001) discard;
  vec4 a = bil(A, g);
  float d = sl - a.r;
  if (d <= 0. || a.a > .3) discard;
  float fresnel = pow(1. - max(normalize(eye - w).y, 0.), 4.);
  vec3 c = mix(vec3(.36, .74, .72), vec3(.05, .33, .45), 1. - exp(-d / 38.));
  c = mix(c, vec3(.80, .90, .90), fresnel * .35);
  float foam = mode == 0 ? (1. - smoothstep(.3, 2.2, d)) * .55 : 0.;
  float alpha = max(foam, mode == 0 ? .30 + .62 * (1. - exp(-d / 30.)) : .22);
  o = vec4(mix(c, vec3(1.), foam) * alpha, alpha);
}`,
};

/** 側面: 基盤岩と堆積物の地層 (water=0) と、その上の海水 (water=1)。side: 手前, 奥, 左, 右 */
export const SIDES = {
  vertex: `
in vec2 q; out vec2 g; out float y;
uniform int side; uniform float water;
void main() {
  float e = n - 1.;
  g = side == 0 ? vec2(q.x * e, cut) : side == 1 ? vec2(q.x * e, 0.) : side == 2 ? vec2(0., q.x * cut) : vec2(e, q.x * cut);
  vec4 a = bil(A, g);
  if (water > .5) y = a.r > sl ? a.r : mix(a.r, sl, q.y);
  else y = mix(${FLOOR}., a.r + a.a, q.y);
  vec2 p = g / e * 2. - 1.;
  gl_Position = vp * vec4(p.x, y * EX, p.y, 1.);
}`,
  fragment: `
in vec2 g; in float y; out vec4 o;
uniform int side; uniform float water;
void main() {
  float shade = side == 0 ? 1. : side == 1 ? .7 : side == 2 ? .82 : .74;
  if (water > .5) { o = vec4(vec3(.10, .42, .52) * shade * .72, .72); return; }
  vec4 a = bil(A, g);
  float d = a.r - y;
  vec3 c;
  if (d < 0.) c = vec3(.18, .46, .60);
  else if (d < a.g) c = mix(vec3(.93, .77, .42), vec3(.80, .60, .30), step(.5, fract(d / 6.)));
  else {
    float s = y + 26. * sin(g.x * .035 + g.y * .02) + 9. * sin(g.x * .11);
    c = mix(vec3(.50, .43, .39), vec3(.60, .52, .46), step(.5, fract(s / 95.)));
  }
  o = vec4(c * shade, 1.);
}`,
};
