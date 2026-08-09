import { Component, signal, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/api/api.service';
import { LoadingService } from '../../../shared/services/loading.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { CategoryTreeNode } from '../../../core/models';
import { CategoryTreeNodeComponent } from './category-tree-node.component';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, FormsModule, CategoryTreeNodeComponent],
  template: `
    <div class="categories-page">
      <div class="page-header">
        <div>
          <h1>Categories</h1>
          <p class="subtitle">Organize products into hierarchical categories</p>
        </div>
        <button class="btn btn-primary" (click)="openCreateDialog()">
          <i class="pi pi-plus"></i> Add Category
        </button>
      </div>

      <!-- Tree View -->
      <div class="card tree-view" *ngIf="!isLoading()">
        <app-category-tree-node
          *ngFor="let node of categories()"
          [node]="node"
          [level]="0"
          (toggle)="toggleNode($event)"
          (select)="selectCategory($event)"
          (edit)="openEditDialog($event)"
          (delete)="confirmDelete($event)"
          [selectedId]="selectedId()">
        </app-category-tree-node>

        <div class="empty-state" *ngIf="categories().length === 0">
          <i class="pi pi-sitemap" style="font-size: 3rem; color: #cbd5e1;"></i>
          <p>No categories found. Add your first category to get started.</p>
        </div>
      </div>

      <!-- Loading -->
      <div class="empty-state" *ngIf="isLoading()">
        <i class="pi pi-spinner pi-spin" style="font-size: 2rem;"></i>
        <p>Loading categories...</p>
      </div>

      <!-- Create/Edit Dialog -->
      <div class="modal-overlay" *ngIf="showDialog()">
        <div class="modal">
          <div class="modal-header">
            <h3>{{ editingId() ? 'Edit Category' : 'Add Category' }}</h3>
            <button class="modal-close" (click)="closeDialog()">
              <i class="pi pi-times"></i>
            </button>
          </div>
          <div class="modal-body">
            <div class="form-grid">
              <div class="form-group">
                <label>Name *</label>
                <input type="text" [(ngModel)]="form.name" placeholder="Electronics" />
              </div>
              <div class="form-group">
                <label>Slug</label>
                <input type="text" [(ngModel)]="form.slug" placeholder="electronics" />
              </div>
              <div class="form-group">
                <label>Description</label>
                <textarea [(ngModel)]="form.description" rows="3"></textarea>
              </div>
              <div class="form-group">
                <label>Parent Category</label>
                <select [(ngModel)]="form.parentId">
                  <option [ngValue]="null">— None (Top Level) —</option>
                  <option [ngValue]="root.id" *ngFor="let root of getRootNodes()">{{ root.name }}</option>
                </select>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" (click)="closeDialog()">Cancel</button>
            <button class="btn btn-primary" (click)="saveCategory()" [disabled]="!form.name?.trim()">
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
            <p>Are you sure you want to delete "{{ deletingCategory()?.name }}"?</p>
            <p class="text-warning" *ngIf="(deletingCategory()?.children?.length || 0) > 0">
              This category has {{ deletingCategory()?.children?.length }} subcategories.
            </p>
            <p class="text-warning" *ngIf="(deletingCategory()?.productCount || 0) > 0">
              This category has {{ deletingCategory()?.productCount }} products assigned.
            </p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" (click)="closeDeleteDialog()">Cancel</button>
            <button class="btn btn-danger" (click)="deleteCategoryConfirmed()">Delete</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./categories.component.scss'],
})
export class CategoriesComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly loadingService = inject(LoadingService);
  private readonly notification = inject(NotificationService);

  isLoading = this.loadingService.isLoading;
  categories = signal<CategoryTreeNodeWithChildren[]>([]);
  selectedId = signal<number | null>(null);
  showDialog = signal(false);
  showDeleteDialog = signal(false);
  editingId = signal<number | null>(null);
  deletingCategory = signal<CategoryTreeNodeWithChildren | null>(null);

  form: Partial<CategoryTreeNode> = {};

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.loadingService.show();
    this.api.get<CategoryTreeNode[]>('/catalog/categories').subscribe({
      next: (data) => {
        const tree = this.buildTree(data);
        this.categories.set(tree);
        this.loadingService.hide();
      },
      error: () => {
        // Fallback mock data with proper structure
        const mock: CategoryTreeNodeWithChildren[] = [
          {
            id: 1, name: 'Electronics', slug: 'electronics', description: 'Electronic devices',
            productCount: 42,
            children: [
              { id: 2, name: 'Smartphones', slug: 'smartphones', productCount: 25, children: [], expanded: false },
              { id: 3, name: 'Laptops', slug: 'laptops', productCount: 18, children: [], expanded: false },
            ],
            expanded: true,
          },
          {
            id: 4, name: 'Clothing', slug: 'clothing', description: 'Apparel', productCount: 35,
            children: [], expanded: false,
          },
          {
            id: 5, name: 'Home & Garden', slug: 'home-garden', productCount: 28,
            children: [], expanded: false,
          },
        ];
        this.categories.set(mock);
        this.loadingService.hide();
      },
    });
  }

  buildTree(nodes: CategoryTreeNode[]): CategoryTreeNodeWithChildren[] {
    type NodeMap = Map<number, CategoryTreeNodeWithChildren>;
    const nodeMap: NodeMap = new Map();
    const roots: CategoryTreeNodeWithChildren[] = [];

    nodes.forEach((n) => {
      nodeMap.set(n.id, { ...n, children: [], expanded: false });
    });

    nodes.forEach((n) => {
      const node = nodeMap.get(n.id)!;
      if (n.parentId && nodeMap.has(n.parentId)) {
        nodeMap.get(n.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    });

    return roots;
  }

  getRootNodes(): CategoryTreeNodeWithChildren[] {
    return this.categories();
  }

  toggleNode(node: CategoryTreeNodeWithChildren): void {
    node.expanded = !node.expanded;
    this.categories.set([...this.categories()]);
  }

  selectCategory(node: CategoryTreeNodeWithChildren): void {
    this.selectedId.set(node.id);
  }

  openCreateDialog(): void {
    this.form = { name: '', slug: '', description: '', parentId: null };
    this.editingId.set(null);
    this.showDialog.set(true);
  }

  openEditDialog(node: CategoryTreeNodeWithChildren): void {
    this.form = { ...node, children: undefined };
    this.editingId.set(node.id);
    this.showDialog.set(true);
  }

  closeDialog(): void {
    this.showDialog.set(false);
  }

  saveCategory(): void {
    if (!this.form.name?.trim()) return;

    const payload = {
      name: this.form.name!,
      slug: this.form.slug || this.form.name!.toLowerCase().replace(/\s+/g, '-'),
      description: this.form.description || '',
      parentId: this.form.parentId || null,
    };

    if (this.editingId()) {
      this.api.put('/catalog/categories/' + this.editingId(), payload).subscribe({
        next: () => {
          this.notification.success('Category updated', 'Category has been saved.');
          this.closeDialog();
          this.loadCategories();
        },
        error: () => this.notification.error('Failed', 'Could not update category.'),
      });
    } else {
      this.api.post('/catalog/categories', payload).subscribe({
        next: () => {
          this.notification.success('Category created', 'New category has been added.');
          this.closeDialog();
          this.loadCategories();
        },
        error: () => this.notification.error('Failed', 'Could not create category.'),
      });
    }
  }

  confirmDelete(node: CategoryTreeNodeWithChildren): void {
    this.deletingCategory.set(node);
    this.showDeleteDialog.set(true);
  }

  closeDeleteDialog(): void {
    this.showDeleteDialog.set(false);
    this.deletingCategory.set(null);
  }

  deleteCategoryConfirmed(): void {
    const id = this.deletingCategory()?.id;
    if (!id) return;

    this.api.delete('/catalog/categories/' + id).subscribe({
      next: () => {
        this.notification.success('Category deleted', 'Category has been removed.');
        this.closeDeleteDialog();
        this.loadCategories();
      },
      error: () => this.notification.error('Failed', 'Could not delete category.'),
    });
  }
}

// Extended type with mutable children/expanded for tree operations
interface CategoryTreeNodeWithChildren extends CategoryTreeNode {
  children: CategoryTreeNodeWithChildren[];
  expanded?: boolean;
}
