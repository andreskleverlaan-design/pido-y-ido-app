# Pido y Ido: app de iPhone y Android

Esta carpeta convierte la app web (pidoyido.co, rama `gh-pages`) en una app de la App Store y de Google Play, con [Capacitor](https://capacitorjs.com).

- La app trae los archivos de la web adentro (no carga pidoyido.co), así funciona rápido y Apple la acepta mejor.
- Extras de celular: avisos push de verdad (Firebase) para negocios y clientes, cámara, GPS, y «Eliminar mi cuenta».
- La parte web de la app está en `native.js` (rama `gh-pages`); en el navegador no hace nada.
- Base de datos: `supabase/030-app-movil.sql`. Avisos: Edge Function `avisos-push` (necesita el secreto `FCM_SERVICE_ACCOUNT`).

## Construir

Se construye solo en GitHub: **Actions > App móvil > Run workflow**. Ver `.github/workflows/app-movil.yml` para los secretos.

- Android: siempre sale un APK de prueba (para instalar en un celular) y, con la llave de Google Play, el AAB para subir.
- iPhone: con los secretos de Apple y Firebase, se construye y se sube solo a TestFlight.

En un Mac (opcional): `npm ci && WEB_SRC=/ruta/a/gh-pages npm run sync && npx cap open ios`.

## Cambiar algo de la app

La app usa la web de la rama `gh-pages` en el momento de construir. Después de cambiar la web, vuelve a correr el workflow y sube la versión nueva a las tiendas.
Datos: app id `co.pidoyido.app`, nombre «Pido y Ido», solo iPhone (no iPad), solo vertical.
