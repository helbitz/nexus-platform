// ============== Shared Models ==============

export interface TokenResponse {
  token: string;
}

// ============== Catalog Models ==============

export interface Price {
  amount: number;
  currencyCode: string;
}

export interface ProductSummary {
  id: number;
  name: string;
  sku?: string | null;
  price: Price;
  status?: string;
  imageUrl?: string | null;
  category?: string | null;
  brand?: string | null;
}

export interface CatalogProduct {
  id: number;
  name: string;
  slug?: string | null;
  price?: { amount: number; currencyCode: string };
  variants?: unknown[];
}

export interface ProductDetail {
  id: number;
  name: string;
  slug: string;
  tenantId: string;
  price: {
    amount: number;
    currencyCode: string;
  };
  variants: ProductVariant[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductVariant {
  name: string;
  attributeName: string;
  attributeValue: string;
  variantSku: {
    value: string;
  };
}

export interface Brand {
  id: number;
  name: string;
  slug: string;
  logo?: string | null;
  productCount?: number;
  createdAt?: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  parentId?: number | null;
  productCount?: number;
  children?: Category[];
}

export interface CategoryTreeNode {
  id: number;
  name: string;
  slug?: string;
  description?: string | null;
  parentId?: number | null;
  children?: CategoryTreeNode[];
  productCount?: number;
  tenantId?: string;
}

export interface Collection {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  products?: ProductSummary[];
}

export interface ProductAttribute {
  id: number;
  name: string;
  tenantId: string;
}

export interface SearchResult {
  id: number;
  name: string;
  slug: string;
  priceAmount: number;
  currencyCode: string;
  tenantId: string;
}

// ============== Order Models ==============

export interface OrderSummaryLineItem {
  productId: number;
  itemSku: { value: string };
  quantity: number;
}

export interface OrderSummary {
  id: string;
  customerId: string;
  totalAmount: number;
  currency: string;
  shippingCity?: string;
  paymentMethod?: string;
  selectedPaymentMethod?: string;
  status?: string;
  createdAt?: string;
  lineItems?: OrderSummaryLineItem[];
}

export interface OrderDetail {
  id: string;
  customerId: string;
  totalAmount: number;
  currency: string;
  shippingAddress: {
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  selectedPaymentMethod: string;
  lineItems: OrderLineItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface OrderLineItem {
  productId: number;
  itemSku?: { value: string };
  sku?: string;
  productSku: string;
  quantity: number;
  unitPrice: number;
  currencyCode: string;
  subtotal: number;
}

export interface OrderLineItemDto {
  productId: number;
  sku: string;
  quantity: number;
  unitPrice: number;
}

// ============== Analytics Models ==============

export interface RevenueMetric {
  date: string;
  revenue: number;
  orders: number;
  avgOrderValue: number;
}

export interface ProductPerformance {
  id: number;
  name: string;
  revenue: number;
  unitsSold: number;
  orders: number;
}

export interface OrderStatusDistribution {
  status: string;
  count: number;
  percentage: number;
}

export interface DashboardMetrics {
  totalRevenue: number;
  totalOrders: number;
  totalProducts: number;
  totalCustomers: number;
  conversionRate: number;
  revenueTrend: RevenueMetric[];
  topProducts: ProductPerformance[];
  orderStatus: OrderStatusDistribution[];
  recentOrders: OrderSummary[];
}

// ============== Customer Models (Future) ==============

export interface CustomerSummary {
  id: string;
  name: string;
  email: string;
  totalOrders: number;
  totalSpent: number;
  lastActive: string;
}

// ============== API Response Wrapper ==============

export interface ApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
}

// ============== Notification Model ==============

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface NotificationConfig {
  type: NotificationType;
  title: string;
  message: string;
  duration?: number;
}

// ============== Table Column Model ==============

export interface TableColumn {
  field: string;
  header: string;
  sortable?: boolean;
  filterable?: boolean;
  type?: 'text' | 'number' | 'currency' | 'date' | 'status' | 'badge';
  width?: string;
}
