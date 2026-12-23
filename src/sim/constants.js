/** 島の生成に使うステップ数。これ以降が侵食・堆積のステップになる。 */
export const GEN_STEPS = 8;
/** シミュレーション領域の一辺 (m) */
export const WORLD_SIZE = 25600;
/** 1 ステップの工程数 (流路 → 河川侵食 → 堆積 → 海食 → 斜面) */
export const PHASE_COUNT = 5;
