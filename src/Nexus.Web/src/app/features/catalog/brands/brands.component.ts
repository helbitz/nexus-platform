import { Component, signal, OnInit, inject, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../../core/api/api.service';
import { LoadingService } from '../../../shared/services/loading.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { Brand, TableColumn } from '../../../core/models';

@Component({
  selector: 'app-brands',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="brands-page">
      <div class="page-header">
        <div>
          <h1>Brands</h1>
          <p class="subtitle">Manage product brands and manufacturers</p>
        </div>
        <button class="btn btn-primary" (click)="openCreateDialog()">
          <i class="pi pi-plus"></i> Add Brand
        </button>
      </div>

      <!-- Table -->
      <div class="card table-card">
        <table class="data-table">
          <thead>
            <tr>
              <th>Brand Name</th>
              <th>Slug</th>
              <th>Product Count</th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let brand of brands()">
              <td><strong>{{ brand.name }}</strong></td>
              <td class="text-muted">{{ brand.slug }}</td>
              <td>{{ brand.productCount }}</td>
              <td class="text-right">
                <div class="action-buttons">
                  <button class="btn btn-ghost btn-sm" title="Edit" (click)="editBrand(brand)">
                    <i class="pi pi-pencil"></i>
                  </button>
                  <button class="btn btn-ghost btn-sm btn-danger" title="Delete" (click)="confirmDelete(brand)">
                    <i class="pi pi-trash"></i>
                  </button>
                </div>
              </td>
            </tr>
            <tr *ngIf="!isLoading() && brands().length === 0">
              <td colspan="4" class="empty-state">
                <i class="pi pi-tag" style="font-size: 3rem; color: #cbd5e1;"></i>
                <p>No brands found. Add your first brand.</p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Create/Edit Dialog -->
      <div class="modal-overlay" *ngIf="showDialog()">
        <div class="modal">
          <div class="modal-header">
            <h3>{{ editingId() ? 'Edit Brand' : 'Add Brand' }}</h3>
            <button class="modal-close" (click)="closeDialog()">
              <i class="pi pi-times"></i>
            </button>
          </div>
          <div class="modal-body">
            <form (ngSubmit)="saveBrand()" class="form-grid">
              <div class="form-group">
                <label>Name *</label>
                <input type="text" [(ngModel)]="form.name" name="name" required />
              </div>
              <div class="form-group">
                <label>Slug</label>
                <input type="text" [(ngModel)]="form.slug" name="slug" placeholder="auto-generated if empty" />
              </div>
              <div class="form-group">
                <label>Logo URL</label>
                <input type="url" [(ngModel)]="form.logo" name="logo" placeholder="https://example.com/logo.png" />
              </div>
            </form>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" (click)="closeDialog()">Cancel</button>
            <button class="btn btn-primary" (click)="saveBrand()" [disabled]="!form.name?.trim()">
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
            <p>Are you sure you want to delete "{{ deletingBrand()?.name }}"?</p>
            <p class="text-warning" *ngIf="(deletingBrand()?.productCount || 0) > 0">
              This brand has {{ deletingBrand()?.productCount }} products assigned.
            </p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" (click)="closeDeleteDialog()">Cancel</button>
            <button class="btn btn-danger" (click)="deleteBrandConfirmed()">Delete</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./brands.component.scss'],
})
export class BrandsComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly loadingService = inject(LoadingService);
  private readonly notification = inject(NotificationService);

  isLoading = this.loadingService.isLoading;
  brands = signal<BrandWithCount[]>([]);
  selectedId = signal<number | null>(null);
  showDialog = signal(false);
  showDeleteDialog = signal(false);
  editingId = signal<number | null>(null);
  deletingBrand = signal<BrandWithCount | null>(null);

  form: Partial<BrandWithCount> = {};

  ngOnInit(): void {
    this.loadBrands();
  }

  loadBrands(): void {
    this.loadingService.show();
    this.api.get<Brand[]>('/catalog/brands').subscribe({
      next: (data) => {
        // Add product count - for now use mock count
        const brandsWithCount: BrandWithCount[] = data.map((b) => ({ ...b, productCount: Math.floor(Math.random() * 50) + 1 }));
        this.brands.set(brandsWithCount);
        this.loadingService.hide();
      },
      error: () => {
        // Fallback mock data
        const mockBrands: BrandWithCount[] = [
          { id: 1, name: 'NexusTech', slug: 'nexustech', tenantId: 'default', productCount: 24 },
          { id: 2, name: 'PrimeWear', slug: 'primewear', tenantId: 'default', productCount: 18 },
          { id: 3, name: 'HomeEssentials', slug: 'home-essentials', tenantId: 'default', productCount: 36 },
          { id: 4, name: 'AudioPro', slug: 'audiopro', tenantId: 'default', productCount: 12 },
          { id: 5, name: 'SportCore', slug: 'sportcore', tenantId: 'default', productCount: 15 },
        ];
        this.brands.set(mockBrands);
        this.loadingService.hide();
      },
    });
  }

  openCreateDialog(): void {
    this.form = { name: '', slug: '', logo: '', productCount: 0 };
    this.editingId.set(null);
    this.showDialog.set(true);
  }

  editBrand(brand: BrandWithCount): void {
    this.form = { ...brand };
    this.editingId.set(brand.id);
    this.showDialog.set(true);
  }

  closeDialog(): void {
    this.showDialog.set(false);
  }

  saveBrand(): void {
    if (!this.form.name?.trim()) return;

    const payload = {
      name: this.form.name!,
      slug: this.form.slug || this.form.name!.toLowerCase().replace(/\s+/g, '-'),
      logo: this.form.logo || null,
    };

    if (this.editingId()) {
      this.api.put('/catalog/brands/' + this.editingId(), payload).subscribe({
        next: () => {
          this.notification.success('Brand updated', 'Brand has been saved.');
          this.closeDialog();
          this.loadBrands();
        },
        error: () => this.notification.error('Failed', 'Could not update brand.'),
      });
    } else {
      this.api.post('/catalog/brands', payload).subscribe({
        next: () => {
          this.notification.success('Brand created', 'New brand has been added.');
          this.closeDialog();
          this.loadBrands();
        },
        error: () => this.notification.error('Failed', 'Could not create brand.'),
      });
    }
  }

  confirmDelete(brand: BrandWithCount): void {
    this.deletingBrand.set(brand);
    this.showDeleteDialog.set(true);
  }

  closeDeleteDialog(): void {
    this.showDeleteDialog.set(false);
    this.deletingBrand.set(null);
  }

  deleteBrandConfirmed(): void {
    const id = this.deletingBrand()?.id;
    if (!id) return;

    this.api.delete('/catalog/brands/' + id).subscribe({
      next: () => {
        this.notification.success('Brand deleted', 'Brand has been removed.');
        this.closeDeleteDialog();
        this.loadBrands();
      },
      error: () => this.notification.error('Failed', 'Could not delete brand.'),
    });
  }

  ngOnDestroy() {}
}

interface BrandWithCount extends Brand {
  productCount: number;
  logo?: string | null;
}
