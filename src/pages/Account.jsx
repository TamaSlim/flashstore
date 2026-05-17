import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';

const TABS = [
  { key: 'profile',   label: 'Mon profil',        icon: 'fa-user' },
  { key: 'orders',    label: 'Mes commandes',      icon: 'fa-box' },
  { key: 'addresses', label: 'Mes adresses',       icon: 'fa-map-marker-alt' },
  { key: 'wishlist',  label: 'Ma wishlist',        icon: 'fa-heart' },
  { key: 'payments',  label: 'Paiements',          icon: 'fa-credit-card' },
  { key: 'security',  label: 'Sécurité',           icon: 'fa-shield-alt' },
];

const STATUS_LABELS = { pending:'En attente', processing:'En préparation', shipped:'Expédiée', delivered:'Livrée', cancelled:'Annulée' };
const STATUS_COLORS = { pending:'#f59e0b', processing:'#3b82f6', shipped:'#8b5cf6', delivered:'#10b981', cancelled:'#ef4444' };

// Statuts où le client peut encore annuler
const CANCELLABLE_STATUSES = ['pending', 'processing'];

const inp = { width:'100%', padding:'11px 0', border:'none', borderBottom:'1px solid #ddd', background:'transparent', fontSize:'0.82rem', outline:'none', boxSizing:'border-box', fontFamily:'inherit' };
const lbl = { fontSize:'0.58rem', letterSpacing:2, color:'#999', textTransform:'uppercase', display:'block', marginBottom:8 };

