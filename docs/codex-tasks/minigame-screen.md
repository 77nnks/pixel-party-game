# 依頼: ミニゲームの画面

- 担当: Codex（遊び）
- ブランチ: `codex/minigame-screen`（`feature/solo-life` から作る）
- 変えてよい場所: `src/ui/minigame/` と `minigame.html` だけ。ほかを変えたいときは、変えずに報告する。

## 作るもの

[009 ミニゲーム](../../specs/009-minigames/spec.md)のルール（`src/domain/minigame/`、実装済み）を使う、勝負の画面。

```ts
export interface MinigameOptions {
  readonly topic: Topic;
  /** 1回目か、同点の後の再戦か。 */
  readonly replay: boolean;
  readonly random: Random;
  /** 終わったら、記録を1回だけ返す。大きいほど上位。 */
  readonly onFinish: (score: number) => void;
}
/** 取り除く関数を返す。取り除いた後は onFinish を呼ばない。 */
export function mountMinigame(
  root: HTMLElement,
  options: MinigameOptions,
): () => void;
```

- 8つの題材すべてで、「止める」と「覚える」の2種類の遊び方が、題材に合う見た目と言葉で遊べる。
- 始めに遊び方が見え、押すと始まる。時間の数え方と制限時間は仕様009に従う。仕様に数がなければ仮に決め、報告に書く。
- 絵は、CSSかcanvasで描く小さなドット絵。画像ファイルと外部のライブラリは増やさない。
- 押す所は44ピクセル以上。キーボードでも遊べる。横1024×縦768で、スクロールせずに収まる。`prefers-reduced-motion` のときは飾りの動きを止める。
- 色と文字は `src/ui/game/game.css` の雰囲気にそろえ、クラス名は `minigame-` で始める。
- 点の計算と時間の判定は画面から分け、テストを先に書く。
- `minigame.html` は、題材を選んで1人で試せる見本。

## 受け取る条件

`npm run check` が通ること。仕様にない決まりを足したら、報告に書く。
