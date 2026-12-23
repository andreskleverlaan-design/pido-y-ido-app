// Revisión del código antes de publicar: solo errores que rompen la app, no estilo.
// Caso real: dos funciones «diaTxt» en app.js (16 dic 2026) dejaron sin pantalla a los domiciliarios una semana.
import { createRequire } from 'node:module';
const globals = createRequire(process.env.HERRAMIENTAS ? process.env.HERRAMIENTAS + '/' : import.meta.url)('globals');
const reglas = {
  'no-redeclare': ['error', { builtinGlobals: false }], 'no-undef': 'error', 'no-func-assign': 'error', 'no-const-assign': 'error',
  'no-dupe-keys': 'error', 'no-dupe-args': 'error', 'no-duplicate-case': 'error', 'no-import-assign': 'error', 'no-this-before-super': 'error',
  'no-obj-calls': 'error', 'no-invalid-regexp': 'error', 'no-unsafe-negation': 'error', 'use-isnan': 'error', 'valid-typeof': 'error'
};
// qrcode (qrcode.js) y L (vendor/leaflet) se cargan solo cuando hacen falta.
const g = { ...globals.browser, ...globals.serviceworker, qrcode: 'readonly', L: 'readonly' };
export default [
  { files: ['*.js'], languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: g }, rules: reglas },
  { files: ['beheer/*.js'], languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: g }, rules: reglas },
  { ignores: ['vendor/**', 'qrcode.js', 'municipios.js'] }
];
