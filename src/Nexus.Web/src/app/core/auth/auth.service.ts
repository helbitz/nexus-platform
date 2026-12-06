import { Injectable, signal, computed, effect, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { jwtDecode } from 'jwt-decode';
import { environment } from '../../../environments/environment';
import { TokenResponse } from '../models';
import { createDemoToken } from './demo-token';

interface JwtPayload {
  sub: string;
  tenant: string;
  exp: number;
  iat: number;
  [key: string]: any;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  // Signals for reactive auth state
  private readonly _token = signal<string | null>(null);
  private readonly _user = signal<JwtPayload | null>(null);

  readonly token = this._token.asReadonly();
  readonly user = this._user.asReadonly();

  readonly isAuthenticated = computed(() => !!this._token());
  readonly tenant = computed(() => this._user()?.tenant ?? 'default');
  readonly userName = computed(() => this._user()?.sub ?? 'Guest');

  // Persist token to localStorage on change
  private readonly _persist = effect(() => {
    const t = this._token();
    if (t) {
      localStorage.setItem('nexus_token', t);
    } else {
      localStorage.removeItem('nexus_token');
    }
  });

  constructor() {
    // Restore token from localStorage on init, discarding expired sessions so
    // the guard reliably redirects to /login instead of showing a dead shell.
    if (this.restoreSession()) {
      return;
    }

    // Static demo deployments have no gateway: start with a demo session so
    // visitors land on the dashboard instead of a login screen.
    if (environment.demo) {
      const token = createDemoToken();
      this._token.set(token);
      this._user.set(jwtDecode<JwtPayload>(token));
    }
  }

  /** Restores a persisted, non-expired session. Returns true when restored. */
  private restoreSession(): boolean {
    const saved = localStorage.getItem('nexus_token');
    if (!saved) {
      return false;
    }

    try {
      const payload = jwtDecode<JwtPayload>(saved);
      if (payload.exp && payload.exp * 1000 <= Date.now()) {
        localStorage.removeItem('nexus_token');
        return false;
      }
      this._token.set(saved);
      this._user.set(payload);
      return true;
    } catch {
      localStorage.removeItem('nexus_token');
      return false;
    }
  }

  login(sub = 'user-123', tenant = 'default'): void {
    this.http
      .post<TokenResponse>(environment.authUrl, { sub, tenant })
      .subscribe({
        next: (res: TokenResponse) => {
          this._token.set(res.token);
          try {
            this._user.set(jwtDecode<JwtPayload>(res.token));
          } catch {
            // token might not be decodable
          }
          this.router.navigate(['/dashboard']);
        },
        error: (err: any) => {
          console.error('Login failed', err);
        },
      });
  }

  logout(): void {
    this._token.set(null);
    this._user.set(null);
    this.router.navigate(['/login']);
  }

  /** Returns the auth headers object for manual use (e.g. WebSocket) */
  authHeaders(): { Authorization: string } | undefined {
    const t = this._token();
    return t ? { Authorization: 'Bearer ' + t } : undefined;
  }
}
