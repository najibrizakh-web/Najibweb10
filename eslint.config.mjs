import securityRules from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'dist-server/**/*', 'node_modules/**/*', 'backups/**/*'],
  },
  {
    files: ['**/*.rules'],
    ...securityRules.configs['flat/recommended'],
  },
];
