import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../../core/api/api.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { LoadingService } from '../../../shared/services/loading.service';

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="order-detail-page" *ngIf="order(); else loading">
      <div class="page-header">
        <div>
          <h1>Order #{{ (order()?.id || '').slice(-8) }}</h1>
          <p class="subtitle">Status: 
            <span class="badge" 
                  [class.badge-info]="order()?.status === 'Processing'"
                  [class.badge-success]="order()?.status === 'Completed'"
                  [class.badge-warning]="order()?.status === 'Shipped'"
                  [class.badge-neutral]="order()?.status === 'Pending'">
              {{ order()?.status || 'Pending' }}
            </span>
          </p>
        </div>
        <button class="btn btn-secondary" [routerLink]="['/orders']">
          <i class="pi pi-arrow-left"></i> Back to Orders
        </button>
      </div>

      <div class="order-grid">
        <div class="order-section">
          <h2>Customer Information</h2>
          <div class="info-grid">
            <div><strong>Customer ID:</strong> {{ order()?.customerId }}</div>
            <div><strong>Total:</strong> {{ order()?.totalAmount | currency:order()?.currency:'symbol':'1.2-2' }}</div>
            <div><strong>Created:</strong> {{ order()?.createdAt | date:'medium' }}</div>
          </div>
        </div>

        <div class="order-section" *ngIf="order()?.shippingAddress">
          <h2>Shipping Address</h2>
          <div class="info-grid">
            <div>{{ order()?.shippingAddress?.street }}</div>
            <div>{{ order()?.shippingAddress?.city }}, {{ order()?.shippingAddress?.state }} {{ order()?.shippingAddress?.postalCode }}</div>
            <div>{{ order()?.shippingAddress?.country }}</div>
          </div>
        </div>

        <div class="order-section">
          <h2>Line Items</h2>
          <table class="data-table">
            <thead>
              <tr>
                <th>Product ID</th>
                <th>SKU</th>
                <th>Quantity</th>
                <th>Unit Price</th>
                <th class="text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let item of order()?.lineItems">
                <td>{{ item?.productId }}</td>
                <td>{{ item?.sku || item?.productSku }}</td>
                <td>{{ item?.quantity }}</td>
                <td>{{ item?.unitPrice | currency:'USD':'symbol':'1.2-2' }}</td>
                <td class="text-right">{{ (item?.quantity || 0) * (item?.unitPrice || 0) | currency:'USD':'symbol':'1.2-2' }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colspan="4" class="text-right"><strong>Total:</strong></td>
                <td class="text-right"><strong>{{ order()?.totalAmount | currency:order()?.currency:'symbol':'1.2-2' }}</strong></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>

    <ng-template #loading>
      <div class="empty-state">
        <i class="pi pi-spinner pi-spin" style="font-size: 2rem;"></i>
        <p>Loading order...</p>
      </div>
    </ng-template>
  `,
  styleUrls: ['./order-detail.component.scss'],
})
export class OrderDetailComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly loading = inject(LoadingService);
  private readonly notification = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);

  order = signal<any>(null);

  ngOnInit(): void {
    // Use the router param so the component works with both path-based routing
    // (dev/gateway) and hash routing (static GitHub Pages demo).
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadOrder(id);
    }
  }

  private loadOrder(id: string): void {
    this.loading.show();
    this.api.get<any>('/orders/' + id).subscribe({
      next: (order) => {
        this.order.set(order);
        this.loading.hide();
      },
      error: () => {
        this.notification.error('Failed to load order', 'Could not load order details.');
        this.loading.hide();
      },
    });
  }
}
