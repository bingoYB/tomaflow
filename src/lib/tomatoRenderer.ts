/**
 * The tomato on the timer stage: one full-screen triangle and a ray-marched
 * signed-distance field, so it costs no model or texture downloads.
 * It renders on demand - the caller decides when a frame is worth drawing.
 */

export type Rgb = [number, number, number];

export type TomatoFrame = {
  size: number;
  samples: number;
  spin: number;
  ripe: number;
  tiltX: number;
  tiltY: number;
  field: Rgb;
  skin: [Rgb, Rgb, Rgb, Rgb];
};

export type TomatoRenderer = {
  draw: (frame: TomatoFrame) => void;
  dispose: () => void;
};

const VERTEX = `#version 300 es
void main() {
  vec2 v = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(v, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform float uSpin;   // radians about the stem
uniform float uRipe;   // 0 unripe .. 1 fully ripe
uniform vec2 uTilt;    // pointer parallax, -1..1
uniform vec3 uField;
uniform vec3 uGreen;
uniform vec3 uBreaker;
uniform vec3 uTurning;
uniform vec3 uFull;
uniform int uAA;

const float TAU = 6.2831853;
const float SQ = 0.81;
const float PW = 2.5;

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }

float ribs(float a) { return 0.034 * cos(5.0 * a + 0.4) + 0.018 * cos(8.0 * a + 1.3) + 0.008 * cos(13.0 * a); }
float dimple(float r) { return 0.27 * exp(-r * r * 8.5); }

float body(vec3 p) {
  float r = length(p.xz);
  float a = atan(p.z, p.x);
  float y = p.y;
  y += y > 0.0 ? dimple(r) : -0.05 * exp(-r * r * 16.0);
  float R = 1.0 + ribs(a) * smoothstep(0.05, 0.7, r) * (0.35 + 0.65 * smoothstep(-0.7, 0.6, y));
  float l = pow(pow(r, PW) + pow(abs(y / SQ), PW), 1.0 / PW);
  return (l - R) * 0.72;
}

float topAt(float r) { return SQ * pow(max(1.0 - pow(min(r, 1.0), PW), 0.0), 1.0 / PW) - dimple(r); }

float greens(vec3 p) {
  float r = length(p.xz);
  float bound = max(r - 1.0, 0.15 - p.y);
  if (bound > 0.25) return bound;
  float a = atan(p.z, p.x);
  float n = 6.0;
  float k = floor(a / (TAU / n) + 0.5);
  a -= k * TAU / n;
  float h = hash(mod(k, n) + 3.0);
  float h2 = hash(mod(k, n) + 9.0);
  float len = 0.62 + 0.22 * h;
  a += (0.22 * h2 - 0.11) * r + 0.10 * sin(r * 5.0 + h * 6.0);
  vec2 q = r * vec2(cos(a), sin(a));
  float t = clamp(q.x / len, 0.0, 1.0);
  float w = 0.108 * pow(1.0 - t, 0.95) * (0.62 + 0.95 * smoothstep(0.0, 0.40, t));
  float lift = 0.022 + (0.02 + 0.30 * h) * t * t * t - 0.03 * sin(t * 3.14159);
  float y = topAt(q.x) + lift + abs(q.y) * (0.18 + 0.7 * t);
  vec3 e = vec3(max(q.x - len, 0.0), max(abs(q.y) - w, 0.0), max(abs(p.y - y) - 0.004, 0.0));
  float leaf = (length(e) - 0.007) * 0.5;
  // stem
  vec3 s = p;
  float sy = clamp(s.y, 0.50, 1.16);
  float u = (sy - 0.50) / 0.66;
  s.xz -= vec2(0.20, 0.06) * u * u;
  float rad = mix(0.050, 0.040, u) + 0.022 * smoothstep(0.70, 1.0, u) + 0.05 * exp(-u * 9.0);
  float stem = (length(vec3(s.x, s.y - sy, s.z)) - rad) * 0.7;
  return smin(leaf, stem, 0.06);
}

float map(vec3 p) { return min(body(p), greens(p)); }

vec3 normalAt(vec3 p, float e) {
  vec2 k = vec2(1, -1);
  return normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) + k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));
}

float box(vec2 p, vec2 c, vec2 s, float f) {
  vec2 d = smoothstep(s + f, s - f, abs(p - c));
  return d.x * d.y;
}

// Studio: one large soft window up-left, a strip on the right, a floor bounce tinted by the page.
vec3 studio(vec3 d) {
  vec3 col = uField * mix(0.10, 0.42, smoothstep(-0.6, 0.9, d.y));
  vec3 L = normalize(vec3(-0.62, 0.92, 0.72));
  vec3 X = normalize(cross(vec3(0, 1, 0), L)), Y = cross(L, X);
  float f = dot(d, L);
  if (f > 0.0) {
    vec2 q = vec2(dot(d, X), dot(d, Y)) / f;
    q.x += q.y * 0.12;
    float win = box(q, vec2(0.0), vec2(0.46, 0.40), 0.03);
    col += vec3(1.0, 0.97, 0.93) * win * (3.6 + 2.6 * q.y);
  }
  vec3 S = normalize(vec3(1.0, 0.05, -0.42));
  X = normalize(cross(vec3(0, 1, 0), S)); Y = cross(S, X);
  f = dot(d, S);
  if (f > 0.0) {
    vec2 q = vec2(dot(d, X), dot(d, Y)) / f;
    col += mix(vec3(1.0), uField, 0.45) * box(q, vec2(0.0, 0.18), vec2(0.15, 0.80), 0.14) * 1.9;
  }
  return col;
}

float shadow(vec3 p, vec3 l) {
  float s = 1.0, t = 0.03;
  for (int i = 0; i < 18; i++) {
    float d = greens(p + l * t);
    s = min(s, 9.0 * d / t);
    t += clamp(d, 0.02, 0.10);
    if (s < 0.01 || t > 1.0) break;
  }
  s = clamp(s, 0.0, 1.0);
  return s * s * (3.0 - 2.0 * s);
}

vec3 ripeRamp(float t) {
  vec3 c = mix(uGreen, uBreaker, smoothstep(0.02, 0.36, t));
  c = mix(c, uTurning, smoothstep(0.30, 0.62, t));
  return mix(c, uFull, smoothstep(0.55, 0.96, t));
}

vec4 render(vec2 frag) {
  vec2 uv = (frag - 0.5 * uRes) / uRes.y;
  float px = 1.0 / uRes.y;
  // orbit camera, looking down onto the shoulders
  float pitch = 0.52 + uTilt.y * 0.16, yaw = uTilt.x * 0.30;
  vec3 ro = vec3(0.0, 0.055, 7.0);
  vec3 rd = normalize(vec3(uv * 2.42 / 7.0, -1.0));
  mat2 mp = rot(pitch), my = rot(yaw), ms = rot(uSpin);
  ro.yz = mp * ro.yz; rd.yz = mp * rd.yz;
  ro.xz = my * ro.xz; rd.xz = my * rd.xz;

  float b = dot(ro, rd), c = dot(ro, ro) - 1.80;
  float disc = b * b - c;
  if (disc < 0.0) return vec4(0.0);
  float t = -b - sqrt(disc), tEnd = -b + sqrt(disc);
  float near = 1e5, tNear = t;
  bool hit = false;
  for (int i = 0; i < 84; i++) {
    vec3 p = ro + rd * t;
    p.xz = ms * p.xz;
    float d = map(p);
    float edge = d / (t * px * 0.36);
    if (edge < near) { near = edge; tNear = t; }
    if (d < 0.0009) { hit = true; break; }
    t += d;
    if (t > tEnd) break;
  }
  float alpha = hit ? 1.0 : 1.0 - smoothstep(0.0, 1.3, near);
  if (alpha <= 0.0) return vec4(0.0);
  if (!hit) t = tNear;

  vec3 w = ro + rd * t;           // world
  vec3 p = w; p.xz = ms * p.xz;   // fruit space
  bool leaf = greens(p) < body(p);
  vec3 n = normalAt(p, leaf ? 0.004 : 0.003);
  float r = length(p.xz), a = atan(p.z, p.x);

  if (!leaf) {
    // lenticels: the faint pores you only notice up close
    float pore = noise(vec3(a * 26.0, p.y * 34.0, r * 6.0));
    n = normalize(n + 0.010 * (pore - 0.5));
  }
  vec3 nw = n; nw.xz = transpose(ms) * nw.xz;

  // lights stay put relative to the viewer
  vec3 nv = nw; nv.xz = transpose(my) * nv.xz; nv.yz = transpose(rot(pitch * 0.55)) * nv.yz;
  vec3 dv = rd; dv.xz = transpose(my) * dv.xz; dv.yz = transpose(rot(pitch * 0.55)) * dv.yz;
  vec3 key = normalize(vec3(-0.55, 0.80, 0.62));
  vec3 keyF = key; keyF.yz = rot(pitch * 0.55) * keyF.yz; keyF.xz = my * keyF.xz; keyF.xz = ms * keyF.xz;

  float ndl = dot(nv, key);
  float fres = pow(1.0 - max(dot(nv, -dv), 0.0), 5.0);
  vec3 refl = reflect(dv, nv);
  vec3 col;

  if (leaf) {
    float vein = smoothstep(0.35, 0.65, noise(vec3(a * 18.0, r * 5.0, 1.0)));
    vec3 base = mix(vec3(0.028, 0.105, 0.020), vec3(0.070, 0.190, 0.034), vein);
    base = mix(base, vec3(0.26, 0.32, 0.12), smoothstep(1.06, 1.18, p.y) * 0.8);
    float dif = clamp(ndl * 0.6 + 0.4, 0.0, 1.0);
    float back = pow(clamp(-ndl * 0.5 + 0.5, 0.0, 1.0), 2.0) * 0.35;
    col = base * (dif * dif * 2.5 + 0.22 + back) + base * uField * 0.35;
    col += studio(refl) * (0.018 + 0.18 * fres);
  } else {
    float shoulder = smoothstep(-0.75, 0.66, p.y);
    float blotch = noise(p * 2.3 + 4.0) * 0.6 + noise(p * 5.1) * 0.3 + noise(p * 11.0) * 0.1 - 0.5;
    float streak = noise(vec3(a * 9.0, p.y * 1.1, 2.0)) - 0.5;
    float local = uRipe * 1.52 - 0.52 * shoulder + (blotch * 0.42 + streak * 0.14) * (1.0 - 0.72 * smoothstep(0.75, 1.0, uRipe));
    vec3 base = ripeRamp(local);
    // the pale-green star that stays round the calyx
    float crown = smoothstep(0.46, 0.10, r + 0.05 * streak) * step(0.0, p.y);
    base = mix(base, mix(uGreen, uBreaker, 0.55), crown * mix(0.7, 0.42, uRipe));
    base *= 1.0 + 0.10 * streak;

    float wrap = clamp((ndl + 0.42) / 1.42, 0.0, 1.0);
    wrap = pow(wrap, 1.45);
    float sh = ndl > -0.3 && p.y > -0.1 ? shadow(p + n * 0.015, keyF) : 1.0;
    float ao = clamp(0.35 + 0.65 * greens(p + n * 0.13) / 0.075, 0.30, 1.0);
    vec3 scatter = mix(vec3(1.0), base / max(max(base.r, base.g), base.b), 0.55);
    vec3 light = vec3(1.16, 1.12, 1.06) * wrap * mix(0.34, 1.0, sh);
    light += uField * (0.14 + 0.30 * clamp(-nv.y, 0.0, 1.0));
    light += scatter * scatter * 0.12 * smoothstep(-0.7, 0.2, ndl);
    col = base * light * mix(1.0, ao, 0.75);
    col += studio(refl) * (0.040 + 0.62 * fres) * mix(0.45, 1.0, min(sh, ao));
  }

  col = col / (1.0 + max(max(col.r, col.g), col.b) * 0.16) * 1.12;
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  return vec4(col * alpha, alpha);
}

void main() {
  vec4 acc = vec4(0.0);
  for (int y = 0; y < uAA; y++)
    for (int x = 0; x < uAA; x++)
      acc += render(gl_FragCoord.xy + (vec2(float(x), float(y)) + 0.5) / float(uAA) - 0.5);
  outColor = acc / float(uAA * uAA);
}`;

