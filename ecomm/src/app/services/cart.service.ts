import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { CartItem } from '../models/cart-item.model';
import { Product } from '../models/product.model';
import { HttpClient } from '@angular/common/http';
import { catchError, map, retryWhen, shareReplay, switchMap, tap, delay, take } from 'rxjs/operators';
import { AuthService } from './auth.service';
import { environment } from 'src/evironments/environment';

const GUEST_KEY = 'guest_cart_v1';

@Injectable({ providedIn: 'root' })
export class CartService {
  private _cart$ = new BehaviorSubject<CartItem[]>([]);
  cart$ = this._cart$.asObservable();

  cartCount$ = this.cart$.pipe(map(items => items.filter(i => !i.removed).reduce((s, it) => s + it.qty, 0)));
  subtotal$ = this.cart$.pipe(map(items => items.filter(i => !i.removed).reduce((s, it) => s + it.priceAtAdd * it.qty, 0)));

  private apiBase = `${environment.apiBase}/cart`;

  constructor(private http: HttpClient, private auth: AuthService) {
    this.loadGuestCart();

    this.auth.isAuthenticated$
      .pipe(
        switchMap(isAuth => {
          if (isAuth) {
            return this.fetchServerCart().pipe(tap(serverItems => this.mergeGuestIntoServer(serverItems)));
          } else {
            return of(null);
          }
        })
      )
      .subscribe({
        next: () => {},
        error: err => console.error('Auth subscription error', err)
      });

    this.cart$.subscribe(items => {
      this.auth.isAuthenticated$.pipe(take(1)).subscribe(isAuth => {
        if (!isAuth) {
          this.saveGuestCart(items);
        }
      });
    });
  }

  private loadGuestCart(): void {
    try {
      const raw = localStorage.getItem(GUEST_KEY);
      if (raw) {
        const parsed: CartItem[] = JSON.parse(raw);
        this._cart$.next(parsed);
        return;
      }
    } catch (e) {
      console.warn('Failed to parse guest cart', e);
    }
    this._cart$.next([]);
  }

  private saveGuestCart(items: CartItem[]): void {
    try {
      localStorage.setItem(GUEST_KEY, JSON.stringify(items));
    } catch (e) {
      console.warn('Failed to save guest cart', e);
    }
  }

  private fetchServerCart(): Observable<CartItem[]> {
    return this.http.get<CartItem[]>(this.apiBase).pipe(
      retryWhen(errors => errors.pipe(delay(1000), take(3))),
      catchError(err => {
        console.error('Failed to fetch server cart', err);
        return of([]);
      }),
      shareReplay(1)
    );
  }

  private saveItemToServer(item: CartItem): Observable<CartItem> {
    return this.http.post<CartItem>(this.apiBase, item).pipe(
      catchError(err => {
        console.error('saveItemToServer failed', err);
        return throwError(() => err);
      })
    );
  }

  private deleteItemFromServer(id: string): Observable<any> {
    return this.http.delete(`${this.apiBase}/${id}`).pipe(
      catchError(err => {
        console.error('deleteItemFromServer failed', err);
        return throwError(() => err);
      })
    );
  }

  getCartSnapshot(): CartItem[] {
    return JSON.parse(JSON.stringify(this._cart$.value));
  }

  addToCart(product: Product, qty = 1): void {
    const current = this.getCartSnapshot();

    const existing = current.find(c => c.product.id === product.id && !c.removed);
    if (existing) {
      existing.qty += qty;
    } else {
      current.push({
        id: `${product.id}`,
        product,
        qty,
        priceAtAdd: product.price
      } as CartItem);
    }

    this.auth.isAuthenticated$.pipe(take(1)).subscribe(isAuth => {
      if (isAuth) {
       
        this.fetchServerCart().pipe(take(1)).subscribe(serverItems => {
          const serverProductIds = new Set((serverItems || []).map(i => i.product?.id ?? i.id));
          const toPost = current.filter(c => !serverProductIds.has(c.product.id));
          if (toPost.length === 0) {
            this._cart$.next(serverItems || current);
          } else {
            let done = 0;
            toPost.forEach(item => {
              this.saveItemToServer(item).subscribe({
                next: () => {
                  done++;
                  if (done === toPost.length) {
                    this.fetchServerCart().subscribe(s => this._cart$.next(s));
                  }
                },
                error: () => {
                  done++;
                  if (done === toPost.length) {
                    this.fetchServerCart().subscribe(s => this._cart$.next(s));
                  }
                }
              });
            });
          }
        });
      } else {
        this._cart$.next(current);
      }
    });
  }

