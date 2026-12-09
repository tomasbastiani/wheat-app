import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  IonBackButton,
  IonButton,
  IonContent,
  IonIcon,
  IonSkeletonText,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  accessibility, bagHandle, bicycle, calendar, call, car, card, chevronDown, cloudOfflineOutline,
  football, globeOutline, happy, locationOutline, musicalNotes, navigate, paw, people, restaurant,
  shareSocialOutline, star, sunny, timeOutline,
} from 'ionicons/icons';
import { GooglePlacesService } from '../services/google-places.service';
import { Place, directionsUrl, formatCount, formatDistance, savedCenter, toPlace } from '../shared/place';
import { openExternal } from '../shared/external';
import { PlaceStore } from '../shared/place-store';

interface Photo { url: string; author?: string }
interface Feature { icon: string; label: string }
interface Offer { emoji: string; label: string }
interface DayHours { day: string; hours: string; today: boolean }
interface Review { author: string; photo?: string; rating?: number; when?: string; text: string }

// Atributos de servicio de Places (New) → chips de la ficha
const FEATURES: { field: string; icon: string; label: string }[] = [
  { field: 'dineIn', icon: 'restaurant', label: 'Para comer ahí' },
  { field: 'takeout', icon: 'bag-handle', label: 'Para llevar' },
  { field: 'delivery', icon: 'bicycle', label: 'Delivery' },
  { field: 'curbsidePickup', icon: 'car', label: 'Retiro en la puerta' },
  { field: 'reservable', icon: 'calendar', label: 'Acepta reservas' },
  { field: 'outdoorSeating', icon: 'sunny', label: 'Mesas afuera' },
  { field: 'goodForChildren', icon: 'happy', label: 'Para chicos' },
  { field: 'menuForChildren', icon: 'happy', label: 'Menú infantil' },
  { field: 'goodForGroups', icon: 'people', label: 'Para grupos' },
  { field: 'goodForWatchingSports', icon: 'football', label: 'Para ver deportes' },
  { field: 'liveMusic', icon: 'musical-notes', label: 'Música en vivo' },
  { field: 'allowsDogs', icon: 'paw', label: 'Pet friendly' },
];

const OFFERS: { field: string; emoji: string; label: string }[] = [
  { field: 'servesBreakfast', emoji: '🥐', label: 'Desayuno' },
  { field: 'servesBrunch', emoji: '🥞', label: 'Brunch' },
  { field: 'servesLunch', emoji: '🍽️', label: 'Almuerzo' },
  { field: 'servesDinner', emoji: '🌙', label: 'Cena' },
  { field: 'servesVegetarianFood', emoji: '🥦', label: 'Vegetariano' },
  { field: 'servesCoffee', emoji: '☕', label: 'Café' },
  { field: 'servesDessert', emoji: '🍰', label: 'Postres' },
  { field: 'servesBeer', emoji: '🍺', label: 'Cerveza' },
  { field: 'servesWine', emoji: '🍷', label: 'Vino' },
  { field: 'servesCocktails', emoji: '🍸', label: 'Cócteles' },
];

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-place-detail',
  standalone: true,
  templateUrl: './place-detail.page.html',
  styleUrls: ['./place-detail.page.scss'],
  imports: [IonContent, IonBackButton, IonButton, IonIcon, IonSkeletonText],
})
export class PlaceDetailPage implements OnInit {
  private route = inject(ActivatedRoute);
  private googlePlacesService = inject(GooglePlacesService);
  private placeStore = inject(PlaceStore);

  place?: Place;
  loadingDetails = true;
  /** No se pudo traer la ficha completa (se muestra lo que vino de la lista) */
  partial = false;
  /** No hay ningún dato para mostrar */
  failed = false;

  photos: Photo[] = [];
  photoIndex = 0;
  summary?: string;
  priceRange?: string;
  week: DayHours[] = [];
  today?: DayHours;
  showWeek = false;
  features: Feature[] = [];
  offers: Offer[] = [];
  extras: string[] = [];
  reviews: Review[] = [];
  phone?: string;
  website?: string;
  mapsUrl?: string;
  canShare = typeof navigator !== 'undefined' && !!navigator.share;

  formatCount = formatCount;
  formatDistance = formatDistance;

  private placeId = '';

  constructor() {
    addIcons({
      accessibility, bagHandle, bicycle, calendar, call, car, card, chevronDown, cloudOfflineOutline,
      football, globeOutline, happy, locationOutline, musicalNotes, navigate, paw, people, restaurant,
      shareSocialOutline, star, sunny, timeOutline,
    });
  }

  ngOnInit(): void {
    this.placeId = this.route.snapshot.paramMap.get('id') || '';
    // Lo que ya vino en la lista se muestra al instante
    this.place = this.placeStore.get(this.placeId);
    if (this.place) {
      this.photos = this.place.photoUrl ? [{ url: this.place.photoUrl }] : [];
    }
    this.loadDetails();
  }

