import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSkeletonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  bagHandle, bicycle, calendar, chevronForward, cloudOfflineOutline, happy, paw, star, sunny, time,
} from 'ionicons/icons';
import { GooglePlacesService } from '../services/google-places.service';
import { FOOD_CATEGORIES, FoodCategory, findCategory, matchesCategory } from '../shared/categories';
import {
  LatLng, Place, SERVICE_FILTERS, ServiceFilter, formatCount, formatDistance, toPlace,
} from '../shared/place';
import { PlaceStore } from '../shared/place-store';

type ViewState = 'loading' | 'ready' | 'error';

// Tipos de Google Places que cuentan como "lugar para comer"
const FOOD_TYPES = [
  'restaurant', 'food', 'bar', 'cafe', 'bakery', 'meal_delivery',
  'meal_takeaway', 'night_club', 'supermarket', 'grocery_or_supermarket',
  'liquor_store', 'convenience_store', 'deli', 'fast_food_restaurant',
  'pizza_restaurant', 'hamburger_restaurant', 'coffee_shop',
  'italian_restaurant', 'cafeteria',
];
const FOOD_NAME_PATTERN = /restaurant|food|bar|cafe|bakery|pizza|coffee|grill|bistro|eatery/i;

// Se busca en el centro y en 4 puntos alrededor (~550 m) para cubrir más zona
const SEARCH_OFFSETS = [
  [0, 0], [0.005, 0], [-0.005, 0], [0, 0.005], [0, -0.005],
];

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-search-wheat',
  standalone: true,
  templateUrl: './search-wheat.component.html',
  styleUrls: ['./search-wheat.component.scss'],
  imports: [
    IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent,
    IonButton, IonIcon, IonSkeletonText,
  ],
})
export class SearchWheatComponent implements OnInit, AfterViewInit, OnDestroy {
  private googlePlacesService = inject(GooglePlacesService);
  private placeStore = inject(PlaceStore);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private zone = inject(NgZone);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  @ViewChild('map', { static: true }) mapElement!: ElementRef<HTMLDivElement>;

  state: ViewState = 'loading';
  errorTitle = '';
  errorDetail = '';
  places: Place[] = [];
  categories = FOOD_CATEGORIES;
  serviceFilters = SERVICE_FILTERS;
  activeCategory?: FoodCategory;
  activeServices = new Set<string>();
  selectedId?: string;
  locationLabel = 'Tu ubicación';
  skeletons = [1, 2, 3, 4];

  formatCount = formatCount;
  formatDistance = formatDistance;

  private center?: LatLng;
  private map?: google.maps.Map;
  private markers = new Map<string, google.maps.Marker>();
  private userMarker?: google.maps.Marker;
  private viewReady = false;

  constructor() {
    addIcons({ bagHandle, bicycle, calendar, chevronForward, cloudOfflineOutline, happy, paw, star, sunny, time });
  }

  get visiblePlaces(): Place[] {
    const services = this.serviceFilters.filter((f) => this.activeServices.has(f.id));
    return this.places.filter(
      (place) =>
        (!this.activeCategory || matchesCategory(place.raw, this.activeCategory)) &&
        services.every((filter) => filter.matches(place.raw)),
    );
  }

  get hasFilters(): boolean {
    return !!this.activeCategory || this.activeServices.size > 0;
  }

  ngOnInit(): void {
    this.activeCategory = findCategory(this.route.snapshot.queryParamMap.get('categoria'));
    this.load();
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.renderMap();
  }

  // Ciclo de vida de Ionic: la página ya terminó la transición y tiene tamaño
  ionViewDidEnter(): void {
    // Si se llegó con una categoría, centrar su chip (la fila tiene scroll horizontal)
    const chip = this.host.nativeElement.querySelector<HTMLElement>('.chip.category.active');
    const row = chip?.parentElement;
    if (chip && row) {
      row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
    }
  }

  ngOnDestroy(): void {
    this.markers.forEach((marker) => google.maps.event.clearInstanceListeners(marker));
  }

