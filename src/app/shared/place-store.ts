import { Injectable } from '@angular/core';
import { Place } from './place';

/**
 * Guarda en memoria los lugares de la última búsqueda, para que la ficha de
 * detalle se muestre al instante mientras se piden los datos completos.
 */
@Injectable({ providedIn: 'root' })
export class PlaceStore {
  private places = new Map<string, Place>();

  setAll(places: Place[]) {
    this.places = new Map(places.map((place) => [place.id, place]));
  }

  get(id: string): Place | undefined {
    return this.places.get(id);
  }
}
