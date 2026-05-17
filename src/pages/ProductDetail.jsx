import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';

const DEFAULT_IMG = 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=800';

const getImages = (product) => {
  if (!product) return [DEFAULT_IMG];
  let imgs = [];
  if (product.images && Array.isArray(product.images) && product.images.length) imgs = product.images;
  else if (product.image_url) imgs = [product.image_url];
  else if (product.image) imgs = [product.image];
  return imgs.length ? imgs : [DEFAULT_IMG];
};

const getImg = (p) => getImages(p)[0];

// ─── Composant étoiles ────────────────────────────────────────────────────────
function StarRating({ value = 0, max = 5, size = '1rem', interactive = false, onChange }) {
  const [hovered, setHovered] = useState(0);
  const display = interactive ? (hovered || value) : value;
  return (
    <div style={{ display:'flex', gap:2 }}>
      {Array.from({ length: max }, (_, i) => {
        const filled = i + 1 <= display;
        const half   = !filled && i + 0.5 <= display;
        return (
          <span
            key={i}
            onClick={() => interactive && onChange && onChange(i + 1)}
            onMouseEnter={() => interactive && setHovered(i + 1)}
            onMouseLeave={() => interactive && setHovered(0)}
            style={{
              fontSize: size,
              color: filled || half ? '#f59e0b' : '#ddd',
              cursor: interactive ? 'pointer' : 'default',
              transition: 'color 0.15s',
              userSelect: 'none',
            }}
          >
            {filled ? '★' : half ? '⯨' : '☆'}
          </span>
        );
      })}
    </div>
  );
}

