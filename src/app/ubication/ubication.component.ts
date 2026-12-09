import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, ViewChild, ChangeDetectionStrategy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSpinner,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeCircle, locate, search, timeOutline } from 'ionicons/icons';
import { Capacitor } from '@capacitor/core';
import { Geolocation, PermissionStatus } from '@capacitor/geolocation';
import { FoodCategory, findCategory } from '../shared/categories';

type LocationErrorKind = 'permission' | 'timeout' | 'unavailable';

interface SavedLocation {
  address?: string;
  lat: number;
  lng: number;
}

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-ubication',
  templateUrl: './ubication.component.html',
  styleUrls: ['./ubication.component.scss'],
  standalone: true,
  imports: [IonHeader, IonToolbar, IonButtons, IonBackButton, IonContent, IonButton, IonIcon, IonSpinner],
})
export class UbicationComponent implements AfterViewInit, OnDestroy {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private zone = inject(NgZone);
  private toastController = inject(ToastController);
  private alertController = inject(AlertController);

  @ViewChild('addressInput', { static: true }) addressInput!: ElementRef<HTMLInputElement>;

  category?: FoodCategory;
  locating = false;
  hasText = false;
  lastLocation?: SavedLocation;

  private autocomplete?: google.maps.places.Autocomplete;
  private selectedAddress?: string;

  constructor() {
    addIcons({ closeCircle, locate, search, timeOutline });
    this.route.queryParamMap.subscribe((params) => {
      this.category = findCategory(params.get('categoria'));
    });
  }

  ionViewWillEnter() {
    this.lastLocation = this.readLastLocation();
  }

  ngAfterViewInit() {
    this.initAutocomplete();
  }

  ngOnDestroy() {
    if (this.autocomplete) {
      google.maps.event.clearInstanceListeners(this.autocomplete);
    }
  }

  // Ubicación actual (GPS). En el teléfono usa el plugin nativo, que pide el
  // permiso de Android/iOS; en el navegador el plugin usa navigator.geolocation.
  async useCurrentLocation() {
    if (this.locating) return;
    this.locating = true;
    try {
      if (Capacitor.isNativePlatform() && !(await this.ensureLocationPermission())) {
        this.zone.run(() => this.showLocationError('permission'));
        return;
      }

      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      });
      this.zone.run(() => {
        // Mismo formato que el autocompletado ({ lat, lng }), sin dirección
        localStorage.setItem(
          'userLocation',
          JSON.stringify({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            timestamp: new Date().toISOString(),
          }),
        );
        this.goToResults();
      });
    } catch (error) {
      this.zone.run(() => this.showLocationError(this.locationErrorKind(error)));
    } finally {
      this.zone.run(() => (this.locating = false));
    }
  }

  /** Pide el permiso si todavía no se dio; alcanza con la ubicación aproximada */
  private async ensureLocationPermission(): Promise<boolean> {
    const granted = (status: PermissionStatus) =>
      status.location === 'granted' || status.coarseLocation === 'granted';

    let status = await Geolocation.checkPermissions();
    if (!granted(status)) {
      status = await Geolocation.requestPermissions({ permissions: ['location', 'coarseLocation'] });
    }
    return granted(status);
  }

  /** Clasifica errores del navegador (GeolocationPositionError) y del plugin nativo */
  private locationErrorKind(error: any): LocationErrorKind {
    const message = String(error?.message || '').toLowerCase();
    if (error?.code === 1 || /denied|permission/.test(message)) return 'permission';
    if (error?.code === 3 || /time ?out/.test(message)) return 'timeout';
    return 'unavailable';
  }

  // Botón "Buscar": solo sirve si se eligió una dirección de la lista
  searchTypedAddress() {
    const value = this.addressInput.nativeElement.value.trim();
    if (!value) {
      this.showToast('Escribí una dirección para buscar.', 'dark');
      return;
    }
    if (value !== this.selectedAddress) {
      this.showToast('Elegí una de las direcciones sugeridas.', 'dark');
      return;
    }
    this.goToResults();
  }

  useLastLocation() {
    if (!this.lastLocation) return;
    localStorage.setItem('userLocation', JSON.stringify(this.lastLocation));
    this.goToResults();
  }

  onInput() {
    this.hasText = !!this.addressInput.nativeElement.value;
  }

  clearInput() {
    this.addressInput.nativeElement.value = '';
    this.hasText = false;
    this.selectedAddress = undefined;
    this.addressInput.nativeElement.focus();
  }

  private initAutocomplete() {
    if (typeof google === 'undefined' || !google.maps?.places) return;

    this.autocomplete = new google.maps.places.Autocomplete(this.addressInput.nativeElement, {
      types: ['geocode'],
      fields: ['formatted_address', 'geometry'],
    });

    this.autocomplete.addListener('place_changed', () =>
      this.zone.run(() => {
        const place = this.autocomplete?.getPlace();
        const location = place?.geometry?.location;
        if (!place || !location) {
          this.showToast('No encontramos esa dirección. Probá con otra.', 'danger');
          return;
        }
        this.selectedAddress = this.addressInput.nativeElement.value.trim();
        this.hasText = true;
        localStorage.setItem(
          'userLocation',
          JSON.stringify({ address: place.formatted_address, lat: location.lat(), lng: location.lng() }),
        );
        this.goToResults();
      }),
    );
  }

  private goToResults() {
    this.addressInput.nativeElement.blur();
    this.router.navigate(['/search-wheat'], {
      queryParams: this.category ? { categoria: this.category.id } : {},
    });
  }

  private readLastLocation(): SavedLocation | undefined {
    try {
      const saved = JSON.parse(localStorage.getItem('userLocation') || 'null');
      return saved?.address && typeof saved.lat === 'number' ? saved : undefined;
    } catch {
      return undefined;
    }
  }

  private async showLocationError(kind: LocationErrorKind) {
    if (kind === 'permission') {
      const alert = await this.alertController.create({
        header: 'Sin permiso de ubicación',
        message: 'Para buscar cerca tuyo, habilitá la ubicación para Wheat en los ajustes del teléfono. También podés escribir una dirección.',
        buttons: ['Entendido'],
      });
      await alert.present();
      return;
    }

    const message =
      kind === 'timeout'
        ? 'Tardó demasiado en encontrar tu ubicación. Probá de nuevo.'
        : 'No pudimos obtener tu ubicación. Revisá que el GPS esté activado.';
    this.showToast(message, 'danger');
  }

  private async showToast(message: string, color: 'dark' | 'danger') {
    const toast = await this.toastController.create({
      message,
      color,
      duration: 2500,
      position: 'bottom',
    });
    await toast.present();
  }
}
