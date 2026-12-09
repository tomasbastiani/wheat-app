import { provideZoneChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  RouteReuseStrategy,
  provideRouter,
  withPreloading,
  PreloadAllModules,
} from '@angular/router';
import {
  IonicRouteStrategy,
  provideIonicAngular,
} from '@ionic/angular/standalone';
import { provideHttpClient } from '@angular/common/http';

import { routes } from './app/app.routes';
import { AppComponent } from './app/app.component';
import { GOOGLE_MAPS_BROWSER_KEY } from './environments/maps-key';

/**
 * Carga Maps JavaScript API (con la librería places) antes de arrancar la app,
 * igual que el <script> que antes estaba en index.html. La clave vive en
 * environments/maps-key.ts, que no se sube a git. Si falla (sin conexión), la
 * app arranca igual y las pantallas que usan el mapa lo detectan.
 */
function loadGoogleMaps(): Promise<void> {
  if (!GOOGLE_MAPS_BROWSER_KEY) {
    console.warn(
      'Falta la clave de Google Maps en src/environments/maps-key.ts'
    );
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
        GOOGLE_MAPS_BROWSER_KEY
      )}` + '&libraries=places&language=es';
    script.onload = () => resolve();
    script.onerror = () => {
      console.error('No se pudo cargar Google Maps');
      resolve();
    };
    document.head.appendChild(script);
  });
}

loadGoogleMaps().then(() =>
  bootstrapApplication(AppComponent, {
    providers: [
      provideZoneChangeDetection(),
      { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
      provideIonicAngular(),
      provideRouter(routes, withPreloading(PreloadAllModules)),
      provideHttpClient(),
    ],
  })
);
