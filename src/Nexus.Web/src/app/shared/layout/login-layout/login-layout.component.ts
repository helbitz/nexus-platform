import { Component } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-login-layout',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-wrapper">
      <div class="login-container">
        <div class="login-branding">
          <div class="logo">
            <span class="logo-icon">⚡</span>
            <span class="logo-text">Nexus Platform</span>
          </div>
          <p class="tagline">Cloud-native e-commerce management console</p>
        </div>

        <div class="login-card">
          <h2>Welcome Back</h2>
          <p class="subtitle">Sign in to access the Nexus platform</p>

          <div class="dev-login">
            <p class="dev-hint">Development mode — get a dev JWT token:</p>

            <div class="form-row">
              <input type="text" [(ngModel)]="sub" placeholder="User ID (sub)" />
            </div>
            <div class="form-row">
              <input type="text" [(ngModel)]="tenant" placeholder="Tenant ID" />
            </div>

            <button class="login-btn" (click)="login()">
              <span>Get Dev Token</span>
            </button>

            <button class="login-btn secondary" (click)="loginWithDefaults()">
              <span>Use Defaults (user-123 / default tenant)</span>
            </button>
          </div>

          <div class="divider">
            <span>Or sign in with</span>
          </div>

          <div class="social-login">
            <button class="social-btn google">
              <i class="pi pi-google"></i> Google
            </button>
            <button class="social-btn github">
              <i class="pi pi-github"></i> GitHub
            </button>
          </div>

          <div class="login-footer">
            <a href="#">Forgot password?</a>
            <a href="#">Need an account? Contact your admin.</a>
          </div>
        </div>
      </div>

      <div class="login-bg">
        <div class="bg-shapes">
          <div class="shape shape-1"></div>
          <div class="shape shape-2"></div>
          <div class="shape shape-3"></div>
          <div class="shape shape-4"></div>
          <div class="shape shape-5"></div>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./login-layout.component.scss'],
})
export class LoginLayoutComponent {
  sub = 'user-123';
  tenant = 'default';

  constructor(private auth: AuthService) {}

  login(): void {
    this.auth.login(this.sub, this.tenant);
  }

  loginWithDefaults(): void {
    this.auth.login('user-123', 'default');
  }
}
