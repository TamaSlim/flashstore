import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';

const SECTIONS = ['dashboard', 'products', 'orders', 'customers'];
const CATEGORIES = ['Electronique', 'Mode', 'Maison', 'Sport', 'Beaute', 'Alimentation', 'Autre'];
const MODE_SUBCATEGORIES = ['T-Shirt', 'Jean', 'Pantalon', 'Robe', 'Veste', 'Manteau', 'Short', 'Jupe', 'Pull', 'Sweat', 'Chemise', 'Chemisier', 'Costume', 'Lingerie', 'Maillot de bain', 'Chaussures', 'Sacs & Accessoires', 'Bijoux', 'Casquette & Chapeaux', 'Autre Mode'];
const PRESET_COLORS = [
  { name: 'Blanc', hex: '#FFFFFF' }, { name: 'Noir', hex: '#000000' }, { name: 'Gris', hex: '#808080' },
  { name: 'Beige', hex: '#D4B896' }, { name: 'Crème', hex: '#FFFDD0' }, { name: 'Rouge', hex: '#E53935' },
  { name: 'Rose', hex: '#F48FB1' }, { name: 'Bordeaux', hex: '#800020' }, { name: 'Orange', hex: '#FF8C00' },
  { name: 'Jaune', hex: '#FFD600' }, { name: 'Vert', hex: '#43A047' }, { name: 'Vert kaki', hex: '#4B5320' },
  { name: 'Bleu', hex: '#1E88E5' }, { name: 'Bleu marine', hex: '#1B2A6B' }, { name: 'Bleu ciel', hex: '#87CEEB' },
  { name: 'Violet', hex: '#7B1FA2' }, { name: 'Lavande', hex: '#967BB6' }, { name: 'Marron', hex: '#795548' },
  { name: 'Camel', hex: '#C19A6B' }, { name: 'Or', hex: '#FFD700' }, { name: 'Argent', hex: '#C0C0C0' },
  { name: 'Multicolore', hex: 'linear-gradient(135deg,#f00,#ff0,#0f0,#00f,#f0f)' },
];
const SIZE_CATALOGS = {
  general: { label: 'Tailles générales', sizes: ['XXS','XS','S','M','L','XL','XXL','3XL','4XL'] },
  numeric_fr: { label: 'Tailles numériques françaises', sizes: ['32','34','36','38','40','42','44','46','48','50','52'] },
  numeric_eu: { label: 'Tailles européennes (Homme)', sizes: ['44','46','48','50','52','54','56','58','60'] },
  jeans: { label: 'Tailles jeans (W/L)', sizes: ['28/30','28/32','29/30','30/30','30/32','30/34','32/30','32/32','32/34','33/32','34/30','34/32','34/34','36/32','38/32'] },
  shoes_eu: { label: 'Pointures européennes', sizes: ['35','36','37','38','39','40','41','42','43','44','45','46','47'] },
  kids: { label: 'Tailles enfant', sizes: ['3 mois','6 mois','12 mois','18 mois','2 ans','3 ans','4 ans','5 ans','6 ans','8 ans','10 ans','12 ans','14 ans'] },
  one_size: { label: 'Taille unique', sizes: ['Taille unique'] },
};
const STATUS_COLORS = { pending:'#f59e0b', processing:'#3b82f6', shipped:'#8b5cf6', delivered:'#10b981', cancelled:'#ef4444' };
const STATUS_LABELS = { pending:'En attente', processing:'En préparation', shipped:'Expédiée', delivered:'Livrée', cancelled:'Annulée' };
// ── PROMO CODES
const PROMO_TYPES = { percentage: 'Pourcentage (%)', fixed: 'Montant fixe (FCFA)' };
const REFUND_STATUS_COLORS = { pending:'#f59e0b', approved:'#3b82f6', completed:'#10b981', rejected:'#ef4444' };
const REFUND_STATUS_LABELS = { pending:'En attente', approved:'Approuvé', completed:'Remboursé', rejected:'Refusé' };

const ROLES = ['customer','seller','moderator','admin'];
const ROLE_COLORS = { customer:'#3b82f6', seller:'#8b5cf6', moderator:'#f59e0b', admin:'#ef4444' };
const ROLE_LABELS = { customer:'Client', seller:'Vendeur', moderator:'Modérateur', admin:'Administrateur' };
const DEFAULT_IMG = 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400';
const PAGE_SIZE = 50;
const emptyProduct = { name:'', description:'', price:'', original_price:'', category:'Electronique', subcategory:'', stock:'', active:true, promo:false, images:[], newImageUrl:'', colors:[], sizes:[], size_catalog:'general', variantImages:{}, color_variants:[] };
const inp = { width:'100%', padding:'11px 0', border:'none', borderBottom:'1px solid #ddd', background:'transparent', fontSize:'0.82rem', outline:'none', boxSizing:'border-box', fontFamily:'inherit' };
const lbl = { fontSize:'0.58rem', letterSpacing:2, color:'#999', textTransform:'uppercase', display:'block', marginBottom:8 };
const getImg = (p) => { if(!p) return DEFAULT_IMG; if(p.images && Array.isArray(p.images) && p.images.length) return p.images[0]; return p.image_url || DEFAULT_IMG; };

// ============================================================
//  CHART COMPONENTS (SVG purs, pas de lib externe)
// ============================================================

