import { Component, signal, OnInit, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api/api.service';
import { LoadingService } from '../../shared/services/loading.service';
import { NotificationService } from '../../shared/services/notification.service';

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="orders-page">
      <div class="page-header">
        <div>
          <h1>Orders</h1>
          <p class="subtitle">Track and manage customer orders</p>
        </div>
        <button class="btn btn-primary" (click)="openCreateDialog()">
          <i class="pi pi-plus"></i> Create Order
        </button>
      </div>

      <div class="view-toggle">
        <button class="btn" [class.btn-active]="viewMode() === 'kanban'" (click)="setView('kanban')">
          <i class="pi pi-th-large"></i> Board
        </button>
        <button class="btn" [class.btn-active]="viewMode() === 'table'" (click)="setView('table')">
          <i class="pi pi-table"></i> Table
        </button>
      </div>

      <!-- Kanban Board View -->
      <div class="kanban-board" *ngIf="viewMode() === 'kanban'">
        <div class="kanban-column" *ngFor="let column of kanbanColumns()">
          <div class="column-header" [class]="'status-' + column.status">
            <h3>{{ column.title }}</h3>
            <span class="count">{{ column.orders.length }}</span>
          </div>
          <div class="column-content" (dragover)="onDragOver($event)" (drop)="onDrop($event, column.status)">
            <div class="order-card" 
                 *ngFor="let order of column.orders"
                 [class.selected]="order.selected"
                 (click)="selectOrder(order)"
                 draggable="true"
                 (dragstart)="onDragStart(order)">
              <div class="order-header">
                <span class="order-id">#{{ order.id }}</span>
                <span class="order-total">{{ order.totalAmount }} {{ order.currency }}</span>
              </div>
              <div class="order-customer">
                {{ order.customerId }}
              </div>
              <div class="order-items">
                <span *ngFor="let item of order.lineItems?.slice(0, 2); let i = index">
                  {{ item.quantity }}x {{ item.itemSku?.value }}
                </span>
                <span *ngIf="(order.lineItems?.length || 0) > 2" class="more">
                  +{{ order.lineItems!.length - 2 }} more
                </span>
              </div>
              <div class="order-footer">
                <span class="order-date">{{ order.createdAt | date:'shortDate' }}</span>
                <button class="btn btn-ghost btn-xs" title="View details" (click)="viewOrder(order); $event.stopPropagation()">
                  <i class="pi pi-eye"></i>
                </button>
              </div>
            </div>
            <div class="column-drop-zone" *ngIf="column.orders.length === 0">
              <i class="pi pi-dropzone"></i>
            </div>
          </div>
        </div>
      </div>

      <!-- Table View -->
      <div class="table-view" *ngIf="viewMode() === 'table'">
        <table class="data-table">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Customer</th>
              <th>Amount</th>
              <th>Payment</th>
              <th>Status</th>
              <th>Date</th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let order of orders()">
              <td><strong>#{{ order.id | slice:0:8 }}...</strong></td>
              <td>{{ order.customerId | slice:0:8 }}...</td>
              <td>{{ order.totalAmount }} {{ order.currency }}</td>
              <td>{{ order.selectedPaymentMethod }}</td>
              <td>
                <span class="badge badge-info">{{ order.status }}</span>
              </td>
              <td>{{ order.createdAt | date:'shortDate' }}</td>
              <td class="text-right">
                <button class="btn btn-ghost btn-sm" (click)="viewOrder(order)">
                  <i class="pi pi-eye"></i>
                </button>
              </td>
            </tr>
            <tr *ngIf="!loading() && orders().length === 0">
              <td colspan="7" class="empty-state">No orders found.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Order Detail Dialog -->
      <div class="modal-overlay" *ngIf="showDetailDialog()">
        <div class="modal modal-lg">
          <div class="modal-header">
            <h3>Order #{{ selectedOrder()?.id | slice:0:8 }}...</h3>
            <button class="modal-close" (click)="closeDetailDialog()">
              <i class="pi pi-times"></i>
            </button>
          </div>
          <div class="modal-body" *ngIf="selectedOrder()">
            <div class="order-detail-grid">
              <!-- Left Column -->
              <div class="detail-section">
                <h4>Customer Information</h4>
                <p><strong>ID:</strong> {{ selectedOrder()?.customerId }}</p>
                <p><strong>Name:</strong> Customer #{{ selectedOrder()?.customerId | slice:0:8 }}</p>
              </div>

              <div class="detail-section">
                <h4>Shipping Address</h4>
                <p>{{ selectedOrder()?.lineItems?.[0]?.productId }}</p>
              </div>

              <div class="detail-section">
                <h4>Payment</h4>
                <p><strong>Method:</strong> {{ selectedOrder()?.selectedPaymentMethod }}</p>
                <p><strong>Status:</strong> <span class="badge badge-info">{{ selectedOrder()?.status }}</span></p>
              </div>

              <div class="detail-section">
                <h4>Order Summary</h4>
                <table class="summary-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Qty</th>
                      <th class="text-right">Price</th>
                      <th class="text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr *ngFor="let item of selectedOrder()?.lineItems">
                      <td>{{ item.itemSku?.value }}</td>
                      <td>{{ item.quantity }}</td>
                      <td class="text-right">{{ item.unitPrice }}</td>
                      <td class="text-right">{{ item.quantity * item.unitPrice }}</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colspan="3" class="text-right"><strong>Total:</strong></td>
                      <td class="text-right">
                        <strong>{{ selectedOrder()?.totalAmount }} {{ selectedOrder()?.currency }}</strong>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" (click)="closeDetailDialog()">Close</button>
          </div>
        </div>
      </div>

      <!-- Create Order Modal -->
      <div class="modal-overlay" *ngIf="showCreateDialog()">
        <div class="modal">
          <div class="modal-header">
            <h3>Create New Order</h3>
            <button class="modal-close" (click)="closeCreateDialog()">
              <i class="pi pi-times"></i>
            </button>
          </div>
          <div class="modal-body">
            <div class="form-grid">
              <div class="form-group">
                <label>Customer ID *</label>
                <input type="text" [(ngModel)]="orderForm.customerId" 
                       placeholder="e.g. 11111111-1111-1111-1111-111111111111" />
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Street *</label>
                  <input type="text" [(ngModel)]="orderForm.street" placeholder="123 Main St" />
                </div>
                <div class="form-group">
                  <label>City *</label>
                  <input type="text" [(ngModel)]="orderForm.city" placeholder="Tel Aviv" />
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>State</label>
                  <input type="text" [(ngModel)]="orderForm.state" />
                </div>
                <div class="form-group">
                  <label>Postal Code *</label>
                  <input type="text" [(ngModel)]="orderForm.postalCode" />
                </div>
              </div>
              <div class="form-group">
                <label>Country *</label>
                <input type="text" [(ngModel)]="orderForm.country" placeholder="IL" />
              </div>
              <div class="form-group">
                <label>Payment Method *</label>
                <select [(ngModel)]="orderForm.paymentMethod">
                  <option value="CreditCard">Credit Card</option>
                  <option value="PayPal">PayPal</option>
                  <option value="BankTransfer">Bank Transfer</option>
                </select>
              </div>

              <div class="form-group" style="margin-top: 1rem;">
                <label>Line Items</label>
                <table class="items-table">
                  <thead>
                    <tr>
                      <th>Product ID</th>
                      <th>SKU</th>
                      <th>Qty</th>
                      <th>Unit Price</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr *ngFor="let item of orderForm.items; let i = index">
                      <td><input type="number" [(ngModel)]="item.productId" /></td>
                      <td><input type="text" [(ngModel)]="item.sku" /></td>
                      <td><input type="number" [(ngModel)]="item.quantity" min="1" /></td>
                      <td><input type="number" [(ngModel)]="item.unitPrice" step="0.01" /></td>
                      <td>
                        <button class="btn btn-ghost btn-sm btn-danger" (click)="removeItem(i)">
                          <i class="pi pi-trash"></i>
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
                <button class="btn btn-secondary btn-sm" (click)="addItem()">
                  <i class="pi pi-plus"></i> Add Item
                </button>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-ghost" (click)="closeCreateDialog()">Cancel</button>
            <button class="btn btn-primary" (click)="createOrder()" [disabled]="loading()">
              <span *ngIf="loading()">Creating...</span>
              <span *ngIf="!loading()">Create Order</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./orders.component.scss'],
})
export class OrdersComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly loadingService = inject(LoadingService);
  private readonly notification = inject(NotificationService);

  viewMode = signal<'kanban' | 'table'>('kanban');
  orders = signal<any[]>([]);
  loading = this.loadingService.isLoading;
  selectedOrderData = signal<any>(null);
  showDetailDialog = signal(false);
  showCreateDialog = signal(false);
  draggedOrder: any = null;

  orderForm = {
    customerId: '11111111-1111-1111-1111-111111111111',
    street: '1 Main St',
    city: 'Tel Aviv',
    state: 'TA',
    postalCode: '67001',
    country: 'IL',
    paymentMethod: 'CreditCard',
    items: [{ productId: 1, sku: 'TEST-1', quantity: 1, unitPrice: 19.99 }],
  };

  private readonly columnDefinitions = [
    { title: 'Pending', status: 'pending' },
    { title: 'Processing', status: 'processing' },
    { title: 'Shipped', status: 'shipped' },
    { title: 'Delivered', status: 'delivered' },
    { title: 'Cancelled', status: 'cancelled' },
  ];

  // Derived from the orders signal so the zoneless app re-renders the board
  // when the list changes; plain arrays mutated outside a signal are invisible
  // to Angular's change detection (the columns previously always showed 0).
  readonly kanbanColumns = computed(() =>
    this.columnDefinitions.map((column) => ({
      ...column,
      orders: this.orders().filter((order) => order.status === column.status),
    }))
  );

  selectedOrder = this.selectedOrderData.asReadonly();

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    this.loadingService.show();
    this.api.get<any[]>('/orders').subscribe({
      next: (data) => {
        // Map to orders with status
        const mapped = data.map((o, i) => ({
          ...o,
          status: o.status || ['pending', 'processing', 'shipped'][i % 3],
        }));
        this.orders.set(mapped);
        this.loadingService.hide();
      },
      error: () => this.loadingService.hide(),
    });
  }

  setView(mode: 'kanban' | 'table'): void {
    this.viewMode.set(mode);
  }

  selectOrder(order: any): void {
    this.orders.update((current) =>
      current.map((o) => ({ ...o, selected: o.id === order.id }))
    );
  }

  viewOrder(order: any): void {
    this.loadingService.show();
    this.api.get<any>('/orders/' + order.id).subscribe({
      next: (fullOrder) => {
        this.selectedOrderData.set(fullOrder);
        this.showDetailDialog.set(true);
        this.loadingService.hide();
      },
      error: () => {
        // Fallback to the order data we already have
        this.selectedOrderData.set(order);
        this.showDetailDialog.set(true);
        this.loadingService.hide();
      },
    });
  }

  closeDetailDialog(): void {
    this.showDetailDialog.set(false);
    this.selectedOrderData.set(null);
  }

  openCreateDialog(): void {
    this.orderForm = {
      customerId: '11111111-1111-1111-1111-111111111111',
      street: '1 Main St',
      city: 'Tel Aviv',
      state: 'TA',
      postalCode: '67001',
      country: 'IL',
      paymentMethod: 'CreditCard',
      items: [{ productId: 1, sku: 'TEST-1', quantity: 1, unitPrice: 19.99 }],
    };
    this.showCreateDialog.set(true);
  }

  closeCreateDialog(): void {
    this.showCreateDialog.set(false);
  }

  addItem(): void {
    this.orderForm.items.push({ productId: 0, sku: '', quantity: 1, unitPrice: 0 });
  }

  removeItem(index: number): void {
    if (this.orderForm.items.length > 1) {
      this.orderForm.items.splice(index, 1);
    }
  }

  createOrder(): void {
    this.loadingService.show();
    this.api.post('/orders', this.orderForm).subscribe({
      next: () => {
        this.notification.success('Order created', 'New order has been placed successfully.');
        this.closeCreateDialog();
        this.loadOrders();
      },
      error: (err) => {
        this.loadingService.hide();
        this.notification.error('Order failed', err?.error?.message ?? 'Could not create the order.');
      },
    });
  }

  // Kanban drag-drop handlers
  onDragStart(order: any): void {
    this.draggedOrder = order;
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  onDrop(event: DragEvent, status: string): void {
    event.preventDefault();
    if (this.draggedOrder) {
      this.draggedOrder.status = status;
      // Update status via API
      this.api.put('/orders/' + this.draggedOrder.id + '/status', { status }).subscribe({
        next: () => {
          this.loadOrders();
          this.notification.info('Order updated', 'Order status changed to ' + status + '.');
        },
        error: (err) => {
          this.loadOrders();
          this.notification.error('Update failed', err?.error?.message ?? 'Could not change the order status.');
        },
      });
      this.draggedOrder = null;
    }
  }
}
