import { Routes } from '@angular/router';
import { SearchWheatComponent } from './search-wheat/search-wheat.component';
import { UbicationComponent } from './ubication/ubication.component';

export const routes: Routes = [
  {
    path: 'home',
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
  { path: 'search-wheat', component: SearchWheatComponent },
  { path: 'ubication', component: UbicationComponent },
  {
    path: 'lugar/:id',
    loadComponent: () => import('./place-detail/place-detail.page').then((m) => m.PlaceDetailPage),
  },
];
