import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', '.wrangler'] },
  js.configs.recommended,
  tseslint.configs.strict,
  {
    // ドメイン層は、画面・外部ライブラリ・実行環境に依存させない。
    files: ['src/domain/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^[^.]',
              message: 'ドメイン層から外部パッケージは使えません。',
            },
            {
              regex: '/(ui|application|infrastructure|worker)(/|$)',
              message: 'ドメイン層から外側の層は使えません。',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'localStorage',
        'fetch',
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message: '乱数は外側から渡してください。',
        },
        {
          object: 'Date',
          property: 'now',
          message: '時刻は外側から渡してください。',
        },
      ],
    },
  },
);
