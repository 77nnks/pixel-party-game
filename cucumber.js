export default {
  paths: ['features/**/*.feature'],
  import: ['features/steps/**/*.ts'],
  format: ['summary'],
  strict: true,
  // 仕様だけが決まり、まだ実装していないシナリオは実行しない。
  tags: 'not @未実装',
};