export default function Account() {
  const { user, profile, signOut, updateProfile, loading } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('profile');
  const [orders, setOrders] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [payments, setPayments] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [tracking, setTracking] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [loadingOrders, setLoadingOrders] = useState(false);
  
  // Cancel modal state
  const [cancelModal, setCancelModal] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelMsg, setCancelMsg] = useState('');

  // 2FA state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [toggling2FA, setToggling2FA] = useState(false);

  // Profile form
  const [profileForm, setProfileForm] = useState({ full_name:'', phone:'' });
  // Address form
  const [addrModal, setAddrModal] = useState(false);
  const [addrForm, setAddrForm] = useState({ label:'Domicile', full_name:'', phone:'', address_line1:'', city:'', country:'Sénégal', is_default:false });
  // Security form
  const [pwForm, setPwForm] = useState({ current:'', next:'', confirm:'' });
  const [pwMsg, setPwMsg] = useState('');

  // ============================================================
  //  FONCTION D'ENVOI D'EMAIL D'ANNULATION
  // ============================================================
  const sendCancellationEmail = async (orderNumber, customerEmail, customerName, reason) => {
    try {
      const subject = `❌ Votre commande ${orderNumber} a été annulée`;
      const html = `<!DOCTYPE html>
      <html>
      <head><meta charset="UTF-8"></head>
      <body style="font-family: Arial, sans-serif; padding: 20px;">
        <div style="max-width: 600px; margin: 0 auto; border: 1px solid #eee; padding: 30px;">
          <h2 style="color: #ef4444;">❌ Commande annulée</h2>
          <p>Bonjour <strong>${customerName}</strong>,</p>
          <p>Votre commande <strong>${orderNumber}</strong> a été annulée.</p>
          <p><strong>Raison :</strong> ${reason || 'Non spécifiée'}</p>
          <p>Si vous avez déjà effectué un paiement, le remboursement sera traité sous 5 à 7 jours ouvrables.</p>
          <a href="${window.location.origin}/account" style="background: #1a1a1a; color: white; padding: 12px 24px; text-decoration: none;">Voir mes commandes</a>
          <p style="margin-top: 20px; font-size: 12px; color: #999;">Flashstore — Votre boutique en ligne</p>
        </div>
      </body>
      </html>`;
      
      await fetch('https://lhxtcentgmneudtsoyar.supabase.co/functions/v1/send-order-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: customerEmail, subject, html }),
      });
      console.log('Email d\'annulation envoyé');
    } catch (err) {
      console.error('Erreur envoi email annulation:', err);
    }
  };

  useEffect(() => {
    if (profile) {
      setTwoFactorEnabled(profile.two_factor_enabled || false);
      setProfileForm({ full_name: profile.full_name || '', phone: profile.phone || '' });
    }
  }, [profile]);

  useEffect(() => { if (!loading && !user) navigate('/login'); }, [user, loading, navigate]);
  useEffect(() => { if (user && tab === 'orders') loadOrders(); }, [user, tab]);
  useEffect(() => { if (user && tab === 'addresses') loadAddresses(); }, [user, tab]);
  useEffect(() => { if (user && tab === 'wishlist') loadWishlist(); }, [user, tab]);
  useEffect(() => { if (user && tab === 'payments') loadPayments(); }, [user, tab]);

  const loadOrders = async () => {
    if (!user) return;
    setLoadingOrders(true);
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (!error && data) {
        const ordersWithItems = data.map(order => ({
          ...order,
          items: Array.isArray(order.items) ? order.items : []
        }));
        setOrders(ordersWithItems);
      } else {
        setOrders([]);
      }
    } catch (err) {
      console.error('loadOrders error:', err);
      setOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  };

  const loadAddresses = async () => {
    if (!user) return;
    try {
      const { data } = await supabase
        .from('addresses')
        .select('*')
        .eq('user_id', user.id)
        .order('is_default', { ascending: false })
        .limit(20);
      setAddresses(data || []);
    } catch (err) {
      setAddresses([]);
    }
  };

  const loadWishlist = async () => {
    if (!user) return;
    try {
      const { data } = await supabase
        .from('wishlist')
        .select('*, product:products(id, name, price, image_url, images)')
        .eq('user_id', user.id)
        .limit(30);
      setWishlist(data || []);
    } catch (err) {
      setWishlist([]);
    }
  };

  const loadPayments = async () => {
    if (!user) return;
    try {
      const { data } = await supabase
        .from('payments')
        .select('*, order:orders(order_number,total,status)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30);
      setPayments(data || []);
    } catch (err) {
      setPayments([]);
    }
  };

  const loadTracking = async (orderId) => {
    try {
      const { data } = await supabase
        .from('order_tracking')
        .select('*')
        .eq('order_id', orderId)
        .order('created_at');
      setTracking(data || []);
    } catch (err) {
      setTracking([]);
    }
  };

  // ---- ANNULATION DE COMMANDE AVEC EMAIL ----
  const openCancelModal = (order, e) => {
    e.stopPropagation();
    setCancelReason('');
    setCancelMsg('');
    setCancelModal(order);
  };

  const confirmCancelOrder = async () => {
    if (!cancelModal) return;
    setCancelling(true);
    setCancelMsg('');
    try {
      // Mettre à jour le statut de la commande
      const { error } = await supabase
        .from('orders')
        .update({ 
          status: 'cancelled',
          cancellation_reason: cancelReason || 'Annulée par le client',
          cancelled_at: new Date().toISOString()
        })
        .eq('id', cancelModal.id)
        .eq('user_id', user.id);

      if (error) throw error;

      // Ajouter une entrée dans order_tracking
      await supabase.from('order_tracking').insert({
        order_id: cancelModal.id,
        status: 'cancelled',
        message: cancelReason ? `Annulée par le client : ${cancelReason}` : 'Annulée par le client',
        created_by: user.id
      });

      // Remettre le stock
      const items = Array.isArray(cancelModal.items) ? cancelModal.items : [];
      for (const item of items) {
        if (item.product_id || item.id) {
          const pid = item.product_id || item.id;
          const { data: prod } = await supabase
            .from('products')
            .select('stock')
            .eq('id', pid)
            .maybeSingle();
          if (prod) {
            await supabase
              .from('products')
              .update({ stock: (prod.stock || 0) + (item.quantity || 1) })
              .eq('id', pid);
          }
        }
      }

      // ✅ ENVOYER L'EMAIL D'ANNULATION
      await sendCancellationEmail(
        cancelModal.order_number,
        user.email,
        profile?.full_name || user.email,
        cancelReason || 'Annulée par le client'
      );

      setCancelMsg('✅ Commande annulée avec succès');
      // Mettre à jour localement
      setOrders(prev => prev.map(o => o.id === cancelModal.id ? { ...o, status: 'cancelled' } : o));
      if (selectedOrder?.id === cancelModal.id) {
        setSelectedOrder(prev => ({ ...prev, status: 'cancelled' }));
        loadTracking(cancelModal.id);
      }
      setTimeout(() => {
        setCancelModal(null);
        setCancelMsg('');
      }, 1500);
    } catch (err) {
      setCancelMsg('❌ Erreur : ' + err.message);
    } finally {
      setCancelling(false);
    }
  };

  const saveProfile = async () => {
    setSaving(true);
    setMsg('');
    const { error } = await updateProfile(profileForm);
    setMsg(error ? '❌ ' + error.message : '✅ Profil mis à jour');
    setSaving(false);
  };

  const saveAddress = async () => {
    if (!addrForm.full_name || !addrForm.address_line1 || !addrForm.city) return;
    if (addrForm.is_default) {
      await supabase.from('addresses').update({ is_default: false }).eq('user_id', user.id);
    }
    await supabase.from('addresses').insert({ ...addrForm, user_id: user.id });
    setAddrModal(false);
    setAddrForm({ label:'Domicile', full_name:'', phone:'', address_line1:'', city:'', country:'Sénégal', is_default:false });
    loadAddresses();
  };

  const deleteAddress = async (id) => {
    await supabase.from('addresses').delete().eq('id', id);
    loadAddresses();
  };

  const setDefaultAddress = async (id) => {
    await supabase.from('addresses').update({ is_default: false }).eq('user_id', user.id);
    await supabase.from('addresses').update({ is_default: true }).eq('id', id);
    loadAddresses();
  };

  const removeWishlist = async (productId) => {
    await supabase.from('wishlist').delete().eq('user_id', user.id).eq('product_id', productId);
    loadWishlist();
  };

  const changePw = async () => {
    setPwMsg('');
    if (pwForm.next !== pwForm.confirm) { setPwMsg('❌ Les mots de passe ne correspondent pas'); return; }
    if (pwForm.next.length < 6) { setPwMsg('❌ Minimum 6 caractères'); return; }
    const { error } = await supabase.auth.updateUser({ password: pwForm.next });
    setPwMsg(error ? '❌ ' + error.message : '✅ Mot de passe mis à jour');
    if (!error) setPwForm({ current:'', next:'', confirm:'' });
  };

  const toggleTwoFactor = async () => {
    setToggling2FA(true);
    try {
      const newValue = !twoFactorEnabled;
      const { error } = await supabase.from('profiles').update({ two_factor_enabled: newValue }).eq('id', user.id);
      if (error) throw error;
      setTwoFactorEnabled(newValue);
      setMsg(`✅ 2FA ${newValue ? 'activée' : 'désactivée'} avec succès`);
      setTimeout(() => setMsg(''), 3000);
    } catch (err) {
      setMsg(`❌ Erreur: ${err.message}`);
    } finally {
      setToggling2FA(false);
    }
  };

  const getImg = (p) => {
    if (!p) return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400';
    if (p.images && Array.isArray(p.images) && p.images.length) return p.images[0];
    return p.image_url || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400';
  };

  if (loading) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center' }}>
      <div style={{ width:36, height:36, border:'1px solid #e0e0e0', borderTopColor:'#1a1a1a', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );

  return (
    <div style={{ background:'#fafaf8', minHeight:'100vh' }}>
      <Navbar />
      <div style={{ maxWidth:1100, margin:'0 auto', padding:'110px 40px 80px', display:'grid', gridTemplateColumns:'240px 1fr', gap:40, alignItems:'start' }}>

        {/* Sidebar */}
        <div style={{ background:'white', padding:'32px 0' }}>
          <div style={{ padding:'0 28px 28px', borderBottom:'1px solid #f0f0f0' }}>
            <div style={{ width:52, height:52, borderRadius:'50%', background:'#1a1a1a', display:'flex', alignItems:'center', justifyContent:'center', marginBottom:12 }}>
              <i className="fas fa-user" style={{ color:'white', fontSize:'1.1rem' }} />
            </div>
            <p style={{ fontSize:'0.82rem', fontWeight:500, color:'#1a1a1a', marginBottom:4 }}>{profile?.full_name || user?.email}</p>
            <p style={{ fontSize:'0.65rem', color:'#999', letterSpacing:1 }}>{profile?.role?.toUpperCase()}</p>
          </div>
          <nav style={{ padding:'16px 0' }}>
            {TABS.map(t => (
              <button key={t.key} onClick={() => setTab(t.key)} style={{ display:'flex', alignItems:'center', gap:12, width:'100%', padding:'12px 28px', background: tab===t.key ? '#f8f8f6' : 'none', border:'none', borderLeft: tab===t.key ? '2px solid #1a1a1a' : '2px solid transparent', cursor:'pointer', color: tab===t.key ? '#1a1a1a' : '#888', fontSize:'0.7rem', letterSpacing:1.5, textTransform:'uppercase', textAlign:'left', transition:'all 0.2s' }}>
                <i className={`fas ${t.icon}`} style={{ width:16, textAlign:'center' }} />
                {t.label}
              </button>
            ))}
            <button onClick={async () => { await signOut(); navigate('/'); }} style={{ display:'flex', alignItems:'center', gap:12, width:'100%', padding:'12px 28px', background:'none', border:'none', borderLeft:'2px solid transparent', cursor:'pointer', color:'#ef4444', fontSize:'0.7rem', letterSpacing:1.5, textTransform:'uppercase', marginTop:8 }}>
              <i className="fas fa-sign-out-alt" style={{ width:16, textAlign:'center' }} />
              Déconnexion
            </button>
          </nav>
        </div>

        {/* Main content */}
        <div>

          {/* ---- PROFILE ---- */}
          {tab === 'profile' && (
            <div style={{ background:'white', padding:36 }}>
              <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:400, marginBottom:32 }}>Mon profil</h2>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 32px' }}>
                {[['Nom complet','full_name','text'],['Téléphone','phone','tel']].map(([label, key, type]) => (
                  <div key={key} style={{ marginBottom:28 }}>
                    <label style={lbl}>{label}</label>
                    <input type={type} value={profileForm[key]} onChange={e => setProfileForm(p => ({ ...p, [key]: e.target.value }))} style={inp} />
                  </div>
                ))}
                <div style={{ marginBottom:28 }}>
                  <label style={lbl}>Email</label>
                  <input value={user?.email || ''} disabled style={{ ...inp, color:'#aaa' }} />
                </div>
                <div style={{ marginBottom:28 }}>
                  <label style={lbl}>Rôle</label>
                  <input value={profile?.role || 'customer'} disabled style={{ ...inp, color:'#aaa' }} />
                </div>
              </div>
              {msg && <p style={{ fontSize:'0.72rem', color: msg.startsWith('❌') ? '#ef4444' : '#10b981', marginBottom:16 }}>{msg}</p>}
              <button onClick={saveProfile} disabled={saving} style={{ padding:'12px 32px', background:'#1a1a1a', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:3, cursor:'pointer', textTransform:'uppercase' }}>
                {saving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          )}

          {/* ---- ORDERS ---- */}
          {tab === 'orders' && (
            <div>
              {selectedOrder ? (
                <div style={{ background:'white', padding:36 }}>
                  <button onClick={() => setSelectedOrder(null)} style={{ background:'none', border:'none', cursor:'pointer', color:'#999', fontSize:'0.65rem', letterSpacing:2, textTransform:'uppercase', marginBottom:24, display:'flex', alignItems:'center', gap:8 }}>
                    <i className="fas fa-arrow-left" /> Retour
                  </button>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:28 }}>
                    <div>
                      <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:400 }}>{selectedOrder.order_number}</h2>
                      <p style={{ fontSize:'0.65rem', color:'#999', marginTop:4 }}>{new Date(selectedOrder.created_at).toLocaleDateString('fr-FR', { year:'numeric', month:'long', day:'numeric' })}</p>
                    </div>
                    <div style={{ display:'flex', flexDirection:'column', alignItems:'flex-end', gap:10 }}>
                      <span style={{ padding:'6px 14px', background: STATUS_COLORS[selectedOrder.status] + '18', color: STATUS_COLORS[selectedOrder.status], fontSize:'0.6rem', letterSpacing:2, textTransform:'uppercase' }}>
                        {STATUS_LABELS[selectedOrder.status]}
                      </span>
                      {CANCELLABLE_STATUSES.includes(selectedOrder.status) && (
                        <button onClick={(e) => openCancelModal(selectedOrder, e)} style={{ padding:'6px 14px', background:'#fef2f2', color:'#ef4444', border:'1px solid #fecaca', fontSize:'0.6rem', letterSpacing:2, textTransform:'uppercase', cursor:'pointer' }}>
                          <i className="fas fa-times" style={{ marginRight:6 }} />Annuler la commande
                        </button>
                      )}
                    </div>
                  </div>
                  <div style={{ borderTop:'1px solid #f0f0f0', paddingTop:24, marginBottom:24 }}>
                    {(selectedOrder.items || []).map((item, i) => (
                      <div key={i} style={{ display:'flex', gap:16, padding:'16px 0', borderBottom:'1px solid #f8f8f8' }}>
                        <div style={{ width:60, height:60, background:'#f2f2f0', flexShrink:0, overflow:'hidden' }}>
                          <img src={item.image || item.product_image || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=200'} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} loading="lazy" onError={e => e.target.src='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=200'} />
                        </div>
                        <div style={{ flex:1 }}>
                          <p style={{ fontSize:'0.75rem', fontWeight:500, marginBottom:4 }}>{item.name || item.product_name}</p>
                          <p style={{ fontSize:'0.7rem', color:'#999' }}>Qté: {item.quantity} × {(item.price || item.unit_price || 0).toLocaleString()} FCFA</p>
                        </div>
                        <p style={{ fontSize:'0.75rem', fontWeight:500 }}>{((item.price || item.unit_price || 0) * item.quantity).toLocaleString()} FCFA</p>
                      </div>
                    ))}
                  </div>
                  <div style={{ display:'flex', justifyContent:'flex-end', gap:32, fontSize:'0.8rem', borderTop:'1px solid #eee', paddingTop:16 }}>
                    <span style={{ color:'#999' }}>Total</span>
                    <span style={{ fontFamily:"'Playfair Display',serif", fontSize:'1rem' }}>{(selectedOrder.total || 0).toLocaleString()} FCFA</span>
                  </div>
                  {tracking.length > 0 && (
                    <div style={{ marginTop:32 }}>
                      <h3 style={{ fontSize:'0.65rem', letterSpacing:3, textTransform:'uppercase', color:'#999', marginBottom:20 }}>Suivi de commande</h3>
                      {tracking.map((t, i) => (
                        <div key={t.id} style={{ display:'flex', gap:16, marginBottom:16 }}>
                          <div style={{ display:'flex', flexDirection:'column', alignItems:'center' }}>
                            <div style={{ width:10, height:10, borderRadius:'50%', background: i===0 ? '#1a1a1a' : '#ddd', flexShrink:0, marginTop:2 }} />
                            {i < tracking.length-1 && <div style={{ width:1, flex:1, background:'#eee', marginTop:4 }} />}
                          </div>
                          <div style={{ paddingBottom:16 }}>
                            <p style={{ fontSize:'0.72rem', fontWeight:500, color:'#1a1a1a', marginBottom:2 }}>{STATUS_LABELS[t.status] || t.status}</p>
                            {t.message && <p style={{ fontSize:'0.68rem', color:'#999' }}>{t.message}</p>}
                            <p style={{ fontSize:'0.6rem', color:'#ccc', marginTop:4 }}>{new Date(t.created_at).toLocaleString('fr-FR')}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {selectedOrder.status === 'cancelled' && selectedOrder.cancellation_reason && (
                    <div style={{ marginTop:20, padding:16, background:'#fef2f2', borderLeft:'3px solid #ef4444' }}>
                      <p style={{ fontSize:'0.65rem', letterSpacing:1, color:'#ef4444', textTransform:'uppercase', marginBottom:4 }}>Raison d'annulation</p>
                      <p style={{ fontSize:'0.75rem', color:'#555' }}>{selectedOrder.cancellation_reason}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ background:'white', padding:36 }}>
                  <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:400, marginBottom:28 }}>Mes commandes</h2>
                  {loadingOrders ? (
                    <div style={{ textAlign:'center', padding:'48px 0' }}>
                      <div style={{ width:30, height:30, border:'1px solid #e0e0e0', borderTopColor:'#1a1a1a', borderRadius:'50%', animation:'spin 0.8s linear infinite', margin:'0 auto' }} />
                    </div>
                  ) : orders.length === 0 ? (
                    <div style={{ textAlign:'center', padding:'48px 0' }}>
                      <i className="fas fa-box-open" style={{ fontSize:'2.5rem', color:'#ddd', marginBottom:16 }} />
                      <p style={{ fontSize:'0.72rem', color:'#999' }}>Aucune commande pour l'instant</p>
                    </div>
                  ) : orders.map(o => (
                    <div key={o.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'20px 0', borderBottom:'1px solid #f0f0f0', cursor:'pointer' }}
                      onClick={() => { setSelectedOrder(o); loadTracking(o.id); }}
                      onMouseEnter={e => e.currentTarget.style.background='#fafaf8'}
                      onMouseLeave={e => e.currentTarget.style.background='none'}>
                      <div>
                        <p style={{ fontSize:'0.75rem', fontWeight:500, marginBottom:4 }}>{o.order_number}</p>
                        <p style={{ fontSize:'0.65rem', color:'#999' }}>{new Date(o.created_at).toLocaleDateString('fr-FR')} · {(o.items || []).length} article(s)</p>
                      </div>
                      <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                        <span style={{ padding:'4px 12px', background: STATUS_COLORS[o.status]+'18', color: STATUS_COLORS[o.status], fontSize:'0.58rem', letterSpacing:2 }}>
                          {STATUS_LABELS[o.status]}
                        </span>
                        <span style={{ fontSize:'0.8rem', fontWeight:500 }}>{(o.total||0).toLocaleString()} FCFA</span>
                        {CANCELLABLE_STATUSES.includes(o.status) && (
                          <button onClick={(e) => openCancelModal(o, e)} title="Annuler cette commande" style={{ padding:'4px 10px', background:'#fef2f2', color:'#ef4444', border:'1px solid #fecaca', fontSize:'0.55rem', letterSpacing:1, cursor:'pointer', borderRadius:2 }}>
                            <i className="fas fa-times" />
                          </button>
                        )}
                        <i className="fas fa-chevron-right" style={{ color:'#ccc', fontSize:'0.7rem' }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ---- ADDRESSES ---- */}
          {tab === 'addresses' && (
            <div style={{ background:'white', padding:36 }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:28 }}>
                <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:400 }}>Mes adresses</h2>
                <button onClick={() => setAddrModal(true)} style={{ padding:'10px 24px', background:'#1a1a1a', color:'white', border:'none', fontSize:'0.62rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}>+ Ajouter</button>
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20 }}>
                {addresses.map(a => (
                  <div key={a.id} style={{ border: a.is_default ? '1px solid #1a1a1a' : '1px solid #eee', padding:20, position:'relative' }}>
                    {a.is_default && <span style={{ position:'absolute', top:-10, left:16, background:'#1a1a1a', color:'white', fontSize:'0.55rem', letterSpacing:2, padding:'2px 10px' }}>DÉFAUT</span>}
                    <p style={{ fontSize:'0.7rem', letterSpacing:2, textTransform:'uppercase', color:'#999', marginBottom:8 }}>{a.label}</p>
                    <p style={{ fontSize:'0.8rem', fontWeight:500, marginBottom:4 }}>{a.full_name}</p>
                    <p style={{ fontSize:'0.75rem', color:'#666', lineHeight:1.6 }}>{a.address_line1}<br />{a.city}, {a.country}</p>
                    {a.phone && <p style={{ fontSize:'0.7rem', color:'#999', marginTop:6 }}>{a.phone}</p>}
                    <div style={{ display:'flex', gap:12, marginTop:16 }}>
                      {!a.is_default && (<button onClick={() => setDefaultAddress(a.id)} style={{ background:'none', border:'1px solid #ddd', padding:'6px 14px', fontSize:'0.6rem', letterSpacing:1.5, cursor:'pointer', textTransform:'uppercase' }}>Définir par défaut</button>)}
                      <button onClick={() => deleteAddress(a.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'#ef4444', fontSize:'0.65rem' }}><i className="fas fa-trash" /></button>
                    </div>
                  </div>
                ))}
                {addresses.length === 0 && (<p style={{ fontSize:'0.72rem', color:'#999', gridColumn:'span 2', textAlign:'center', padding:'32px 0' }}>Aucune adresse enregistrée</p>)}
              </div>

              {addrModal && (
                <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:2000, display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <div style={{ background:'white', width:500, padding:40, maxHeight:'85vh', overflowY:'auto' }}>
                    <h3 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1rem', fontWeight:400, marginBottom:28 }}>Nouvelle adresse</h3>
                    {[['Étiquette','label','text'],['Nom complet','full_name','text'],['Téléphone','phone','tel'],['Adresse','address_line1','text'],['Ville','city','text'],['Pays','country','text']].map(([label, key, type]) => (
                      <div key={key} style={{ marginBottom:20 }}><label style={lbl}>{label}</label><input type={type} value={addrForm[key]} onChange={e => setAddrForm(p => ({ ...p, [key]: e.target.value }))} style={inp} /></div>
                    ))}
                    <label style={{ display:'flex', alignItems:'center', gap:10, fontSize:'0.72rem', color:'#555', marginBottom:24, cursor:'pointer' }}>
                      <input type="checkbox" checked={addrForm.is_default} onChange={e => setAddrForm(p => ({ ...p, is_default: e.target.checked }))} />
                      Définir comme adresse par défaut
                    </label>
                    <div style={{ display:'flex', gap:12 }}><button onClick={saveAddress} style={{ flex:1, padding:14, background:'#1a1a1a', color:'white', border:'none', fontSize:'0.62rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}>Enregistrer</button><button onClick={() => setAddrModal(false)} style={{ flex:1, padding:14, background:'white', color:'#1a1a1a', border:'1px solid #ddd', fontSize:'0.62rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}>Annuler</button></div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---- WISHLIST ---- */}
          {tab === 'wishlist' && (
            <div style={{ background:'white', padding:36 }}>
              <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:400, marginBottom:28 }}>Ma wishlist</h2>
              {wishlist.length === 0 ? (
                <div style={{ textAlign:'center', padding:'48px 0' }}><i className="fas fa-heart" style={{ fontSize:'2.5rem', color:'#ddd', marginBottom:16 }} /><p style={{ fontSize:'0.72rem', color:'#999' }}>Votre wishlist est vide</p></div>
              ) : (
                <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:20 }}>
                  {wishlist.map(w => (
                    <div key={w.id} style={{ position:'relative' }}>
                      <Link to={`/product/${w.product_id}`} style={{ textDecoration:'none', color:'inherit' }}>
                        <div style={{ aspectRatio:'1', overflow:'hidden', background:'#f2f2f0', marginBottom:12 }}><img src={getImg(w.product)} alt={w.product?.name} style={{ width:'100%', height:'100%', objectFit:'cover' }} loading="lazy" onError={e => e.target.src='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=400'} /></div>
                        <p style={{ fontSize:'0.7rem', letterSpacing:1, textTransform:'uppercase', marginBottom:4 }}>{w.product?.name}</p>
                        <p style={{ fontSize:'0.8rem', color:'#555' }}>{(w.product?.price||0).toLocaleString()} FCFA</p>
                      </Link>
                      <button onClick={() => removeWishlist(w.product_id)} style={{ position:'absolute', top:8, right:8, background:'rgba(255,255,255,0.9)', border:'none', width:30, height:30, borderRadius:'50%', cursor:'pointer', color:'#ef4444' }}><i className="fas fa-heart" /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ---- PAYMENTS ---- */}
          {tab === 'payments' && (
            <div style={{ background:'white', padding:36 }}>
              <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:400, marginBottom:28 }}>Historique des paiements</h2>
              {payments.length === 0 ? (<p style={{ fontSize:'0.72rem', color:'#999', textAlign:'center', padding:'32px 0' }}>Aucun paiement</p>) : payments.map(p => (
                <div key={p.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'16px 0', borderBottom:'1px solid #f0f0f0' }}>
                  <div><p style={{ fontSize:'0.75rem', fontWeight:500, marginBottom:4 }}>{p.order?.order_number}</p><p style={{ fontSize:'0.65rem', color:'#999' }}>{new Date(p.created_at).toLocaleDateString('fr-FR')} · {p.method}</p></div>
                  <div style={{ display:'flex', alignItems:'center', gap:16 }}><span style={{ fontSize:'0.6rem', letterSpacing:2, padding:'3px 10px', background: p.status==='completed' ? '#f0fdf4' : '#fef2f2', color: p.status==='completed' ? '#10b981' : '#ef4444' }}>{p.status==='completed' ? 'Payé' : p.status}</span><span style={{ fontSize:'0.8rem', fontWeight:500 }}>{(p.amount||0).toLocaleString()} FCFA</span></div>
                </div>
              ))}
            </div>
          )}

          {/* ---- SECURITY ---- */}
          {tab === 'security' && (
            <div style={{ background:'white', padding:36 }}>
              <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:400, marginBottom:32 }}>Sécurité</h2>
              <div style={{ marginBottom: 32, padding: 20, border: '1px solid #eee', borderRadius: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
                  <div><h3 style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: 4 }}>Authentification à deux facteurs (2FA)</h3><p style={{ fontSize: '0.65rem', color: '#666' }}>Ajoute une couche de sécurité supplémentaire à votre compte</p><p style={{ fontSize: '0.6rem', color: '#999', marginTop: 8 }}>{twoFactorEnabled ? '✅ Un code sera envoyé par email à chaque connexion' : '⚠️ Désactivé - Votre compte est moins sécurisé'}</p></div>
                  <button onClick={toggleTwoFactor} disabled={toggling2FA} style={{ width: 52, height: 28, borderRadius: 28, border: 'none', background: twoFactorEnabled ? '#10b981' : '#ccc', cursor: toggling2FA ? 'wait' : 'pointer', transition: 'background 0.3s', position: 'relative', opacity: toggling2FA ? 0.6 : 1 }}><div style={{ width: 24, height: 24, borderRadius: '50%', background: 'white', position: 'absolute', top: 2, left: twoFactorEnabled ? 26 : 2, transition: 'left 0.3s' }} /></button>
                </div>
              </div>
              <h3 style={{ fontSize:'0.65rem', letterSpacing:3, textTransform:'uppercase', color:'#999', marginBottom:20 }}>Changer le mot de passe</h3>
              {[['Nouveau mot de passe','next'],['Confirmer','confirm']].map(([label, key]) => (<div key={key} style={{ marginBottom:20 }}><label style={lbl}>{label}</label><input type="password" value={pwForm[key]} onChange={e => setPwForm(p => ({ ...p, [key]: e.target.value }))} style={inp} /></div>))}
              {pwMsg && <p style={{ fontSize:'0.72rem', color: pwMsg.startsWith('❌') ? '#ef4444' : '#10b981', marginBottom:16 }}>{pwMsg}</p>}
              <button onClick={changePw} style={{ padding:'12px 32px', background:'#1a1a1a', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:3, cursor:'pointer', textTransform:'uppercase', marginBottom:40 }}>Mettre à jour</button>
              <div style={{ borderTop:'1px solid #f0f0f0', paddingTop:32 }}><h3 style={{ fontSize:'0.65rem', letterSpacing:3, textTransform:'uppercase', color:'#999', marginBottom:12 }}>Informations de session</h3><p style={{ fontSize:'0.72rem', color:'#555', marginBottom:6 }}>Connecté en tant que : <strong>{user?.email}</strong></p><p style={{ fontSize:'0.65rem', color:'#aaa' }}>Dernière connexion : {new Date(user?.last_sign_in_at || Date.now()).toLocaleString('fr-FR')}</p></div>
            </div>
          )}

        </div>
      </div>

      {/* ========== MODAL ANNULATION COMMANDE ========== */}
      {cancelModal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:3000, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
          <div style={{ background:'white', width:'100%', maxWidth:460, padding:40 }}>
            <div style={{ textAlign:'center', marginBottom:28 }}>
              <div style={{ width:56, height:56, borderRadius:'50%', background:'#fef2f2', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px' }}><i className="fas fa-exclamation-triangle" style={{ fontSize:'1.4rem', color:'#ef4444' }} /></div>
              <h3 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.1rem', fontWeight:400, marginBottom:8 }}>Annuler la commande ?</h3>
              <p style={{ fontSize:'0.72rem', color:'#777' }}>Commande <strong>{cancelModal.order_number}</strong> — {(cancelModal.total||0).toLocaleString()} FCFA</p>
            </div>
            <div style={{ marginBottom:24 }}>
              <label style={lbl}>Raison de l'annulation (optionnel)</label>
              <select value={cancelReason} onChange={e => setCancelReason(e.target.value)} style={{ width:'100%', padding:'10px 12px', border:'1px solid #ddd', fontSize:'0.75rem', outline:'none', background:'white', cursor:'pointer' }}>
                <option value="">-- Sélectionner une raison --</option>
                <option value="Commande passée par erreur">Commande passée par erreur</option>
                <option value="J'ai trouvé moins cher ailleurs">J'ai trouvé moins cher ailleurs</option>
                <option value="Je n'ai plus besoin du produit">Je n'ai plus besoin du produit</option>
                <option value="Délai de livraison trop long">Délai de livraison trop long</option>
                <option value="Adresse de livraison incorrecte">Adresse de livraison incorrecte</option>
                <option value="Autre">Autre</option>
              </select>
              {cancelReason === 'Autre' && (<textarea placeholder="Précisez la raison..." rows={3} onChange={e => setCancelReason(e.target.value)} style={{ width:'100%', marginTop:10, padding:'10px 12px', border:'1px solid #ddd', fontSize:'0.75rem', outline:'none', resize:'vertical', fontFamily:'inherit', boxSizing:'border-box' }} />)}
            </div>
            <div style={{ padding:16, background:'#fffbeb', border:'1px solid #fde68a', marginBottom:24 }}><p style={{ fontSize:'0.65rem', color:'#92400e', lineHeight:1.6 }}><i className="fas fa-info-circle" style={{ marginRight:6 }} />Une fois annulée, cette action est irréversible. Si un paiement a été effectué, le remboursement sera traité sous 5 à 7 jours ouvrables.</p></div>
            {cancelMsg && <p style={{ fontSize:'0.72rem', color: cancelMsg.startsWith('❌') ? '#ef4444' : '#10b981', marginBottom:16, textAlign:'center' }}>{cancelMsg}</p>}
            <div style={{ display:'flex', gap:12 }}>
              <button onClick={confirmCancelOrder} disabled={cancelling} style={{ flex:1, padding:'14px', background: cancelling ? '#ccc' : '#ef4444', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:2, cursor: cancelling ? 'wait' : 'pointer', textTransform:'uppercase' }}>{cancelling ? 'Annulation...' : 'Confirmer l\'annulation'}</button>
              <button onClick={() => setCancelModal(null)} disabled={cancelling} style={{ flex:1, padding:'14px', background:'white', color:'#1a1a1a', border:'1px solid #ddd', fontSize:'0.65rem', letterSpacing:2, cursor:'pointer', textTransform:'uppercase' }}>Garder la commande</button>
            </div>
          </div>
        </div>
      )}

      <Footer />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}