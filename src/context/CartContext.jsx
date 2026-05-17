import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabase';
import { useAuth } from './AuthContext';

const CartContext = createContext();
export const useCart = () => useContext(CartContext);

const GUEST_KEY = 'fs_guest_cart';

export const CartProvider = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const [cart, setCart]   = useState([]);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState(null);

  /* ---- helpers ---- */
  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2400); };

  const getImageUrl = (product) => {
    if (!product) return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400';
    if (product.images && Array.isArray(product.images) && product.images.length > 0) return product.images[0];
    if (product.image_url) return product.image_url;
    if (product.image) return product.image;
    return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400';
  };

  /* ---- GUEST cart (localStorage) ---- */
  const getGuestCart = () => { 
    try { 
      return JSON.parse(localStorage.getItem(GUEST_KEY)) || []; 
    } catch { 
      return []; 
    } 
  };
  
  const setGuestCart = (c) => { 
    localStorage.setItem(GUEST_KEY, JSON.stringify(c)); 
    setCart(c); 
  };

  /* ---- USER cart (Supabase) ---- */
  const loadUserCart = useCallback(async () => {
    if (!user) return;
    setSyncing(true);
    try {
      const { data, error } = await supabase
        .from('cart_items')
        .select('*, product:products(*)')
        .eq('user_id', user.id);
      
      if (error) throw error;
      
      const items = (data || []).map(row => {
        const product = row.product;
        return {
          cartItemId: row.id,
          id: row.product_id,
          quantity: row.quantity,
          name: product?.name || 'Produit',
          price: product?.price || 0,
          category: product?.category || '',
          image: getImageUrl(product),
          stock: product?.stock || 0,
        };
      });
      setCart(items);
    } catch (e) { 
      console.error('[Cart] loadUserCart:', e);
    } finally { 
      setSyncing(false); 
    }
  }, [user]);

  const upsertUserCartItem = async (productId, quantity) => {
    if (!user) return false;
    try {
      const { data: existing } = await supabase
        .from('cart_items')
        .select('id, quantity')
        .eq('user_id', user.id)
        .eq('product_id', productId)
        .maybeSingle();
      
      if (existing) {
        const { error } = await supabase.from('cart_items')
          .update({ quantity: existing.quantity + quantity })
          .eq('id', existing.id);
        return !error;
      } else {
        const { error } = await supabase.from('cart_items')
          .insert({ user_id: user.id, product_id: productId, quantity });
        return !error;
      }
    } catch (e) {
      console.error('[Cart] upsertUserCartItem:', e);
      return false;
    }
  };

  /* ---- On auth change: merge guest → user cart ---- */
  useEffect(() => {
    if (authLoading) return;
    
    const syncGuestCart = async () => {
      if (user) {
        const guestItems = getGuestCart();
        if (guestItems.length > 0) {
          setSyncing(true);
          for (const item of guestItems) {
            await upsertUserCartItem(item.id, item.quantity);
          }
          localStorage.removeItem(GUEST_KEY);
          await loadUserCart();
          setSyncing(false);
          showToast('Panier synchronisé !');
        } else {
          loadUserCart();
        }
      } else {
        setCart(getGuestCart());
      }
    };
    
    syncGuestCart();
  }, [user, authLoading, loadUserCart]);

  const addToCart = async (product) => {
    if (!product || !product.id) return;
    showToast(`${product.name || 'Produit'} ajouté au panier`);
    
    if (user) {
      const existing = cart.find(i => i.id === product.id);
      if (existing) {
        await supabase.from('cart_items')
          .update({ quantity: existing.quantity + 1 })
          .eq('user_id', user.id)
          .eq('product_id', product.id);
      } else {
        await supabase.from('cart_items')
          .insert({ user_id: user.id, product_id: product.id, quantity: 1 });
      }
      loadUserCart();
    } else {
      const prev = getGuestCart();
      const ex = prev.find(i => i.id === product.id);
      let next;
      if (ex) {
        next = prev.map(i => i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i);
      } else {
        next = [...prev, { 
          ...product, 
          id: product.id,
          image: getImageUrl(product), 
          quantity: 1 
        }];
      }
      setGuestCart(next);
    }
  };

  const removeFromCart = async (productId) => {
    if (user) {
      await supabase.from('cart_items')
        .delete()
        .eq('user_id', user.id)
        .eq('product_id', productId);
      loadUserCart();
    } else {
      setGuestCart(getGuestCart().filter(i => i.id !== productId));
    }
  };

  const updateQuantity = async (productId, qty) => {
    if (qty <= 0) { 
      removeFromCart(productId); 
      return; 
    }
    
    if (user) {
      await supabase.from('cart_items')
        .update({ quantity: qty })
        .eq('user_id', user.id)
        .eq('product_id', productId);
      setCart(prev => prev.map(i => i.id === productId ? { ...i, quantity: qty } : i));
    } else {
      setGuestCart(getGuestCart().map(i => i.id === productId ? { ...i, quantity: qty } : i));
    }
  };

  const clearCart = async () => {
    if (user) {
      await supabase.from('cart_items').delete().eq('user_id', user.id);
    } else {
      localStorage.removeItem(GUEST_KEY);
    }
    setCart([]);
  };

  const totalItems = cart.reduce((s, i) => s + (i.quantity || 0), 0);
  const totalPrice = cart.reduce((s, i) => s + ((i.price || 0) * (i.quantity || 0)), 0);

  return (
    <CartContext.Provider value={{ 
      cart, 
      addToCart, 
      removeFromCart, 
      updateQuantity, 
      clearCart, 
      totalItems, 
      totalPrice, 
      syncing, 
      refreshCart: loadUserCart 
    }}>
      {children}
      {toast && (
        <div style={{ 
          position: 'fixed', 
          bottom: 30, 
          right: 30, 
          background: '#1a1a1a', 
          color: 'white', 
          padding: '12px 24px', 
          fontSize: '0.75rem', 
          letterSpacing: '1px', 
          zIndex: 9999, 
          animation: 'slideInRight 0.3s ease' 
        }}>
          {toast}
        </div>
      )}
    </CartContext.Provider>
  );
};