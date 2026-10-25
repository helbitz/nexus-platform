import { Component, signal, computed, OnInit, inject } from '@angular/core';
import { CommonModule, TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../../core/api/api.service';
import { LoadingService } from '../../../shared/services/loading.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { AdvancedFilterComponent, FilterConfig, FilterOption } from '../../../shared/components/advanced-filter/advanced-filter.component';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, FormsModule, AdvancedFilterComponent, TitleCasePipe],
  template: `
    <div class="products-page">
      <div class="page-header">
        <div>
          <h1>Products</h1>
          <p class="subtitle">Manage your product catalog</p>
        </div>
        <button class="btn btn-primary" (click)="openCreateDialog()">
          <i class="pi pi-plus"></i> Add Product
        </button>
      </div>

      <div class="filters-bar">
        <!-- Saved Filters -->
        <div class="saved-filters" *ngIf="savedFilters().length > 0">
          <select (change)="applySavedFilter($any($event.target)?.value || {})">
            <option value="" disabled selected>Presets</option>
            <option *ngFor="let preset of savedFilters()" [value]="preset.filters | json">
              {{ preset.name }}
            </option>
            <option (click)="saveCurrentFilters()" value="save">+ Save current</option>
          </select>
        </div>

        <!-- Column Visibility -->
        <div class="column-visibility" [class.open]="showColumnMenu()">
          <button class="btn btn-sm btn-secondary" (click)="toggleColumnMenu()">
            <i class="pi pi-columns"></i> Columns
          </button>
          <div class="column-menu" role="menu">
            <label class="checkbox" *ngFor="let col of columnKeys">
              <input type="checkbox"
                     [checked]="isColumnVisible(col)"
                     (change)="toggleColumnVisibility(col)">
              <span class="checkmark"></span>
              {{ col | titlecase }}
            </label>
          </div>
        </div>

        <app-advanced-filter
          [filters]="filterConfigs()"
          (filtersChange)="onAdvancedFilter($event)"
          (export)="onExport()">
        </app-advanced-filter>
        
        <div class="search-box">
          <i class="pi pi-search"></i>
          <input type="text" placeholder="Search products..."
                 [(ngModel)]="searchTerm" (input)="onSearch()" />
        </div>
        <div class="filter-group">
          <select [(ngModel)]="selectedStatus" (change)="onFilterChange()">
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>
        <div class="filter-group">
          <select [(ngModel)]="sortBy" (change)="onFilterChange()">
            <option value="name">Name</option>
            <option value="price">Price</option>
            <option value="created">Date Created</option>
          </select>
        </div>
      </div>

      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>
                <label class="checkbox">
                  <input type="checkbox" [(ngModel)]="selectAll" (change)="onSelectAll()" />
                  <span class="checkmark"></span>
                </label>
              </th>
              <th>Product</th>
              <th>SKU</th>
              <th>Price</th>
              <th>Category</th>
              <th>Status</th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let product of pagedProducts()">
              <td>
                <label class="checkbox">
                  <input type="checkbox" [(ngModel)]="product.selected" />
                  <span class="checkmark"></span>
                </label>
              </td>
              <td>
                <div class="product-cell">
                  <div class="product-thumb">
                    <img [src]="product.imageUrl || '/assets/placeholder.png'"
                         [alt]="product.name"
                         [attr.data-product-id]="product.id"
                         loading="lazy"
                         (load)="onImageLoad($event)"
                         (error)="onImageError($event)" />
                    <div class="product-image-placeholder" *ngIf="!imageLoaded(product.id)">
                      <i class="pi pi-image"></i>
                    </div>
                  </div>
                  <div class="product-info">
                    <strong>{{ product.name }}</strong>
                    <span class="sku-text">{{ product.sku }}</span>
                  </div>
                </div>
              </td>
              <td>{{ product.sku }}</td>
              <td>
                <span *ngIf="product.price?.amount">
                  {{ product.price.amount }} {{ product.price.currencyCode }}
                </span>
                <span *ngIf="!product.price?.amount" class="text-muted">N/A</span>
              </td>
              <td>{{ product.category || 'Uncategorized' }}</td>
              <td>
                <span class="badge" 
                      [class.badge-success]="product.status === 'active'"
                      [class.badge-warning]="product.status === 'draft'"
                      [class.badge-neutral]="product.status === 'archived'">
                  {{ product.status }}
                </span>
              </td>
              <td class="text-right">
                <div class="action-buttons">
                  <button class="btn btn-ghost btn-sm" title="View" (click)="viewProduct(product)">
                    <i class="pi pi-eye"></i>
                  </button>
                  <button class="btn btn-ghost btn-sm" title="Edit" (click)="editProduct(product)">
                    <i class="pi pi-pencil"></i>
                  </button>
                  <button class="btn btn-ghost btn-sm btn-danger" title="Delete" (click)="deleteProduct(product)">
                    <i class="pi pi-trash"></i>
                  </button>
                </div>
              </td>
            </tr>
            <tr *ngIf="!isLoading() && products().length === 0">
              <td colspan="7" class="empty-state">
                <i class="pi pi-box empty-icon"></i>
                <p>No products found. Try adjusting your search or filters.</p>
                <button class="btn btn-secondary" (click)="openCreateDialog()">
                  Create first product
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div class="pagination-bar">
        <div class="page-info">
          Showing {{ (currentPage() - 1) * pageSize() + 1 }} - 
          {{ Math.min(currentPage() * pageSize(), totalCount()) }} of 
          {{ totalCount() }} products
        </div>
        <div class="page-controls">
          <button class="btn btn-ghost btn-sm" [disabled]="currentPage() === 1" (click)="prevPage()">
            <i class="pi pi-chevron-left"></i>
          </button>
          <button class="btn btn-ghost btn-sm" *ngFor="let page of pageNumbers()" 
                  [class.btn-primary]="page === currentPage()" (click)="goToPage(page)">
            {{ page }}
          </button>
          <button class="btn btn-ghost btn-sm" [disabled]="currentPage() === totalPages()" (click)="nextPage()">
            <i class="pi pi-chevron-right"></i>
          </button>
        </div>
      </div>

      <!-- Create/Edit Dialog -->
      <div class="modal-overlay" *ngIf="showDialog()">
        <div class="modal">
          <div class="modal-header">
            <h3>{{ editingProduct() ? 'Edit Product' : 'Create Product' }}</h3>
            <button class="modal-close" (click)="closeDialog()">
              <i class="pi pi-times"></i>
            </button>
          </div>
          <div class="modal-body">
            <div class="form-grid">
              <div class="form-group">
                <label>Product Name *</label>
                <input type="text" [(ngModel)]="form.name" placeholder="e.g. Premium Wireless Headphones" />
              </div>
              <div class="form-group">
                <label>SKU</label>
                <input type="text" [(ngModel)]="form.sku" placeholder="e.g. WH-001-BLK" />
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Price</label>
                  <input type="number" [(ngModel)]="form.price" step="0.01" placeholder="0.00" />
                </div>
                <div class="form-group">
                  <label>Currency</label>
                  <select [(ngModel)]="form.currency">
                    <option value="USD">USD - US Dollar</option>
                    <option value="EUR">EUR - Euro</option>
                    <option value="GBP">GBP - British Pound</option>
                  </select>
                </div>
              </div>
              <div class="form-group">
                <label>Category</label>
                <select [(ngModel)]="form.categoryId">
                  <option [ngValue]="null">Select category</option>
                  <option *ngFor="let cat of categories()" [ngValue]="cat.id">{{ cat.name }}</option>
                </select>
              </div>
              <div class="form-group">
                <label>Brand</label>
                <select [(ngModel)]="form.brandId">
                  <option [ngValue]="null">Select brand</option>
                  <option *ngFor="let brand of brands()" [ngValue]="brand.id">{{ brand.name }}</option>
                </select>
              </div>
              <div class="form-group">
                <label>Description</label>
                <textarea rows="4" [(ngModel)]="form.description" placeholder="Product description..."></textarea>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Status</label>
                  <select [(ngModel)]="form.status">
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div class="form-group">
                  <label>Slug</label>
                  <input type="text" [(ngModel)]="form.slug" placeholder="auto-generated if empty" />
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" (click)="closeDialog()">Cancel</button>
            <button class="btn btn-primary" (click)="saveProduct()" [disabled]="isLoading()">
              <span *ngIf="isLoading()">Saving...</span>
              <span *ngIf="!isLoading()">{{ editingProduct() ? 'Update' : 'Create' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./products.component.scss'],
})
export class ProductsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly loadingService = inject(LoadingService);
  private readonly notification = inject(NotificationService);
  private readonly router = inject(Router);

  // Expose Math for template use
  readonly Math = Math;

  // Track which images have loaded
  loadedImages = new Set<number>();

  // Data
  private readonly _products = signal<any[]>([]);
  readonly products = this._products.asReadonly();
  readonly categories = signal<any[]>([]);
  readonly brands = signal<any[]>([]);
  readonly isLoading = this.loadingService.isLoading;

  // State
  searchTerm = '';
  selectedStatus = 'all';
  sortBy = 'name';
  selectAll = false;
  currentPage = signal(1);
  pageSize = signal(20);
  totalCount = signal(0);
  totalPages = computed(() => Math.ceil(this.totalCount() / this.pageSize()) || 1);
  showDialog = signal(false);
  editingProduct = signal<any>(null);

  // Advanced filter configurations
  private _filterConfigs = signal<FilterConfig[]>([
    { field: 'name', label: 'Name', type: 'text', placeholder: 'Product name...' },
    { field: 'sku', label: 'SKU', type: 'text', placeholder: 'SKU...' },
    { field: 'category', label: 'Category', type: 'select', options: [] },
    { field: 'brand', label: 'Brand', type: 'select', options: [] },
    { field: 'status', label: 'Status', type: 'select', options: [
      { label: 'Active', value: 'active' },
      { label: 'Draft', value: 'draft' },
      { label: 'Archived', value: 'archived' },
    ]},
  ]);

  readonly filterConfigs = this._filterConfigs.asReadonly();

  // Column visibility state
  readonly visibleColumns = signal({
    product: true,
    sku: true,
    price: true,
    category: true,
    status: true,
    actions: true,
  });

  // Column keys for template iteration
  readonly columnKeys = ['product', 'sku', 'price', 'category', 'status', 'actions'] as const;

  // Saved filter presets
  readonly savedFilters = signal<Array<{ name: string; filters: Record<string, string> }>>([]);

  // Current filter state
  currentFilters = signal<Record<string, string>>({});
  showColumnMenu = signal(false);

toggleColumnVisibility(column: string): void {
  this.visibleColumns.update((cols) => ({
    ...cols,
    [column]: !cols[column as keyof typeof cols],
  }));
}

isColumnVisible(column: string): boolean {
  const cols = this.visibleColumns();
  return cols[column as keyof typeof cols] ?? false;
}

toggleColumnMenu(): void {
  this.showColumnMenu.set(!this.showColumnMenu());
}

saveCurrentFilters(): void {
  const name = prompt('Enter a name for this filter preset:');
  if (name && this.currentFilters()) {
    this.savedFilters.update((presets) => [...presets, { name, filters: this.currentFilters() }]);
    this.notification.success('Filter Saved', `Preset "${name}" saved successfully`);
  }
}

applySavedFilter(filtersOrJson: Record<string, string> | string): void {
  let filters: Record<string, string>;
  if (typeof filtersOrJson === 'string') {
    try {
      filters = JSON.parse(filtersOrJson);
    } catch {
      return;
    }
  } else {
    filters = filtersOrJson;
  }
  this.currentFilters.set(filters);
  this.loadProducts(filters);
}

clearAllFilters(): void {
  this.currentFilters.set({});
  this.searchTerm = '';
  this.selectedStatus = 'all';
  this.sortBy = 'name';
  this.loadProducts();
}


  // Form model
  form: any = {
    name: '',
    sku: '',
    price: 0,
    currency: 'USD',
    categoryId: null,
    brandId: null,
    description: '',
    status: 'active',
    slug: '',
  };

  ngOnInit(): void {
    this.loadProducts();
    this.loadCategories();
    this.loadBrands();
  }

  loadProducts(filters?: Record<string, string>): void {
    this.loadingService.show();
    // Merge the toolbar controls (search/status/sort) with advanced filters;
    // all are real backend query keys (search, name, sku, category, brand,
    // status, sort).
    const params = new URLSearchParams();
    const merged: Record<string, string> = {
      ...(this.searchTerm ? { search: this.searchTerm } : {}),
      ...(this.selectedStatus !== 'all' ? { status: this.selectedStatus } : {}),
      ...(this.sortBy ? { sort: this.sortBy } : {}),
      ...(filters ?? {}),
    };
    Object.entries(merged).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    const url = '/catalog/products' + (params.toString() ? '?' + params.toString() : '');

    this.api.get<any[]>(url).subscribe({
      next: (data) => {
        this._products.set(data);
        this.totalCount.set(data.length);
        this.loadingService.hide();
      },
      error: () => {
        this._products.set([]);
        this.totalCount.set(0);
        this.loadingService.hide();
      },
    });
  }

  // Client-side pagination over the loaded list.
  readonly pagedProducts = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this._products().slice(start, start + this.pageSize());
  });

  loadCategories(): void {
    this.api.get<any[]>('/catalog/categories').subscribe({
      next: (data: any[]) => {
        this.categories.set(data);
        this.updateFilterOptions('category', data.map((c: any) => ({ label: c.name, value: String(c.id) })));
      },
      error: () => this.categories.set([]),
    });
  }

  loadBrands(): void {
    this.api.get<any[]>('/catalog/brands').subscribe({
      next: (data: any[]) => {
        this.brands.set(data);
        this.updateFilterOptions('brand', data.map((b: any) => ({ label: b.name, value: String(b.id) })));
      },
      error: () => this.brands.set([]),
    });
  }

  updateFilterOptions(field: string, options: FilterOption[]): void {
    this._filterConfigs.update((configs) =>
      configs.map((c) => c.field === field ? { ...c, options } : c)
    );
  }

  onSearch(): void {
    this.loadProducts();
  }

  viewProduct(product: any): void {
    this.router.navigate(['/catalog/products/' + product.id]);
  }

  onImageLoad(event: Event): void {
    const img = event.target as HTMLImageElement;
    const productId = parseInt(img.getAttribute('data-product-id') || '0', 10);
    this.loadedImages.add(productId);
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.src = '/assets/placeholder.svg';
  }

  imageLoaded(productId: number): boolean {
    return this.loadedImages.has(productId);
  }

  onAdvancedFilter(filters: Record<string, string>): void {
    this.currentPage.set(1);
    this.currentFilters.set(filters);
    this.loadProducts({ ...filters });
  }

  onExport(): void {
    // Export current product list to CSV
    const products = this.products();
    const csv = this.convertToCSV(products);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'products-export.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  }

  convertToCSV(data: any[]): string {
    if (data.length === 0) return '';
    const headers = Object.keys(data[0]);
    const rows = data.map((row) =>
      headers.map((h) => `"${row[h] || ''}"`).join(',')
    );
    return [headers.join(','), ...rows].join('\n');
  }

  onFilterChange(): void {
    this.currentPage.set(1);
    this.loadProducts();
  }

  pageNumbers(): number[] {
    const pages: number[] = [];
    const total = this.totalPages();
    for (let i = 1; i <= total; i++) {
      pages.push(i);
    }
    if (total > 5) {
      const current = this.currentPage();
      if (current <= 2) {
        return [1, 2, 3, 4, 5].filter(p => p <= total);
      } else if (current >= total - 1) {
        return [total - 4, total - 3, total - 2, total - 1, total];
      } else {
        return [current - 2, current - 1, current, current + 1, current + 2];
      }
    }
    return pages;
  }

  goToPage(page: number): void {
    this.currentPage.set(page);
    this.loadProducts();
  }

  nextPage(): void {
    if (this.currentPage() < this.totalPages()) {
      this.goToPage(this.currentPage() + 1);
    }
  }

  prevPage(): void {
    if (this.currentPage() > 1) {
      this.goToPage(this.currentPage() - 1);
    }
  }

  openCreateDialog(): void {
    this.editingProduct.set(null);
    this.form = {
      name: '', sku: '', price: 0, currency: 'USD', categoryId: null,
      brandId: null, description: '', status: 'active', slug: '',
    };
    this.showDialog.set(true);
  }

  editProduct(product: any): void {
    this.editingProduct.set(product);
    this.form = { ...product, price: product.price?.amount || 0, currency: product.price?.currencyCode || 'USD' };
    this.showDialog.set(true);
  }

  closeDialog(): void {
    this.showDialog.set(false);
    this.editingProduct.set(null);
  }

  saveProduct(): void {
    // Map the form to the API's ProductInput contract — only its fields, with
    // numeric ids (null when unset) and a primitive price.
    const payload = {
      name: this.form.name,
      slug: this.form.slug || null,
      price: Number(this.form.price) || 0,
      currency: this.form.currency || 'USD',
      sku: this.form.sku || null,
      description: this.form.description || null,
      status: this.form.status || 'draft',
      categoryId: this.form.categoryId ?? null,
      brandId: this.form.brandId ?? null,
      imageUrl: this.form.imageUrl ?? null,
    };

    const onError = (err: any) =>
      this.notification.error('Save failed', err?.error?.message ?? 'Could not save the product.');

    if (this.editingProduct()) {
      this.api.put('/catalog/products/' + this.editingProduct().id, payload).subscribe({
        next: () => {
          this.notification.success('Product updated', 'Product has been updated successfully.');
          this.closeDialog();
          this.loadProducts();
        },
        error: onError,
      });
    } else {
      this.api.post('/catalog/products', payload, { loading: true }).subscribe({
        next: () => {
          this.notification.success('Product created', 'New product has been created successfully.');
          this.closeDialog();
          this.loadProducts();
        },
        error: onError,
      });
    }
  }

  deleteProduct(product: any): void {
    if (confirm('Are you sure you want to delete "' + product.name + '"?')) {
      this.api.delete('/catalog/products/' + product.id).subscribe({
        next: () => {
          this.notification.success('Product deleted', 'Product has been removed.');
          this.loadProducts();
        },
      });
    }
  }

  onSelectAll(): void {
    // Selection logic for bulk actions
  }
}
