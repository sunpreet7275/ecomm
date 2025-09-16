import { Product } from './product.model';
export interface CartItem {
    id: string;
    product: Product;
    qty: number;
    priceAtAdd: number; 
    removed?: boolean; 
}