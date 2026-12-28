import process from 'node:process';

// 画面を実際に開いて確かめるシナリオは時間がかかるので、`npm run test:screens` で分けて実行する。
const which = process.env.SCREENS ? '@画面' : 'not @画面';

export default {
  paths: ['features/**/*.feature'],
  import: ['features/steps/**/*.ts'],
  format: ['summary'],
  strict: true,
  // 仕様だけが決まり、まだ実装していないシナリオは実行しない。
  tags: `not @未実装 and ${which}`,
};