  async load(): Promise<void> {
    this.state = 'loading';
    this.selectedId = undefined;

    try {
      this.center = await this.resolveCenter();
      this.renderMap();
      this.places = await this.fetchPlaces(this.center);
      this.placeStore.setAll(this.places);
      this.state = 'ready';
      this.renderMarkers(true);
    } catch (error: any) {
      console.error('Error buscando lugares:', error);
      this.errorTitle = error?.title || 'No pudimos cargar los lugares';
      this.errorDetail = error?.detail || this.describeHttpError(error);
      this.state = 'error';
    }
  }

  // --- Filtros ---------------------------------------------------------------

  setCategory(category?: FoodCategory) {
    this.activeCategory = category;
    this.selectedId = undefined;
    this.renderMarkers(true);
  }

  toggleService(filter: ServiceFilter) {
    if (this.activeServices.has(filter.id)) {
      this.activeServices.delete(filter.id);
    } else {
      this.activeServices.add(filter.id);
    }
    this.selectedId = undefined;
    this.renderMarkers(true);
  }

  clearFilters() {
    this.activeCategory = undefined;
    this.activeServices.clear();
    this.renderMarkers(true);
  }

  // --- Navegación ------------------------------------------------------------

  openPlace(place: Place) {
    this.router.navigate(['/lugar', place.id]);
  }

  changeLocation() {
    this.router.navigate(['/ubication'], {
      queryParams: this.activeCategory ? { categoria: this.activeCategory.id } : {},
    });
  }

