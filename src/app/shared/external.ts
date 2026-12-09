import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';

/**
 * Abre un link externo (sitio del lugar, indicaciones de Google Maps).
 * Solo acepta http(s): las URLs vienen de datos de terceros y un esquema como
 * javascript: o file: no debe abrirse nunca dentro de la app.
 */
export async function openExternal(url: string | undefined): Promise<void> {
  let parsed: URL;
  try {
    parsed = new URL(url || '');
  } catch {
    return;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return;

  if (Capacitor.isNativePlatform()) {
    await Browser.open({ url: parsed.href });
  } else {
    window.open(parsed.href, '_blank', 'noopener,noreferrer');
  }
}
