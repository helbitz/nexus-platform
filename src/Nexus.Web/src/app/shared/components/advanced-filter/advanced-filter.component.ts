import { Component, signal, Input, Output, EventEmitter, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface FilterOption {
  label: string;
  value: string;
}

export interface FilterConfig {
  field: string;
  label: string;
  type: 'text' | 'select' | 'range' | 'date';
  options?: FilterOption[];
  placeholder?: string;
}

@Component({
  selector: 'app-advanced-filter',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="advanced-filter">
      <!-- Active Filters -->
      <div class="active-filters" *ngIf="activeFilters().length > 0">
        <span class="filter-tag" *ngFor="let filter of activeFilters(); let i = index">
          {{ getFilterLabel(filter) }}
          <button (click)="removeFilter(i)" aria-label="Remove filter">
            <i class="pi pi-times"></i>
          </button>
        </span>
      </div>

      <!-- Filter Panel -->
      <div class="filter-panel" [class.active]="showFilters()">
        <div class="filter-row" *ngFor="let config of filters; let i = index">
          <label>{{ config.label }}</label>
          <input
            *ngIf="config.type === 'text'"
            type="text"
            [placeholder]="config.placeholder || 'Enter value...'"
            [ngModel]="filterValues()[config.field] || ''"
            (ngModelChange)="onFilterValueChange(config.field, $event)"
            (input)="onFilterChange()" />

          <select
            *ngIf="config.type === 'select'"
            [ngModel]="filterValues()[config.field] || ''"
            (ngModelChange)="onFilterValueChange(config.field, $event)"
            (change)="onFilterChange()">
            <option value="">All</option>
            <option *ngFor="let opt of config.options" [ngValue]="opt.value">
              {{ opt.label }}
            </option>
          </select>

          <div *ngIf="config.type === 'range'" class="range-inputs">
            <input type="number" placeholder="Min"
                   [ngModel]="filterRanges()[config.field]?.min || ''"
                   (ngModelChange)="onRangeChange(config.field, 'min', $event)"
                   (input)="onFilterChange()" />
            <input type="number" placeholder="Max"
                   [ngModel]="filterRanges()[config.field]?.max || ''"
                   (ngModelChange)="onRangeChange(config.field, 'max', $event)"
                   (input)="onFilterChange()" />
          </div>
        </div>

        <div class="filter-actions">
          <button class="btn btn-sm btn-secondary" (click)="resetFilters()">Reset</button>
          <button class="btn btn-sm btn-primary" (click)="applyFilters()">Apply</button>
        </div>
      </div>

      <!-- Filter Toggle -->
      <button class="btn btn-sm btn-secondary" (click)="toggleFilters()"
              [class.btn-primary]="activeFilters().length > 0">
        <i class="pi pi-filter"></i>
        <span *ngIf="activeFilters().length > 0">({{ activeFilters().length }})</span>
      </button>

      <!-- Export Button -->
      <button class="btn btn-sm btn-secondary" (click)="onExport()">
        <i class="pi pi-file-export"></i> Export
      </button>
    </div>
  `,
  styleUrls: ['./advanced-filter.component.scss'],
})
export class AdvancedFilterComponent {
  private filterValuesSignal = signal<Record<string, string>>({});
  private filterRangesSignal = signal<Record<string, { min: number | null; max: number | null }>>({});

  @Input() filters: FilterConfig[] = [];
  @Input() data: unknown[] = [];

  @Output() filtersChange = new EventEmitter<Record<string, string>>();
  @Output() export = new EventEmitter<void>();

  showFilters = signal(false);

  activeFilters = computed(() => {
    const values = this.filterValuesSignal();
    return Object.entries(values).filter(([_, v]) => v !== '' && v !== null && v !== undefined);
  });

  filterValues = this.filterValuesSignal.asReadonly();
  filterRanges = this.filterRangesSignal.asReadonly();

  toggleFilters(): void {
    this.showFilters.set(!this.showFilters());
  }

  onFilterChange(): void {
    // Emit filter changes
  }

  onFilterValueChange(field: string, value: string): void {
    this.filterValuesSignal.update((current) => ({ ...current, [field]: value }));
  }

  onRangeChange(field: string, minMax: 'min' | 'max', value: number | null): void {
    this.filterRangesSignal.update((current) => ({
      ...current,
      [field]: {
        min: minMax === 'min' ? value : current[field]?.min || null,
        max: minMax === 'max' ? value : current[field]?.max || null,
      },
    }));
  }

  resetFilters(): void {
    this.filterValuesSignal.set({});
    this.filterRangesSignal.set({});
    this.showFilters.set(false);
    this.filtersChange.emit({});
  }

  applyFilters(): void {
    this.filtersChange.emit(this.filterValuesSignal());
    this.showFilters.set(false);
  }

  onExport(): void {
    this.export.emit();
  }

  removeFilter(index: number): void {
    const active = this.activeFilters();
    const entry = active[index];
    const current = { ...this.filterValuesSignal() };
    delete current[entry[0]];
    this.filterValuesSignal.set(current);
    this.filtersChange.emit(current);
  }

  getFilterLabel(filter: [string, string]): string {
    const config = this.filters.find((f) => f.field === filter[0]);
    if (config && config.type === 'select' && config.options) {
      const opt = config.options.find((o: FilterOption) => o.value === filter[1]);
      return opt ? `${config.label}: ${opt.label}` : filter[0];
    }
    return `${filter[0]}: ${filter[1]}`;
  }
}
