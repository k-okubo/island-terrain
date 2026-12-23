// WebGL2 による島の描画。使えない環境では例外を投げる。
import { LANDFORMS, LAYERS } from '../config.js';
import { COMMON, SIDES, TERRAIN, WATER } from './shaders.js';

const STRIP = 512; // 側面と海面に使う帯の分割数
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const palette = colors => {
  if (!colors) return new Array(12).fill(0);
  const c = colors.length === 3 ? [colors[0], colors[1], colors[1], colors[2]] : colors;
  return c.flatMap(rgb);
};
const PALETTES = LAYERS.map(l => palette(l.colors)), KINDS = LANDFORMS.flatMap(l => rgb(l.color));

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) throw Error('WebGL2 を使えません');

  function compile({ vertex, fragment }) {
    const program = gl.createProgram(), uniforms = {};
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, COMMON + source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    return { program, at: name => uniforms[name] ??= gl.getUniformLocation(program, name) };
  }
  function createTexture() {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return t;
  }

  const terrain = compile(TERRAIN), water = compile(WATER), sides = compile(SIDES);
  const textures = [createTexture(), createTexture()];

  const stripArray = gl.createVertexArray(), strip = new Float32Array((STRIP + 1) * 4);
  for (let i = 0; i <= STRIP; i++) strip.set([i / STRIP, 0, i / STRIP, 1], i * 4);
  gl.bindVertexArray(stripArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, strip, gl.STATIC_DRAW);
  for (const { program } of [water, sides]) {
    const at = gl.getAttribLocation(program, 'q');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  }

  const meshArray = gl.createVertexArray(), meshIndex = gl.createBuffer();
  let N = 0, sl = 0, indexCount = 0;

  function buildMesh() {
    const index = new Uint32Array((N - 1) * (N - 1) * 6);
    let k = 0;
    for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
      const i = y * N + x;
      index[k++] = i; index[k++] = i + N; index[k++] = i + 1;
      index[k++] = i + 1; index[k++] = i + N; index[k++] = i + N + 1;
    }
    gl.bindVertexArray(meshArray);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, meshIndex);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    indexCount = k;
  }

  function setSurface(surface) {
    if (surface.N !== N) { N = surface.N; buildMesh(); }
    sl = surface.sl;
    [surface.a, surface.b].forEach((data, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, N, 0, gl.RGBA, gl.FLOAT, data);
    });
  }

  /** row: 断面の位置 (格子単位)、cutting: 手前を切り取るか */
  function draw({ camera, layer, row, cutting }) {
    const W = canvas.width, H = canvas.height, cut = cutting ? row : N - 1;
    const use = ({ program, at }) => {
      gl.useProgram(program);
      gl.uniform1i(at('A'), 0);
      gl.uniform1i(at('B'), 1);
      gl.uniformMatrix4fv(at('vp'), false, camera.matrix);
      gl.uniform1f(at('n'), N);
      gl.uniform1f(at('sl'), sl);
      gl.uniform1f(at('cut'), cut);
      gl.uniform1f(at('row'), row);
      gl.uniform1i(at('mode'), layer);
      gl.uniform3fv(at('pal'), PALETTES[layer]);
      gl.uniform3fv(at('kinds'), KINDS);
      gl.uniform3fv(at('eye'), camera.eye);
    };
    const drawStrip = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, (STRIP + 1) * 2);
    const drawSides = isWater => {
      use(sides);
      gl.uniform1f(sides.at('water'), isWater);
      for (let s = 0; s < 4; s++) { gl.uniform1i(sides.at('side'), s); drawStrip(); }
    };

    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    use(terrain);
    gl.bindVertexArray(meshArray);
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(stripArray);
    drawSides(0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use(water);
    drawStrip();
    drawSides(1);
  }

  return { setSurface, draw };
}
