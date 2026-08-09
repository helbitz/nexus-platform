import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-catalog',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="catalog-layout">
      <nav class="catalog-nav">
        <a routerLink="/catalog/products" routerLinkActive="active">Products</a>
        <a routerLink="/catalog/categories" routerLinkActive="active">Categories</a>
        <a routerLink="/catalog/brands" routerLinkActive="active">Brands</a>
        <a routerLink="/catalog/collections" routerLinkActive="active">Collections</a>
      </nav>
      <div class="catalog-content">
        <router-outlet />
      </div>
    </div>
  `,
  styleUrls: ['./catalog.component.scss'],
})
export class CatalogComponent {}
