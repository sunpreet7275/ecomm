import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { CheckoutComponent } from './checkout.component';
import { CheckoutGuard } from '../../guards/checkout.guard';

const routes: Routes = [
  { path: '', component: CheckoutComponent, canActivate: [CheckoutGuard] }
];

@NgModule({
  declarations: [CheckoutComponent],
  imports: [CommonModule, FormsModule, RouterModule.forChild(routes)],
})
export class CheckoutModule {}
