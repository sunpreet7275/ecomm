import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CartPageComponent } from './pages/cart-page/cart-page.component';

const routes: Routes = [
  { path: 'cart', component: CartPageComponent },
  { 
    path: 'checkout', 
    loadChildren: () => import('./pages/checkout/checkout.module')
      .then(m => m.CheckoutModule) 
  },
  { path: 'login', loadChildren: () => import('./pages/login/login.module').then(m => m.LoginModule) },
  { path: '', redirectTo: '/cart', pathMatch: 'full' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule {}
