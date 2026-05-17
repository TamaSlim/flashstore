import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useCart } from '../context/CartContext';
import { supabase } from '../services/supabase';

const CATEGORIES = ['Tous', 'Electronique', 'Mode', 'Maison', 'Sport', 'Beaute', 'Alimentation'];
const SORTS = [
  { key: 'new', label: 'Nouveautés' },
  { key: 'price_asc', label: 'Prix croissant' },
  { key: 'price_desc', label: 'Prix décroissant' },
  { key: 'promo', label: 'Promotions' },
];

const PAGE_SIZE = 20; // Nombre de produits par page

const getImageUrl = (product) => {
  if (!product) return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400';
  if (product.images && Array.isArray(product.images) && product.images.length > 0) return product.images[0];
  if (product.image_url) return product.image_url;
  if (product.image) return product.image;
  return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400';
};

// Composant LazyImage pour le chargement différé
const LazyImage = ({ src, alt, style, isMobile }) => {
  const [imageSrc, setImageSrc] = useState(null);
  const imgRef = useRef();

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
    <div ref={imgRef} style={{ ...style, background: '#f2f2f0' }}>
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

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToCart } = useCart();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hoveredId, setHoveredId] = useState(null);
  const [activeCategory, setActiveCategory] = useState(() => {
    const cat = searchParams.get('cat');
    if (!cat) return 'Tous';
    const capitalized = cat.charAt(0).toUpperCase() + cat.slice(1);
    return CATEGORIES.includes(capitalized) ? capitalized : 'Tous';
  });
  const [activeSort, setActiveSort] = useState(searchParams.get('sort') || 'new');
  const [priceRange, setPriceRange] = useState([0, 500000]);
  const [showFilters, setShowFilters] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const categoryRef = useRef(null);
  const loaderRef = useRef(null);
  
  const searchQuery = searchParams.get('q') || '';

  // Détection mobile
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Détecter le scroll pour fixer le menu
  useEffect(() => {
    const onScroll = () => {
      if (categoryRef.current) {
        const rect = categoryRef.current.getBoundingClientRect();
        setScrolled(rect.top <= 76);
      }
    };
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Intersection Observer pour charger plus de produits
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading && !loadingMore) {
          loadMoreProducts();
        }
      },
      { threshold: 0.1 }
    );

    if (loaderRef.current) {
      observer.observe(loaderRef.current);
    }

    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, page]);

  // Recharger quand les filtres changent
  useEffect(() => {
    setPage(1);
    setProducts([]);
    setHasMore(true);
    fetchProducts(true);
  }, [activeCategory, activeSort, searchQuery, priceRange[1]]);

  const fetchProducts = async (reset = true) => {
    if (reset) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }
    
    try {
      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      
      let query = supabase
        .from('products')
        .select('*', { count: 'exact' })
        .eq('active', true);
      
      if (activeCategory !== 'Tous') {
        query = query.ilike('category', activeCategory);
      }
      
      if (searchQuery) {
        query = query.ilike('name', `%${searchQuery}%`);
      }
      
      // Filtre par prix
      query = query.gte('price', priceRange[0]).lte('price', priceRange[1]);
      
      // Tri
      if (activeSort === 'price_asc') {
        query = query.order('price', { ascending: true });
      } else if (activeSort === 'price_desc') {
        query = query.order('price', { ascending: false });
      } else if (activeSort === 'promo') {
        query = query.eq('promo', true).order('created_at', { ascending: false });
      } else {
        query = query.order('created_at', { ascending: false });
      }

      // ⚡ Pagination
      query = query.range(from, to);

      const { data, error, count } = await query;
      if (error) throw error;
      
      setTotalCount(count || 0);
      
      if (reset) {
        setProducts(data || []);
      } else {
        setProducts(prev => [...prev, ...(data || [])]);
      }
      
      setHasMore((from + PAGE_SIZE) < (count || 0));
      
    } catch (e) {
      console.error('fetchProducts error:', e);
      if (reset) setProducts([]);
    } finally {
      if (reset) {
        setLoading(false);
      } else {
        setLoadingMore(false);
      }
    }
  };

  const loadMoreProducts = useCallback(() => {
    if (!hasMore || loading || loadingMore) return;
    setPage(prev => prev + 1);
    fetchProducts(false);
  }, [hasMore, loading, loadingMore]);

  const handleCategory = useCallback((cat) => {
    setActiveCategory(cat);
    const p = new URLSearchParams(searchParams);
    if (cat === 'Tous') {
      p.delete('cat');
    } else {
      p.set('cat', cat.toLowerCase());
    }
    setSearchParams(p);
  }, [searchParams, setSearchParams]);

  const handleSort = useCallback((sort) => {
    setActiveSort(sort);
    const p = new URLSearchParams(searchParams);
    if (sort === 'new') {
      p.delete('sort');
    } else {
      p.set('sort', sort);
    }
    setSearchParams(p);
  }, [searchParams, setSearchParams]);

  // Mémoriser les produits filtrés (déjà filtrés par la requête)
  const displayedProducts = useMemo(() => products, [products]);

  if (loading && page === 1) {
    return (
      <div style={{ background: '#fafaf8', minHeight: '100vh' }}>
        <Navbar />
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
          <div style={{ 
            width: 48, 
            height: 48, 
            border: '2px solid #e0e0e0', 
            borderTopColor: '#1a1a1a', 
            borderRadius: '50%', 
            animation: 'spin 0.8s linear infinite' 
          }} />
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div style={{ background: '#fafaf8', minHeight: '100vh' }}>
      <Navbar />

      {/* Header */}
      <div style={{ 
        paddingTop: isMobile ? 100 : 120, 
        paddingBottom: isMobile ? 30 : 40, 
        textAlign: 'center', 
        background: '#fafaf8' 
      }}>
        <span style={{ 
          fontSize: '0.65rem', 
          letterSpacing: 4, 
          color: '#999', 
          display: 'block', 
          marginBottom: 12, 
          textTransform: 'uppercase' 
        }}>Boutique</span>
        <h1 style={{ 
          fontFamily: "'Playfair Display', serif", 
          fontSize: isMobile ? '1.5rem' : 'clamp(1.8rem,4vw,2.5rem)', 
          fontWeight: 400, 
          color: '#1a1a1a', 
          marginBottom: 16 
        }}>
          {searchQuery ? `Résultats : "${searchQuery}"` : 'Tous nos produits'}
        </h1>
        <p style={{ fontSize: '0.7rem', color: '#999', letterSpacing: 1 }}>
          {totalCount} produit{totalCount !== 1 ? 's' : ''}
        </p>
      </div>

      {/* Menu catégories */}
      <div 
        ref={categoryRef}
        style={{ 
          position: 'sticky', 
          top: 76, 
          zIndex: 99,
          background: 'white',
          borderTop: '1px solid #eee',
          borderBottom: '1px solid #eee',
          boxShadow: scrolled ? '0 2px 10px rgba(0,0,0,0.05)' : 'none',
          transition: 'box-shadow 0.3s'
        }}>
        <div style={{ 
          maxWidth: 1400, 
          margin: '0 auto', 
          padding: isMobile ? '0 16px' : '0 60px'
        }}>
          {/* Catégories */}
          <div style={{ 
            display: 'flex', 
            gap: 0,
            overflowX: 'auto',
            overflowY: 'hidden',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
            WebkitOverflowScrolling: 'touch'
          }} 
          className="hide-scrollbar">
            <style>{`
              .hide-scrollbar::-webkit-scrollbar {
                display: none;
              }
              @keyframes spin { to { transform: rotate(360deg); } }
            `}</style>
            {CATEGORIES.map(cat => (
              <button 
                key={cat} 
                onClick={() => handleCategory(cat)}
                style={{ 
                  background: 'none', 
                  border: 'none', 
                  padding: isMobile ? '14px 16px' : '18px 20px', 
                  fontSize: isMobile ? '0.6rem' : '0.65rem', 
                  letterSpacing: 2, 
                  cursor: 'pointer', 
                  textTransform: 'uppercase', 
                  color: activeCategory === cat ? '#1a1a1a' : '#999', 
                  borderBottom: activeCategory === cat ? '2px solid #1a1a1a' : '2px solid transparent', 
                  transition: 'all 0.3s', 
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}>
                {cat}
              </button>
            ))}
          </div>

          {/* Tri et filtres */}
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            padding: isMobile ? '8px 0 12px' : 0,
            borderTop: isMobile ? '1px solid #eee' : 'none'
          }}>
            <select 
              value={activeSort} 
              onChange={e => handleSort(e.target.value)}
              style={{ 
                border: 'none', 
                background: 'none', 
                fontSize: isMobile ? '0.6rem' : '0.65rem', 
                letterSpacing: 1, 
                cursor: 'pointer', 
                color: '#666', 
                outline: 'none', 
                padding: isMobile ? '8px 0' : '18px 0' 
              }}>
              {SORTS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            <button 
              onClick={() => setShowFilters(!showFilters)}
              style={{ 
                background: 'none', 
                border: 'none', 
                fontSize: isMobile ? '0.6rem' : '0.65rem', 
                letterSpacing: 2, 
                cursor: 'pointer', 
                textTransform: 'uppercase', 
                color: '#666', 
                padding: isMobile ? '8px 0' : '18px 0' 
              }}>
              Filtres <i className={`fas fa-${showFilters ? 'chevron-up' : 'sliders-h'}`} style={{ marginLeft: 8 }} />
            </button>
          </div>

          {/* Panneau filtres */}
          {showFilters && (
            <div style={{ padding: isMobile ? '16px 0 20px' : '20px 0', borderTop: '1px solid #eee' }}>
              <div>
                <label style={{ 
                  fontSize: '0.65rem', 
                  letterSpacing: 2, 
                  color: '#666', 
                  textTransform: 'uppercase', 
                  display: 'block', 
                  marginBottom: 8 
                }}>
                  Prix max : {priceRange[1].toLocaleString()} FCFA
                </label>
                <input 
                  type="range" 
                  min={0} 
                  max={500000} 
                  step={5000} 
                  value={priceRange[1]}
                  onChange={e => setPriceRange([0, +e.target.value])}
                  style={{ width: '100%', maxWidth: 300, accentColor: '#1a1a1a' }} />
                <button 
                  onClick={() => setPriceRange([0, 500000])}
                  style={{ 
                    marginTop: 12, 
                    background: 'none', 
                    border: '1px solid #ddd', 
                    padding: '6px 16px', 
                    fontSize: '0.6rem', 
                    cursor: 'pointer',
                    borderRadius: 0
                  }}>
                  Réinitialiser
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Grille produits */}
      <div style={{ 
        maxWidth: 1400, 
        margin: '0 auto', 
        padding: isMobile ? '40px 16px 80px' : '60px 60px 100px' 
      }}>
        {displayedProducts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <p style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.3rem', color: '#1a1a1a', marginBottom: 12 }}>
              Aucun produit trouvé
            </p>
            <button 
              onClick={() => { handleCategory('Tous'); handleSort('new'); setPriceRange([0, 500000]); }}
              style={{ 
                background: '#1a1a1a', 
                color: 'white', 
                border: 'none', 
                padding: '12px 28px', 
                fontSize: '0.65rem', 
                letterSpacing: 2, 
                cursor: 'pointer', 
                textTransform: 'uppercase' 
              }}>
              Réinitialiser
            </button>
          </div>
        ) : (
          <>
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(auto-fill, minmax(280px, 1fr))', 
              gap: isMobile ? '20px 12px' : '56px 24px' 
            }}>
              {displayedProducts.map(product => (
                <div
                  key={product.id}
                  onMouseEnter={() => !isMobile && setHoveredId(product.id)}
                  onMouseLeave={() => !isMobile && setHoveredId(null)}>
                  <Link to={`/product/${product.id}`} style={{ textDecoration: 'none' }}>
                    <div style={{ 
                      position: 'relative', 
                      aspectRatio: '3/4', 
                      overflow: 'hidden', 
                      background: '#f2f2f0', 
                      marginBottom: 12 
                    }}>
                      <LazyImage
                        src={getImageUrl(product)}
                        alt={product.name}
                        style={{ width: '100%', height: '100%', transform: hoveredId === product.id ? 'scale(1.04)' : 'scale(1)' }}
                        isMobile={isMobile}
                      />
                      {product.promo && (
                        <span style={{ 
                          position: 'absolute', 
                          top: 8, 
                          left: 8, 
                          background: '#1a1a1a', 
                          color: 'white', 
                          fontSize: isMobile ? '0.5rem' : '0.55rem', 
                          letterSpacing: 2, 
                          padding: isMobile ? '2px 6px' : '4px 10px', 
                          textTransform: 'uppercase' 
                        }}>Promo</span>
                      )}
                      {(product.stock === 0 || product.stock === null) && (
                        <div style={{ 
                          position: 'absolute', 
                          inset: 0, 
                          background: 'rgba(255,255,255,0.6)', 
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'center' 
                        }}>
                          <span style={{ fontSize: '0.65rem', letterSpacing: 2, textTransform: 'uppercase', color: '#666' }}>
                            Épuisé
                          </span>
                        </div>
                      )}
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <p style={{ 
                        fontSize: isMobile ? '0.55rem' : '0.6rem', 
                        color: '#aaa', 
                        letterSpacing: 2, 
                        textTransform: 'uppercase', 
                        marginBottom: 4 
                      }}>{product.category}</p>
                      <h3 style={{ 
                        fontSize: isMobile ? '0.7rem' : '0.78rem', 
                        fontWeight: 400, 
                        letterSpacing: 1, 
                        textTransform: 'uppercase', 
                        color: '#1a1a1a', 
                        marginBottom: 6 
                      }}>{product.name}</h3>
                      <div style={{ fontSize: isMobile ? '0.7rem' : '0.75rem', color: '#555' }}>
                        <span style={{ fontWeight: 500 }}>{(product.price || 0).toLocaleString()} FCFA</span>
                        {product.original_price && product.original_price > product.price && (
                          <span style={{ textDecoration: 'line-through', color: '#ccc', marginLeft: 8, fontSize: '0.65rem' }}>
                            {(product.original_price || 0).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
            
            {/* Charger plus */}
            {hasMore && (
              <div ref={loaderRef} style={{ textAlign: 'center', marginTop: 48 }}>
                {loadingMore ? (
                  <div style={{ 
                    width: 36, 
                    height: 36, 
                    border: '1px solid #e0e0e0', 
                    borderTopColor: '#1a1a1a', 
                    borderRadius: '50%', 
                    animation: 'spin 0.8s linear infinite',
                    margin: '0 auto'
                  }} />
                ) : (
                  <button
                    onClick={loadMoreProducts}
                    style={{
                      padding: '12px 32px',
                      background: 'transparent',
                      border: '1px solid #ddd',
                      fontSize: '0.6rem',
                      letterSpacing: 2,
                      cursor: 'pointer',
                      textTransform: 'uppercase',
                      transition: 'all 0.3s'
                    }}
                    onMouseEnter={e => e.target.style.background = '#f5f5f5'}
                    onMouseLeave={e => e.target.style.background = 'transparent'}
                  >
                    Charger plus
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <Footer />
    </div>
  );
}