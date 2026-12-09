import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Acceso a Google Places a través del backend de Wheat (carpeta api/).
 * La clave de Google y las listas de campos pedidos viven en el backend.
 */
@Injectable({
  providedIn: 'root'
})
export class GooglePlacesService {
  private http = inject(HttpClient);

  private baseUrl = environment.apiUrl;

  /** Lugares en un radio de 100 m (Nearby Search) */
  getNearbyRestaurants(lat: number, lng: number): Observable<any> {
    return this.http.post(`${this.baseUrl}/places/nearby`, { lat, lng });
  }

  /** Ficha completa de un lugar (Place Details) */
  getPlaceDetails(placeId: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/places/${encodeURIComponent(placeId)}`);
  }

  /** URL de una foto, usable como src de <img> (el backend redirige a Google) */
  photoMediaUrl(photoName: string, maxWidthPx = 240): string {
    return `${this.baseUrl}/photo?name=${encodeURIComponent(photoName)}&w=${maxWidthPx}`;
  }

  /** Geocodifica una dirección escrita */
  searchByText(query: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/search-places`, { params: { query } });
  }
}
