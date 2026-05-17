import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useCart } from '../context/CartContext';
import { supabase } from '../services/supabase';

const CATEGORIES = [
  { key: 'electronique', label: 'Électronique', icon: '⚡', img: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?q=80&w=400' },
  { key: 'mode', label: 'Mode', icon: '👗', img: 'https://images.unsplash.com/photo-1445205170230-053b83016050?q=80&w=400' },
  { key: 'maison', label: 'Maison', icon: '🏠', img: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?q=80&w=400' },
  { key: 'sport', label: 'Sport', icon: '🏃', img: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?q=80&w=400' },
  { key: 'beaute', label: 'Beauté', icon: '✨', img: 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?q=80&w=400' },
  { key: 'alimentation', label: 'Alimentation', icon: '🥗', img: 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?q=80&w=400' },
];

// Composant LazyImage pour le chargement différé
const LazyImage = ({ src, alt, style, isMobile }) => {
  const [imageSrc, setImageSrc] = useState(null);
  const imgRef = React.useRef();

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          setImageSrc(src);
          observer.disconnect();
        }
      });
    });

    if (imgRef.current) {
      observer.observe(imgRef.current);
    }

    return () => observer.disconnect();
  }, [src]);

  return (
    <div ref={imgRef} style={{ ...style, background: '#f5f5f5' }}>
      {imageSrc && (
        <img 
          src={imageSrc} 
          alt={alt} 
          style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.6s' }}
          loading="lazy"
        />
      )}
    </div>
  );
};