function RevenueLineChart({ orders }) {
  const months = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      return { year: d.getFullYear(), month: d.getMonth(), label: d.toLocaleDateString('fr-FR', { month: 'short' }) };
    });
  }, []);

  const data = useMemo(() => months.map(m => {
    const rev = orders
      .filter(o => o.status !== 'cancelled')
      .filter(o => { const d = new Date(o.created_at); return d.getFullYear() === m.year && d.getMonth() === m.month; })
      .reduce((s, o) => s + (o.total || 0), 0);
    return { ...m, revenue: rev };
  }), [orders, months]);

  const max = Math.max(...data.map(d => d.revenue), 1);
  const W = 460, H = 160, PAD = 20;
  const pts = data.map((d, i) => {
    const x = PAD + (i / (data.length - 1)) * (W - PAD * 2);
    const y = H - PAD - ((d.revenue / max) * (H - PAD * 2));
    return { x, y, ...d };
  });
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const area = `${path} L ${pts[pts.length-1].x} ${H-PAD} L ${pts[0].x} ${H-PAD} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width:'100%', height:160 }}>
      <defs><linearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#1a1a1a" stopOpacity="0.12" /><stop offset="100%" stopColor="#1a1a1a" stopOpacity="0" /></linearGradient></defs>
      {[0,0.25,0.5,0.75,1].map((r, i) => (<line key={i} x1={PAD} y1={PAD + (1-r)*(H-PAD*2)} x2={W-PAD} y2={PAD + (1-r)*(H-PAD*2)} stroke="#f0f0f0" strokeWidth="1" />))}
      <path d={area} fill="url(#lineGrad)" />
      <path d={path} fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p, i) => (<g key={i}><circle cx={p.x} cy={p.y} r={4} fill="white" stroke="#1a1a1a" strokeWidth="2" /><text x={p.x} y={H-2} textAnchor="middle" fontSize="9" fill="#aaa">{p.label}</text><text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="8" fill="#555">{p.revenue >= 1000000 ? (p.revenue/1000000).toFixed(1)+'M' : p.revenue >= 1000 ? (p.revenue/1000).toFixed(0)+'k' : p.revenue}</text></g>))}
    </svg>
  );
}

function DailyBarChart({ orders }) {
  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - 6 + i);
      return { date: d.toDateString(), label: d.toLocaleDateString('fr-FR', { weekday:'short', day:'numeric' }) };
    });
  }, []);

  const data = useMemo(() => days.map(day => {
    const dayOrders = orders.filter(o => o.status !== 'cancelled' && new Date(o.created_at).toDateString() === day.date);
    return { ...day, count: dayOrders.length, revenue: dayOrders.reduce((s, o) => s + (o.total||0), 0) };
  }), [orders, days]);

  const maxRev = Math.max(...data.map(d => d.revenue), 1);
  const W = 340, H = 140, PAD = 20, barW = 30;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width:'100%', height:140 }}>
      {data.map((d, i) => {
        const x = PAD + i * ((W - PAD*2) / 7) + ((W - PAD*2) / 7 - barW) / 2;
        const barH = Math.max(2, (d.revenue / maxRev) * (H - PAD * 2 - 20));
        const y = H - PAD - barH;
        const isToday = i === 6;
        return (
          <g key={i}>
            <rect x={x} y={y} width={barW} height={barH} fill={isToday ? '#1a1a1a' : '#e8e8e4'} rx={3} />
            <text x={x + barW/2} y={H - 2} textAnchor="middle" fontSize="8" fill="#aaa">{d.label}</text>
            {d.count > 0 && <text x={x + barW/2} y={y - 4} textAnchor="middle" fontSize="8" fill="#555">{d.count}</text>}
          </g>
        );
      })}
    </svg>
  );
}

function CategoryPieChart({ orders, products }) {
  const data = useMemo(() => {
    const catMap = {};
    orders.filter(o => o.status !== 'cancelled').forEach(o => {
      (o.items || []).forEach(item => {
        const prod = products.find(p => p.id === (item.product_id || item.id));
        const cat = prod?.category || item.category || 'Autre';
        catMap[cat] = (catMap[cat] || 0) + ((item.price || item.unit_price || 0) * (item.quantity || 1));
      });
    });
    const total = Object.values(catMap).reduce((s, v) => s + v, 0) || 1;
    const COLORS = ['#1a1a1a','#555','#888','#aaa','#ccc','#e0e0e0','#f0f0f0'];
    return Object.entries(catMap).map(([cat, val], i) => ({ cat, val, pct: val / total, color: COLORS[i % COLORS.length] })).sort((a, b) => b.val - a.val);
  }, [orders, products]);

  const CX = 70, CY = 70, R = 55;
  let angle = -Math.PI / 2;
  const slices = data.map(d => {
    const start = angle;
    angle += d.pct * Math.PI * 2;
    const end = angle;
    const x1 = CX + R * Math.cos(start), y1 = CY + R * Math.sin(start);
    const x2 = CX + R * Math.cos(end), y2 = CY + R * Math.sin(end);
    const large = d.pct > 0.5 ? 1 : 0;
    return { ...d, path: `M ${CX} ${CY} L ${x1} ${y1} A ${R} ${R} 0 ${large} 1 ${x2} ${y2} Z` };
  });

  if (data.length === 0) return <div style={{ height:140, display:'flex', alignItems:'center', justifyContent:'center', color:'#aaa', fontSize:'0.7rem' }}>Aucune donnée</div>;

  return (
    <div style={{ display:'flex', gap:16, alignItems:'center' }}>
      <svg viewBox={`0 0 ${CX*2} ${CY*2}`} style={{ width:140, height:140, flexShrink:0 }}>{slices.map((s, i) => (<path key={i} d={s.path} fill={s.color} stroke="white" strokeWidth="2" />))}</svg>
      <div style={{ flex:1 }}>{slices.slice(0, 5).map((s, i) => (<div key={i} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:6 }}><div style={{ width:8, height:8, borderRadius:'50%', background:s.color, flexShrink:0 }} /><span style={{ fontSize:'0.62rem', color:'#555', flex:1 }}>{s.cat}</span><span style={{ fontSize:'0.62rem', fontWeight:500, color:'#1a1a1a' }}>{(s.pct*100).toFixed(0)}%</span></div>))}</div>
    </div>
  );
}

function TopProductsTable({ orders, products }) {
  const top = useMemo(() => {
    const map = {};
    orders.filter(o => o.status !== 'cancelled').forEach(o => {
      (o.items || []).forEach(item => {
        const pid = item.product_id || item.id;
        if (!pid) return;
        if (!map[pid]) map[pid] = { name: item.name || item.product_name || '—', qty: 0, revenue: 0 };
        map[pid].qty += item.quantity || 1;
        map[pid].revenue += (item.price || item.unit_price || 0) * (item.quantity || 1);
      });
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [orders]);

  if (!top.length) return <p style={{ fontSize:'0.7rem', color:'#aaa', textAlign:'center', padding:'20px 0' }}>Aucune vente</p>;

  const maxRev = top[0]?.revenue || 1;
  return (
    <div>{top.map((p, i) => (<div key={i} style={{ marginBottom:14 }}><div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}><span style={{ fontSize:'0.68rem', color:'#333', maxWidth:200, overflow:'hidden', whiteSpace:'nowrap', textOverflow:'ellipsis' }}><span style={{ fontSize:'0.6rem', color:'#aaa', marginRight:6 }}>#{i+1}</span>{p.name}</span><span style={{ fontSize:'0.65rem', fontWeight:500 }}>{p.revenue.toLocaleString()} F</span></div><div style={{ height:5, background:'#f0f0f0', borderRadius:3, overflow:'hidden' }}><div style={{ height:'100%', width:`${(p.revenue/maxRev)*100}%`, background:'#1a1a1a', borderRadius:3 }} /></div><span style={{ fontSize:'0.58rem', color:'#aaa' }}>{p.qty} vente(s)</span></div>))}</div>
  );
}

// ============================================================
//  MAIN ADMIN COMPONENT
// ============================================================
export default function Admin() {
  const { user, hasRole, loading, profile } = useAuth();
  const navigate = useNavigate();
  const [section, setSection] = useState('dashboard');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [stats, setStats] = useState({ products:0, orders:0, revenue:0, customers:0, pending:0, cancelled:0 });
  const [loadingData, setLoadingData] = useState(true);
  const [modal, setModal] = useState(null);
  const [editProduct, setEditProduct] = useState(emptyProduct);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [tracking, setTracking] = useState([]);
  const [trackMsg, setTrackMsg] = useState('');
  const [searchProd, setSearchProd] = useState('');
  const [searchOrder, setSearchOrder] = useState('');
  const [searchCust, setSearchCust] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deleteUserConfirm, setDeleteUserConfirm] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [uploading, setUploading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [roleFilter, setRoleFilter] = useState('all');
  const [roleMsg, setRoleMsg] = useState('');
  const fileRef = useRef();

  // ── PROMO CODES state
  const [promoCodes, setPromoCodes] = useState([]);
  const [promoModal, setPromoModal] = useState(null); // null | 'add' | 'edit'
  const [editPromo, setEditPromo] = useState({});
  const [savingPromo, setSavingPromo] = useState(false);
  const [promoMsg, setPromoMsg] = useState('');

  // ── REFUNDS state
  const [refunds, setRefunds] = useState([]);
  const [selectedRefund, setSelectedRefund] = useState(null);
  const [refundModal, setRefundModal] = useState(false);
  const [refundForm, setRefundForm] = useState({ amount:'', method:'', notes:'' });
  const [processingRefund, setProcessingRefund] = useState(false);
  const [refundMsg, setRefundMsg] = useState('');

  const isSuperAdmin = profile?.is_super_admin === true || profile?.email === 'superadmin@flashstore.com';

  const sendStatusEmail = async (orderId, status, orderNumber, customerEmail, customerName) => {
    try {
      let subject = '';
      let html = '';
      if (status === 'shipped') {
        subject = `📦 Votre commande ${orderNumber} a été expédiée !`;
        html = `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="font-family: Arial, sans-serif; padding: 20px;"><div style="max-width: 600px; margin: 0 auto; border: 1px solid #eee; padding: 30px;"><h2 style="color: #1a1a1a;">📦 Commande expédiée !</h2><p>Bonjour <strong>${customerName}</strong>,</p><p>Bonne nouvelle ! Votre commande <strong>${orderNumber}</strong> vient d'être expédiée.</p><p>Vous pouvez suivre votre colis depuis votre espace client.</p><a href="${window.location.origin}/account" style="background: #1a1a1a; color: white; padding: 12px 24px; text-decoration: none;">Suivre ma commande</a><p style="margin-top: 20px; font-size: 12px; color: #999;">Flashstore — Votre boutique en ligne</p></div></body></html>`;
      } else if (status === 'cancelled') {
        subject = `❌ Votre commande ${orderNumber} a été annulée`;
        html = `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="font-family: Arial, sans-serif; padding: 20px;"><div style="max-width: 600px; margin: 0 auto; border: 1px solid #eee; padding: 30px;"><h2 style="color: #ef4444;">❌ Commande annulée</h2><p>Bonjour <strong>${customerName}</strong>,</p><p>Votre commande <strong>${orderNumber}</strong> a été annulée.</p><p>Si vous avez déjà effectué un paiement, le remboursement sera traité sous 5 à 7 jours ouvrables.</p><a href="${window.location.origin}/account" style="background: #1a1a1a; color: white; padding: 12px 24px; text-decoration: none;">Voir mes commandes</a><p style="margin-top: 20px; font-size: 12px; color: #999;">Flashstore — Votre boutique en ligne</p></div></body></html>`;
      }
      await fetch('https://lhxtcentgmneudtsoyar.supabase.co/functions/v1/send-order-email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: customerEmail, subject, html }) });
    } catch (err) { console.error('Erreur envoi email statut:', err); }
  };

  useEffect(() => { if (!loading && !hasRole('admin','moderator')) navigate('/login'); }, [user, loading, hasRole, navigate]);
  useEffect(() => { if (hasRole('admin','moderator')) { fetchAll(); ensureBucketExists(); } }, [section, hasRole]);

  const ensureBucketExists = async () => {
    try {
      const { data: buckets } = await supabase.storage.listBuckets();
      if (!buckets?.some(b => b.name === 'product-images')) await supabase.storage.createBucket('product-images', { public:true, fileSizeLimit:5242880 });
    } catch {}
  };

  const fetchAll = useCallback(async () => {
    setLoadingData(true);
    try {
      const [{ data: prods }, { data: ords }, { data: custs }, { data: promos }, { data: refs }] = await Promise.all([
        supabase.from('products').select('*').order('created_at', { ascending:false }).limit(200),
        supabase.from('orders').select('*').order('created_at', { ascending:false }).limit(500),
        supabase.from('profiles').select('*').order('created_at', { ascending:false }).limit(200),
        supabase.from('promo_codes').select('*').order('created_at', { ascending:false }),
        supabase.from('refunds').select('*, order:orders(order_number, customer_name, customer_email, total)').order('created_at', { ascending:false }).limit(200),
      ]);
      setProducts(prods || []);
      setOrders(ords || []);
      setCustomers(custs || []);
      setPromoCodes(promos || []);
      setRefunds(refs || []);
      const validOrds = (ords || []).filter(o => o.status !== 'cancelled');
      setStats({ products: prods?.length || 0, orders: ords?.length || 0, revenue: validOrds.reduce((s, o) => s + (o.total||0), 0), customers: custs?.length || 0, pending: ords?.filter(o => o.status === 'pending').length || 0, cancelled: ords?.filter(o => o.status === 'cancelled').length || 0 });
    } catch (e) { console.error('fetchAll error:', e); } finally { setLoadingData(false); }
  }, []);

  const uploadImage = async (file) => {
    if (!file) return null;
    setUploading(true);
    try {
      const ext = file.name.split('.').pop().toLowerCase();
      if (!['jpg','jpeg','png','webp','gif'].includes(ext)) { alert('Format non supporté'); return null; }
      if (file.size > 5*1024*1024) { alert("Max 5MB"); return null; }
      const filePath = `products/${Date.now()}_${Math.random().toString(36).substring(2,8)}.${ext}`;
      const { error } = await supabase.storage.from('product-images').upload(filePath, file, { cacheControl:'3600', upsert:true });
      if (error) throw error;
      const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
      return data.publicUrl;
    } catch (e) { alert('Erreur upload: ' + e.message); return null; } finally { setUploading(false); }
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    const urls = [];
    for (const f of files) { const u = await uploadImage(f); if (u) urls.push(u); }
    if (urls.length) setEditProduct(p => ({ ...p, images: [...(p.images||[]), ...urls] }));
    if (fileRef.current) fileRef.current.value = '';
  };

  const addImageUrl = () => { const url = editProduct.newImageUrl?.trim(); if (!url) return; setEditProduct(p => ({ ...p, images:[...(p.images||[]), url], newImageUrl:'' })); };
  const removeImage = (idx) => setEditProduct(p => ({ ...p, images:p.images.filter((_,i) => i!==idx) }));

  const saveProduct = async () => {
    if (!editProduct.name || !editProduct.price) { alert('Nom et prix requis.'); return; }
    setSaving(true);
    try {
      const images = editProduct.images || [];
      const payload = {
        name:editProduct.name, description:editProduct.description||null, price:+editProduct.price, original_price:editProduct.original_price?+editProduct.original_price:null,
        category:editProduct.category, subcategory:editProduct.subcategory||null, stock:+editProduct.stock||0, images, image_url:images[0]||null,
        active:editProduct.active, promo:editProduct.promo, seller_id:user?.id,
        colors:editProduct.colors||[], sizes:editProduct.sizes||[], size_catalog:editProduct.size_catalog||'general', variant_images:editProduct.variantImages||{},
        color_variants:editProduct.color_variants||[],
      };
      const { error } = editProduct.id ? await supabase.from('products').update(payload).eq('id', editProduct.id) : await supabase.from('products').insert(payload);
      if (error) { alert('Erreur: ' + error.message); } else { setModal(null); await fetchAll(); }
    } catch (err) { alert('Erreur: ' + err.message); } finally { setSaving(false); }
  };

  const deleteProduct = async (id) => { await supabase.from('products').delete().eq('id', id); setDeleteConfirm(null); await fetchAll(); };

  const updateOrderStatus = async (id, status) => {
    const { data: order } = await supabase.from('orders').select('order_number, customer_email, customer_name').eq('id', id).single();
    await supabase.from('orders').update({ status }).eq('id', id);
    await supabase.from('order_tracking').insert({ order_id:id, status, message:STATUS_LABELS[status], created_by:user?.id });
    if (order && (status === 'shipped' || status === 'cancelled')) await sendStatusEmail(id, status, order.order_number, order.customer_email, order.customer_name);
    fetchAll();
    if (selectedOrder?.id === id) { setSelectedOrder(p => ({ ...p, status })); loadTracking(id); }
  };

  const loadTracking = async (orderId) => { const { data } = await supabase.from('order_tracking').select('*').eq('order_id', orderId).order('created_at'); setTracking(data || []); };
  const addTrackingNote = async () => { if (!trackMsg.trim() || !selectedOrder) return; await supabase.from('order_tracking').insert({ order_id:selectedOrder.id, status:selectedOrder.status, message:trackMsg.trim(), created_by:user?.id }); setTrackMsg(''); loadTracking(selectedOrder.id); };
  const updateCustomerRole = async (id, role, currentRole) => {
    if (currentRole === 'admin' && !isSuperAdmin) { setRoleMsg('❌ Seul le super-admin peut modifier le rôle d\'un administrateur.'); setTimeout(() => setRoleMsg(''), 3000); return; }
    if (id === user?.id) { setRoleMsg('❌ Vous ne pouvez pas modifier votre propre rôle.'); setTimeout(() => setRoleMsg(''), 3000); return; }
    await supabase.from('profiles').update({ role }).eq('id', id);
    setRoleMsg(`✅ Rôle mis à jour`); setTimeout(() => setRoleMsg(''), 2000); fetchAll();
  };
  const deleteUser = async (id, currentRole) => {
    if (currentRole === 'admin' && !isSuperAdmin) { setRoleMsg('❌ Seul le super-admin peut supprimer un administrateur.'); setTimeout(() => setRoleMsg(''), 3000); setDeleteUserConfirm(null); return; }
    if (id === user?.id) { setRoleMsg('❌ Vous ne pouvez pas supprimer votre propre compte.'); setTimeout(() => setRoleMsg(''), 3000); setDeleteUserConfirm(null); return; }
    try { await supabase.from('profiles').delete().eq('id', id); setDeleteUserConfirm(null); setRoleMsg('✅ Utilisateur supprimé'); setTimeout(() => setRoleMsg(''), 2000); fetchAll(); } catch (e) { setRoleMsg('❌ Erreur: ' + e.message); }
  };
  const toggleActive = async (p) => { await supabase.from('products').update({ active:!p.active }).eq('id', p.id); fetchAll(); };

  const exportCSV = (type) => {
    let rows = [], filename = '';
    const esc = (v) => `"${String(v||'').replace(/"/g,'""')}"`;
    if (type === 'products') {
      filename = `produits_${new Date().toISOString().slice(0,10)}.csv`;
      rows = [
        ['ID','Nom','Catégorie','Sous-catégorie','Prix','Prix barré','Stock','Actif','Promo','Couleurs','Tailles','Créé le'],
        ...products.map(p => [
          p.id, esc(p.name), p.category||'', p.subcategory||'',
          p.price||0, p.original_price||'', p.stock||0,
          p.active?'Oui':'Non', p.promo?'Oui':'Non',
          esc((p.colors||[]).map(c=>c.name).join(', ')),
          esc((p.sizes||[]).join(', ')),
          new Date(p.created_at).toLocaleDateString('fr-FR'),
        ]),
      ];
    } else if (type === 'orders') {
      filename = `commandes_${new Date().toISOString().slice(0,10)}.csv`;
      rows = [
        ['N° Commande','Client','Email','Téléphone','Statut','Total (FCFA)','Adresse livraison','Date','Raison annulation'],
        ...orders.map(o => [
          o.order_number||'', esc(o.customer_name), o.customer_email||'', o.customer_phone||'',
          STATUS_LABELS[o.status]||o.status, o.total||0,
          esc(typeof o.shipping_address==='object'
            ? [o.shipping_address?.line1,o.shipping_address?.city,o.shipping_address?.country].filter(Boolean).join(', ')
            : o.shipping_address||''),
          new Date(o.created_at).toLocaleDateString('fr-FR'),
          esc(o.cancellation_reason||''),
        ]),
      ];
    } else if (type === 'customers') {
      filename = `clients_${new Date().toISOString().slice(0,10)}.csv`;
      rows = [
        ['Nom','Email','Rôle','Statut','Inscription'],
        ...customers.map(c => [
          esc(c.full_name), c.email||'',
          ROLE_LABELS[c.role]||c.role,
          c.is_active!==false?'Actif':'Inactif',
          new Date(c.created_at).toLocaleDateString('fr-FR'),
        ]),
      ];
    }
    const csv = '\uFEFF' + rows.map(r => r.join(';')).join('\n');
    const blob = new Blob([csv], { type:'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download=filename; a.click();
    URL.revokeObjectURL(url);
  };
  
  // ── PROMO CODE FUNCTIONS ──────────────────────────────────────
  const emptyPromo = { code:'', description:'', discount_type:'percentage', discount_value:'', min_order_amount:'', max_uses:'', max_uses_per_user:1, expires_at:'', applicable_to:'all', active:true };

  const savePromo = async () => {
    if (!editPromo.code || !editPromo.discount_value) { setPromoMsg('❌ Code et valeur requis.'); setTimeout(() => setPromoMsg(''), 3000); return; }
    setSavingPromo(true);
    try {
      const payload = {
        code: editPromo.code.toUpperCase().trim(),
        description: editPromo.description || null,
        discount_type: editPromo.discount_type,
        discount_value: +editPromo.discount_value,
        min_order_amount: editPromo.min_order_amount ? +editPromo.min_order_amount : null,
        max_uses: editPromo.max_uses ? +editPromo.max_uses : null,
        max_uses_per_user: +editPromo.max_uses_per_user || 1,
        expires_at: editPromo.expires_at || null,
        applicable_to: editPromo.applicable_to || 'all',
        active: editPromo.active !== false,
      };
      const { error } = editPromo.id
        ? await supabase.from('promo_codes').update(payload).eq('id', editPromo.id)
        : await supabase.from('promo_codes').insert(payload);
      if (error) { setPromoMsg('❌ ' + error.message); } else { setPromoModal(null); setPromoMsg('✅ Code sauvegardé'); fetchAll(); }
    } catch(e) { setPromoMsg('❌ ' + e.message); } finally { setSavingPromo(false); setTimeout(() => setPromoMsg(''), 3000); }
  };

  const togglePromoActive = async (promo) => {
    await supabase.from('promo_codes').update({ active: !promo.active }).eq('id', promo.id);
    fetchAll();
  };

  const deletePromo = async (id) => {
    await supabase.from('promo_codes').delete().eq('id', id);
    fetchAll();
  };

  // ── REFUND FUNCTIONS ──────────────────────────────────────
  const openRefundModal = (order) => {
    setRefundForm({ amount: order.total || '', method: 'cash', notes: '' });
    setSelectedRefund(order);
    setRefundModal(true);
  };

  const submitRefund = async () => {
    if (!refundForm.amount || !selectedRefund) return;
    setProcessingRefund(true);
    try {
      const { error } = await supabase.from('refunds').insert({
        order_id: selectedRefund.id,
        amount: +refundForm.amount,
        method: refundForm.method,
        notes: refundForm.notes || null,
        status: 'pending',
        requested_by: user?.id,
      });
      if (error) throw error;
      // Add tracking note on the order
      await supabase.from('order_tracking').insert({
        order_id: selectedRefund.id,
        status: selectedRefund.status,
        message: `Demande de remboursement créée : ${(+refundForm.amount).toLocaleString()} FCFA via ${refundForm.method}`,
        created_by: user?.id,
      });
      setRefundModal(false);
      setRefundMsg('✅ Demande de remboursement créée');
      fetchAll();
    } catch(e) { setRefundMsg('❌ ' + e.message); } finally { setProcessingRefund(false); setTimeout(() => setRefundMsg(''), 3000); }
  };

  const updateRefundStatus = async (refundId, status) => {
    await supabase.from('refunds').update({ status, processed_at: status === 'completed' ? new Date().toISOString() : null, processed_by: user?.id }).eq('id', refundId);
    setRefundMsg('✅ Statut mis à jour');
    fetchAll();
    setTimeout(() => setRefundMsg(''), 2000);
  };

  const openEdit = (p) => { setEditProduct({ ...p, images:p.images&&Array.isArray(p.images)?p.images:(p.image_url?[p.image_url]:[]), newImageUrl:'', colors:p.colors||[], sizes:p.sizes||[], size_catalog:p.size_catalog||'general', subcategory:p.subcategory||'', variantImages:p.variant_images||{}, color_variants:p.color_variants||[] }); setModal('edit'); };

  const filteredProducts = useMemo(() => products.filter(p => p.name?.toLowerCase().includes(searchProd.toLowerCase()) && (activeTab==='all'||(activeTab==='active'&&p.active)||(activeTab==='inactive'&&!p.active)||(activeTab==='promo'&&p.promo))), [products, searchProd, activeTab]);
  const paginatedProducts = useMemo(() => { const s=(currentPage-1)*PAGE_SIZE; return filteredProducts.slice(s,s+PAGE_SIZE); }, [filteredProducts, currentPage]);
  const totalPages = Math.ceil(filteredProducts.length / PAGE_SIZE);
  const filteredOrders = useMemo(() => orders.filter(o => (o.customer_name||'').toLowerCase().includes(searchOrder.toLowerCase())||(o.customer_email||'').toLowerCase().includes(searchOrder.toLowerCase())||(o.order_number||'').includes(searchOrder)), [orders, searchOrder]);
  const filteredCustomers = useMemo(() => customers.filter(c => { const matchSearch = (c.full_name||'').toLowerCase().includes(searchCust.toLowerCase())||(c.email||'').toLowerCase().includes(searchCust.toLowerCase()); const matchRole = roleFilter === 'all' || c.role === roleFilter; return matchSearch && matchRole; }), [customers, searchCust, roleFilter]);

  if (loading || !hasRole('admin','moderator')) return ( <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center' }}><div style={{ width:48, height:48, border:'2px solid #e0e0e0', borderTopColor:'#1a1a1a', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} /><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></div> );

  const sideItem = (s, label, icon) => ( <button key={s} onClick={() => setSection(s)} style={{ display:'flex', alignItems:'center', gap:12, width:'100%', padding:'12px 20px', background:section===s?'rgba(255,255,255,0.1)':'none', border:'none', borderLeft:section===s?'2px solid white':'2px solid transparent', cursor:'pointer', color:section===s?'white':'rgba(255,255,255,0.6)', fontSize:'0.72rem', letterSpacing:1.5, textTransform:'uppercase', textAlign:'left', transition:'all 0.3s' }}><i className={`fas ${icon}`} style={{ width:16, textAlign:'center' }} />{label}</button> );

  return (
    <div style={{ display:'flex', minHeight:'100vh', background:'#f4f4f2' }}>
      <div style={{ width:240, background:'#1a1a1a', display:'flex', flexDirection:'column', position:'fixed', top:0, left:0, bottom:0, zIndex:100 }}>
        <div style={{ padding:'32px 20px 24px', borderBottom:'1px solid rgba(255,255,255,0.1)' }}>
          <Link to="/" style={{ fontFamily:"'Playfair Display',serif", fontSize:'0.95rem', letterSpacing:4, color:'white', textDecoration:'none' }}>FLASHSTORE</Link>
          <p style={{ fontSize:'0.55rem', letterSpacing:2, color:'rgba(255,255,255,0.4)', marginTop:4, textTransform:'uppercase' }}>{isSuperAdmin ? 'Super Administration' : profile?.role==='admin'?'Administration':'Modération'}</p>
        </div>
        <nav style={{ padding:'16px 0', flex:1 }}>
          {sideItem('dashboard','Tableau de bord','fa-chart-line')}
          {sideItem('products','Produits','fa-box')}
          {sideItem('orders','Commandes','fa-shopping-bag')}
          {hasRole('admin') && sideItem('customers','Clients & Rôles','fa-users')}
          {hasRole('admin') && sideItem('promos','Codes promo','fa-tag')}
          {hasRole('admin') && sideItem('refunds','Remboursements','fa-undo-alt')}
        </nav>
        <div style={{ padding:'16px 0', borderTop:'1px solid rgba(255,255,255,0.1)' }}>
          <Link to="/account" style={{ display:'flex', alignItems:'center', gap:12, width:'100%', padding:'12px 20px', color:'rgba(255,255,255,0.5)', textDecoration:'none', fontSize:'0.65rem', letterSpacing:1.5, textTransform:'uppercase' }}><i className="fas fa-user" style={{ width:16 }} /> Mon compte</Link>
        </div>
      </div>

      <div style={{ marginLeft:240, flex:1, padding:36 }}>
        {/* DASHBOARD */}
        {section === 'dashboard' && (
          <div>
            <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.6rem', fontWeight:400, color:'#1a1a1a', marginBottom:32 }}>Tableau de bord</h1>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(6,1fr)', gap:16, marginBottom:36 }}>
              {[
                { label:'Produits', value:stats.products, icon:'fa-box', color:'#3b82f6' },
                { label:'Commandes', value:stats.orders, icon:'fa-shopping-bag', color:'#10b981' },
                { label:'En attente', value:stats.pending, icon:'fa-clock', color:'#f59e0b' },
                { label:'Annulées', value:stats.cancelled, icon:'fa-times-circle', color:'#ef4444' },
                { label:'Clients', value:stats.customers, icon:'fa-users', color:'#8b5cf6' },
                { label:'Revenus', value:stats.revenue.toLocaleString()+'F', icon:'fa-coins', color:'#1a1a1a' },
              ].map(s => ( <div key={s.label} style={{ background:'white', padding:'20px 18px' }}><div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}><p style={{ fontSize:'0.55rem', letterSpacing:2, color:'#999', textTransform:'uppercase' }}>{s.label}</p><div style={{ width:28, height:28, borderRadius:'50%', background:s.color+'18', display:'flex', alignItems:'center', justifyContent:'center' }}><i className={`fas ${s.icon}`} style={{ color:s.color, fontSize:'0.65rem' }} /></div></div><p style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', color:'#1a1a1a' }}>{s.value}</p></div> ))}
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:24, marginBottom:24 }}>
              <div style={{ background:'white', padding:24 }}><div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}><div><h2 style={{ fontSize:'0.65rem', letterSpacing:3, textTransform:'uppercase', color:'#1a1a1a', marginBottom:4 }}>📈 Évolution des revenus</h2><p style={{ fontSize:'0.6rem', color:'#aaa' }}>6 derniers mois (hors annulées)</p></div></div>{loadingData ? <div style={{ height:160, display:'flex', alignItems:'center', justifyContent:'center' }}><div style={{ width:24, height:24, border:'1px solid #eee', borderTopColor:'#1a1a1a', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} /></div> : <RevenueLineChart orders={orders} />}</div>
              <div style={{ background:'white', padding:24 }}><div style={{ marginBottom:20 }}><h2 style={{ fontSize:'0.65rem', letterSpacing:3, textTransform:'uppercase', color:'#1a1a1a', marginBottom:4 }}>🏷️ Ventes par catégorie</h2><p style={{ fontSize:'0.6rem', color:'#aaa' }}>Répartition du CA (hors annulées)</p></div>{loadingData ? <div style={{ height:140, display:'flex', alignItems:'center', justifyContent:'center' }}><div style={{ width:24, height:24, border:'1px solid #eee', borderTopColor:'#1a1a1a', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} /></div> : <CategoryPieChart orders={orders} products={products} />}</div>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:24, marginBottom:24 }}>
              <div style={{ background:'white', padding:24 }}><div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}><div><h2 style={{ fontSize:'0.65rem', letterSpacing:3, textTransform:'uppercase', color:'#1a1a1a', marginBottom:4 }}>📅 Ventes quotidiennes</h2><p style={{ fontSize:'0.6rem', color:'#aaa' }}>7 derniers jours (hors annulées)</p></div></div>{loadingData ? <div style={{ height:140, display:'flex', alignItems:'center', justifyContent:'center' }}><div style={{ width:24, height:24, border:'1px solid #eee', borderTopColor:'#1a1a1a', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} /></div> : <DailyBarChart orders={orders} />}</div>
              <div style={{ background:'white', padding:24 }}><div style={{ marginBottom:20 }}><h2 style={{ fontSize:'0.65rem', letterSpacing:3, textTransform:'uppercase', color:'#1a1a1a', marginBottom:4 }}>🏆 Top produits</h2><p style={{ fontSize:'0.6rem', color:'#aaa' }}>Meilleurs produits par CA (hors annulées)</p></div>{loadingData ? <div style={{ height:140, display:'flex', alignItems:'center', justifyContent:'center' }}><div style={{ width:24, height:24, border:'1px solid #eee', borderTopColor:'#1a1a1a', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} /></div> : <TopProductsTable orders={orders} products={products} />}</div>
            </div>
            <div style={{ background:'white', padding:28 }}><h2 style={{ fontSize:'0.7rem', letterSpacing:3, textTransform:'uppercase', color:'#999', marginBottom:20 }}>Dernières commandes</h2>{orders.slice(0,8).map(o => ( <div key={o.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'12px 0', borderBottom:'1px solid #f8f8f8' }}><div><span style={{ fontSize:'0.72rem', fontWeight:500 }}>{o.order_number}</span><span style={{ fontSize:'0.65rem', color:'#aaa', marginLeft:12 }}>{o.customer_name}</span></div><div style={{ display:'flex', alignItems:'center', gap:16 }}><span style={{ fontSize:'0.58rem', letterSpacing:2, padding:'3px 10px', background:STATUS_COLORS[o.status]+'18', color:STATUS_COLORS[o.status] }}>{STATUS_LABELS[o.status]}</span><span style={{ fontSize:'0.75rem', fontWeight:500 }}>{(o.total||0).toLocaleString()} F</span></div></div> ))}</div>
          </div>
        )}

        {/* PRODUCTS */}
        {section === 'products' && (
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:28 }}><h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.6rem', fontWeight:400 }}>Produits</h1><div style={{ display:'flex', gap:10 }}><button onClick={()=>exportCSV('products')} style={{ padding:'12px 20px', background:'white', color:'#555', border:'1px solid #ddd', fontSize:'0.62rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase', display:'flex', alignItems:'center', gap:7 }}><i className="fas fa-download" style={{ fontSize:'0.7rem' }}/>CSV</button><button onClick={() => { setEditProduct({ ...emptyProduct, images:[] }); setModal('add'); }} style={{ padding:'12px 24px', background:'#1a1a1a', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}>+ Nouveau produit</button></div></div>
            <div style={{ background:'white', padding:'16px 24px', marginBottom:20, display:'flex', gap:20, alignItems:'center', flexWrap:'wrap' }}><input value={searchProd} onChange={e => setSearchProd(e.target.value)} placeholder="Rechercher un produit..." style={{ border:'1px solid #eee', padding:'8px 14px', fontSize:'0.75rem', outline:'none', flex:1, minWidth:200 }} /><div style={{ display:'flex', gap:8 }}>{['all','active','inactive','promo'].map(t => ( <button key={t} onClick={() => { setActiveTab(t); setCurrentPage(1); }} style={{ padding:'6px 16px', background:activeTab===t?'#1a1a1a':'white', color:activeTab===t?'white':'#999', border:'1px solid #eee', fontSize:'0.6rem', letterSpacing:1.5, cursor:'pointer', textTransform:'uppercase' }}>{t==='all'?'Tous':t==='active'?'Actifs':t==='inactive'?'Inactifs':'Promo'}</button> ))}</div></div>
            <div style={{ background:'white', overflowX:'auto', overflowY:'auto', maxHeight:'calc(100vh - 300px)', scrollbarWidth:'none' }} className="hide-scrollbar"><style>{`.hide-scrollbar::-webkit-scrollbar { display: none; } .hide-scrollbar { scrollbar-width: none; -ms-overflow-style: none; }`}</style><table style={{ width:'100%', borderCollapse:'collapse', minWidth:800 }}><thead><tr style={{ borderBottom:'1px solid #f0f0f0', position:'sticky', top:0, background:'white', zIndex:10 }}>{['Image','Produit','Catégorie','Prix','Stock','Statut','Actions'].map(h => <th key={h} style={{ padding:'14px 16px', textAlign:'left', fontSize:'0.58rem', letterSpacing:2, color:'#aaa', textTransform:'uppercase', fontWeight:400 }}>{h}</th>)}</tr></thead><tbody>{paginatedProducts.map(p => ( <tr key={p.id} style={{ borderBottom:'1px solid #f8f8f8' }}><td style={{ padding:'12px 16px' }}><div style={{ width:44, height:44, overflow:'hidden', background:'#f2f2f0' }}><img src={getImg(p)} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} loading="lazy" onError={e => e.target.src=DEFAULT_IMG} /></div></td><td style={{ padding:'12px 16px' }}><p style={{ fontSize:'0.75rem', fontWeight:500 }}>{p.name}</p>{p.promo&&<span style={{ fontSize:'0.55rem', background:'#fef2f2', color:'#ef4444', padding:'2px 8px', letterSpacing:1 }}>PROMO</span>}</td><td style={{ padding:'12px 16px' }}><p style={{ fontSize:'0.7rem', color:'#777' }}>{p.category}</p>{p.subcategory&&<p style={{ fontSize:'0.6rem', color:'#aaa' }}>{p.subcategory}</p>}</td><td style={{ padding:'12px 16px' }}><p style={{ fontSize:'0.75rem', fontWeight:500 }}>{(p.price||0).toLocaleString()} F</p>{p.original_price&&<p style={{ fontSize:'0.65rem', color:'#aaa', textDecoration:'line-through' }}>{p.original_price.toLocaleString()} F</p>}</td><td style={{ padding:'12px 16px', fontSize:'0.75rem', color:(p.stock||0)<=5?'#ef4444':'#555' }}>{p.stock||0}</td><td style={{ padding:'12px 16px' }}><button onClick={() => toggleActive(p)} style={{ padding:'4px 12px', background:p.active?'#f0fdf4':'#fef2f2', color:p.active?'#10b981':'#ef4444', border:'none', fontSize:'0.58rem', letterSpacing:1.5, cursor:'pointer' }}>{p.active?'Actif':'Inactif'}</button></td><td style={{ padding:'12px 16px' }}><div style={{ display:'flex', gap:8 }}><button onClick={() => openEdit(p)} style={{ padding:'6px 12px', background:'#f8f8f8', border:'1px solid #eee', fontSize:'0.65rem', cursor:'pointer' }}><i className="fas fa-edit" /></button><button onClick={() => setDeleteConfirm(p.id)} style={{ padding:'6px 12px', background:'#fef2f2', border:'1px solid #fecaca', color:'#ef4444', fontSize:'0.65rem', cursor:'pointer' }}><i className="fas fa-trash" /></button></div></td></tr>))}</tbody></table></div>
            {totalPages > 1 && ( <div style={{ display:'flex', justifyContent:'center', gap:8, marginTop:24, padding:16, background:'white' }}><button onClick={() => setCurrentPage(p => Math.max(1,p-1))} disabled={currentPage===1} style={{ padding:'8px 16px', background:currentPage===1?'#f0f0f0':'#1a1a1a', color:currentPage===1?'#999':'white', border:'none', cursor:currentPage===1?'not-allowed':'pointer', fontSize:'0.65rem' }}>← Précédent</button><span style={{ padding:'8px 16px', background:'#f5f5f5', fontSize:'0.65rem' }}>Page {currentPage} / {totalPages}</span><button onClick={() => setCurrentPage(p => Math.min(totalPages,p+1))} disabled={currentPage===totalPages} style={{ padding:'8px 16px', background:currentPage===totalPages?'#f0f0f0':'#1a1a1a', color:currentPage===totalPages?'#999':'white', border:'none', cursor:currentPage===totalPages?'not-allowed':'pointer', fontSize:'0.65rem' }}>Suivant →</button></div> )}
          </div>
        )}

        {/* ORDERS */}
        {section === 'orders' && (
          <div>
            <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.6rem', fontWeight:400, marginBottom:28 }}>Commandes</h1>
            {selectedOrder ? (
              <div style={{ background:'white', padding:32 }}>
                <button onClick={() => setSelectedOrder(null)} style={{ background:'none', border:'none', cursor:'pointer', color:'#999', fontSize:'0.65rem', letterSpacing:2, marginBottom:24 }}><i className="fas fa-arrow-left" style={{ marginRight:8 }} /> Retour</button>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24, flexWrap:'wrap', gap:16 }}>
                  <div><h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:400 }}>{selectedOrder.order_number}</h2><p style={{ fontSize:'0.65rem', color:'#999', marginTop:4 }}>{new Date(selectedOrder.created_at).toLocaleString('fr-FR')}</p></div>
                  <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>{Object.keys(STATUS_LABELS).map(s => (<button key={s} onClick={() => updateOrderStatus(selectedOrder.id, s)} style={{ padding:'6px 14px', background:selectedOrder.status===s?STATUS_COLORS[s]:'white', color:selectedOrder.status===s?'white':STATUS_COLORS[s], border:`1px solid ${STATUS_COLORS[s]}`, fontSize:'0.58rem', letterSpacing:1.5, cursor:'pointer', textTransform:'uppercase' }}>{STATUS_LABELS[s]}</button>))}</div>
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(250px,1fr))', gap:32, marginBottom:24 }}>
                  <div><p style={lbl}>Client</p><p style={{ fontSize:'0.78rem', fontWeight:500 }}>{selectedOrder.customer_name}</p><p style={{ fontSize:'0.72rem', color:'#777' }}>{selectedOrder.customer_email}</p><p style={{ fontSize:'0.72rem', color:'#777' }}>{selectedOrder.customer_phone}</p></div>
                  <div><p style={lbl}>Livraison</p><p style={{ fontSize:'0.75rem', color:'#555', lineHeight:1.6 }}>{typeof selectedOrder.shipping_address==='object'?[selectedOrder.shipping_address?.line1,selectedOrder.shipping_address?.city,selectedOrder.shipping_address?.country].filter(Boolean).join(', '):selectedOrder.shipping_address||'—'}</p></div>
                </div>
                {(selectedOrder.items||[]).map((item,i) => (<div key={i} style={{ display:'flex', gap:16, padding:'12px 0', borderBottom:'1px solid #f8f8f8', flexWrap:'wrap' }}><div style={{ width:50, height:50, background:'#f2f2f0', overflow:'hidden', flexShrink:0 }}><img src={item.image||item.product_image||DEFAULT_IMG} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} onError={e=>e.target.src=DEFAULT_IMG} /></div><div style={{ flex:1 }}><p style={{ fontSize:'0.72rem', fontWeight:500 }}>{item.name||item.product_name}</p><p style={{ fontSize:'0.65rem', color:'#aaa' }}>Qté: {item.quantity} × {(item.price||item.unit_price||0).toLocaleString()} F</p></div><p style={{ fontSize:'0.72rem', fontWeight:500 }}>{((item.price||item.unit_price||0)*item.quantity).toLocaleString()} F</p></div>))}
                <div style={{ textAlign:'right', marginTop:16, paddingTop:16, borderTop:'1px solid #eee' }}><p style={{ fontFamily:"'Playfair Display',serif", fontSize:'1rem' }}>Total : {(selectedOrder.total||0).toLocaleString()} FCFA</p></div>
                {selectedOrder.cancellation_reason && (<div style={{ marginTop:16, padding:14, background:'#fef2f2', borderLeft:'3px solid #ef4444' }}><p style={{ fontSize:'0.62rem', color:'#ef4444', letterSpacing:1, textTransform:'uppercase', marginBottom:4 }}>Raison d'annulation</p><p style={{ fontSize:'0.72rem', color:'#555' }}>{selectedOrder.cancellation_reason}</p></div>)}
                {/* REFUND BUTTON */}
                {(selectedOrder.status === 'cancelled' || selectedOrder.status === 'delivered') && (
                  <div style={{ marginTop:16, display:'flex', justifyContent:'flex-end' }}>
                    <button onClick={() => openRefundModal(selectedOrder)} style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 20px', background:'#fafaf8', border:'1px solid #ddd', color:'#555', fontSize:'0.62rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}>
                      <i className="fas fa-undo-alt" /> Créer un remboursement
                    </button>
                  </div>
                )}
                <div style={{ marginTop:28, borderTop:'1px solid #f0f0f0', paddingTop:24 }}><p style={lbl}>Suivi de commande</p><div style={{ maxHeight:300, overflowY:'auto', scrollbarWidth:'none' }} className="hide-scrollbar">{tracking.map(t => (<div key={t.id} style={{ display:'flex', gap:12, marginBottom:12 }}><div style={{ width:8, height:8, borderRadius:'50%', background:'#1a1a1a', marginTop:4, flexShrink:0 }} /><div><p style={{ fontSize:'0.7rem', fontWeight:500 }}>{STATUS_LABELS[t.status]||t.status}</p>{t.message&&<p style={{ fontSize:'0.65rem', color:'#aaa' }}>{t.message}</p>}<p style={{ fontSize:'0.58rem', color:'#ccc' }}>{new Date(t.created_at).toLocaleString('fr-FR')}</p></div></div>))}</div><div style={{ display:'flex', gap:12, marginTop:16, flexWrap:'wrap' }}><input value={trackMsg} onChange={e => setTrackMsg(e.target.value)} placeholder="Ajouter une note de suivi..." style={{ flex:1, padding:'8px 12px', border:'1px solid #eee', fontSize:'0.72rem', outline:'none', minWidth:150 }} /><button onClick={addTrackingNote} style={{ padding:'8px 20px', background:'#1a1a1a', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:2, cursor:'pointer' }}>Ajouter</button></div></div>
              </div>
            ) : (
              <div style={{ background:'white' }}>
                <div style={{ padding:'16px 24px', borderBottom:'1px solid #f0f0f0', display:'flex', gap:12, alignItems:'center' }}><input value={searchOrder} onChange={e => setSearchOrder(e.target.value)} placeholder="Rechercher une commande..." style={{ border:'1px solid #eee', padding:'8px 14px', fontSize:'0.75rem', outline:'none', flex:1, maxWidth:300 }} /><button onClick={()=>exportCSV('orders')} style={{ padding:'8px 18px', background:'white', color:'#555', border:'1px solid #ddd', fontSize:'0.62rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase', display:'flex', alignItems:'center', gap:7, whiteSpace:'nowrap' }}><i className="fas fa-download" style={{ fontSize:'0.7rem' }}/>CSV</button></div>
                <div style={{ overflowX:'auto', scrollbarWidth:'none' }} className="hide-scrollbar">
                  <table style={{ width:'100%', borderCollapse:'collapse', minWidth:800 }}>
                    <thead><tr style={{ borderBottom:'1px solid #f0f0f0' }}>{['N°','Client','Date','Statut','Total',''].map(h => <th key={h} style={{ padding:'14px 16px', textAlign:'left', fontSize:'0.58rem', letterSpacing:2, color:'#aaa', textTransform:'uppercase', fontWeight:400 }}>{h}</th>)}</tr></thead>
                    <tbody>{filteredOrders.map(o => (<tr key={o.id} style={{ borderBottom:'1px solid #f8f8f8', cursor:'pointer' }} onClick={() => { setSelectedOrder(o); loadTracking(o.id); }} onMouseEnter={e=>e.currentTarget.style.background='#fafaf8'} onMouseLeave={e=>e.currentTarget.style.background='none'}><td style={{ padding:'14px 16px', fontSize:'0.72rem', fontWeight:500 }}>{o.order_number}</td><td style={{ padding:'14px 16px' }}><p style={{ fontSize:'0.72rem' }}>{o.customer_name}</p><p style={{ fontSize:'0.62rem', color:'#aaa' }}>{o.customer_email}</p></td><td style={{ padding:'14px 16px', fontSize:'0.65rem', color:'#777' }}>{new Date(o.created_at).toLocaleDateString('fr-FR')}</td><td style={{ padding:'14px 16px' }}><span style={{ padding:'4px 10px', background:STATUS_COLORS[o.status]+'18', color:STATUS_COLORS[o.status], fontSize:'0.58rem', letterSpacing:1.5 }}>{STATUS_LABELS[o.status]}</span></td><td style={{ padding:'14px 16px', fontSize:'0.78rem', fontWeight:500 }}>{(o.total||0).toLocaleString()} F</td><td style={{ padding:'14px 16px' }}><i className="fas fa-chevron-right" style={{ color:'#ccc', fontSize:'0.7rem' }} /></td></tr>))}</tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* CUSTOMERS */}
        {section === 'customers' && hasRole('admin') && (
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:28 }}>
              <div><h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.6rem', fontWeight:400 }}>Clients & Rôles</h1>{isSuperAdmin && (<p style={{ fontSize:'0.6rem', letterSpacing:1.5, color:'#f59e0b', textTransform:'uppercase', marginTop:4 }}><i className="fas fa-crown" style={{ marginRight:6 }} />Mode Super-Admin activé</p>)}</div>
              <div style={{ display:'flex', gap:8, alignItems:'center' }}><button onClick={()=>exportCSV('customers')} style={{ padding:'8px 18px', background:'white', color:'#555', border:'1px solid #ddd', fontSize:'0.62rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase', display:'flex', alignItems:'center', gap:7 }}><i className="fas fa-download" style={{ fontSize:'0.7rem' }}/>CSV</button><select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} style={{ border:'1px solid #eee', padding:'8px 12px', fontSize:'0.65rem', outline:'none', cursor:'pointer', background:'white' }}><option value="all">Tous les rôles</option>{ROLES.map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select></div>
            </div>
            {roleMsg && (<div style={{ padding:'10px 16px', background:roleMsg.startsWith('❌')?'#fef2f2':'#f0fdf4', color:roleMsg.startsWith('❌')?'#ef4444':'#10b981', fontSize:'0.7rem', marginBottom:16, borderLeft:`3px solid ${roleMsg.startsWith('❌')?'#ef4444':'#10b981'}` }}>{roleMsg}</div>)}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16, marginBottom:20 }}>{ROLES.map(r => (<div key={r} style={{ background:'white', padding:16, borderLeft:`3px solid ${ROLE_COLORS[r]}` }}><p style={{ fontSize:'0.58rem', letterSpacing:2, color:'#999', textTransform:'uppercase', marginBottom:6 }}>{ROLE_LABELS[r]}</p><p style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.3rem', color:'#1a1a1a' }}>{customers.filter(c => c.role === r).length}</p></div>))}</div>
            <div style={{ background:'white', padding:'16px 24px', marginBottom:20 }}><input value={searchCust} onChange={e => setSearchCust(e.target.value)} placeholder="Rechercher un utilisateur..." style={{ border:'1px solid #eee', padding:'8px 14px', fontSize:'0.75rem', outline:'none', width:'100%', maxWidth:350 }} /></div>
            <div style={{ background:'white', overflowX:'auto', scrollbarWidth:'none' }} className="hide-scrollbar">
              <table style={{ width:'100%', borderCollapse:'collapse', minWidth:800 }}>
                <thead><tr style={{ borderBottom:'1px solid #f0f0f0' }}>{['Utilisateur','Email','Rôle actuel','Changer le rôle','Statut','Inscription','Actions'].map(h => <th key={h} style={{ padding:'14px 16px', textAlign:'left', fontSize:'0.58rem', letterSpacing:2, color:'#aaa', textTransform:'uppercase', fontWeight:400 }}>{h}</th>)}</tr></thead>
                <tbody>{filteredCustomers.map(c => { const isOwnAccount = c.id === user?.id; const isTargetAdmin = c.role === 'admin'; const canModify = !isOwnAccount && (isSuperAdmin || !isTargetAdmin); return (<tr key={c.id} style={{ borderBottom:'1px solid #f8f8f8', background: isOwnAccount ? '#fafaf8' : 'white' }}><td style={{ padding:'14px 16px' }}><div style={{ display:'flex', alignItems:'center', gap:10 }}><div style={{ width:34, height:34, borderRadius:'50%', background:ROLE_COLORS[c.role]+'22', border:`1px solid ${ROLE_COLORS[c.role]}`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}><i className="fas fa-user" style={{ color:ROLE_COLORS[c.role], fontSize:'0.7rem' }} /></div><div><p style={{ fontSize:'0.72rem', fontWeight:500 }}>{c.full_name||'—'}</p>{isOwnAccount && <p style={{ fontSize:'0.55rem', color:'#3b82f6', letterSpacing:1 }}>VOUS</p>}{c.is_super_admin && <p style={{ fontSize:'0.55rem', color:'#f59e0b', letterSpacing:1 }}>SUPER-ADMIN</p>}</div></div></td><td style={{ padding:'14px 16px', fontSize:'0.7rem', color:'#777' }}>{c.email}</td><td style={{ padding:'14px 16px' }}><span style={{ padding:'4px 10px', background:ROLE_COLORS[c.role]+'18', color:ROLE_COLORS[c.role], fontSize:'0.58rem', letterSpacing:1.5, textTransform:'uppercase' }}>{ROLE_LABELS[c.role] || c.role}</span></td><td style={{ padding:'14px 16px' }}>{canModify ? (<select value={c.role} onChange={e => updateCustomerRole(c.id, e.target.value, c.role)} style={{ border:'1px solid #eee', padding:'5px 10px', fontSize:'0.65rem', outline:'none', cursor:'pointer', background:'white' }}>{ROLES.filter(r => isSuperAdmin || r !== 'admin' || c.role === 'admin').map(r => (<option key={r} value={r}>{ROLE_LABELS[r]}</option>))}</select>) : (<span style={{ fontSize:'0.62rem', color:'#ccc' }}>—</span>)}</td><td style={{ padding:'14px 16px' }}><span style={{ fontSize:'0.62rem', color:c.is_active!==false?'#10b981':'#ef4444' }}>{c.is_active!==false?'Actif':'Inactif'}</span></td><td style={{ padding:'14px 16px', fontSize:'0.65rem', color:'#aaa' }}>{new Date(c.created_at).toLocaleDateString('fr-FR')}</td><td style={{ padding:'14px 16px' }}>{canModify && (<button onClick={() => setDeleteUserConfirm(c)} title="Supprimer cet utilisateur" style={{ padding:'6px 10px', background:'#fef2f2', border:'1px solid #fecaca', color:'#ef4444', fontSize:'0.65rem', cursor:'pointer' }}><i className="fas fa-trash" /></button>)}</td></tr>); })}</tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════
           PROMO CODES SECTION
      ═══════════════════════════════════════════════════════ */}
      {section === 'promos' && hasRole('admin') && (
        <div>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:28 }}>
            <div>
              <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.6rem', fontWeight:400 }}>Codes promo</h1>
              <p style={{ fontSize:'0.62rem', color:'#aaa', marginTop:4 }}>{promoCodes.length} code(s) au total</p>
            </div>
            <button onClick={() => { setEditPromo({ ...emptyPromo }); setPromoModal('add'); }} style={{ padding:'12px 24px', background:'#1a1a1a', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}>
              + Nouveau code
            </button>
          </div>

          {promoMsg && <div style={{ padding:'10px 16px', background:promoMsg.startsWith('❌')?'#fef2f2':'#f0fdf4', color:promoMsg.startsWith('❌')?'#ef4444':'#10b981', fontSize:'0.7rem', marginBottom:16, borderLeft:`3px solid ${promoMsg.startsWith('❌')?'#ef4444':'#10b981'}` }}>{promoMsg}</div>}

          {/* Stats row */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16, marginBottom:24 }}>
            {[
              { label:'Total codes', value: promoCodes.length, color:'#3b82f6' },
              { label:'Actifs', value: promoCodes.filter(p=>p.active).length, color:'#10b981' },
              { label:'Inactifs', value: promoCodes.filter(p=>!p.active).length, color:'#ef4444' },
              { label:'Utilisations totales', value: promoCodes.reduce((s,p) => s + (p.uses_count||0), 0), color:'#f59e0b' },
            ].map(s => (
              <div key={s.label} style={{ background:'white', padding:'20px 18px', borderLeft:`3px solid ${s.color}` }}>
                <p style={{ fontSize:'0.55rem', letterSpacing:2, color:'#999', textTransform:'uppercase', marginBottom:8 }}>{s.label}</p>
                <p style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.4rem', color:'#1a1a1a' }}>{s.value}</p>
              </div>
            ))}
          </div>

          <div style={{ background:'white', overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', minWidth:900 }}>
              <thead>
                <tr style={{ borderBottom:'1px solid #f0f0f0' }}>
                  {['Code','Type','Valeur','Min. commande','Utilisations','Expiration','Statut','Actions'].map(h => (
                    <th key={h} style={{ padding:'14px 16px', textAlign:'left', fontSize:'0.58rem', letterSpacing:2, color:'#aaa', textTransform:'uppercase', fontWeight:400 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {promoCodes.length === 0 ? (
                  <tr><td colSpan={8} style={{ padding:'40px', textAlign:'center', color:'#aaa', fontSize:'0.72rem' }}>Aucun code promo créé</td></tr>
                ) : promoCodes.map(p => (
                  <tr key={p.id} style={{ borderBottom:'1px solid #f8f8f8' }}>
                    <td style={{ padding:'14px 16px' }}>
                      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                        <span style={{ fontFamily:'monospace', fontSize:'0.8rem', fontWeight:700, letterSpacing:2, background:'#f5f5f5', padding:'3px 10px', border:'1px solid #eee' }}>{p.code}</span>
                      </div>
                      {p.description && <p style={{ fontSize:'0.6rem', color:'#aaa', marginTop:4 }}>{p.description}</p>}
                    </td>
                    <td style={{ padding:'14px 16px', fontSize:'0.68rem', color:'#555' }}>
                      {p.discount_type === 'percentage' ? 'Pourcentage' : 'Montant fixe'}
                    </td>
                    <td style={{ padding:'14px 16px' }}>
                      <span style={{ fontSize:'0.82rem', fontWeight:600, color:'#1a1a1a' }}>
                        {p.discount_type === 'percentage' ? `${p.discount_value}%` : `${(p.discount_value||0).toLocaleString()} F`}
                      </span>
                    </td>
                    <td style={{ padding:'14px 16px', fontSize:'0.68rem', color:'#777' }}>
                      {p.min_order_amount ? `${(p.min_order_amount).toLocaleString()} F` : '—'}
                    </td>
                    <td style={{ padding:'14px 16px', fontSize:'0.72rem' }}>
                      <span style={{ color:(p.uses_count||0) >= (p.max_uses||Infinity) ? '#ef4444' : '#555' }}>
                        {p.uses_count || 0}{p.max_uses ? ` / ${p.max_uses}` : ''}
                      </span>
                    </td>
                    <td style={{ padding:'14px 16px', fontSize:'0.65rem', color: p.expires_at && new Date(p.expires_at) < new Date() ? '#ef4444' : '#777' }}>
                      {p.expires_at ? new Date(p.expires_at).toLocaleDateString('fr-FR') : 'Sans limite'}
                    </td>
                    <td style={{ padding:'14px 16px' }}>
                      <button onClick={() => togglePromoActive(p)} style={{ padding:'3px 10px', background:p.active?'#f0fdf4':'#fef2f2', color:p.active?'#10b981':'#ef4444', border:'none', fontSize:'0.58rem', letterSpacing:1, cursor:'pointer' }}>
                        {p.active ? 'Actif' : 'Inactif'}
                      </button>
                    </td>
                    <td style={{ padding:'14px 16px' }}>
                      <div style={{ display:'flex', gap:8 }}>
                        <button onClick={() => { setEditPromo({ ...p }); setPromoModal('edit'); }} style={{ padding:'6px 10px', background:'#f8f8f8', border:'1px solid #eee', fontSize:'0.65rem', cursor:'pointer' }}><i className="fas fa-edit" /></button>
                        <button onClick={() => { if(window.confirm('Supprimer ce code ?')) deletePromo(p.id); }} style={{ padding:'6px 10px', background:'#fef2f2', border:'1px solid #fecaca', color:'#ef4444', fontSize:'0.65rem', cursor:'pointer' }}><i className="fas fa-trash" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════
           REFUNDS SECTION
      ═══════════════════════════════════════════════════════ */}
      {section === 'refunds' && hasRole('admin') && (
        <div>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:28 }}>
            <div>
              <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.6rem', fontWeight:400 }}>Remboursements</h1>
              <p style={{ fontSize:'0.62rem', color:'#aaa', marginTop:4 }}>{refunds.length} demande(s) au total</p>
            </div>
          </div>

          {refundMsg && <div style={{ padding:'10px 16px', background:refundMsg.startsWith('❌')?'#fef2f2':'#f0fdf4', color:refundMsg.startsWith('❌')?'#ef4444':'#10b981', fontSize:'0.7rem', marginBottom:16, borderLeft:`3px solid ${refundMsg.startsWith('❌')?'#ef4444':'#10b981'}` }}>{refundMsg}</div>}

          {/* Stats */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16, marginBottom:24 }}>
            {[
              { label:'En attente', value: refunds.filter(r=>r.status==='pending').length, color:'#f59e0b' },
              { label:'Approuvés', value: refunds.filter(r=>r.status==='approved').length, color:'#3b82f6' },
              { label:'Complétés', value: refunds.filter(r=>r.status==='completed').length, color:'#10b981' },
              { label:'Total remboursé', value: refunds.filter(r=>r.status==='completed').reduce((s,r)=>s+(r.amount||0),0).toLocaleString()+' F', color:'#1a1a1a' },
            ].map(s => (
              <div key={s.label} style={{ background:'white', padding:'20px 18px', borderLeft:`3px solid ${s.color}` }}>
                <p style={{ fontSize:'0.55rem', letterSpacing:2, color:'#999', textTransform:'uppercase', marginBottom:8 }}>{s.label}</p>
                <p style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', color:'#1a1a1a' }}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* Table */}
          <div style={{ background:'white', overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', minWidth:900 }}>
              <thead>
                <tr style={{ borderBottom:'1px solid #f0f0f0' }}>
                  {['Commande','Client','Montant','Méthode','Notes','Statut','Date','Actions'].map(h => (
                    <th key={h} style={{ padding:'14px 16px', textAlign:'left', fontSize:'0.58rem', letterSpacing:2, color:'#aaa', textTransform:'uppercase', fontWeight:400 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {refunds.length === 0 ? (
                  <tr><td colSpan={8} style={{ padding:'40px', textAlign:'center', color:'#aaa', fontSize:'0.72rem' }}>Aucune demande de remboursement</td></tr>
                ) : refunds.map(r => (
                  <tr key={r.id} style={{ borderBottom:'1px solid #f8f8f8' }}>
                    <td style={{ padding:'14px 16px' }}>
                      <p style={{ fontSize:'0.72rem', fontWeight:500 }}>{r.order?.order_number || '—'}</p>
                    </td>
                    <td style={{ padding:'14px 16px' }}>
                      <p style={{ fontSize:'0.72rem' }}>{r.order?.customer_name || '—'}</p>
                      <p style={{ fontSize:'0.6rem', color:'#aaa' }}>{r.order?.customer_email || ''}</p>
                    </td>
                    <td style={{ padding:'14px 16px' }}>
                      <p style={{ fontSize:'0.78rem', fontWeight:600, color:'#1a1a1a' }}>{(r.amount||0).toLocaleString()} F</p>
                      {r.order?.total && <p style={{ fontSize:'0.6rem', color:'#aaa' }}>sur {(r.order.total||0).toLocaleString()} F</p>}
                    </td>
                    <td style={{ padding:'14px 16px', fontSize:'0.68rem', color:'#555', textTransform:'capitalize' }}>{r.method || '—'}</td>
                    <td style={{ padding:'14px 16px', fontSize:'0.65rem', color:'#777', maxWidth:160 }}>
                      <span style={{ display:'block', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.notes || '—'}</span>
                    </td>
                    <td style={{ padding:'14px 16px' }}>
                      <span style={{ padding:'3px 10px', background:(REFUND_STATUS_COLORS[r.status]||'#aaa')+'18', color:REFUND_STATUS_COLORS[r.status]||'#aaa', fontSize:'0.58rem', letterSpacing:1.5 }}>
                        {REFUND_STATUS_LABELS[r.status] || r.status}
                      </span>
                    </td>
                    <td style={{ padding:'14px 16px', fontSize:'0.65rem', color:'#aaa' }}>{new Date(r.created_at).toLocaleDateString('fr-FR')}</td>
                    <td style={{ padding:'14px 16px' }}>
                      {r.status === 'pending' && (
                        <div style={{ display:'flex', gap:6 }}>
                          <button onClick={() => updateRefundStatus(r.id, 'approved')} style={{ padding:'5px 10px', background:'#eff6ff', border:'1px solid #bfdbfe', color:'#3b82f6', fontSize:'0.58rem', cursor:'pointer', letterSpacing:1, whiteSpace:'nowrap' }}>Approuver</button>
                          <button onClick={() => updateRefundStatus(r.id, 'rejected')} style={{ padding:'5px 10px', background:'#fef2f2', border:'1px solid #fecaca', color:'#ef4444', fontSize:'0.58rem', cursor:'pointer', letterSpacing:1 }}>Refuser</button>
                        </div>
                      )}
                      {r.status === 'approved' && (
                        <button onClick={() => updateRefundStatus(r.id, 'completed')} style={{ padding:'5px 12px', background:'#f0fdf4', border:'1px solid #bbf7d0', color:'#10b981', fontSize:'0.58rem', cursor:'pointer', letterSpacing:1, whiteSpace:'nowrap' }}>
                          ✓ Marquer remboursé
                        </button>
                      )}
                      {(r.status === 'completed' || r.status === 'rejected') && (
                        <span style={{ fontSize:'0.6rem', color:'#ccc' }}>{r.processed_at ? new Date(r.processed_at).toLocaleDateString('fr-FR') : '—'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRODUCT MODAL */}
      {(modal === 'add' || modal === 'edit') && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:2000, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
          <div style={{ background:'white', width:'100%', maxWidth:720, maxHeight:'90vh', overflowY:'auto', padding:40, scrollbarWidth:'none' }} className="hide-scrollbar">
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:32 }}><h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.1rem', fontWeight:400 }}>{modal==='edit'?'Modifier le produit':'Nouveau produit'}</h2><button onClick={() => setModal(null)} style={{ background:'none', border:'none', cursor:'pointer', fontSize:'1.1rem', color:'#aaa' }}>✕</button></div>
            <div style={{ marginBottom:28 }}>
              <label style={lbl}>Images du produit</label>
              <div style={{ display:'flex', gap:10, flexWrap:'wrap', marginBottom:12 }}>{(editProduct.images||[]).map((url,i) => (<div key={i} style={{ position:'relative', width:80, height:80 }}><img src={url} alt="" style={{ width:'100%', height:'100%', objectFit:'cover', background:'#f2f2f0' }} onError={e=>e.target.src=DEFAULT_IMG} />{i===0&&<span style={{ position:'absolute', bottom:0, left:0, right:0, background:'rgba(0,0,0,0.7)', color:'white', fontSize:'0.5rem', textAlign:'center', padding:'2px 0', letterSpacing:1 }}>PRINCIPALE</span>}<button onClick={() => removeImage(i)} style={{ position:'absolute', top:-6, right:-6, width:18, height:18, borderRadius:'50%', background:'#ef4444', border:'none', color:'white', cursor:'pointer', fontSize:'0.55rem', display:'flex', alignItems:'center', justifyContent:'center' }}>✕</button></div>))}
              <div onClick={() => fileRef.current?.click()} style={{ width:80, height:80, border:'1.5px dashed #ddd', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', cursor:'pointer', gap:4 }}>{uploading?<i className="fas fa-spinner fa-spin" style={{ color:'#aaa' }} />:<><i className="fas fa-plus" style={{ color:'#aaa', fontSize:'0.9rem' }} /><span style={{ fontSize:'0.55rem', color:'#aaa', letterSpacing:1 }}>UPLOAD</span></>}</div></div>
              <input ref={fileRef} type="file" accept="image/*" multiple onChange={handleFileUpload} style={{ display:'none' }} />
              <div style={{ display:'flex', gap:10 }}><input value={editProduct.newImageUrl||''} onChange={e=>setEditProduct(p=>({...p,newImageUrl:e.target.value}))} placeholder="Ou collez une URL d'image..." style={{ flex:1,...inp,border:'1px solid #eee',padding:'8px 12px' }} /><button onClick={addImageUrl} style={{ padding:'8px 16px', background:'#1a1a1a', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:1.5, cursor:'pointer', whiteSpace:'nowrap' }}>Ajouter URL</button></div>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(250px,1fr))', gap:20 }}>
              <div style={{ gridColumn:'span 2' }}><label style={lbl}>Nom du produit</label><input type="text" value={editProduct.name||''} onChange={e=>setEditProduct(p=>({...p,name:e.target.value}))} style={inp} /></div>
              <div><label style={lbl}>Catégorie</label><select value={editProduct.category||''} onChange={e=>setEditProduct(p=>({...p,category:e.target.value,subcategory:''}))} style={{...inp,cursor:'pointer'}}>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></div>
              {editProduct.category==='Mode'&&(<div><label style={lbl}>Sous-catégorie</label><select value={editProduct.subcategory||''} onChange={e=>setEditProduct(p=>({...p,subcategory:e.target.value}))} style={{...inp,cursor:'pointer'}}><option value="">-- Sélectionner --</option>{MODE_SUBCATEGORIES.map(s=><option key={s}>{s}</option>)}</select></div>)}
              <div><label style={lbl}>Prix (FCFA)</label><input type="number" value={editProduct.price||''} onChange={e=>setEditProduct(p=>({...p,price:e.target.value}))} style={inp} /></div>
              <div><label style={lbl}>Prix barré (FCFA)</label><input type="number" value={editProduct.original_price||''} onChange={e=>setEditProduct(p=>({...p,original_price:e.target.value}))} style={inp} /></div>
              <div><label style={lbl}>Stock</label><input type="number" value={editProduct.stock||''} onChange={e=>setEditProduct(p=>({...p,stock:e.target.value}))} style={inp} /></div>
              <div style={{ gridColumn:'span 2' }}><label style={lbl}>Description</label><textarea value={editProduct.description||''} onChange={e=>setEditProduct(p=>({...p,description:e.target.value}))} rows={3} style={{...inp,resize:'vertical'}} /></div>
            </div>
            {editProduct.category==='Mode'&&(<div style={{ marginTop:24, marginBottom:24, borderTop:'1px solid #eee', paddingTop:24 }}><label style={lbl}>Couleurs disponibles</label><div style={{ display:'flex', flexWrap:'wrap', gap:8, marginBottom:12 }}>{PRESET_COLORS.map(c=>{const sel=(editProduct.colors||[]).some(ec=>ec.name===c.name);return(<div key={c.name} onClick={()=>setEditProduct(p=>({...p,colors:sel?p.colors.filter(ec=>ec.name!==c.name):[...(p.colors||[]),{name:c.name,hex:c.hex}]}))} title={c.name} style={{width:32,height:32,borderRadius:'50%',background:c.hex,border:sel?'3px solid #1a1a1a':'2px solid #ddd',cursor:'pointer',position:'relative',transition:'border 0.2s'}}>{sel&&<div style={{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center'}}><i className="fas fa-check" style={{color:'white',fontSize:'0.55rem'}}/></div>}</div>);})}</div></div>)}
            {editProduct.category==='Mode'&&(<div style={{ marginBottom:24 }}><label style={lbl}>Tailles disponibles</label><div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>{(SIZE_CATALOGS[editProduct.size_catalog||'general']?.sizes||[]).map(sz=>{const sel=(editProduct.sizes||[]).includes(sz);return(<button key={sz} onClick={()=>setEditProduct(p=>({...p,sizes:sel?p.sizes.filter(s=>s!==sz):[...(p.sizes||[]),sz]}))} style={{padding:'6px 14px',border:'1px solid '+(sel?'#1a1a1a':'#ddd'),background:sel?'#1a1a1a':'white',color:sel?'white':'#555',fontSize:'0.65rem',letterSpacing:1,cursor:'pointer'}}>{sz}</button>);})}</div></div>)}

            {/* VARIANTS PAR COULEUR (style Zara) */}
            {editProduct.category === 'Mode' && (editProduct.colors||[]).length > 0 && (
              <div style={{ marginBottom:24, borderTop:'1px solid #eee', paddingTop:24 }}>
                <label style={lbl}>
                  Produits liés par couleur
                  <span style={{ fontWeight:400, color:'#bbb', fontSize:'0.55rem', letterSpacing:1, marginLeft:8 }}>style Zara — cliquer une couleur redirige vers l'autre produit</span>
                </label>
                <p style={{ fontSize:'0.65rem', color:'#aaa', marginBottom:14, lineHeight:1.6 }}>
                  Pour chaque couleur, sélectionnez le produit correspondant. Laissez vide pour la couleur de <em>ce</em> produit.
                </p>
                <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                  {(editProduct.colors||[]).map(color => {
                    const linked = (editProduct.color_variants||[]).find(v => v.color === color.name);
                    return (
                      <div key={color.name} style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 14px', background:'#fafaf8', border:'1px solid #f0f0f0' }}>
                        <div style={{ width:20, height:20, borderRadius:'50%', background:color.hex, border:'1px solid #ddd', flexShrink:0 }} />
                        <span style={{ fontSize:'0.72rem', fontWeight:500, minWidth:80 }}>{color.name}</span>
                        <select
                          value={linked?.product_id || ''}
                          onChange={e => {
                            const pid = e.target.value;
                            setEditProduct(prev => {
                              const rest = (prev.color_variants||[]).filter(v => v.color !== color.name);
                              if (!pid) return { ...prev, color_variants: rest };
                              return { ...prev, color_variants: [...rest, { color: color.name, hex: color.hex, product_id: pid }] };
                            });
                          }}
                          style={{ flex:1, border:'1px solid #e0e0e0', padding:'7px 10px', fontSize:'0.68rem', outline:'none', background:'white', cursor:'pointer' }}
                        >
                          <option value="">— Couleur de ce produit (pas de lien) —</option>
                          {products
                            .filter(p => p.id !== editProduct.id && p.category === 'Mode')
                            .map(p => (
                              <option key={p.id} value={p.id}>
                                {p.name}{p.colors?.length ? ` (${p.colors.map(c=>c.name).join(', ')})` : ''}
                              </option>
                            ))
                          }
                        </select>
                        {linked?.product_id && (
                          <>
                            <span style={{ fontSize:'0.55rem', letterSpacing:1, background:'#f0fdf4', color:'#10b981', padding:'2px 8px', border:'1px solid #bbf7d0', whiteSpace:'nowrap' }}>LIÉ</span>
                            <button onClick={() => setEditProduct(prev => ({ ...prev, color_variants: (prev.color_variants||[]).filter(v => v.color !== color.name) }))} style={{ background:'none', border:'none', cursor:'pointer', color:'#ccc', fontSize:'0.85rem', lineHeight:1 }} title="Supprimer ce lien">✕</button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
                {(editProduct.color_variants||[]).length > 0 && (
                  <p style={{ fontSize:'0.6rem', color:'#aaa', marginTop:10, lineHeight:1.5 }}>
                    💡 <strong>Important :</strong> configurez aussi le lien inverse sur chaque produit lié pour une navigation bidirectionnelle.
                  </p>
                )}
              </div>
            )}

            <div style={{ display:'flex', gap:24, marginBottom:28 }}>{[['Produit actif','active'],['En promotion','promo']].map(([label,key])=>(<label key={key} style={{display:'flex',alignItems:'center',gap:8,fontSize:'0.72rem',color:'#555',cursor:'pointer'}}><input type="checkbox" checked={!!editProduct[key]} onChange={e=>setEditProduct(p=>({...p,[key]:e.target.checked}))}/>{label}</label>))}</div>
            <div style={{ display:'flex', gap:12 }}><button onClick={saveProduct} disabled={saving} style={{ flex:1, padding:14, background:'#1a1a1a', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:3, cursor:saving?'wait':'pointer', textTransform:'uppercase' }}>{saving?'Enregistrement...':'Enregistrer'}</button><button onClick={() => setModal(null)} style={{ flex:1, padding:14, background:'white', color:'#1a1a1a', border:'1px solid #ddd', fontSize:'0.65rem', letterSpacing:3, cursor:'pointer', textTransform:'uppercase' }}>Annuler</button></div>
          </div>
        </div>
      )}

      {/* ── PROMO CODE MODAL ── */}
      {(promoModal === 'add' || promoModal === 'edit') && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:2000, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
          <div style={{ background:'white', width:'100%', maxWidth:560, maxHeight:'90vh', overflowY:'auto', padding:40, scrollbarWidth:'none' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:32 }}>
              <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.1rem', fontWeight:400 }}>{promoModal==='edit'?'Modifier le code':'Nouveau code promo'}</h2>
              <button onClick={() => setPromoModal(null)} style={{ background:'none', border:'none', cursor:'pointer', fontSize:'1.1rem', color:'#aaa' }}>✕</button>
            </div>
            {promoMsg && <div style={{ padding:'10px 14px', background:promoMsg.startsWith('❌')?'#fef2f2':'#f0fdf4', color:promoMsg.startsWith('❌')?'#ef4444':'#10b981', fontSize:'0.7rem', marginBottom:20 }}>{promoMsg}</div>}
            <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
              <div>
                <label style={lbl}>Code promo *</label>
                <input value={editPromo.code||''} onChange={e=>setEditPromo(p=>({...p,code:e.target.value.toUpperCase()}))} placeholder="ex: FLASH20" style={{ ...inp, fontFamily:'monospace', fontSize:'0.9rem', letterSpacing:2, fontWeight:700 }} />
                <p style={{ fontSize:'0.58rem', color:'#bbb', marginTop:6 }}>Le code sera automatiquement mis en majuscules</p>
              </div>
              <div>
                <label style={lbl}>Description interne</label>
                <input value={editPromo.description||''} onChange={e=>setEditPromo(p=>({...p,description:e.target.value}))} placeholder="ex: Code lancement janvier 2025" style={inp} />
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20 }}>
                <div>
                  <label style={lbl}>Type de réduction *</label>
                  <select value={editPromo.discount_type||'percentage'} onChange={e=>setEditPromo(p=>({...p,discount_type:e.target.value}))} style={{...inp,cursor:'pointer'}}>
                    <option value="percentage">Pourcentage (%)</option>
                    <option value="fixed">Montant fixe (FCFA)</option>
                  </select>
                </div>
                <div>
                  <label style={lbl}>Valeur *</label>
                  <input type="number" value={editPromo.discount_value||''} onChange={e=>setEditPromo(p=>({...p,discount_value:e.target.value}))} placeholder={editPromo.discount_type==='percentage'?'ex: 20':'ex: 5000'} style={inp} />
                </div>
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20 }}>
                <div>
                  <label style={lbl}>Commande minimum (FCFA)</label>
                  <input type="number" value={editPromo.min_order_amount||''} onChange={e=>setEditPromo(p=>({...p,min_order_amount:e.target.value}))} placeholder="Laisser vide = sans minimum" style={inp} />
                </div>
                <div>
                  <label style={lbl}>Utilisations max (total)</label>
                  <input type="number" value={editPromo.max_uses||''} onChange={e=>setEditPromo(p=>({...p,max_uses:e.target.value}))} placeholder="Laisser vide = illimité" style={inp} />
                </div>
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20 }}>
                <div>
                  <label style={lbl}>Utilisations max par utilisateur</label>
                  <input type="number" value={editPromo.max_uses_per_user||1} onChange={e=>setEditPromo(p=>({...p,max_uses_per_user:e.target.value}))} style={inp} />
                </div>
                <div>
                  <label style={lbl}>Date d'expiration</label>
                  <input type="date" value={editPromo.expires_at ? editPromo.expires_at.slice(0,10) : ''} onChange={e=>setEditPromo(p=>({...p,expires_at:e.target.value}))} style={inp} />
                </div>
              </div>
              <div>
                <label style={lbl}>Applicable à</label>
                <select value={editPromo.applicable_to||'all'} onChange={e=>setEditPromo(p=>({...p,applicable_to:e.target.value}))} style={{...inp,cursor:'pointer'}}>
                  <option value="all">Tous les produits</option>
                  {CATEGORIES.map(c => <option key={c} value={c.toLowerCase()}>{c}</option>)}
                </select>
              </div>
              <label style={{ display:'flex', alignItems:'center', gap:10, fontSize:'0.72rem', cursor:'pointer' }}>
                <input type="checkbox" checked={editPromo.active !== false} onChange={e=>setEditPromo(p=>({...p,active:e.target.checked}))} />
                Code actif (utilisable immédiatement)
              </label>
            </div>
            <div style={{ display:'flex', gap:12, marginTop:32 }}>
              <button onClick={savePromo} disabled={savingPromo} style={{ flex:1, padding:14, background:'#1a1a1a', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:3, cursor:savingPromo?'wait':'pointer', textTransform:'uppercase' }}>{savingPromo?'Enregistrement...':'Enregistrer'}</button>
              <button onClick={() => setPromoModal(null)} style={{ flex:1, padding:14, background:'white', color:'#1a1a1a', border:'1px solid #ddd', fontSize:'0.65rem', letterSpacing:3, cursor:'pointer', textTransform:'uppercase' }}>Annuler</button>
            </div>
          </div>
        </div>
      )}

      {/* ── REFUND CREATION MODAL ── */}
      {refundModal && selectedRefund && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:2000, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
          <div style={{ background:'white', width:'100%', maxWidth:480, padding:40 }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:24 }}>
              <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1rem', fontWeight:400 }}>Créer un remboursement</h2>
              <button onClick={() => setRefundModal(false)} style={{ background:'none', border:'none', cursor:'pointer', fontSize:'1.1rem', color:'#aaa' }}>✕</button>
            </div>
            <div style={{ background:'#fafaf8', padding:'12px 16px', marginBottom:24, border:'1px solid #f0f0f0' }}>
              <p style={{ fontSize:'0.68rem', fontWeight:500 }}>{selectedRefund.order_number}</p>
              <p style={{ fontSize:'0.62rem', color:'#777' }}>{selectedRefund.customer_name} — Total : {(selectedRefund.total||0).toLocaleString()} FCFA</p>
            </div>
            {refundMsg && <div style={{ padding:'10px 14px', background:refundMsg.startsWith('❌')?'#fef2f2':'#f0fdf4', color:refundMsg.startsWith('❌')?'#ef4444':'#10b981', fontSize:'0.7rem', marginBottom:16 }}>{refundMsg}</div>}
            <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
              <div>
                <label style={lbl}>Montant à rembourser (FCFA) *</label>
                <input type="number" value={refundForm.amount} onChange={e=>setRefundForm(p=>({...p,amount:e.target.value}))} max={selectedRefund.total} style={inp} />
                <p style={{ fontSize:'0.58rem', color:'#bbb', marginTop:4 }}>Maximum : {(selectedRefund.total||0).toLocaleString()} FCFA</p>
              </div>
              <div>
                <label style={lbl}>Méthode de remboursement</label>
                <select value={refundForm.method} onChange={e=>setRefundForm(p=>({...p,method:e.target.value}))} style={{...inp,cursor:'pointer'}}>
                  <option value="cash">Espèces</option>
                  <option value="mobile_money">Mobile Money</option>
                  <option value="bank_transfer">Virement bancaire</option>
                  <option value="store_credit">Avoir en boutique</option>
                </select>
              </div>
              <div>
                <label style={lbl}>Notes internes</label>
                <textarea value={refundForm.notes} onChange={e=>setRefundForm(p=>({...p,notes:e.target.value}))} rows={3} placeholder="Raison du remboursement, instructions..." style={{...inp,border:'1px solid #eee',padding:'10px 12px',resize:'none'}} />
              </div>
            </div>
            <div style={{ display:'flex', gap:12, marginTop:28 }}>
              <button onClick={submitRefund} disabled={processingRefund} style={{ flex:1, padding:14, background:'#1a1a1a', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:3, cursor:processingRefund?'wait':'pointer', textTransform:'uppercase' }}>{processingRefund?'Traitement...':'Créer la demande'}</button>
              <button onClick={() => setRefundModal(false)} style={{ flex:1, padding:14, background:'white', color:'#1a1a1a', border:'1px solid #ddd', fontSize:'0.65rem', letterSpacing:3, cursor:'pointer', textTransform:'uppercase' }}>Annuler</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirms */}
      {deleteConfirm && (<div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:2000, display:'flex', alignItems:'center', justifyContent:'center' }}><div style={{ background:'white', padding:40, maxWidth:380, textAlign:'center' }}><i className="fas fa-exclamation-triangle" style={{ fontSize:'2rem', color:'#ef4444', marginBottom:16 }} /><p style={{ fontSize:'0.8rem', marginBottom:24, color:'#555' }}>Êtes-vous sûr de vouloir supprimer ce produit ?</p><div style={{ display:'flex', gap:12 }}><button onClick={() => deleteProduct(deleteConfirm)} style={{ flex:1, padding:14, background:'#ef4444', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}>Supprimer</button><button onClick={() => setDeleteConfirm(null)} style={{ flex:1, padding:14, background:'white', color:'#1a1a1a', border:'1px solid #ddd', fontSize:'0.65rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}>Annuler</button></div></div></div>)}
      {deleteUserConfirm && (<div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:2000, display:'flex', alignItems:'center', justifyContent:'center' }}><div style={{ background:'white', padding:40, maxWidth:420, textAlign:'center' }}><div style={{ width:56, height:56, borderRadius:'50%', background:'#fef2f2', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px' }}><i className="fas fa-user-times" style={{ fontSize:'1.4rem', color:'#ef4444' }} /></div><h3 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1rem', fontWeight:400, marginBottom:8 }}>Supprimer cet utilisateur ?</h3><p style={{ fontSize:'0.75rem', color:'#777', marginBottom:8 }}><strong>{deleteUserConfirm.full_name || deleteUserConfirm.email}</strong></p><p style={{ fontSize:'0.65rem', color:'#aaa', marginBottom:24 }}>Rôle : <span style={{ color:ROLE_COLORS[deleteUserConfirm.role] }}>{ROLE_LABELS[deleteUserConfirm.role]}</span><br/>Cette action supprime le profil de l'utilisateur. Elle est irréversible.</p><div style={{ display:'flex', gap:12 }}><button onClick={() => deleteUser(deleteUserConfirm.id, deleteUserConfirm.role)} style={{ flex:1, padding:14, background:'#ef4444', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}>Supprimer</button><button onClick={() => setDeleteUserConfirm(null)} style={{ flex:1, padding:14, background:'white', color:'#1a1a1a', border:'1px solid #ddd', fontSize:'0.65rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}>Annuler</button></div></div></div>)}

      <style>{`.hide-scrollbar::-webkit-scrollbar { display: none; } .hide-scrollbar { scrollbar-width: none; -ms-overflow-style: none; } @keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}