import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useCart } from '../context/CartContext';

export default function Cart() {
  const { cart, removeFromCart, updateQuantity, totalPrice } = useCart();
  const navigate = useNavigate();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const getImageUrl = (item) => {
    if (item.image) return item.image;
    if (item.images && Array.isArray(item.images) && item.images.length > 0) return item.images[0];
    if (item.image_url) return item.image_url;
    return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400';
  };

  if (cart.length === 0) return (
    <div style={{ background: '#fafaf8', minHeight: '100vh' }}>
      <Navbar />
      <div style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        alignItems: 'center', 
        justifyContent: 'center', 
        minHeight: '80vh', 
        gap: 24,
        padding: '0 20px',
        textAlign: 'center'
      }}>
        <i className="fas fa-shopping-bag" style={{ fontSize: '3rem', color: '#ddd' }} />
        <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: isMobile ? '1.2rem' : '1.4rem', fontWeight: 400 }}>Votre panier est vide</h2>
        <Link to="/products" style={{ fontSize: '0.65rem', letterSpacing: 3, color: '#1a1a1a', textDecoration: 'none', borderBottom: '1px solid #1a1a1a', paddingBottom: 4, textTransform: 'uppercase' }}>
          Continuer vos achats
        </Link>
      </div>
      <Footer />
    </div>
  );

  const shippingFee = totalPrice >= 50000 ? 0 : 5000;
  const finalTotal = totalPrice + shippingFee;

  return (
    <div style={{ background: '#fafaf8', minHeight: '100vh' }}>
      <Navbar />
      <div style={{ 
        maxWidth: 1200, 
        margin: '0 auto', 
        padding: isMobile ? '100px 16px 60px' : '120px 60px 100px' 
      }}>
        <h1 style={{ 
          fontFamily: "'Playfair Display', serif", 
          fontSize: isMobile ? '1.5rem' : '2rem', 
          fontWeight: 400, 
          marginBottom: isMobile ? 30 : 50 
        }}>Votre panier</h1>

        <div style={{ 
          display: 'flex', 
          flexDirection: isMobile ? 'column' : 'row',
          gap: isMobile ? 30 : 60 
        }}>
          <div style={{ flex: 1 }}>
            {cart.map(item => (
              <div key={item.id} style={{ 
                display: 'flex', 
                flexDirection: isMobile ? 'column' : 'row',
                gap: isMobile ? 16 : 24, 
                padding: isMobile ? '20px 0' : '28px 0', 
                borderBottom: '1px solid #eee' 
              }}>
                <div style={{ 
                  width: isMobile ? '100%' : 100, 
                  aspectRatio: '3/4', 
                  overflow: 'hidden', 
                  background: '#f2f2f0' 
                }}>
                  <img 
                    src={getImageUrl(item)} 
                    alt={item.name} 
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                    onError={e => { e.target.src = 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400'; }} 
                  />
                </div>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <p style={{ fontSize: '0.6rem', color: '#aaa', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 6 }}>
                      {item.category || 'Produit'}
                    </p>
                    <h3 style={{ fontSize: isMobile ? '0.75rem' : '0.8rem', fontWeight: 400, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 }}>
                      {item.name}
                    </h3>
                    <p style={{ fontSize: '0.8rem', color: '#555' }}>{(item.price || 0).toLocaleString()} FCFA</p>
                  </div>
                  <div style={{ 
                    display: 'flex', 
                    flexDirection: isMobile ? 'column' : 'row',
                    alignItems: isMobile ? 'stretch' : 'center', 
                    justifyContent: 'space-between', 
                    gap: 12,
                    marginTop: isMobile ? 16 : 0
                  }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', border: '1px solid #ddd', alignSelf: 'flex-start' }}>
                      <button onClick={() => updateQuantity(item.id, (item.quantity || 1) - 1)} style={{ width: 36, height: 36, background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem' }}>−</button>
                      <span style={{ width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', borderLeft: '1px solid #ddd', borderRight: '1px solid #ddd' }}>{item.quantity || 1}</span>
                      <button onClick={() => updateQuantity(item.id, (item.quantity || 1) + 1)} style={{ width: 36, height: 36, background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem' }}>+</button>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>{((item.price || 0) * (item.quantity || 1)).toLocaleString()} FCFA</span>
                      <button onClick={() => removeFromCart(item.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#999', fontSize: '0.75rem' }}>
                        <i className="fas fa-trash" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Résumé */}
          <div style={{ 
            background: 'white', 
            padding: isMobile ? 24 : 36, 
            width: isMobile ? '100%' : 380,
            height: 'fit-content', 
            position: isMobile ? 'relative' : 'sticky', 
            top: 100 
          }}>
            <h2 style={{ fontSize: '0.7rem', letterSpacing: 3, textTransform: 'uppercase', marginBottom: 28 }}>Récapitulatif</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#666' }}>
                <span>Sous-total</span>
                <span>{totalPrice.toLocaleString()} FCFA</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#666' }}>
                <span>Livraison</span>
                <span style={{ color: shippingFee === 0 ? '#27ae60' : '#1a1a1a' }}>
                  {shippingFee === 0 ? 'Gratuite' : '5 000 FCFA'}
                </span>
              </div>
              {totalPrice < 50000 && (
                <p style={{ fontSize: '0.6rem', color: '#999', borderTop: '1px solid #f0f0f0', paddingTop: 12 }}>
                  Ajoutez encore {(50000 - totalPrice).toLocaleString()} FCFA pour la livraison gratuite
                </p>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 20, borderTop: '1px solid #eee', marginBottom: 28 }}>
              <span style={{ fontFamily: "'Playfair Display', serif", fontSize: '1rem' }}>Total</span>
              <span style={{ fontFamily: "'Playfair Display', serif", fontSize: '1rem' }}>
                {finalTotal.toLocaleString()} FCFA
              </span>
            </div>
            <button 
              onClick={() => navigate('/checkout')}
              style={{ width: '100%', padding: '16px', background: '#1a1a1a', color: 'white', border: 'none', fontSize: '0.65rem', letterSpacing: 3, cursor: 'pointer', textTransform: 'uppercase', marginBottom: 12 }}>
              Commander
            </button>
            <Link to="/products" style={{ display: 'block', textAlign: 'center', fontSize: '0.6rem', letterSpacing: 2, color: '#999', textDecoration: 'none', textTransform: 'uppercase' }}>
              ← Continuer mes achats
            </Link>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}