  async loadDetails(): Promise<void> {
    this.loadingDetails = true;
    this.failed = false;
    this.partial = false;

    try {
      const raw = await firstValueFrom(this.googlePlacesService.getPlaceDetails(this.placeId));
      const distance = this.place?.distance;
      this.place = toPlace(raw, savedCenter(), (name) => this.googlePlacesService.photoMediaUrl(name, 400));
      if (this.place.distance === undefined) this.place.distance = distance;
      this.buildSections(raw);
    } catch (error) {
      console.error('Error cargando la ficha del lugar:', error);
      if (this.place) {
        this.partial = true;
      } else {
        this.failed = true;
      }
    } finally {
      this.loadingDetails = false;
    }
  }

  openDirections() {
    if (this.place) openExternal(directionsUrl(this.place));
  }

  openWebsite() {
    openExternal(this.website);
  }

  async share() {
    if (!this.place || !navigator.share) return;
    try {
      await navigator.share({ title: this.place.name, text: this.place.fullAddress, url: this.mapsUrl });
    } catch {
      // El usuario canceló
    }
  }

  onPhotosScroll(event: Event) {
    const el = event.target as HTMLElement;
    this.photoIndex = Math.round(el.scrollLeft / el.clientWidth);
  }

  private buildSections(raw: any) {
    const photoUrl = (name: string) => this.googlePlacesService.photoMediaUrl(name, 800);
    this.photos = (raw.photos || []).slice(0, 8).map((photo: any) => ({
      url: photoUrl(photo.name),
      author: photo.authorAttributions?.[0]?.displayName,
    }));
    this.photoIndex = 0;

    this.summary = raw.editorialSummary?.text;
    this.priceRange = this.formatPriceRange(raw.priceRange);

    // weekdayDescriptions empieza en lunes: "lunes: 12:00–15:00, 20:00–0:00"
    const todayIndex = (new Date().getDay() + 6) % 7;
    this.week = (raw.regularOpeningHours?.weekdayDescriptions || []).map((line: string, i: number) => {
      const split = line.indexOf(': ');
      const day = split > 0 ? line.slice(0, split) : line;
      return {
        day: day.charAt(0).toUpperCase() + day.slice(1),
        hours: split > 0 ? line.slice(split + 2) : '',
        today: i === todayIndex,
      };
    });
    this.today = this.week.find((d) => d.today);

    this.features = FEATURES.filter((f) => raw[f.field] === true).map(({ icon, label }) => ({ icon, label }));
    if (raw.accessibilityOptions?.wheelchairAccessibleEntrance || raw.accessibilityOptions?.wheelchairAccessibleSeating) {
      this.features.push({ icon: 'accessibility', label: 'Accesible' });
    }
    this.offers = OFFERS.filter((o) => raw[o.field] === true).map(({ emoji, label }) => ({ emoji, label }));

    this.extras = [];
    const pay = raw.paymentOptions;
    if (pay?.acceptsCashOnly) this.extras.push('Solo efectivo');
    else {
      const methods = [pay?.acceptsCreditCards && 'crédito', pay?.acceptsDebitCards && 'débito', pay?.acceptsNfc && 'pago con el celular']
        .filter(Boolean);
      if (methods.length) this.extras.push(`Acepta ${methods.join(', ')}`);
    }
    const park = raw.parkingOptions;
    if (park?.freeParkingLot || park?.freeStreetParking || park?.freeGarageParking) this.extras.push('Estacionamiento gratis');
    else if (park?.paidParkingLot || park?.paidStreetParking || park?.paidGarageParking || park?.valetParking) {
      this.extras.push('Estacionamiento pago');
    }

    this.reviews = (raw.reviews || [])
      .filter((r: any) => r.text?.text)
      .map((r: any) => ({
        author: r.authorAttribution?.displayName || 'Cliente',
        photo: r.authorAttribution?.photoUri,
        rating: r.rating,
        when: r.relativePublishTimeDescription,
        text: r.text.text,
      }));

    this.phone = raw.nationalPhoneNumber || raw.internationalPhoneNumber;
    this.website = raw.websiteUri;
    this.mapsUrl = raw.googleMapsUri;
  }

  private formatPriceRange(range: any): string | undefined {
    const start = range?.startPrice;
    const end = range?.endPrice;
    if (!start?.units) return undefined;
    const fmt = (money: any) =>
      new Intl.NumberFormat('es-AR', {
        style: 'currency',
        currency: money.currencyCode || 'ARS',
        maximumFractionDigits: 0,
      }).format(Number(money.units));
    return end?.units ? `${fmt(start)} – ${fmt(end)} por persona` : `Desde ${fmt(start)} por persona`;
  }
}
