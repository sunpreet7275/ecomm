
import { Component, OnInit } from '@angular/core';
import { CartService } from '../../services/cart.service';
@Component({

  selector: 'app-cart-icon',
  templateUrl: './cart-icon.component.html',
  styleUrls: ['./cart-icon.component.css']
})
export class CartIconComponent implements OnInit {
  count = 0;
  constructor(private cart: CartService) { }
  ngOnInit() {
    this.cart.cartCount$.subscribe(c => this.count = c);
  }
}