  /** Al tocar un pin: resaltar su tarjeta y llevarla a la vista */
  private select(place: Place) {
    this.selectedId = place.id;
    this.updateMarkerIcons();
    this.map?.panTo(place.position);
    setTimeout(() =>
      document.getElementById(`place-${place.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    );
  }

  // --- Datos -----------------------------------------------------------------

  private async resolveCenter(): Promise<LatLng> {
    let saved: any = null;
    try {
      saved = JSON.parse(localStorage.getItem('userLocation') || 'null');
    } catch {
      saved = null;
    }

    if (!saved) {
      throw { title: 'Falta tu ubicación', detail: 'Elegí una dirección o usá tu ubicación actual.' };
    }

    if (saved.address) {
      this.locationLabel = saved.address.split(',')[0];
    }

    // El autocompletado y el GPS ya guardan coordenadas
    if (typeof saved.lat === 'number' && typeof saved.lng === 'number') {
      return { lat: saved.lat, lng: saved.lng };
    }

    // Solo hay dirección: geocodificar a través del proxy
    const response = await firstValueFrom(this.googlePlacesService.searchByText(saved.address));
    if (response?.status !== 'OK' || !response.results?.length) {
      throw {
        title: response?.status === 'ZERO_RESULTS' ? 'No encontramos esa dirección' : 'No pudimos ubicar la dirección',
        detail: response?.error_message || 'Probá con otra dirección.',
      };
    }
    return response.results[0].geometry.location;
  }

  private async fetchPlaces(center: LatLng): Promise<Place[]> {
    const results = await Promise.allSettled(
      SEARCH_OFFSETS.map(([dLat, dLng]) =>
        firstValueFrom(this.googlePlacesService.getNearbyRestaurants(center.lat + dLat, center.lng + dLng)),
      ),
    );

    const failures = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failures.length === results.length) {
      throw failures[0].reason;
    }

    const byId = new Map<string, any>();
    results.forEach((result) => {
      if (result.status !== 'fulfilled') return;
      ((result.value as any)?.places || []).forEach((place: any) => {
        if (this.isFoodPlace(place)) byId.set(place.id || place.name, place);
      });
    });

    const photoUrl = (name: string) => this.googlePlacesService.photoMediaUrl(name);
    return Array.from(byId.values())
      .filter((raw) => raw.location)
      .map((raw) => toPlace(raw, center, photoUrl))
      .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
  }

  private isFoodPlace(place: any): boolean {
    if (!place.types) return false;
    return (
      place.types.some((type: string) => FOOD_TYPES.includes(type)) ||
      FOOD_NAME_PATTERN.test(place.displayName?.text || '') ||
      FOOD_NAME_PATTERN.test(place.primaryType || '')
    );
  }

  private describeHttpError(error: any): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) return 'Revisá tu conexión a internet e intentá de nuevo.';
      // El detalle en inglés de Google queda en la consola (console.error en load)
      return 'El servicio de mapas no respondió. Intentá de nuevo en unos minutos.';
    }
    return 'Intentá de nuevo en unos segundos.';
  }

  // --- Mapa ------------------------------------------------------------------

  private renderMap() {
    if (!this.viewReady || !this.center || typeof google === 'undefined' || !google.maps) return;

    if (!this.map) {
      this.map = new google.maps.Map(this.mapElement.nativeElement, {
        center: this.center,
        zoom: 15,
        styles: this.mapStyle(),
        disableDefaultUI: true,
        zoomControl: false,
        clickableIcons: false,
        gestureHandling: 'greedy',
      });
    } else {
      this.map.setCenter(this.center);
    }

    this.userMarker?.setMap(null);
    this.userMarker = new google.maps.Marker({
      position: this.center,
      map: this.map,
      zIndex: 1,
      clickable: false,
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 8,
        fillColor: '#2f6fde',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 3,
      },
    });
  }

  private renderMarkers(fitToResults: boolean) {
    if (!this.map) return;

    this.markers.forEach((marker) => marker.setMap(null));
    this.markers.clear();

    const bounds = new google.maps.LatLngBounds();
    if (this.center) bounds.extend(this.center);

    this.visiblePlaces.forEach((place) => {
      const marker = new google.maps.Marker({
        position: place.position,
        map: this.map,
        title: place.name,
        icon: this.pinIcon(false),
        zIndex: 2,
      });
      marker.addListener('click', () => this.zone.run(() => this.select(place)));
      this.markers.set(place.id, marker);
      bounds.extend(place.position);
    });

    if (fitToResults && this.markers.size > 0) {
      this.map.fitBounds(bounds, { top: 24, right: 24, bottom: 40, left: 24 });
    }
    this.updateMarkerIcons();
  }

  private updateMarkerIcons() {
    this.markers.forEach((marker, id) => {
      const selected = id === this.selectedId;
      marker.setIcon(this.pinIcon(selected));
      marker.setZIndex(selected ? 10 : 2);
    });
  }

  private pinIcon(selected: boolean): google.maps.Icon {
    const fill = selected ? '#1f1a17' : '#c2560c';
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 46">` +
      `<path d="M18 44S32 30.8 32 19A14 14 0 0 0 4 19c0 11.8 14 25 14 25z" fill="${fill}" stroke="#fff" stroke-width="2.5"/>` +
      `<circle cx="18" cy="19" r="5.5" fill="#fff"/></svg>`;
    const width = selected ? 40 : 30;
    const height = Math.round((width * 46) / 36);
    return {
      url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
      scaledSize: new google.maps.Size(width, height),
      anchor: new google.maps.Point(width / 2, height - 1),
    };
  }

  private mapStyle(): google.maps.MapTypeStyle[] {
    const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const c = dark
      ? { land: '#1f1b18', text: '#a89c90', halo: '#15110e', road: '#2e2823', arterial: '#2a241f', highway: '#4a3524', water: '#0f1a20', park: '#1d2419' }
      : { land: '#f5f0e8', text: '#6f655c', halo: '#fbf7f1', road: '#ffffff', arterial: '#fdfaf5', highway: '#f3dcc0', water: '#cfe0e8', park: '#e6edd9' };

    return [
      { elementType: 'geometry', stylers: [{ color: c.land }] },
      { elementType: 'labels.text.fill', stylers: [{ color: c.text }] },
      { elementType: 'labels.text.stroke', stylers: [{ color: c.halo }] },
      { featureType: 'poi', stylers: [{ visibility: 'off' }] },
      { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: c.park }] },
      { featureType: 'transit', stylers: [{ visibility: 'off' }] },
      { featureType: 'road', elementType: 'geometry', stylers: [{ color: c.road }] },
      { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: c.arterial }] },
      { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: c.highway }] },
      { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
      { featureType: 'water', elementType: 'geometry', stylers: [{ color: c.water }] },
    ];
  }
}