// ─── Section avis ─────────────────────────────────────────────────────────────
function ReviewSection({ productId, user }) {
  const [reviews, setReviews]       = useState([]);
  const [loading, setLoading]       = useState(true);
  const [myReview, setMyReview]     = useState(null);   // review existante de l'user
  const [formOpen, setFormOpen]     = useState(false);
  const [rating, setRating]         = useState(5);
  const [comment, setComment]       = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg]               = useState('');
  const [hasPurchased, setHasPurchased] = useState(false);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('product_reviews')
        .select('*, profile:profiles(full_name, avatar_url)')
        .eq('product_id', productId)
        .order('created_at', { ascending: false });
      setReviews(data || []);
      if (user) {
        const own = (data || []).find(r => r.user_id === user.id);
        setMyReview(own || null);
        if (own) { setRating(own.rating); setComment(own.comment || ''); }
      }
    } finally { setLoading(false); }
  }, [productId, user]);

  // Vérifie si l'utilisateur a acheté le produit (achat vérifié)
  const checkPurchase = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('orders')
      .select('id, items, status')
      .eq('user_id', user.id)
      .in('status', ['delivered', 'shipped']);
    const bought = (data || []).some(o =>
      (o.items || []).some(item => (item.product_id || item.id) === productId)
    );
    setHasPurchased(bought);
  }, [user, productId]);

  useEffect(() => { loadReviews(); checkPurchase(); }, [loadReviews, checkPurchase]);

  const submit = async () => {
    if (!user) { setMsg('Connectez-vous pour laisser un avis.'); return; }
    if (rating < 1) { setMsg('Sélectionnez une note.'); return; }
    setSubmitting(true); setMsg('');
    try {
      if (myReview) {
        // Mettre à jour
        const { error } = await supabase
          .from('product_reviews')
          .update({ rating, comment, updated_at: new Date().toISOString() })
          .eq('id', myReview.id);
        if (error) throw error;
        setMsg('✅ Avis mis à jour');
      } else {
        const { error } = await supabase
          .from('product_reviews')
          .insert({ product_id: productId, user_id: user.id, rating, comment });
        if (error) throw error;
        setMsg('✅ Avis publié');
      }
      setFormOpen(false);
      await loadReviews();
    } catch (e) {
      setMsg('❌ ' + e.message);
    } finally { setSubmitting(false); }
  };

  const deleteReview = async () => {
    if (!myReview) return;
    await supabase.from('product_reviews').delete().eq('id', myReview.id);
    setMyReview(null); setRating(5); setComment('');
    setFormOpen(false);
    await loadReviews();
  };

  // Calcul stats
  const avgRating = reviews.length
    ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
    : 0;

  const ratingDist = [5, 4, 3, 2, 1].map(star => ({
    star,
    count: reviews.filter(r => r.rating === star).length,
    pct: reviews.length ? (reviews.filter(r => r.rating === star).length / reviews.length) * 100 : 0,
  }));

  return (
    <div style={{ marginTop: 80, paddingTop: 48, borderTop: '1px solid #eee' }}>
      <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.4rem', fontWeight:400, marginBottom:36 }}>
        Avis clients
        {reviews.length > 0 && (
          <span style={{ fontSize:'0.7rem', fontWeight:400, color:'#aaa', letterSpacing:2, marginLeft:16 }}>
            ({reviews.length} avis)
          </span>
        )}
      </h2>

      {/* Résumé global */}
      {reviews.length > 0 && (
        <div style={{ display:'flex', gap:40, marginBottom:40, padding:28, background:'#fafaf8', flexWrap:'wrap' }}>
          {/* Note globale */}
          <div style={{ textAlign:'center', minWidth:100 }}>
            <p style={{ fontFamily:"'Playfair Display',serif", fontSize:'3rem', lineHeight:1, marginBottom:6 }}>
              {avgRating.toFixed(1)}
            </p>
            <StarRating value={avgRating} size="1rem" />
            <p style={{ fontSize:'0.6rem', color:'#aaa', marginTop:6, letterSpacing:1 }}>
              {reviews.length} avis
            </p>
          </div>
          {/* Distribution */}
          <div style={{ flex:1, minWidth:200 }}>
            {ratingDist.map(d => (
              <div key={d.star} style={{ display:'flex', alignItems:'center', gap:10, marginBottom:6 }}>
                <span style={{ fontSize:'0.65rem', color:'#999', width:12, textAlign:'right' }}>{d.star}</span>
                <span style={{ fontSize:'0.75rem', color:'#f59e0b' }}>★</span>
                <div style={{ flex:1, height:6, background:'#eee', borderRadius:3, overflow:'hidden' }}>
                  <div style={{ height:'100%', width:`${d.pct}%`, background: d.star >= 4 ? '#10b981' : d.star === 3 ? '#f59e0b' : '#ef4444', borderRadius:3, transition:'width 0.6s' }} />
                </div>
                <span style={{ fontSize:'0.6rem', color:'#aaa', width:20 }}>{d.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bouton laisser un avis */}
      {user && !formOpen && (
        <div style={{ marginBottom:32 }}>
          {myReview ? (
            <button
              onClick={() => setFormOpen(true)}
              style={{ padding:'10px 24px', background:'white', border:'1px solid #1a1a1a', color:'#1a1a1a', fontSize:'0.65rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}
            >
              <i className="fas fa-edit" style={{ marginRight:8 }} />Modifier mon avis
            </button>
          ) : (
            <button
              onClick={() => setFormOpen(true)}
              style={{ padding:'10px 24px', background:'#1a1a1a', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}
            >
              <i className="fas fa-star" style={{ marginRight:8 }} />Laisser un avis
            </button>
          )}
          {hasPurchased && !myReview && (
            <span style={{ fontSize:'0.6rem', color:'#10b981', marginLeft:12 }}>
              <i className="fas fa-check-circle" style={{ marginRight:4 }} />Achat vérifié
            </span>
          )}
        </div>
      )}
      {!user && (
        <p style={{ fontSize:'0.72rem', color:'#aaa', marginBottom:32 }}>
          <Link to="/login" style={{ color:'#1a1a1a', borderBottom:'1px solid #1a1a1a' }}>Connectez-vous</Link> pour laisser un avis.
        </p>
      )}

      {/* Formulaire avis */}
      {formOpen && (
        <div style={{ background:'white', border:'1px solid #eee', padding:28, marginBottom:36 }}>
          <h3 style={{ fontSize:'0.7rem', letterSpacing:3, textTransform:'uppercase', color:'#999', marginBottom:20 }}>
            {myReview ? 'Modifier mon avis' : 'Mon avis'}
          </h3>
          <div style={{ marginBottom:20 }}>
            <p style={{ fontSize:'0.6rem', letterSpacing:2, color:'#aaa', textTransform:'uppercase', marginBottom:10 }}>Note</p>
            <StarRating value={rating} size="1.8rem" interactive onChange={setRating} />
          </div>
          <div style={{ marginBottom:20 }}>
            <p style={{ fontSize:'0.6rem', letterSpacing:2, color:'#aaa', textTransform:'uppercase', marginBottom:8 }}>Commentaire</p>
            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              rows={4}
              placeholder="Partagez votre expérience avec ce produit..."
              style={{ width:'100%', padding:'12px', border:'1px solid #eee', fontSize:'0.78rem', outline:'none', resize:'vertical', fontFamily:'inherit', boxSizing:'border-box', lineHeight:1.6 }}
            />
          </div>
          {msg && <p style={{ fontSize:'0.7rem', color: msg.startsWith('❌') ? '#ef4444' : '#10b981', marginBottom:12 }}>{msg}</p>}
          <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
            <button
              onClick={submit}
              disabled={submitting}
              style={{ padding:'10px 28px', background: submitting ? '#ccc' : '#1a1a1a', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:2, cursor: submitting ? 'wait' : 'pointer', textTransform:'uppercase' }}
            >
              {submitting ? 'Publication...' : myReview ? 'Mettre à jour' : 'Publier'}
            </button>
            <button
              onClick={() => { setFormOpen(false); setMsg(''); }}
              style={{ padding:'10px 20px', background:'white', color:'#999', border:'1px solid #ddd', fontSize:'0.65rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}
            >
              Annuler
            </button>
            {myReview && (
              <button
                onClick={deleteReview}
                style={{ padding:'10px 20px', background:'#fef2f2', color:'#ef4444', border:'1px solid #fecaca', fontSize:'0.65rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase', marginLeft:'auto' }}
              >
                <i className="fas fa-trash" style={{ marginRight:6 }} />Supprimer
              </button>
            )}
          </div>
        </div>
      )}

      {/* Liste des avis */}
      {loading ? (
        <div style={{ textAlign:'center', padding:'32px 0' }}>
          <div style={{ width:28, height:28, border:'1px solid #e0e0e0', borderTopColor:'#1a1a1a', borderRadius:'50%', animation:'spin 0.8s linear infinite', margin:'0 auto' }} />
        </div>
      ) : reviews.length === 0 ? (
        <div style={{ textAlign:'center', padding:'48px 0', color:'#aaa' }}>
          <i className="far fa-comment-dots" style={{ fontSize:'2.5rem', marginBottom:12, display:'block' }} />
          <p style={{ fontSize:'0.72rem', letterSpacing:1 }}>Aucun avis pour l'instant. Soyez le premier !</p>
        </div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:24 }}>
          {reviews.map(r => {
            const isOwn = user?.id === r.user_id;
            const name = r.profile?.full_name || 'Client';
            const initials = name.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase();
            return (
              <div key={r.id} style={{ padding:'24px 0', borderBottom:'1px solid #f5f5f3' }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12, flexWrap:'wrap', gap:8 }}>
                  <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                    {/* Avatar */}
                    <div style={{ width:36, height:36, borderRadius:'50%', background:'#1a1a1a', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                      {r.profile?.avatar_url
                        ? <img src={r.profile.avatar_url} alt="" style={{ width:'100%', height:'100%', borderRadius:'50%', objectFit:'cover' }} />
                        : <span style={{ color:'white', fontSize:'0.65rem', fontWeight:600 }}>{initials}</span>
                      }
                    </div>
                    <div>
                      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                        <p style={{ fontSize:'0.75rem', fontWeight:500 }}>{name}</p>
                        {isOwn && <span style={{ fontSize:'0.55rem', background:'#eff6ff', color:'#3b82f6', padding:'1px 7px', letterSpacing:1 }}>MON AVIS</span>}
                      </div>
                      <StarRating value={r.rating} size="0.75rem" />
                    </div>
                  </div>
                  <p style={{ fontSize:'0.6rem', color:'#bbb', letterSpacing:0.5 }}>
                    {new Date(r.created_at).toLocaleDateString('fr-FR', { year:'numeric', month:'long', day:'numeric' })}
                    {r.updated_at && r.updated_at !== r.created_at && <span> · modifié</span>}
                  </p>
                </div>
                {r.comment && (
                  <p style={{ fontSize:'0.78rem', color:'#555', lineHeight:1.7, maxWidth:700 }}>{r.comment}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────
export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { user } = useAuth();

  const [product, setProduct]         = useState(null);
  const [related, setRelated]         = useState([]);
  const [colorVariantProducts, setColorVariantProducts] = useState([]); // produits liés récupérés
  const [loading, setLoading]         = useState(true);
  const [qty, setQty]                 = useState(1);
  const [added, setAdded]             = useState(false);
  const [selectedImg, setSelectedImg] = useState(0);
  const [inWishlist, setInWishlist]   = useState(false);
  const [wishLoading, setWishLoading] = useState(false);
  const [isMobile, setIsMobile]       = useState(false);
  const [selectedColor, setSelectedColor] = useState(null);
  const [selectedSize, setSelectedSize]   = useState(null);
  const [showSizeGuide, setShowSizeGuide] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => { fetchProduct(); window.scrollTo(0, 0); }, [id]);

  const fetchProduct = async () => {
    setLoading(true);
    setColorVariantProducts([]);
    setSelectedColor(null);
    setSelectedSize(null);
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('id', id)
        .single();
      if (error) throw error;
      setProduct(data);

      // Charger les produits liés par couleur
      if (data?.color_variants && Array.isArray(data.color_variants) && data.color_variants.length > 0) {
        const ids = data.color_variants
          .map(v => v.product_id)
          .filter(pid => pid && pid !== id);
        if (ids.length > 0) {
          const { data: variants } = await supabase
            .from('products')
            .select('id, name, colors, images, image_url, color_variants')
            .in('id', ids);
          setColorVariantProducts(variants || []);
        }
      }

      if (data?.category) {
        const { data: rel } = await supabase
          .from('products')
          .select('*')
          .eq('category', data.category)
          .neq('id', id)
          .eq('active', true)
          .limit(4);
        setRelated(rel || []);
      }
    } catch (e) {
      console.error('fetchProduct error:', e);
      setProduct(null);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (!user || !product) return;
    supabase
      .from('wishlist')
      .select('id')
      .eq('user_id', user.id)
      .eq('product_id', product.id)
      .maybeSingle()
      .then(({ data }) => setInWishlist(!!data));
  }, [user, product]);

  const toggleWishlist = async () => {
    if (!user) { alert('Connectez-vous pour ajouter à vos favoris'); return; }
    setWishLoading(true);
    if (inWishlist) {
      await supabase.from('wishlist').delete().eq('user_id', user.id).eq('product_id', product.id);
      setInWishlist(false);
    } else {
      await supabase.from('wishlist').insert({ user_id: user.id, product_id: product.id });
      setInWishlist(true);
    }
    setWishLoading(false);
  };

  const handleAdd = () => {
    const productToAdd = { ...product, image: getImages(product)[0], selectedColor: selectedColor || null, selectedSize: selectedSize || null };
    for (let i = 0; i < qty; i++) addToCart(productToAdd);
    setAdded(true);
    setTimeout(() => setAdded(false), 2200);
  };

  // Construire la liste complète des swatches de couleur (ce produit + liés)
  const buildColorSwatches = () => {
    if (!product) return [];
    const swatches = [];

    // Si le produit a des color_variants définis → afficher chaque variant
    const variants = product.color_variants || [];

    if (variants.length > 0) {
      // Ajouter les couleurs liées
      variants.forEach(v => {
        const linkedProd = colorVariantProducts.find(p => p.id === v.product_id);
        swatches.push({
          name: v.color,
          hex: v.hex || '#888',
          product_id: v.product_id,
          isCurrent: v.product_id === id,
          image: linkedProd ? getImg(linkedProd) : null,
        });
      });

      // Ajouter la couleur de CE produit s'il n'est pas déjà dans la liste
      const selfInVariants = variants.some(v => v.product_id === id);
      if (!selfInVariants && product.colors && product.colors.length > 0) {
        // Couleur principale de ce produit (première couleur)
        const selfColor = product.colors[0];
        swatches.unshift({
          name: selfColor.name,
          hex: selfColor.hex,
          product_id: id,
          isCurrent: true,
          image: getImages(product)[0],
        });
      }
    }

    return swatches;
  };

  const colorSwatches = buildColorSwatches();
  const hasLinkedColors = colorSwatches.length > 0;

  const handleColorSwatchClick = (swatch) => {
    if (swatch.isCurrent) return; // déjà sur ce produit
    navigate(`/product/${swatch.product_id}`);
  };

  if (loading) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#fafaf8' }}>
      <div style={{ width:36, height:36, border:'1px solid #e0e0e0', borderTopColor:'#1a1a1a', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  if (!product) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:20, background:'#fafaf8', padding:'0 20px' }}>
      <Navbar />
      <p style={{ fontFamily:"'Playfair Display',serif", fontSize: isMobile ? '1.2rem' : '1.4rem' }}>Produit introuvable</p>
      <Link to="/products" style={{ fontSize:'0.7rem', letterSpacing:2, color:'#1a1a1a', textDecoration:'none', borderBottom:'1px solid #1a1a1a', paddingBottom:3 }}>← Retour aux produits</Link>
    </div>
  );

  const images = getImages(product);
  const discount = product.original_price ? Math.round((1 - product.price / product.original_price) * 100) : 0;
  const stock = product.stock || 0;

  return (
    <div style={{ background:'#fafaf8', minHeight:'100vh' }}>
      <Navbar />

      <div style={{ maxWidth:1200, margin:'0 auto', padding: isMobile ? '100px 16px 60px' : '110px 60px 80px' }}>

        {/* Breadcrumb */}
        <div style={{ display:'flex', flexWrap:'wrap', gap:6, alignItems:'center', marginBottom: isMobile ? 24 : 40, fontSize: isMobile ? '0.55rem' : '0.62rem', letterSpacing:2, color:'#999', textTransform:'uppercase' }}>
          <Link to="/" style={{ color:'#999', textDecoration:'none' }}>Accueil</Link>
          <span>/</span>
          <Link to="/products" style={{ color:'#999', textDecoration:'none' }}>Produits</Link>
          <span>/</span>
          <Link to={`/products?cat=${product.category?.toLowerCase()}`} style={{ color:'#999', textDecoration:'none' }}>{product.category}</Link>
          <span>/</span>
          <span style={{ color:'#1a1a1a' }}>{product.name}</span>
        </div>

        {/* Layout principal */}
        <div style={{ display:'flex', flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 40 : 80 }}>

          {/* ── Galerie ── */}
          <div style={{ flex:1 }}>
            <div style={{ position:'relative', aspectRatio:'4/5', overflow:'hidden', background:'#f2f2f0', marginBottom:12 }}>
              <img
                src={images[selectedImg] || DEFAULT_IMG}
                alt={product.name}
                style={{ width:'100%', height:'100%', objectFit:'cover', transition:'opacity 0.3s' }}
                onError={e => e.target.src = DEFAULT_IMG}
              />
              {product.promo && discount > 0 && (
                <div style={{ position:'absolute', top: isMobile ? 12 : 20, left: isMobile ? 12 : 20, background:'#1a1a1a', color:'white', padding: isMobile ? '4px 10px' : '6px 14px', fontSize: isMobile ? '0.55rem' : '0.6rem', letterSpacing:2 }}>
                  -{discount}%
                </div>
              )}
              <button
                onClick={toggleWishlist}
                disabled={wishLoading}
                style={{ position:'absolute', top: isMobile ? 12 : 16, right: isMobile ? 12 : 16, width: isMobile ? 34 : 38, height: isMobile ? 34 : 38, borderRadius:'50%', background:'rgba(255,255,255,0.92)', border:'none', cursor:'pointer', fontSize: isMobile ? '0.8rem' : '0.9rem', color: inWishlist ? '#ef4444' : '#aaa', transition:'all 0.2s', display:'flex', alignItems:'center', justifyContent:'center' }}
              >
                <i className={inWishlist ? 'fas fa-heart' : 'far fa-heart'} />
              </button>
            </div>
            {images.length > 1 && (
              <div style={{ display:'flex', gap:10, overflowX:'auto', overflowY:'hidden', scrollbarWidth:'none', WebkitOverflowScrolling:'touch' }} className="hide-scrollbar">
                {images.map((img, i) => (
                  <button key={i} onClick={() => setSelectedImg(i)} style={{ flex:'0 0 auto', width: isMobile ? 70 : 80, aspectRatio:'1', overflow:'hidden', background:'#f2f2f0', border: selectedImg===i ? '2px solid #1a1a1a' : '2px solid transparent', cursor:'pointer', padding:0 }}>
                    <img src={img} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} onError={e => e.target.src = DEFAULT_IMG} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ── Infos produit ── */}
          <div style={{ flex:1 }}>
            <p style={{ fontSize: isMobile ? '0.55rem' : '0.62rem', letterSpacing:3, color:'#aaa', textTransform:'uppercase', marginBottom:12 }}>{product.category}</p>
            <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize: isMobile ? '1.5rem' : 'clamp(1.4rem,2.5vw,2rem)', fontWeight:400, color:'#1a1a1a', marginBottom:20, lineHeight:1.3 }}>
              {product.name}
            </h1>

            {/* Prix */}
            <div style={{ display:'flex', alignItems:'baseline', gap:16, marginBottom:24, flexWrap:'wrap' }}>
              <span style={{ fontFamily:"'Playfair Display',serif", fontSize: isMobile ? '1.3rem' : '1.6rem', color:'#1a1a1a' }}>
                {(product.price || 0).toLocaleString()} FCFA
              </span>
              {product.original_price && (
                <span style={{ fontSize: isMobile ? '0.8rem' : '0.9rem', color:'#aaa', textDecoration:'line-through' }}>
                  {(product.original_price || 0).toLocaleString()} FCFA
                </span>
              )}
              {discount > 0 && (
                <span style={{ fontSize: isMobile ? '0.6rem' : '0.65rem', color:'#ef4444', letterSpacing:2 }}>-{discount}%</span>
              )}
            </div>

            {/* Stock */}
            <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:28 }}>
              <div style={{ width:8, height:8, borderRadius:'50%', background: stock > 5 ? '#10b981' : stock > 0 ? '#f59e0b' : '#ef4444' }} />
              <span style={{ fontSize: isMobile ? '0.6rem' : '0.65rem', letterSpacing:2, color:'#777', textTransform:'uppercase' }}>
                {stock > 5 ? 'En stock' : stock > 0 ? `Plus que ${stock}` : 'Rupture de stock'}
              </span>
            </div>

            {/* Description */}
            {product.description && (
              <p style={{ fontSize: isMobile ? '0.75rem' : '0.82rem', color:'#555', lineHeight:1.8, marginBottom:36 }}>
                {product.description}
              </p>
            )}

            {/* ══ SWATCHES COULEUR style Zara ══ */}
            {hasLinkedColors ? (
              <div style={{ marginBottom:28 }}>
                <p style={{ fontSize: isMobile ? '0.6rem' : '0.65rem', letterSpacing:2, color:'#aaa', textTransform:'uppercase', marginBottom:12 }}>
                  Couleur — <span style={{ color:'#1a1a1a', fontWeight:500 }}>
                    {colorSwatches.find(s => s.isCurrent)?.name || product.colors?.[0]?.name || ''}
                  </span>
                </p>
                <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
                  {colorSwatches.map((swatch, i) => (
                    <div
                      key={i}
                      onClick={() => handleColorSwatchClick(swatch)}
                      title={swatch.name}
                      style={{ position:'relative', cursor: swatch.isCurrent ? 'default' : 'pointer' }}
                    >
                      {/* Miniature image du produit (comme Zara) */}
                      <div style={{
                        width: isMobile ? 48 : 56,
                        height: isMobile ? 60 : 70,
                        overflow:'hidden',
                        background:'#f2f2f0',
                        border: swatch.isCurrent ? '2px solid #1a1a1a' : '2px solid transparent',
                        transition:'border 0.2s, opacity 0.2s',
                        opacity: swatch.isCurrent ? 1 : 0.75,
                      }}
                      onMouseEnter={e => { if (!swatch.isCurrent) e.currentTarget.style.opacity = '1'; e.currentTarget.style.borderColor = swatch.isCurrent ? '#1a1a1a' : '#888'; }}
                      onMouseLeave={e => { if (!swatch.isCurrent) e.currentTarget.style.opacity = '0.75'; e.currentTarget.style.borderColor = swatch.isCurrent ? '#1a1a1a' : 'transparent'; }}
                      >
                        {swatch.image ? (
                          <img src={swatch.image} alt={swatch.name} style={{ width:'100%', height:'100%', objectFit:'cover' }} onError={e => { e.target.style.display='none'; }} />
                        ) : (
                          // Fallback pastille couleur si pas d'image
                          <div style={{ width:'100%', height:'100%', background:swatch.hex, display:'flex', alignItems:'center', justifyContent:'center' }}>
                            <div style={{ width:16, height:16, borderRadius:'50%', background:swatch.hex, border:'1px solid rgba(255,255,255,0.5)' }} />
                          </div>
                        )}
                      </div>
                      {/* Nom couleur en dessous */}
                      <p style={{ fontSize:'0.5rem', color: swatch.isCurrent ? '#1a1a1a' : '#aaa', textAlign:'center', marginTop:4, letterSpacing:0.5, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', maxWidth: isMobile ? 48 : 56 }}>
                        {swatch.name}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* Fallback : couleurs simples (pastilles) sans lien produit */
              product.colors && product.colors.length > 0 && (
                <div style={{ marginBottom:24 }}>
                  <p style={{ fontSize: isMobile ? '0.6rem' : '0.65rem', letterSpacing:2, color:'#aaa', textTransform:'uppercase', marginBottom:10 }}>
                    Couleur{selectedColor ? ` — ${selectedColor.name}` : ''}
                  </p>
                  <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                    {product.colors.map((c, i) => (
                      <button
                        key={i}
                        onClick={() => setSelectedColor(selectedColor?.hex === c.hex ? null : c)}
                        title={c.name}
                        style={{ width:30, height:30, borderRadius:'50%', background:c.hex, border: selectedColor?.hex === c.hex ? '3px solid #1a1a1a' : '2px solid #ddd', cursor:'pointer', transition:'border 0.2s', position:'relative' }}
                      >
                        {selectedColor?.hex === c.hex && (
                          <span style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'0.55rem', color: c.hex === '#ffffff' ? '#1a1a1a' : 'white' }}>✓</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )
            )}

            {/* ── Tailles ── */}
            {product.sizes && product.sizes.length > 0 && (
              <div style={{ marginBottom:28 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
                  <p style={{ fontSize: isMobile ? '0.6rem' : '0.65rem', letterSpacing:2, color:'#aaa', textTransform:'uppercase' }}>
                    Taille{selectedSize ? ` — ${selectedSize}` : ''}
                  </p>
                  <button onClick={() => setShowSizeGuide(s => !s)} style={{ background:'none', border:'none', cursor:'pointer', fontSize: isMobile ? '0.58rem' : '0.62rem', color:'#1a1a1a', textDecoration:'underline', letterSpacing:1 }}>
                    {showSizeGuide ? 'Masquer le guide' : 'Guide des tailles'}
                  </button>
                </div>
                <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                  {product.sizes.map(s => (
                    <button key={s} onClick={() => setSelectedSize(selectedSize === s ? null : s)} style={{ minWidth:44, padding:'8px 12px', background: selectedSize===s ? '#1a1a1a' : 'white', color: selectedSize===s ? 'white' : '#1a1a1a', border: selectedSize===s ? '1px solid #1a1a1a' : '1px solid #ddd', fontSize: isMobile ? '0.65rem' : '0.7rem', letterSpacing:1, cursor:'pointer', transition:'all 0.2s' }}>
                      {s}
                    </button>
                  ))}
                </div>
                {showSizeGuide && (
                  <div style={{ marginTop:16, padding:16, background:'#fafaf8', border:'1px solid #f0f0f0' }}>
                    <p style={{ fontSize:'0.62rem', letterSpacing:2, color:'#aaa', textTransform:'uppercase', marginBottom:12 }}>Guide des tailles</p>
                    <table style={{ width:'100%', borderCollapse:'collapse', fontSize: isMobile ? '0.62rem' : '0.68rem' }}>
                      <thead>
                        <tr style={{ borderBottom:'1px solid #eee' }}>
                          {['Taille','Poitrine','Taille','Hanches'].map(h => <th key={h} style={{ padding:'6px 8px', textAlign:'left', color:'#aaa', fontWeight:400, fontSize:'0.58rem', letterSpacing:1 }}>{h}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {[['XS','76–80','60–64','84–88'],['S','80–84','64–68','88–92'],['M','84–88','68–72','92–96'],['L','88–92','72–76','96–100'],['XL','92–96','76–80','100–104'],['XXL','96–100','80–84','104–108'],['3XL','100–108','84–92','108–116']].map(([t,...m]) => (
                          <tr key={t} style={{ borderBottom:'1px solid #f5f5f3', background: selectedSize===t ? '#f0f0ee' : 'transparent' }}>
                            <td style={{ padding:'7px 8px', fontWeight: selectedSize===t ? 600 : 400 }}>{t}</td>
                            {m.map((v,i) => <td key={i} style={{ padding:'7px 8px', color:'#777' }}>{v} cm</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Quantité + panier */}
            {stock > 0 && (
              <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                <div style={{ display:'flex', alignItems:'center', border:'1px solid #ddd', width:'fit-content' }}>
                  <button onClick={() => setQty(q => Math.max(1, q - 1))} style={{ width: isMobile ? 40 : 44, height: isMobile ? 40 : 44, background:'none', border:'none', cursor:'pointer', fontSize:'1rem', color:'#555' }}>−</button>
                  <span style={{ width: isMobile ? 40 : 44, height: isMobile ? 40 : 44, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'0.82rem', borderLeft:'1px solid #ddd', borderRight:'1px solid #ddd' }}>{qty}</span>
                  <button onClick={() => setQty(q => Math.min(stock, q + 1))} style={{ width: isMobile ? 40 : 44, height: isMobile ? 40 : 44, background:'none', border:'none', cursor:'pointer', fontSize:'1rem', color:'#555' }}>+</button>
                </div>
                <button onClick={handleAdd} disabled={added} style={{ padding: isMobile ? '14px 20px' : '16px 40px', background: added ? '#10b981' : '#1a1a1a', color:'white', border:'none', fontSize: isMobile ? '0.6rem' : '0.65rem', letterSpacing:3, cursor:'pointer', textTransform:'uppercase', transition:'background 0.3s', width:'100%', maxWidth: isMobile ? '100%' : 300 }}>
                  {added ? '✓ Ajouté au panier' : 'Ajouter au panier'}
                </button>
                {!user && (
                  <p style={{ fontSize: isMobile ? '0.55rem' : '0.62rem', color:'#aaa', letterSpacing:1 }}>
                    <Link to="/login" style={{ color:'#1a1a1a' }}>Connectez-vous</Link> pour sauvegarder en wishlist
                  </p>
                )}
              </div>
            )}

            {/* Métadonnées */}
            <div style={{ marginTop:36, paddingTop:28, borderTop:'1px solid #f0f0f0', display:'flex', flexDirection:'column', gap:10 }}>
              {product.sku && <p style={{ fontSize: isMobile ? '0.6rem' : '0.65rem', color:'#aaa', letterSpacing:1 }}>Réf : {product.sku}</p>}
              {product.tags && product.tags.length > 0 && (
                <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                  {product.tags.map(t => <span key={t} style={{ fontSize: isMobile ? '0.55rem' : '0.6rem', letterSpacing:1.5, padding: isMobile ? '3px 10px' : '4px 12px', background:'#f5f5f3', color:'#777' }}>{t}</span>)}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ══ SECTION AVIS ══ */}
        <ReviewSection productId={product.id} user={user} />

        {/* Produits similaires */}
        {related.length > 0 && (
          <div style={{ marginTop: isMobile ? 60 : 100 }}>
            <div style={{ textAlign:'center', marginBottom: isMobile ? 32 : 48 }}>
              <span style={{ fontSize: isMobile ? '0.55rem' : '0.62rem', letterSpacing:4, color:'#aaa', textTransform:'uppercase', display:'block', marginBottom:12 }}>Vous aimerez aussi</span>
              <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize: isMobile ? '1.3rem' : '1.6rem', fontWeight:400 }}>Produits similaires</h2>
            </div>
            <div style={{ display:'grid', gridTemplateColumns: isMobile ? 'repeat(2,1fr)' : 'repeat(4,1fr)', gap: isMobile ? 16 : 24 }}>
              {related.map(p => (
                <Link key={p.id} to={`/product/${p.id}`} style={{ textDecoration:'none', color:'inherit' }}>
                  <div style={{ aspectRatio:'3/4', overflow:'hidden', background:'#f2f2f0', marginBottom:12 }}>
                    <img src={getImg(p)} alt={p.name} style={{ width:'100%', height:'100%', objectFit:'cover', transition:'transform 0.5s' }} onError={e => e.target.src = DEFAULT_IMG} />
                  </div>
                  <p style={{ fontSize: isMobile ? '0.6rem' : '0.65rem', letterSpacing:1.5, textTransform:'uppercase', color:'#1a1a1a', marginBottom:6 }}>{p.name}</p>
                  <p style={{ fontSize: isMobile ? '0.7rem' : '0.8rem', color:'#555' }}>{(p.price || 0).toLocaleString()} FCFA</p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      <Footer />
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { scrollbar-width: none; }
      `}</style>
    </div>
  );
}