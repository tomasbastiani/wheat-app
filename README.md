# Wheat

App móvil para encontrar lugares para comer cerca: elegís una categoría y tu ubicación, y Wheat te muestra en un mapa y en una lista los lugares cercanos, con fotos, puntaje, horarios y servicios.

Hecha con **Ionic 8 + Angular 19 + Capacitor 7**. Los datos de lugares vienen de Google Places a través de un backend propio: [wheat-api](https://github.com/tomasbastiani/wheat-api).

## Requisitos

- Node.js 18 o superior
- El backend [wheat-api](https://github.com/tomasbastiani/wheat-api) corriendo
- Una clave de Google Maps JavaScript API (para el mapa y el autocompletado de direcciones)
- Android Studio (para Android) o Xcode (para iOS)

## Puesta en marcha

```bash
npm install
cp src/environments/maps-key.example.ts src/environments/maps-key.ts   # y poné tu clave
npm start                                                             # http://localhost:4200
```

La URL del backend se configura en `src/environments/environment.ts` (desarrollo) y `environment.prod.ts` (producción). Para probar desde un celular en la misma red Wi-Fi, usá la IP local de la PC donde corre el backend.

### La clave de Google Maps

La clave de Maps JavaScript API viaja dentro de la app, así que no es secreta: lo que la protege son sus **restricciones en Google Cloud**. Antes de usarla:

- Restringila por aplicación: Android (`com.wheat.app` + huella SHA-1 del certificado), iOS (bundle `com.wheat.app`) y, para desarrollo web, por referer (`http://localhost:4200/*`).
- Limitala a Maps JavaScript API y Places API.

`src/environments/maps-key.ts` está en `.gitignore`: no la subas al repo. La clave de Places que usa el backend es otra y nunca llega a la app.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo |
| `npm run build` | Build de producción en `www/` |
| `npm run lint` | Lint |
| `npm test` | Tests (Karma + Jasmine) |
| `npx cap sync` | Copia el build a los proyectos `android/` e `ios/` |
| `npx cap open android` | Abre el proyecto en Android Studio |

## Publicar en Android

1. Cambiá `apiUrl` en `src/environments/environment.prod.ts` por la URL **HTTPS** del backend. La versión release no permite HTTP sin cifrar.
2. Creá un keystore y copiá `android/keystore.properties.example` como `android/keystore.properties` con sus datos. Ese archivo y el keystore están en `.gitignore`.
3. `npm run build && npx cap sync`, y en Android Studio: *Build › Generate Signed App Bundle*.

Los íconos y el splash se generan desde `assets/*.png` con `npx capacitor-assets generate`.

## Seguridad

Si encontrás un problema de seguridad, avisanos en privado desde la pestaña **Security › Report a vulnerability** del repositorio, en lugar de abrir un issue público.

## Licencia

[MIT](LICENSE) © 2026 Tomás Bastiani
