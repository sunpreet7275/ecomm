import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private _isAuthenticated$ = new BehaviorSubject<boolean>(false);
  isAuthenticated$ = this._isAuthenticated$.asObservable();

  constructor() {
    const token = localStorage.getItem('token');
    this._isAuthenticated$.next(!!token);
  }

  setAuthenticated(status: boolean, token?: string) {
    if (status) {
      const t = token ?? 'fake-jwt-token';
      localStorage.setItem('token', t);
      this._isAuthenticated$.next(true);
    } else {
      localStorage.removeItem('token');
      this._isAuthenticated$.next(false);
    }
  }

  login(username: string, password: string): boolean {
    if (username && password) {
      this.setAuthenticated(true, 'demo-token-' + Date.now());
      return true;
    }
    return false;
  }

  logout() {
    this.setAuthenticated(false);
  }

  getToken(): string | null {
    return localStorage.getItem('token');
  }
}
