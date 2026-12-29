import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const domainPatterns = [
  {
    regex: '^[^.]',
    message: 'ドメイン層から外部パッケージは使えません。',
  },
  {
    regex: '/(ui|application|infrastructure|worker)(/|$)',
    message: 'ドメイン層から外側の層は使えません。',
  },
];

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
          patterns: domainPatterns,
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
  {
    files: ['src/domain/{life-catalog,romance}/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...domainPatterns,
            {
              regex: '/life-review(/|$)',
              message: '選択の印は人生カタログから参照してください。',
            },
          ],
        },
      ],
    },
  },
);
