// 島のまわりを回るカメラ。
const OBLIQUE = { yaw: 0.42, pitch: 0.66, dist: 3.15, x: 0, z: 0.1 };
const TOP = { yaw: 0, pitch: 1.5707, dist: 2.95, x: 0, z: 0 };
const NEAR = 0.05, FAR = 30, FOCAL = 1 / Math.tan(0.36);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createCamera() {
  const pose = { ...OBLIQUE }, matrix = new Float32Array(16);
  let eye = [0, 0, 0], view = null;

  return {
    matrix,
    get eye() { return eye; },
    get isTop() { return pose.pitch >= 1.5; },
    toggleTop() { Object.assign(pose, this.isTop ? OBLIQUE : TOP); },

    rotate(dx, dy) { pose.yaw -= dx * 0.006; pose.pitch = clamp(pose.pitch + dy * 0.006, 0.1, 1.5707); },
    zoom(factor) { pose.dist = clamp(pose.dist * factor, 0.8, 6); },
    pan(dx, dy) {
      const k = pose.dist * 0.0009, c = Math.cos(pose.yaw), s = Math.sin(pose.yaw);
      pose.x = clamp(pose.x - (dx * c + dy * s) * k, -1, 1);
      pose.z = clamp(pose.z + (dx * s - dy * c) * k, -1, 1);
    },

    /** 画面の縦横比と注視点のずれから、ビュー射影行列を作り直す。 */
    update(aspect, shiftZ) {
      const dist = pose.dist * Math.max(1, 1.45 / aspect); // 縦長の画面では引いて全体を収める
      const cy = Math.cos(pose.yaw), sy = Math.sin(pose.yaw), cp = Math.cos(pose.pitch), sp = Math.sin(pose.pitch);
      const f = [sy * cp, sp, cy * cp], r = [cy, 0, -sy];
      const up = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
      eye = [pose.x + f[0] * dist, -0.03 + f[1] * dist, pose.z + shiftZ + f[2] * dist];
      view = { f, r, up, aspect };

      const a = FOCAL / aspect, c = (FAR + NEAR) / (NEAR - FAR), d = 2 * FAR * NEAR / (NEAR - FAR);
      const back = v => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]);
      for (let i = 0; i < 3; i++) matrix.set([a * r[i], FOCAL * up[i], c * f[i], -f[i]], i * 4);
      matrix.set([a * back(r), FOCAL * back(up), c * back(f) + d, -back(f)], 12);
    },

    /** 空間の点を画面の -1..1 の座標へ。 */
    project(x, y, z) {
      const m = matrix, w = m[3] * x + m[7] * y + m[11] * z + m[15];
      return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w];
    },

    /** 画面の -1..1 の座標を通る視線の向き。まだ描画していなければ null。 */
    ray(sx, sy) {
      if (!view) return null;
      const { f, r, up, aspect } = view;
      return [0, 1, 2].map(i => -f[i] + r[i] * sx * aspect / FOCAL + up[i] * sy / FOCAL);
    },
  };
}
