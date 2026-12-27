import js from '@eslint/js'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

export default [
  { ignores: ['dist', 'coverage'] },
  js.configs.recommended,
  jsxA11y.flatConfigs.recommended,
  // Our Button decides the first focus inside dialogs, which is what dialogs should do.
  { rules: { 'jsx-a11y/no-autofocus': ['error', { ignoreNonDOM: true }] } },
  { rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_' }] } },
  { files: ['*.config.js'], languageOptions: { globals: globals.node } },
  {
    files: ['src/**/*.{js,jsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { react, 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // These two find components that are used but never imported, or imported but never used.
      'react/jsx-no-undef': 'error',
      'react/jsx-uses-vars': 'error',
    },
  },
  {
    files: ['src/**/*.test.{js,jsx}', 'src/test/**'],
    languageOptions: { globals: globals.vitest },
  },
]
