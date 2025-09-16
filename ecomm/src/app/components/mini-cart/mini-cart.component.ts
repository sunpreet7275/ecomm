

import { Component, OnInit } from '@angular/core';
import { CartItem } from '../../models/cart-item.model';
import { CartService } from '../../services/cart.service';
@Component({
  selector: 'app-mini-cart',
  templateUrl: './mini-cart.component.html',
  styleUrls: ['./mini-cart.component.css']
})
export class MiniCartComponent implements OnInit {
  items: CartItem[] = [];
  constructor(private cart: CartService) { }
  ngOnInit() {
    this.cart.cart$.subscribe(items => this.items = items.filter(i => !
      i.removed));
  }
  remove(id: string) { this.cart.removeItem(id); }
  changeQty(id: string, qtyStr: string) {
    const qty = parseInt(qtyStr || '0', 10);
    if (!isNaN(qty)) this.cart.updateQuantity(id, qty);
  }
}