/** "#rrggbb" to linear light, which is what the shader mixes in. */
export const hexToLinear = (hex: string): Rgb => {
  const channel = (offset: number): number => Math.pow(parseInt(hex.slice(offset, offset + 2), 16) / 255, 2.2);
  return [channel(1), channel(3), channel(5)];
};

const compile = (gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null => {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }

  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
};

/** Returns null when WebGL2 is unavailable, so the caller can show the flat fallback. */
export const createTomatoRenderer = (canvas: HTMLCanvasElement): TomatoRenderer | null => {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl || gl.isContextLost()) {
    return null;
  }

  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) {
    return null;
  }

  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    return null;
  }

  const at = (name: string): WebGLUniformLocation | null => gl.getUniformLocation(program, name);
  const uniforms = {
    res: at("uRes"),
    spin: at("uSpin"),
    ripe: at("uRipe"),
    tilt: at("uTilt"),
    field: at("uField"),
    skin: [at("uGreen"), at("uBreaker"), at("uTurning"), at("uFull")],
    samples: at("uAA")
  };

  return {
    draw: (frame) => {
      if (canvas.width !== frame.size) {
        canvas.width = frame.size;
        canvas.height = frame.size;
      }

      gl.viewport(0, 0, frame.size, frame.size);
      gl.useProgram(program);
      gl.uniform2f(uniforms.res, frame.size, frame.size);
      gl.uniform1f(uniforms.spin, frame.spin);
      gl.uniform1f(uniforms.ripe, frame.ripe);
      gl.uniform2f(uniforms.tilt, frame.tiltX, frame.tiltY);
      gl.uniform3fv(uniforms.field, frame.field);
      uniforms.skin.forEach((location, index) => gl.uniform3fv(location, frame.skin[index]));
      gl.uniform1i(uniforms.samples, frame.samples);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose: () => gl.deleteProgram(program)
  };
};
