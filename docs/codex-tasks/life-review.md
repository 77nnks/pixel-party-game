# 依頼: 人生の評価のルール

- 担当: Codex（評価）
- ブランチ: `codex/life-review`（`feature/solo-life` から作る）
- 変えてよい場所: `src/domain/life-review/`、`features/life-review.feature`、`features/steps/life-review.steps.ts` だけ。ほかを変えたいときは、変えずに報告する。

## 作るもの

[008 人生の評価と前回の記録](../../specs/008-life-review/spec.md)の、画面と保存を除いたルール。DOM、時刻、`Math.random` には触れない。

```ts
export interface LifeReview {
  readonly sibling: SiblingId;
  /** 大事な選択。古い順に3つ。 */
  readonly highlights: readonly LifeRecord[];
  readonly type: {
    readonly id: string;
    readonly name: string;
    readonly description: string;
  };
  /** 二つ名。同じ対戦では重ならない。 */
  readonly nickname: string;
}
export function reviewLives(
  records: readonly LifeRecord[],
  siblings: readonly SiblingId[],
): readonly LifeReview[];
```

- `LifeRecord` は `src/domain/match/match-state.ts` にある。応援と賭け（`gambled`）は、評価に使わない（017）。
- 軸の判定は、場面と選択肢の印から決まる一覧を `src/domain/life-review/` に置く。`src/domain/life-catalog/` の全場面、全選択肢を必ず網羅し、足りなければ失敗するテストを書く。1つの選択が複数の軸に関わってもよく、どれにも関わらない軸があってもよい。
- 1つの軸に関わる選択が1つもないときは、仕様にない。既定の側を仮に決め、報告に書く。
- 8つのタイプの名前と説明は、やさしい日本語で独自に作る。MBTIなど既存の診断の名前や記号は使わない。どの生き方も否定しない。
- 二つ名は、実際に起きた出来事と選択から作る。おもしろく、短く（14文字まで）。
- おまかせ（AC-008-10）はまだ記録にないので、軸を数える関数が「自分で選んだか」を受け取れる形だけ用意し、テストする。
- AC-008-2〜5、8〜10のシナリオを動かし、画面と保存が必要な1、6、7だけに `@未実装` を残す。シナリオの具体例が場面のデータと合わないときは、意味を変えずにデータに合わせて直し、報告に書く。

## 受け取る条件

`npm run check` が通ること。仕様にない決まりを足したら、報告に書く。
