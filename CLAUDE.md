# scale

ギターのスケールを指板に表示する Web アプリ。キーとスケールを選ぶと、使える音とディグリーが指板に出る。チューニングは1弦ずつ変えられ、カポにも対応する。

SvelteKit 3 / Svelte 5(runes)/ TypeScript / Tailwind CSS 4 / Bits UI / Biome。パッケージマネージャーは bun。

## コマンド

```sh
bun run dev                              # 開発サーバー
bun run check                            # 型チェック(svelte-check)
bun run lint                             # Biome の lint と整形の検査
bun run format                           # Biome で整形
bunx vitest --run --project server       # ユニットテスト(Node で実行)
bun run build                            # 本番ビルド
```

変更したら `bun run check`、`bun run lint`、ユニットテストの3つを通す。

## 構成

`src/lib` を責務で3層に分けている。依存の向きは `routes → components / state → music` の一方向。

| 場所                  | 役割                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------- |
| `src/lib/music/`      | 音名、スケール、チューニングの計算。純粋な TypeScript で、Svelte にも DOM にも依存しない     |
| `src/lib/state/`      | 画面の設定(`Settings` クラス)と localStorage への保存。runes を使うので拡張子は `.svelte.ts` |
| `src/lib/components/` | 表示部品。状態を持たず、props で受けてコールバックで返す                                     |
| `src/routes/`         | 上の3つを組み合わせるだけ                                                                    |

- `Settings` はモジュールの外で1つだけ作って共有しない。SSR でリクエスト間に共有されるため、ページで `new Settings()` する。
- `Picker`(Bits UI の Select)と `Segmented`(Bits UI の RadioGroup)は見た目を持たない Bits UI を包んだもの。値は親が持ち、コンポーネント内では書き換えない。

## ドメインの決まり

- 音はピッチクラス(C = 0 … B = 11)で扱う。
- チューニングは開放弦のピッチクラスの配列で、**低音弦(6弦)から高音弦(1弦)の順**。画面では逆順(上が1弦)に描く。
- スケールはメジャースケール基準のディグリー文字列で定義する(`'1 ♭3 4 5 ♭7'`)。音名はディグリーの数字に対応する幹音で綴るので、F メジャーの4度は A♯ ではなく B♭ になる。
- キーはルートのピッチクラスで持ち、C♯ と D♭ は同じボタンで選ぶ。どちらで綴るかは `keyName` がスケールから決める。構成音の臨時記号が少ないほうを選び(ダブルシャープとダブルフラットは2つと数える)、同数なら D♭ E♭ F♯ A♭ B♭ にする。D♯/E♭ のメジャーは E♭、C♯/D♭ のマイナーは C♯ になる。
- 臨時記号は `♯` と `♭` を使う。`#` や `b` は使わない。
- カポを付けても音名とディグリーは実音のまま。カポより手前のマーカーを消すだけで、移調はしない。
- スケールは `src/lib/music/scales.ts` の `SCALES`、チューニングのプリセットは `src/lib/music/tunings.ts` の `TUNINGS` に1行足せば選択肢に出る。

## 書き方の注意

- `#lib/...` のインポートは拡張子まで書く(`'#lib/music/index.ts'`、`'#lib/state/settings.svelte.ts'`)。Node のサブパスインポートなので、省くと解決できない。`src/lib` の中どうしは相対パスで書く。
- テストのファイル名で実行環境が決まる。`*.spec.ts` は Node、`*.svelte.spec.ts` はブラウザで動く。ロジックのテストは `*.spec.ts` にする。
- Biome の Svelte 対応は実験的で、次の制限がある。
  - `.svelte` のテンプレート部分は整形されない。インデントは手で揃える。
  - `{#each { length: n }, i (i)}` はパースエラーになる。配列を作ってから回す。
- 色とフォントは `src/routes/layout.css` の `@theme` で定義している。`paper` / `ink` / `muted` / `line` はダークモードで自動的に入れ替わるので、`dark:` は書かない。
- コメントは日本語で、コードから読み取れない理由だけを書く。

## 画面の確認

見た目や操作に関わる変更は、ブラウザで実際に動かして確かめる。Claude Code のサンドボックスがポートを開けない場合は開発サーバーを起動できないので、ユーザーに `bun run dev` を頼み、Playwright で `http://localhost:5173/` を開いて確認する。

## コミット

Conventional Commits に従う。

```
<type>(<scope>): <説明>
```

- 1行だけ書く。本文とフッターは書かない(`Co-Authored-By` も付けない)。
- 説明は日本語で、何をしたかを書く。末尾に句点を付けない。
- 1つのコミットには1つの目的の変更だけを入れる。`type` を1つに決められなければ分ける。
- `type` は `feat` `fix` `docs` `style` `refactor` `perf` `test` `build` `ci` `chore` `revert` から選ぶ。`scope` は任意。
