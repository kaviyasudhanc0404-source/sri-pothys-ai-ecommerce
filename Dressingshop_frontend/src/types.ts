export type Audience = "women" | "men" | "kids" | "any";

export interface ReviewEntry {
  id: string;
  userId?: string;
  name: string;
  rating: number;
  comment: string;
  createdAt?: string;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice: number;
  image: string;
  category: string;
  occasion: string;
  color: string;
  size: string[];
  rating: number;
  reviews: number;
  reviewEntries: ReviewEntry[];
  description: string;
  badge?: string;
  isNew: boolean;
  stock?: number;
  sku?: string;
  audience: Audience;
}

export interface UserPreferences {
  emailNotifications?: boolean;
  smsNotifications?: boolean;
  pushNotifications?: boolean;
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: "user" | "admin";
  phone?: string;
  dateOfBirth?: string;
  gender?: "Male" | "Female" | "Other";
  preferences?: UserPreferences;
  createdAt?: string;
}

export interface CartItem {
  id: string;
  productKey: string;
  name: string;
  image: string;
  category: string;
  color: string;
  price: number;
  originalPrice: number;
  quantity: number;
  selectedSize: string;
}

export interface Address {
  _id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  isDefault?: boolean;
}

export type OrderStatus = "Ordered" | "Processing" | "Shipped" | "Delivered" | "Cancelled";

export interface OrderItem {
  productKey?: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  selectedSize?: string;
  color?: string;
}

export interface Order {
  _id: string;
  orderId?: string;
  createdAt: string;
  subtotal?: number;
  shipping?: number;
  total: number;
  orderStatus: OrderStatus;
  paymentMethod?: "upi" | "card" | "cod";
  items: OrderItem[];
  address?: Omit<Address, "_id" | "isDefault">;
}
