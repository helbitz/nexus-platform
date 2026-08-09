import { Component, signal, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/api/api.service';
import { LoadingService } from '../../../shared/services/loading.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { Collection, ProductSummary } from '../../../core/models';

@Component({
  selector: 'app-collections',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="collections-page">
      <div class="page-header">
        <div>
          <h1>Collections</h1>
          <p class="subtitle">Group products into curated collections for marketing</p>
        </div>
        <button class="btn btn-primary" (click)="openCreateDialog()">
          <i class="pi pi-plus"></i> Create Collection
        </button>
      </div>

      <!-- Collections Grid -->
      <div class="collections-grid" *ngIf="!isLoading()">
        <div class="collection-card" *ngFor="let collection of collections()">
          <div class="collection-header">
            <h3>{{ collection.name }}</h3>
            <span class="badge badge-neutral">{{ collection.products?.length || 0 }} products</span>
          </div>
          <p class="collection-description">{{ collection.description || 'No description' }}</p>
          <div class="collection-actions">
            <button class="btn btn-ghost btn-sm" title="Edit" (click)="editCollection(collection)">
              <i class="pi pi-pencil"></i>
            </button>
            <button class="btn btn-ghost btn-sm btn-danger" title="Delete" (click)="confirmDelete(collection)">
              <i class="pi pi-trash"></i>
            </button>
          </div>
        </div>

        <div class="empty-state" *ngIf="collections().length === 0">
          <i class="pi pi-collection" style="font-size: 3rem; color: #cbd5e1;"></i>
          <p>No collections found. Create your first collection.</p>
        </div>
      </div>

      <!-- Loading -->
      <div class="empty-state" *ngIf="isLoading()">
        <i class="pi pi-spinner pi-spin" style="font-size: 2rem;"></i>
        <p>Loading collections...</p>
      </div>

      <!-- Create/Edit Dialog -->
      <div class="modal-overlay" *ngIf="showDialog()">
        <div class="modal modal-lg">
          <div class="modal-header">
            <h3>{{ editingId() ? 'Edit Collection' : 'Create Collection' }}</h3>
            <button class="modal-close" (click)="closeDialog()">
              <i class="pi pi-times"></i>
            </button>
          </div>
          <div class="modal-body">
            <div class="form-grid">
              <div class="form-group">
                <label>Name *</label>
                <input type="text" [(ngModel)]="form.name" placeholder="Summer Sale 2024" />
              </div>
              <div class="form-group">
                <label>Slug</label>
                <input type="text" [(ngModel)]="form.slug" placeholder="summer-sale-2024" />
              </div>
              <div class="form-group">
                <label>Description</label>
                <textarea [(ngModel)]="form.description" rows="3" placeholder="Collection description..."></textarea>
              </div>
              <div class="form-group">
                <label>Products</label>
                <div class="product-selector">
                  <input type="text" 
                         placeholder="Search products to add..." 
                         [(ngModel)]="productSearch" 
                         (input)="onProductSearch()" />
                  <div class="product-results" *ngIf="productResults.length > 0">
                    <div class="product-result-item" 
                         *ngFor="let p of productResults"
                         (click)="addProduct(p)">
                      {{ p.name }} — {{ p.amount | currency:p.currencyCode }}
                    </div>
                  </div>
                </div>
                <div class="selected-products" *ngIf="form.productIds?.length">
                  <span class="selected-product" *ngFor="let pid of form.productIds; let i = index">
                    Product #{{ pid }}
                    <button (click)="removeProduct(i)" class="remove-btn"><i class="pi pi-times"></i></button>
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" (click)="closeDialog()">Cancel</button>
            <button class="btn btn-primary" (click)="saveCollection()" [disabled]="!form.name?.trim()">
              {{ editingId() ? 'Update' : 'Create' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Delete Confirmation -->
      <div class="modal-overlay" *ngIf="showDeleteDialog()">
        <div class="modal">
          <div class="modal-header">
            <h3>Confirm Delete</h3>
            <button class="modal-close" (click)="closeDeleteDialog()">
              <i class="pi pi-times"></i>
            </button>
          </div>
          <div class="modal-body">
            <p>Are you sure you want to delete "{{ deletingCollection()?.name }}"?</p>
            <p>This action cannot be undone.</p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" (click)="closeDeleteDialog()">Cancel</button>
            <button class="btn btn-danger" (click)="deleteCollectionConfirmed()">Delete</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./collections.component.scss'],
})
export class CollectionsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly loadingService = inject(LoadingService);
  private readonly notification = inject(NotificationService);

  isLoading = this.loadingService.isLoading;
  collections = signal<any[]>([]);
  selectedId = signal<number | null>(null);
  showDialog = signal(false);
  showDeleteDialog = signal(false);
  editingId = signal<number | null>(null);
  deletingCollection = signal<any>(null);
  productSearch = '';
  productResults: ProductSummary[] = [];

  form: any = {
    name: '',
    slug: '',
    description: '',
    productIds: [],
  };

  ngOnInit(): void {
    this.loadCollections();
  }

  loadCollections(): void {
    this.loadingService.show();
    this.api.get<any[]>('/collections').subscribe({
      next: (data) => {
        this.collections.set(data);
        this.loadingService.hide();
      },
      error: () => {
        // Fallback mock data
        const mock = [
          { id: 1, name: 'Summer Sale', slug: 'summer-sale', description: 'Summer collection items', products: [] },
          { id: 2, name: 'New Arrivals', slug: 'new-arrivals', description: 'Latest products', products: [] },
          { id: 3, name: 'Best Sellers', slug: 'best-sellers', description: 'Top-rated products', products: [] },
        ];
        this.collections.set(mock);
        this.loadingService.hide();
      },
    });
  }

  openCreateDialog(): void {
    this.form = { name: '', slug: '', description: '', productIds: [] };
    this.editingId.set(null);
    this.showDialog.set(true);
  }

  editCollection(collection: any): void {
    this.form = { ...collection, productIds: collection.products?.map((p: any) => p.id) || [] };
    this.editingId.set(collection.id);
    this.showDialog.set(true);
  }

  closeDialog(): void {
    this.showDialog.set(false);
  }

  saveCollection(): void {
    if (!this.form.name?.trim()) return;

    const payload = {
      name: this.form.name!,
      slug: this.form.slug || this.form.name!.toLowerCase().replace(/\s+/g, '-'),
      description: this.form.description || '',
      productIds: this.form.productIds || [],
    };

    if (this.editingId()) {
      this.api.put('/collections/' + this.editingId(), payload).subscribe({
        next: () => {
          this.notification.success('Collection updated', 'Collection has been saved.');
          this.closeDialog();
          this.loadCollections();
        },
        error: () => this.notification.error('Failed', 'Could not update collection.'),
      });
    } else {
      this.api.post('/collections', payload).subscribe({
        next: () => {
          this.notification.success('Collection created', 'New collection has been added.');
          this.closeDialog();
          this.loadCollections();
        },
        error: () => this.notification.error('Failed', 'Could not create collection.'),
      });
    }
  }

  confirmDelete(collection: any): void {
    this.deletingCollection.set(collection);
    this.showDeleteDialog.set(true);
  }

  closeDeleteDialog(): void {
    this.showDeleteDialog.set(false);
    this.deletingCollection.set(null);
  }

  deleteCollectionConfirmed(): void {
    const id = this.deletingCollection()?.id;
    if (!id) return;

    this.api.delete('/collections/' + id).subscribe({
      next: () => {
        this.notification.success('Collection deleted', 'Collection has been removed.');
        this.closeDeleteDialog();
        this.loadCollections();
      },
      error: () => this.notification.error('Failed', 'Could not delete collection.'),
    });
  }

  onProductSearch(): void {
    if (this.productSearch.length < 2) {
      this.productResults = [];
      return;
    }
    this.api.get<ProductSummary[]>('/catalog/products?search=' + encodeURIComponent(this.productSearch)).subscribe({
      next: (results) => {
        this.productResults = results;
      },
    });
  }

  addProduct(product: ProductSummary): void {
    if (!this.form.productIds) this.form.productIds = [];
    if (!this.form.productIds.includes(product.id)) {
      this.form.productIds.push(product.id);
    }
    this.productSearch = '';
    this.productResults = [];
  }

  removeProduct(index: number): void {
    this.form.productIds.splice(index, 1);
  }
}
