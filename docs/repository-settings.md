# 依存関係の更新と main の保護

## 依存関係の更新

[Dependabot の設定](../.github/dependabot.yml) が既定ブランチに入ると、毎週月曜日の日本時間9時に npm と GitHub Actions の更新を確認する。通常のマイナー・パッチ更新はそれぞれまとめ、メジャー更新は個別に確認する。自動マージは設定しない。

[CI/CD](../.github/workflows/ci.yml) の外部アクションは完全なコミット SHA で固定する。更新時は公式リポジトリのリリースタグと SHA が対応することを確認し、行末のバージョンも合わせる。PR では公開処理がスキップされるため、成果物の保存・取得を更新した場合はマージ後に main の実行結果も確認する。

## main に適用する保護ルール

GitHub 側で設定する。ワークフローをマージしただけでは必須にならない。非公開リポジトリの保護に対応するプランと管理権限が必要。

1. Settings → Rules → Rulesets からブランチ向けルールセットを作成し、対象を `main` に限定する。既存のルールがあれば先に確認する。
2. 削除と強制プッシュを禁止し、変更にはプルリクエストを必須にする。
3. 必須ステータスチェックに GitHub Actions の `verify` を指定する。マージ前にブランチを最新にする設定を有効にする。`deploy` は PR では実行しないため指定しない。
4. Active にして保存し、次のコマンドで対象ブランチの有効なルールを確認する。

```sh
gh api repos/77nnks/pixel-party-game/rules/branches/main
```

`required_status_checks` に `verify` が含まれ、`pull_request`、`deletion`、`non_fast_forward` が有効なことを確認する。ジョブ名を変更する場合は必須チェック名も合わせる。
