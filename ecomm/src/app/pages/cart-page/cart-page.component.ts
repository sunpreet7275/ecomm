import { Component, OnInit } from '@angular/core';
import { CartItem } from '../../models/cart-item.model';
import { CartService } from '../../services/cart.service';
@Component({
  selector: 'app-cart-page',
  templateUrl: './cart-page.component.html',
  styleUrls: ['./cart-page.component.css']
})
export class CartPageComponent implements OnInit {
  items: CartItem[] = [];
  subtotal = 0;
  deliveryCharge = 0;
  promoDiscount = 0;
  finalTotal = 0;
  constructor(private cart: CartService) { }
  ngOnInit() {
    this.cart.cart$.subscribe(items => {
      this.items = items.filter(i => !i.removed);
      this.recalc();
    });
  }
  recalc() {
    this.subtotal = this.items.reduce((s, i) => s + i.priceAtAdd * i.qty, 0);
    this.promoDiscount = this.subtotal > 5000 ? 150 : 0;
    this.deliveryCharge = this.subtotal > 1000 ? 0 : 50;
    this.finalTotal = Math.max(0, this.subtotal - this.promoDiscount +
      this.deliveryCharge);
  }
  changeQty(id: string, q: number) { this.cart.updateQuantity(id, q); }
  remove(id: string) { this.cart.removeItem(id); }
}
