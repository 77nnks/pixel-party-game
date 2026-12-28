# 並行して作る進め方

- 状態: 2026-12-29、持ち主がClaudeとCodexの分担を承認

機能で分け、作った側とは別の担当が確認する。

## 担当と変えてよい場所

| 担当        | 作るもの                                             | 変えてよい場所                                                                                                     |
| ----------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Claude      | 対戦の中心、人生カタログ、コンピューター、ゲーム画面 | 下の2つ以外のすべて                                                                                                |
| Codex: 分身 | 分身の部品と、キャラメイク画面（015）                | `src/domain/avatar/`、`src/ui/avatar/`、`avatar.html`、`features/avatar.feature`、`features/steps/avatar.steps.ts` |
| Codex: 遊び | ミニゲームのルール（009）                            | `src/domain/minigame/`、`features/minigames.feature`、`features/steps/minigame.steps.ts`                           |
| Codex: 画面 | ミニゲームの画面（009）                              | `src/ui/minigame/`、`minigame.html`                                                                                |
| Codex: 評価 | 人生の評価のルール（008）                            | `src/domain/life-review/`、`features/life-review.feature`、`features/steps/life-review.steps.ts`                   |
| Codex: 確認 | 仕様とコードの食い違いの報告                         | なし。報告だけを返す                                                                                               |

`src/domain/shared/types.ts`、`package.json`、設定ファイル、仕様と文書を変えたいときは、変えずに報告し、Claudeがまとめて変える。

## ブランチ

- まとめるブランチは `feature/solo-life`。ここから作業用のブランチを作り、ここへ戻す。`main` には出さない。`main` に入ると自動で公開されるため。
- Codexのブランチは `codex/avatar` と `codex/minigame`。作業の場所は `git worktree` で分ける。

## シナリオの印

一部だけを実装したら、機能の `@未実装` を外し、まだ動かないシナリオのタグの行に `@未実装` を付ける。

## 受け取る条件

- `npm run check` が通る。
- 仕様にない決まりを足していない。迷ったことは報告に書いてある。
- 担当のフォルダの外を変えていない。
- 別の担当が、仕様と差分を読み合わせた。

## 依頼文

- [分身](codex-tasks/avatar.md)
- [ミニゲーム](codex-tasks/minigame.md)
- [ミニゲームの画面](codex-tasks/minigame-screen.md)
- [人生の評価のルール](codex-tasks/life-review.md)
- [中心のルールの確認](codex-tasks/review-core.md)
