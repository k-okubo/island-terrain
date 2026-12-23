# 島の地形変化シミュレーター

ランダムな島が、河川の侵食、扇状地・平野・三角州の堆積、海食による平坦化で変わっていく様子を、1 ステップずつ 3D で観察する Web アプリです。

公開ページ: https://k-okubo.github.io/island-terrain/

## 動かす

Node.js 20 以上が必要です。依存パッケージはないので `npm install` は要りません。

```bash
npm start
```

http://localhost:5173 を開きます。番号は環境変数 `PORT` で変えられます。ES モジュールを使っているため、`index.html` を直接開いても動きません。

```bash
npm test
```

計算部分のテスト（再現性、土砂の総量の保存、海食の範囲、復元など）を実行します。

表示には WebGL2 に対応したブラウザが必要です。フォントだけは Google Fonts から読み込み、オフラインでは端末のフォントになります。

## 公開

GitHub Pages が `main` ブランチのルートをそのまま配信します。ビルドはなく、`main` に push すると公開ページも更新されます。`.nojekyll` は、ファイルを加工せずに配信させるための目印です。

## 構成

```
index.html           画面の骨組み
css/style.css        見た目
src/
  main.js            各部品をつなぐ入口
  config.js          文言、条件の初期値と範囲、プリセット、配色
  settings.js        条件の保存 (localStorage)
  engine.js          計算の呼び出し (Web Worker)
  timeline.js        ステップの履歴と再生
  sim/               地形の計算。DOM に依存せず Node でも動く
    simulation.js      工程を順に進める本体
    generate.js        島の生成
    flow.js            工程 1 降雨と流路
    rivers.js          工程 2・3 河川侵食と堆積
    waves.js           工程 4 海食と平坦化
    slopes.js          工程 5 斜面の崩れと隆起
    grid.js            格子の状態
    frame.js           計算結果の圧縮と展開
    random.js          乱数とノイズ
    constants.js       生成ステップ数、領域の広さなど
    worker.js          Worker の入口
  view/              描画
    renderer.js        WebGL2 の描画
    shaders.js         シェーダー
    camera.js          カメラ
    surface.js         描画用データと影
    classify.js        地形の分類と名札の位置
    profile.js         断面図
  ui/                画面の操作
    stage.js           3D 表示とマウス・タッチ操作
    playback.js        再生とキーボード操作
    panel.js           設定パネル
    dom.js             要素の取得
scripts/serve.js     開発用サーバー
tests/               テスト
```

## 調整したいとき

- 初期値、スライダーの範囲、プリセット、配色: `src/config.js`
- 工程の追加や順番の変更: `src/sim/simulation.js` の `PHASES`。あわせて `src/sim/constants.js` の `PHASE_COUNT` と `src/config.js` の `PHASE_NAMES` も直します
- 高さの強調: `src/view/shaders.js` の `HEIGHT_SCALE`

侵食の速さや堆積面の傾きは、見た目が自然になるよう決めた値です。1 ステップが実際の何年にあたるかは決めていません。

## ライセンス

[MIT License](LICENSE)
