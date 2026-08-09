import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface TreeNode {
  id: number;
  name: string;
  slug?: string;
  description?: string | null;
  parentId?: number | null;
  productCount?: number;
  children: TreeNode[];
  expanded?: boolean;
  tenantId?: string;
}

@Component({
  selector: 'app-category-tree-node',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="tree-node-item" [style.padding-left]="level * 1.5 + 'rem'">
      <div class="tree-node-content">
        <button 
          class="tree-expand-btn"
          *ngIf="node.children?.length"
          (click)="onToggle()">
          <i class="pi" [class.pi-chevron-right]="!node.expanded" [class.pi-chevron-down]="node.expanded"></i>
        </button>
        <span class="tree-spacer" *ngIf="!node.children?.length"></span>

        <div class="tree-node-main" (dblclick)="onSelect()">
          <span 
            class="tree-node-name"
            [class.selected]="selectedId === node.id">
            {{ node.name }}
          </span>
          <span class="tree-node-meta" *ngIf="node.slug">
            /{{ node.slug }}
          </span>
        </div>

        <div class="tree-node-badge" *ngIf="node.productCount !== undefined">
          <span class="badge badge-neutral">{{ node.productCount }} products</span>
        </div>

        <div class="tree-node-actions">
          <button class="tree-action-btn" title="Edit" (click)="onEdit()">
            <i class="pi pi-pencil"></i>
          </button>
          <button class="tree-action-btn" title="Delete" (click)="onDelete()">
            <i class="pi pi-trash"></i>
          </button>
        </div>
      </div>

      <div *ngIf="node.expanded && node.children?.length">
        <app-category-tree-node
          *ngFor="let child of node.children"
          [node]="child"
          [level]="level + 1"
          [selectedId]="selectedId"
          (toggle)="onToggleChild($event)"
          (select)="onSelectChild($event)"
          (edit)="onEditChild($event)"
          (delete)="onDeleteChild($event)">
        </app-category-tree-node>
      </div>
    </div>
  `,
  styleUrls: ['./category-tree-node.component.scss'],
})
export class CategoryTreeNodeComponent {
  @Input() node!: TreeNode;
  @Input() level: number = 0;
  @Input() selectedId: number | null = null;

  @Output() toggle = new EventEmitter<TreeNode>();
  @Output() select = new EventEmitter<TreeNode>();
  @Output() edit = new EventEmitter<TreeNode>();
  @Output() delete = new EventEmitter<TreeNode>();

  onToggle(): void { this.toggle.emit(this.node); }
  onSelect(): void { this.select.emit(this.node); }
  onEdit(): void { this.edit.emit(this.node); }
  onDelete(): void { this.delete.emit(this.node); }

  onToggleChild(node: TreeNode): void { this.toggle.emit(node); }
  onSelectChild(node: TreeNode): void { this.select.emit(node); }
  onEditChild(node: TreeNode): void { this.edit.emit(node); }
  onDeleteChild(node: TreeNode): void { this.delete.emit(node); }
}
