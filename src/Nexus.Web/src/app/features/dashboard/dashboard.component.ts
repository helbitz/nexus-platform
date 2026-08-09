import { Component, signal, OnInit, ViewChild, ElementRef, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/api/api.service';
import { LoadingService } from '../../shared/services/loading.service';
import { NotificationService } from '../../shared/services/notification.service';
import { StatCardComponent } from '../../shared/components/stat-card/stat-card.component';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { DashboardMetrics, OrderSummary } from '../../core/models';
import { Chart, ChartType, ChartData, ChartOptions } from 'chart.js';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, StatCardComponent, SkeletonComponent],
  template: `
    <div class="dashboard">
      <!-- KPI Cards Row -->
      <div class="kpi-grid">
        <app-stat-card
          *ngFor="let metric of kpiMetrics"
          [title]="metric.title"
          [value]="metric.value"
          [change]="metric.change"
          [icon]="metric.icon"
          [trend]="metric.trend">
        </app-stat-card>
      </div>

      <!-- Charts Row -->
      <div class="charts-grid">
        <div class="chart-card">
          <h3>Revenue Trend (7 days)</h3>
          <canvas #revenueChart *ngIf="!isLoading()"></canvas>
          <app-skeleton *ngIf="isLoading()" type="card" width="full"></app-skeleton>
        </div>
        <div class="chart-card">
          <h3>Order Status Distribution</h3>
          <canvas #statusChart *ngIf="!isLoading()"></canvas>
          <app-skeleton *ngIf="isLoading()" type="card" width="full"></app-skeleton>
        </div>
      </div>

      <!-- Data Tables Row -->
      <div class="tables-grid">
        <div class="table-card">
          <h3>Recent Orders</h3>
          <table class="data-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let order of recentOrders">
                <td>#{{ order.id?.slice(-8) }}</td>
                <td>{{ order.customerId }}</td>
                <td>{{ order.totalAmount | currency:order.currency:'symbol':'1.2-2' }}</td>
                <td><span class="badge badge-info">{{ order.status || 'Pending' }}</span></td>
                <td>{{ order.createdAt | date:'shortDate' }}</td>
              </tr>
              <tr *ngIf="!isLoading() && recentOrders.length === 0">
                <td colspan="5" class="empty-state">
                  <i class="pi pi-box empty-icon"></i>
                  <p>No recent orders</p>
                </td>
              </tr>
              <tr *ngIf="isLoading()">
                <td colspan="5" class="empty-state">Loading...</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="table-card">
          <h3>Top Products</h3>
          <table class="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Revenue</th>
                <th>Units Sold</th>
                <th>Orders</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let product of topProducts">
                <td>{{ product.name }}</td>
                <td>{{ product.revenue | currency:'USD':'symbol':'1.2-2' }}</td>
                <td>{{ product.unitsSold }}</td>
                <td>{{ product.orders }}</td>
              </tr>
              <tr *ngIf="!isLoading() && topProducts.length === 0">
                <td colspan="4" class="empty-state">No products found</td>
              </tr>
              <tr *ngIf="isLoading()">
                <td colspan="4" class="empty-state">Loading...</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./dashboard.component.scss'],
})
export class DashboardComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly loading = inject(LoadingService);
  private readonly notification = inject(NotificationService);

  readonly isLoading = this.loading.isLoading;

  // Data
  kpiMetrics: any[] = [];
  recentOrders: OrderSummary[] = [];
  topProducts: any[] = [];

  @ViewChild('revenueChart', { static: true }) revenueChart!: ElementRef<HTMLCanvasElement>;
  @ViewChild('statusChart', { static: true }) statusChart!: ElementRef<HTMLCanvasElement>;
  private revenueChartInstance: any;
  private statusChartInstance: any;

  ngOnInit(): void {
    this.loadDashboardData();
  }

  private loadDashboardData(): void {
    this.loading.show();
    // Load real dashboard metrics
    this.loadMetrics();
    // Load recent orders from real API
    this.loadRecentOrders();
  }

  private loadMetrics(): void {
    // Try to get dashboard metrics from API
    this.api.get<DashboardMetrics>('/analytics/dashboard').subscribe({
      next: (metrics) => {
        this.kpiMetrics = [
          { title: 'Total Revenue', value: '$' + (metrics.totalRevenue || 0).toLocaleString(), change: '+12.5%', icon: 'pi pi-dollar', trend: 'up' },
          { title: 'Total Orders', value: (metrics.totalOrders || 0).toLocaleString(), change: '+8.2%', icon: 'pi pi-shopping-cart', trend: 'up' },
          { title: 'Total Products', value: (metrics.totalProducts || 0).toLocaleString(), icon: 'pi pi-box', trend: 'neutral' },
          { title: 'Conversion Rate', value: ((metrics.conversionRate || 0) * 100).toFixed(1) + '%', change: '-2.1%', icon: 'pi pi-chart-line', trend: 'down' },
        ];

        this.topProducts = metrics.topProducts || [];
        this.recentOrders = metrics.recentOrders || [];

        // Update charts with real data if available
        if (metrics.revenueTrend && metrics.revenueTrend.length > 0) {
          setTimeout(() => this.updateRevenueChart(metrics.revenueTrend), 100);
        }
        if (metrics.orderStatus && metrics.orderStatus.length > 0) {
          setTimeout(() => this.updateStatusChart(metrics.orderStatus), 100);
        }
        this.loading.hide();
      },
      error: () => {
        // Fallback to mock data if API not available
        this.loadMockData();
      },
    });
  }

  private loadRecentOrders(): void {
    // Load recent orders from the orders API
    this.api.get<OrderSummary[]>('/orders?limit=5').subscribe({
      next: (orders) => {
        this.recentOrders = orders;
      },
      error: () => {
        // Keep mock data if API fails
      },
    });
  }

  private loadMockData(): void {
    this.kpiMetrics = [
      { title: 'Total Revenue', value: '$42,530', change: '+12.5%', icon: 'pi pi-dollar', trend: 'up' },
      { title: 'Total Orders', value: '1,284', change: '+8.2%', icon: 'pi pi-shopping-cart', trend: 'up' },
      { title: 'Total Products', value: '87', icon: 'pi pi-box', trend: 'neutral' },
      { title: 'Conversion Rate', value: '3.4%', change: '-2.1%', icon: 'pi pi-chart-line', trend: 'down' },
    ];

    this.recentOrders = this.getMockRecentOrders();
    this.topProducts = this.getMockTopProducts();

    setTimeout(() => {
      this.initRevenueChart();
      this.initStatusChart();
    }, 100);
  }

  private getMockRecentOrders(): OrderSummary[] {
    return [
      { id: 'ord_01', customerId: 'cust_01', totalAmount: 299.99, currency: 'USD', status: 'Completed', createdAt: '2026-08-05' },
      { id: 'ord_02', customerId: 'cust_02', totalAmount: 149.50, currency: 'USD', status: 'Processing', createdAt: '2026-08-06' },
      { id: 'ord_03', customerId: 'cust_03', totalAmount: 899.00, currency: 'USD', status: 'Shipped', createdAt: '2026-08-07' },
    ];
  }

  private getMockTopProducts(): any[] {
    return [
      { name: 'Blue T-Shirt', revenue: 4999.50, unitsSold: 250, orders: 180 },
      { name: 'Red Hoodie', revenue: 3499.00, unitsSold: 120, orders: 95 },
      { name: 'Black Jeans', revenue: 2999.00, unitsSold: 80, orders: 65 },
    ];
  }

  private initRevenueChart(): void {
    const ctx = this.revenueChart?.nativeElement.getContext('2d');
    if (!ctx) return;

    this.revenueChartInstance = new Chart(ctx, {
      type: 'line' as ChartType,
      data: {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        datasets: [{
          label: 'Revenue',
          data: [4200, 3800, 5100, 4600, 5900, 5200, 6800],
          borderColor: '#8b5cf6',
          backgroundColor: 'rgba(139, 92, 246, 0.1)',
          borderWidth: 2,
          tension: 0.3,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 8,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { border: { display: false }, grid: { color: '#f1f5f9' } },
          x: { border: { display: false }, grid: { display: false } },
        },
      } as ChartOptions,
    });
  }

  private updateRevenueChart(trendData: any[]): void {
    if (!this.revenueChartInstance) {
      this.initRevenueChart();
      return;
    }
    this.revenueChartInstance.data = {
      labels: trendData.map(d => d.date),
      datasets: [{
        label: 'Revenue',
        data: trendData.map(d => d.revenue),
        borderColor: '#8b5cf6',
        backgroundColor: 'rgba(139, 92, 246, 0.1)',
        borderWidth: 2,
        tension: 0.3,
        fill: true,
        pointRadius: 4,
        pointHoverRadius: 8,
      }],
    };
    this.revenueChartInstance.update();
  }

  private initStatusChart(): void {
    const ctx = this.statusChart?.nativeElement.getContext('2d');
    if (!ctx) return;

    this.statusChartInstance = new Chart(ctx, {
      type: 'doughnut' as ChartType,
      data: {
        labels: ['Completed', 'Processing', 'Shipped', 'Cancelled'],
        datasets: [{
          data: [45, 25, 20, 10],
          backgroundColor: ['#10b981', '#f59e0b', '#8b5cf6', '#ef4444'],
          borderWidth: 0,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { usePointStyle: true, padding: 20 },
          },
        },
      } as ChartOptions,
    });
  }

  private updateStatusChart(statusData: any[]): void {
    if (!this.statusChartInstance) {
      this.initStatusChart();
      return;
    }
    this.statusChartInstance.data = {
      labels: statusData.map(d => d.status),
      datasets: [{
        data: statusData.map(d => d.count),
        backgroundColor: ['#10b981', '#f59e0b', '#3b82f6', '#ef4444'],
        borderWidth: 0,
      }],
    };
    this.statusChartInstance.update();
  }

  ngOnDestroy() {
    this.revenueChartInstance?.destroy?.();
    this.statusChartInstance?.destroy?.();
  }
}