  updateQuantity(itemId: string, qty: number): void {
    const current = this.getCartSnapshot();
    const item = current.find(i => i.id === itemId);
    if (!item) return;
    item.qty = Math.max(0, qty);
    if (item.qty === 0) item.removed = true;

    this.auth.isAuthenticated$.pipe(take(1)).subscribe(isAuth => {
      if (isAuth) {
        this.fetchServerCart().pipe(take(1)).subscribe(serverItems => {
          const serverItem = serverItems.find(si => si.product?.id === item.product.id || si.id === item.id);
          if (serverItem && serverItem.id) {
            const updatePayload = { ...serverItem, qty: item.qty };
            this.http.put(`${this.apiBase}/${serverItem.id}`, updatePayload).subscribe({
              next: () => this.fetchServerCart().subscribe(s => this._cart$.next(s)),
              error: () => this._cart$.next(current)
            });
          } else {
            this.saveItemToServer(item).subscribe({ next: () => this.fetchServerCart().subscribe(s => this._cart$.next(s)), error: () => this._cart$.next(current) });
          }
        });
      } else {
        this._cart$.next(current);
      }
    });
  }

  removeItem(itemId: string): void {
    const current = this.getCartSnapshot();
    const item = current.find(i => i.id === itemId);
    if (!item) return;

    item.removed = true;

    this.auth.isAuthenticated$.pipe(take(1)).subscribe(isAuth => {
      if (isAuth) {
        this.fetchServerCart().pipe(take(1)).subscribe(serverItems => {
          const serverItem = serverItems.find(si => si.product?.id === item.product.id || si.id === item.id);
          if (serverItem && serverItem.id) {
            this.deleteItemFromServer(serverItem.id).subscribe({
              next: () => this.fetchServerCart().subscribe(s => this._cart$.next(s)),
              error: () => this._cart$.next(current)
            });
          } else {
            this._cart$.next(current);
          }
        });
      } else {
        this._cart$.next(current);
      }
    });
  }

  mergeGuestIntoServer(serverItems: CartItem[] | null | undefined): void {
    const guestRaw = localStorage.getItem(GUEST_KEY);
    if (!guestRaw) {
      this._cart$.next(serverItems || []);
      return;
    }

    let guestItems: CartItem[] = [];
    try {
      guestItems = JSON.parse(guestRaw);
    } catch {
      guestItems = [];
    }

    const map = new Map<string, CartItem>();
    (serverItems || []).forEach(i => map.set(i.product?.id ?? i.id, { ...i }));
    guestItems.forEach(g => {
      const key = g.product.id;
      if (map.has(key)) {
        const ex = map.get(key)!;
        ex.qty = (ex.qty || 0) + g.qty;
      } else {
        map.set(key, { ...g });
      }
    });

    const merged = Array.from(map.values());

    this.fetchServerCart().pipe(take(1)).subscribe(serverNow => {
      const serverIds = new Set((serverNow || []).map(s => s.product?.id ?? s.id));
      const toPost = merged.filter(m => !serverIds.has(m.product.id));
      if (toPost.length === 0) {
        this._cart$.next(serverNow || merged);
        localStorage.removeItem(GUEST_KEY);
        return;
      }

      let done = 0;
      toPost.forEach(it => {
        this.saveItemToServer(it).subscribe({
          next: () => {
            done++;
            if (done === toPost.length) {
              this.fetchServerCart().subscribe(s => { localStorage.removeItem(GUEST_KEY); this._cart$.next(s); });
            }
          },
          error: () => {
            done++;
            if (done === toPost.length) {
              this.fetchServerCart().subscribe(s => { localStorage.removeItem(GUEST_KEY); this._cart$.next(s); });
            }
          }
        });
      });
    });
  }

  detectPriceChanges(latestProducts: Product[]): { item: CartItem; currentPrice: number }[] {
    const current = this.getCartSnapshot();
    const res: { item: CartItem; currentPrice: number }[] = [];
    current.forEach(ci => {
      const found = latestProducts.find(p => p.id === ci.product.id);
      if (found && found.price !== ci.priceAtAdd) {
        res.push({ item: ci, currentPrice: found.price });
      }
    });
    return res;
  }
}