export default function Home() {
  const { addToCart } = useCart();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hoveredProduct, setHoveredProduct] = useState(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = useCallback(async () => {
    try {
      // ⚡ Ne sélectionner que les champs nécessaires
      const { data } = await supabase
        .from('products')
        .select('id, name, price, category, image_url, images, promo, stock')
        .eq('active', true)
        .order('created_at', { ascending: false })
        .limit(6); // ⚡ Réduit de 8 à 6 produits pour accélérer
      
      if (data?.length) setProducts(data);
    } catch (e) {
      console.error('loadProducts error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  // Mémoriser les produits
  const memoizedProducts = useMemo(() => products, [products]);

  const getImageUrl = useCallback((product) => {
    if (!product) return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400';
    if (product.images && Array.isArray(product.images) && product.images.length > 0) {
      // Ajouter paramètre de qualité pour les images Unsplash
      const imgUrl = product.images[0];
      if (imgUrl.includes('unsplash.com')) {
        return `${imgUrl}?q=80&w=400&auto=format`;
      }
      return imgUrl;
    }
    if (product.image_url) {
      if (product.image_url.includes('unsplash.com')) {
        return `${product.image_url}?q=80&w=400&auto=format`;
      }
      return product.image_url;
    }
    return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400';
  }, []);

  if (loading) {
    return (
      <div style={{ background: '#fafaf8', minHeight: '100vh' }}>
        <Navbar lightHero />
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
          <div style={{
            width: 48,
            height: 48,
            border: '2px solid #e0e0e0',
            borderTopColor: '#1a1a1a',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
          }} />
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div style={{ background: '#fafaf8', minHeight: '100vh' }}>
      <Navbar lightHero />

      {/* HERO - Responsive */}
      <section style={{
        position: 'relative',
        height: isMobile ? '70vh' : '100vh',
        overflow: 'hidden',
      }}>
        <img
          src="https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?q=80&w=2070"
          alt="Hero"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: isMobile ? 'center' : 'center',
          }}
          loading="eager"
        />
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(to bottom, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.5) 100%)'
        }} />
        <div style={{
          position: 'absolute',
          bottom: isMobile ? 40 : 80,
          left: 0,
          right: 0,
          padding: isMobile ? '0 20px' : '0 60px',
          textAlign: 'center',
        }}>
          <h1 style={{
            fontFamily: "'Playfair Display', serif",
            fontSize: isMobile ? '2rem' : 'clamp(2rem,5vw,3.5rem)',
            fontWeight: 400,
            color: 'white',
            letterSpacing: isMobile ? 2 : 3,
            marginBottom: 12,
          }}>
            Premium Store
          </h1>
          <p style={{
            fontSize: isMobile ? '0.7rem' : '0.8rem',
            letterSpacing: isMobile ? 2 : 3,
            color: 'rgba(255,255,255,0.85)',
            marginBottom: 28,
            textTransform: 'uppercase',
          }}>
            Tout ce dont vous avez besoin
          </p>
          <Link
            to="/products"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              color: 'white',
              textDecoration: 'none',
              fontSize: isMobile ? '0.65rem' : '0.7rem',
              letterSpacing: 3,
              borderBottom: '1px solid white',
              paddingBottom: 4,
              textTransform: 'uppercase',
            }}>
            Découvrir <i className="fas fa-arrow-right" />
          </Link>
        </div>
      </section>

      {/* CATÉGORIES - Responsive */}
      <section style={{
        padding: isMobile ? '60px 20px' : '100px 60px',
        maxWidth: 1400,
        margin: '0 auto',
      }}>
        <div style={{ textAlign: 'center', marginBottom: isMobile ? 40 : 60 }}>
          <span style={{
            fontSize: '0.65rem',
            letterSpacing: 4,
            color: '#999',
            display: 'block',
            marginBottom: 14,
            textTransform: 'uppercase',
          }}>Univers</span>
          <h2 style={{
            fontFamily: "'Playfair Display', serif",
            fontSize: isMobile ? '1.5rem' : 'clamp(1.6rem,3vw,2.2rem)',
            fontWeight: 400,
            color: '#1a1a1a',
          }}>
            Explorer par catégorie
          </h2>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)',
          gap: 16,
        }}>
          {CATEGORIES.map((cat, i) => (
            <Link
              key={cat.key}
              to={`/products?cat=${cat.key}`}
              style={{
                position: 'relative',
                height: isMobile ? 200 : (i < 2 ? 360 : 260),
                overflow: 'hidden',
                textDecoration: 'none',
                display: 'block',
              }}>
              <img
                src={cat.img}
                alt={cat.label}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transition: 'transform 0.6s ease',
                }}
                loading="lazy"
              />
              <div style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(to top, rgba(0,0,0,0.6), transparent)'
              }} />
              <div style={{
                position: 'absolute',
                bottom: isMobile ? 16 : 28,
                left: isMobile ? 16 : 28,
              }}>
                <p style={{
                  color: 'white',
                  fontSize: '0.6rem',
                  letterSpacing: 3,
                  textTransform: 'uppercase',
                  marginBottom: 6,
                }}>Catégorie</p>
                <h3 style={{
                  color: 'white',
                  fontFamily: "'Playfair Display', serif",
                  fontSize: isMobile ? '1.2rem' : '1.4rem',
                  fontWeight: 400,
                }}>{cat.label}</h3>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* PRODUITS - Responsive */}
      <section style={{
        padding: isMobile ? '0 20px 60px' : '0 60px 100px',
        maxWidth: 1400,
        margin: '0 auto',
      }}>
        <div style={{ textAlign: 'center', marginBottom: isMobile ? 40 : 70 }}>
          <span style={{
            fontSize: '0.65rem',
            letterSpacing: 4,
            color: '#999',
            display: 'block',
            marginBottom: 14,
            textTransform: 'uppercase',
          }}>Sélection</span>
          <h2 style={{
            fontFamily: "'Playfair Display', serif",
            fontSize: isMobile ? '1.5rem' : 'clamp(1.6rem,3vw,2.2rem)',
            fontWeight: 400,
            color: '#1a1a1a',
          }}>
            Nos coups de cœur
          </h2>
        </div>

        {memoizedProducts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#999' }}>
            <p style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.2rem', marginBottom: 16 }}>
              Aucun produit disponible
            </p>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: isMobile
              ? 'repeat(2, 1fr)'
              : 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: isMobile ? '24px 12px' : '48px 24px',
          }}>
            {memoizedProducts.map(product => (
              <div
                key={product.id}
                onMouseEnter={() => !isMobile && setHoveredProduct(product.id)}
                onMouseLeave={() => !isMobile && setHoveredProduct(null)}
                style={{ cursor: 'pointer' }}>
                <Link to={`/product/${product.id}`} style={{ textDecoration: 'none' }}>
                  <div style={{
                    position: 'relative',
                    aspectRatio: '3/4',
                    overflow: 'hidden',
                    background: '#f5f5f5',
                    marginBottom: 12,
                  }}>
                    <LazyImage
                      src={getImageUrl(product)}
                      alt={product.name}
                      style={{ 
                        width: '100%', 
                        height: '100%', 
                        transform: hoveredProduct === product.id ? 'scale(1.04)' : 'scale(1)'
                      }}
                      isMobile={isMobile}
                    />
                    {product.promo && (
                      <span style={{
                        position: 'absolute',
                        top: 8,
                        left: 8,
                        background: '#1a1a1a',
                        color: 'white',
                        fontSize: isMobile ? '0.5rem' : '0.6rem',
                        letterSpacing: 2,
                        padding: isMobile ? '2px 6px' : '4px 10px',
                        textTransform: 'uppercase',
                      }}>
                        Promo
                      </span>
                    )}
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <p style={{
                      fontSize: isMobile ? '0.55rem' : '0.65rem',
                      color: '#999',
                      letterSpacing: 2,
                      textTransform: 'uppercase',
                      marginBottom: 4,
                    }}>{product.category || 'Produit'}</p>
                    <h3 style={{
                      fontSize: isMobile ? '0.7rem' : '0.8rem',
                      fontWeight: 400,
                      letterSpacing: 1,
                      textTransform: 'uppercase',
                      marginBottom: 6,
                      color: '#1a1a1a',
                    }}>{product.name}</h3>
                    <p style={{ fontSize: isMobile ? '0.7rem' : '0.75rem', color: '#666' }}>
                      {(product.price || 0).toLocaleString()} FCFA
                    </p>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        )}

        <div style={{ textAlign: 'center', marginTop: isMobile ? 40 : 70 }}>
          <Link
            to="/products"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              color: '#1a1a1a',
              textDecoration: 'none',
              fontSize: isMobile ? '0.65rem' : '0.7rem',
              letterSpacing: 2.5,
              borderBottom: '1px solid #1a1a1a',
              paddingBottom: 6,
              textTransform: 'uppercase',
            }}>
            Voir tous les produits <i className="fas fa-arrow-right" />
          </Link>
        </div>
      </section>

      {/* NEWSLETTER - Responsive */}
      <section style={{
        background: '#f5f5f3',
        padding: isMobile ? '60px 20px' : '100px 40px',
        textAlign: 'center',
      }}>
        <span style={{
          fontSize: '0.65rem',
          letterSpacing: 4,
          color: '#999',
          display: 'block',
          marginBottom: 20,
          textTransform: 'uppercase',
        }}>Newsletter</span>
        <h2 style={{
          fontFamily: "'Playfair Display', serif",
          fontSize: isMobile ? '1.3rem' : 'clamp(1.4rem,3vw,2rem)',
          fontWeight: 400,
          marginBottom: 36,
          lineHeight: 1.4,
        }}>
          Inscrivez-vous pour recevoir<br />nos meilleures offres
        </h2>
        <div style={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          gap: isMobile ? 12 : 0,
          maxWidth: 480,
          margin: '0 auto',
        }}>
          <input
            type="email"
            placeholder="Votre adresse email"
            style={{
              flex: 1,
              padding: '14px 20px',
              border: '1px solid #ddd',
              borderRight: isMobile ? '1px solid #ddd' : 'none',
              background: 'white',
              fontSize: isMobile ? '0.75rem' : '0.8rem',
              outline: 'none',
            }} />
          <button style={{
            padding: isMobile ? '12px 20px' : '14px 28px',
            background: '#1a1a1a',
            color: 'white',
            border: 'none',
            fontSize: isMobile ? '0.6rem' : '0.65rem',
            letterSpacing: 2,
            cursor: 'pointer',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
          }}>
            S'inscrire
          </button>
        </div>
      </section>

      <Footer />

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (max-width: 768px) {
          .hide-mobile { display: none !important; }
        }
      `}</style>
    </div>
  );
}