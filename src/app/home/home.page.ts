import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonIcon, IonRippleEffect } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { arrowForward, locationSharp, search } from 'ionicons/icons';
import { FOOD_CATEGORIES, FoodCategory } from '../shared/categories';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [IonContent, IonIcon, IonRippleEffect],
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
})
export class HomePage {
  categories = FOOD_CATEGORIES;
  greeting = this.getGreeting();

  constructor(private router: Router) {
    addIcons({ arrowForward, locationSharp, search });
  }

  goToUbication(category?: FoodCategory) {
    this.router.navigate(['/ubication'], {
      queryParams: category ? { categoria: category.id } : {},
    });
  }

  private getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 6) return 'Buenas noches';
    if (hour < 13) return 'Buen día';
    if (hour < 20) return 'Buenas tardes';
    return 'Buenas noches';
  }
}
