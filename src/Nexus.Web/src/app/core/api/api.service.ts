import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { NotificationService } from '../../shared/services/notification.service';
import { LoadingService } from '../../shared/services/loading.service';

export interface RequestOptions {
  params?: Record<string, any>;
  loading?: boolean;
  showError?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly notification = inject(NotificationService);
  private readonly loadingService = inject(LoadingService);

  private readonly baseUrl = environment.apiUrl;

  get<T>(path: string, options: RequestOptions = {}): Observable<T> {
    const { httpOptions, showError = true, loading = true } = this.prepareOptions(options);
    
    if (loading) this.loadingService.show();

    return this.http.get<T>(this.baseUrl + path, httpOptions).pipe(
      catchError((err) => this.handleError(err, showError)),
      finalize(() => { if (loading) this.loadingService.hide(); })
    );
  }

  post<T>(path: string, body: any, options: RequestOptions = {}): Observable<T> {
    const { httpOptions, showError = true, loading = true } = this.prepareOptions(options);

    if (loading) this.loadingService.show();

    return this.http.post<T>(this.baseUrl + path, body, httpOptions).pipe(
      catchError((err) => this.handleError(err, showError)),
      finalize(() => { if (loading) this.loadingService.hide(); })
    );
  }

  put<T>(path: string, body: any, options: RequestOptions = {}): Observable<T> {
    const { httpOptions, showError = true, loading = true } = this.prepareOptions(options);

    if (loading) this.loadingService.show();

    return this.http.put<T>(this.baseUrl + path, body, httpOptions).pipe(
      catchError((err) => this.handleError(err, showError)),
      finalize(() => { if (loading) this.loadingService.hide(); })
    );
  }

  delete<T>(path: string, options: RequestOptions = {}): Observable<T> {
    const { httpOptions, showError = true, loading = true } = this.prepareOptions(options);

    if (loading) this.loadingService.show();

    return this.http.delete<T>(this.baseUrl + path, httpOptions).pipe(
      catchError((err) => this.handleError(err, showError)),
      finalize(() => { if (loading) this.loadingService.hide(); })
    );
  }

  private prepareOptions(options: RequestOptions): {
    httpOptions: { params: HttpParams };
    showError: boolean;
    loading: boolean;
  } {
    let params = new HttpParams();
    if (options.params) {
      Object.keys(options.params).forEach((key) => {
        const val = options.params![key];
        if (val !== null && val !== undefined) {
          params = params.set(key, String(val));
        }
      });
    }

    return {
      httpOptions: { params },
      showError: options.showError ?? true,
      loading: options.loading ?? true,
    };
  }

  private handleError(error: HttpErrorResponse, showError: boolean) {
    let message = 'An unexpected error occurred.';

    if (error.error instanceof ErrorEvent) {
      message = 'Error: ' + (error.error.message || 'Unknown error');
    } else {
      if (error.error?.message) {
        message = error.error.message;
      } else if (error.status === 0) {
        message = 'Network error. Please check your connection.';
      } else if (error.status === 401) {
        message = 'Authentication required. Please log in.';
      } else if (error.status === 403) {
        message = 'You do not have permission to perform this action.';
      } else if (error.status >= 500) {
        message = 'Server error (' + error.status + '). Please try again later.';
      }
    }

    if (showError) {
      this.notification.show({
        type: 'error',
        title: 'Request Failed',
        message,
        duration: 7000,
      });
    }

    return throwError(() => error);
  }
}
