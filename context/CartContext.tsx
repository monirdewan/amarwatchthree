"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface Product {
  id: number;
  name: string;
  sku: string;
  category: string;
  price: number;
  images: string[];
  shortDescription: string;
  description: string;
  colors: string[];
  sizes: string[];
  rating: number;
  reviews: number;
  inStock: boolean;
  featured: boolean;
}

interface CartItem extends Product {
  quantity: number;
  selectedColor?: string;
  selectedSize?: string;
  addedAt?: number;
  expiresAt?: number;
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (product: Product, color?: string, size?: string, quantity?: number) => void;
  updateQuantity: (id: number, delta: number) => void;
  removeFromCart: (id: number) => void;
  clearCart: () => void;
  setCartExpiry: (minutes: number) => void;
  cartTotal: number;
  cartItemCount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = "lumina_cart";
const DEFAULT_EXPIRY = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
const WHATSAPP_EXPIRY = 10 * 60 * 1000; // 10 minutes in milliseconds

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);

  // Clean expired items
  const cleanExpiredItems = (items: CartItem[]): CartItem[] => {
    const now = Date.now();
    return items.filter(item => !item.expiresAt || item.expiresAt > now);
  };

  // Load cart from localStorage on mount
  useEffect(() => {
    const savedCart = localStorage.getItem(CART_STORAGE_KEY);
    if (savedCart) {
      try {
        const parsed = JSON.parse(savedCart);
        const cleaned = cleanExpiredItems(parsed);
        setCart(cleaned);
        
        // Save cleaned cart back if items were removed
        if (cleaned.length !== parsed.length) {
          localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cleaned));
        }
      } catch (error) {
        console.error("Error loading cart from localStorage:", error);
        localStorage.removeItem(CART_STORAGE_KEY);
      }
    }
    setIsInitialized(true);
  }, []);

  // Save cart to localStorage whenever it changes
  useEffect(() => {
    if (isInitialized) {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    }
  }, [cart, isInitialized]);

  // Check for expired items every minute
  useEffect(() => {
    const interval = setInterval(() => {
      setCart(prevCart => {
        const cleaned = cleanExpiredItems(prevCart);
        if (cleaned.length !== prevCart.length) {
          return cleaned;
        }
        return prevCart;
      });
    }, 60000); // Check every minute

    return () => clearInterval(interval);
  }, []);

  const addToCart = (product: Product, color?: string, size?: string, quantity: number = 1) => {
    const now = Date.now();
    const expiresAt = now + DEFAULT_EXPIRY; // 24 hours from now

    setCart((prevCart) => {
      const existingItem = prevCart.find(
        (item) => 
          item.id === product.id && 
          item.selectedColor === color && 
          item.selectedSize === size
      );
      
      if (existingItem) {
        return prevCart.map((item) =>
          item.id === product.id && 
          item.selectedColor === color && 
          item.selectedSize === size
            ? { 
                ...item, 
                quantity: item.quantity + quantity,
                addedAt: now,
                expiresAt: expiresAt
              }
            : item
        );
      }
      
      return [...prevCart, { 
        ...product, 
        quantity, 
        selectedColor: color || product.colors[0],
        selectedSize: size || product.sizes[0],
        addedAt: now,
        expiresAt: expiresAt
      }];
    });
  };

  const updateQuantity = (id: number, delta: number) => {
    setCart((prevCart) =>
      prevCart
        .map((item) =>
          item.id === id ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (id: number) => {
    setCart((prevCart) => prevCart.filter((item) => item.id !== id));
  };

  const clearCart = () => {
    setCart([]);
    localStorage.removeItem(CART_STORAGE_KEY);
  };

  // Set cart expiry to specified minutes (used for WhatsApp)
  const setCartExpiry = (minutes: number) => {
    const now = Date.now();
    const expiresAt = now + (minutes * 60 * 1000);
    
    setCart(prevCart => 
      prevCart.map(item => ({
        ...item,
        expiresAt: expiresAt
      }))
    );
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        setCartExpiry,
        cartTotal,
        cartItemCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
