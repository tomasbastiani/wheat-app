import { provideRouter } from '@angular/router';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { SearchWheatComponent } from './search-wheat.component';

describe('SearchWheatComponent', () => {
  let component: SearchWheatComponent;
  let fixture: ComponentFixture<SearchWheatComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [SearchWheatComponent],
      providers: [provideRouter([]), provideHttpClient(withXhr()), provideHttpClientTesting(), provideIonicAngular()],
    }).compileComponents();

    fixture = TestBed.createComponent(SearchWheatComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
