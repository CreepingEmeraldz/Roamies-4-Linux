// Only one rule: a name that is used but was never defined (a variable lost in a merge, a renamed helper). It is the
// class of bug that makes a whole page go blank, and nothing else catches it until the app runs.
import globals from 'globals';
// The web pages are plain scripts that share one global scope; Roamie/R are what core.js hands the rest.
const shared = { Roamie: 'readonly', R: 'readonly', Roamies: 'readonly' };
export default [
  { files: ['**/web/**/*.js'], languageOptions: { sourceType: 'script', ecmaVersion: 2023, globals: { ...globals.browser, ...shared } }, rules: { 'no-undef': 'error' } },
  { files: ['**/sidecar/**/*.mjs'], languageOptions: { sourceType: 'module', ecmaVersion: 2023, globals: { ...globals.node, __ROAMIES_BUILD__: 'readonly' } }, rules: { 'no-undef': 'error' } },
];
