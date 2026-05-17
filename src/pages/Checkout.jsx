import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';

export default function Checkout() {
  const { cart, totalPrice, clearCart } = useCart();
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [addresses, setAddresses] = useState([]);
  const [selectedAddr, setSelectedAddr] = useState(null);
  const [form, setForm] = useState({
    customer_name: profile?.full_name || '',
    customer_email: user?.email || '',
    customer_phone: profile?.phone || '',
    address_line1: '', city: '', country: 'Sénégal',
    notes: '',
    payment_method: 'cash',
    is_guest: !user,
  });
  const [placing, setPlacing] = useState(false);
  const [done, setDone] = useState(null);
  const [stockErrors, setStockErrors] = useState([]);
  const [emailSending, setEmailSending] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // ── PROMO CODE STATES ──
  const [promoInput, setPromoInput] = useState('');
  const [promoCode, setPromoCode] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);
  const [discount, setDiscount] = useState(0);

  // Détection mobile
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const shippingFee = totalPrice >= 50000 ? 0 : 5000;
  const discountedSubtotal = Math.max(0, totalPrice - discount);
  const total = discountedSubtotal + shippingFee;

  useEffect(() => {
    if (user) {
      setForm(p => ({ 
        ...p, 
        customer_name: profile?.full_name || p.customer_name, 
        customer_email: user.email, 
        customer_phone: profile?.phone || p.customer_phone, 
        is_guest: false 
      }));
      loadAddresses();
    }
  }, [user, profile]);

  const loadAddresses = async () => {
    if (!user) return;
    const { data } = await supabase.from('addresses').select('*').eq('user_id', user.id).order('is_default', { ascending: false });
    setAddresses(data || []);
    const def = data?.find(a => a.is_default);
    if (def) {
      setSelectedAddr(def.id);
      setForm(p => ({ ...p, address_line1: def.address_line1, city: def.city, country: def.country }));
    }
  };

  const update = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const checkStock = async () => {
    const errors = [];
    for (const item of cart) {
      const { data: product } = await supabase
        .from('products')
        .select('stock, name')
        .eq('id', item.id)
        .single();
      
      if (!product) {
        errors.push(`${item.name}: produit introuvable`);
      } else if (product.stock < item.quantity) {
        errors.push(`${item.name}: stock insuffisant (disponible: ${product.stock})`);
      }
    }
    setStockErrors(errors);
    return errors.length === 0;
  };

  // ── VALIDATION PROMO CODE ──
  const validatePromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setPromoLoading(true);
    setPromoError('');
    setPromoCode(null);
    setDiscount(0);
    try {
      const { data, error } = await supabase
        .from('promo_codes')
        .select('*')
        .eq('code', code)
        .eq('active', true)
        .maybeSingle();

      if (error || !data) { setPromoError('Code invalide ou inactif.'); return; }

      if (data.expires_at && new Date(data.expires_at) < new Date()) {
        setPromoError('Ce code a expiré.'); return;
      }

      if (data.max_uses && (data.uses_count || 0) >= data.max_uses) {
        setPromoError('Ce code a atteint sa limite d\'utilisation.'); return;
      }

      if (data.min_order_amount && totalPrice < data.min_order_amount) {
        setPromoError(`Commande minimum de ${data.min_order_amount.toLocaleString()} FCFA requise.`); return;
      }

      if (user && data.max_uses_per_user) {
        const { count } = await supabase
          .from('promo_code_uses')
          .select('*', { count: 'exact', head: true })
          .eq('promo_code_id', data.id)
          .eq('user_id', user.id);
        if ((count || 0) >= data.max_uses_per_user) {
          setPromoError('Vous avez déjà utilisé ce code.'); return;
        }
      }

      let computed = 0;
      if (data.discount_type === 'percentage') {
        computed = Math.round(totalPrice * data.discount_value / 100);
      } else {
        computed = Math.min(data.discount_value, totalPrice);
      }

      setPromoCode(data);
      setDiscount(computed);
    } catch(e) {
      setPromoError('Erreur lors de la validation.');
    } finally {
      setPromoLoading(false);
    }
  };

  const removePromo = () => {
    setPromoCode(null);
    setDiscount(0);
    setPromoInput('');
    setPromoError('');
  };

  // Envoyer l'email via Edge Function
  const sendOrderEmail = async (to, subject, html) => {
    setEmailSending(true);
    try {
      const response = await fetch('https://lhxtcentgmneudtsoyar.supabase.co/functions/v1/send-order-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ to, subject, html }),
      });

      const result = await response.json();
      console.log('Email envoyé:', result);
      return true;
    } catch (error) {
      console.error('Erreur envoi email:', error);
      return false;
    } finally {
      setEmailSending(false);
    }
  };

  // Générer l'HTML de l'email (AVEC promo)
  const generateOrderEmailHtml = (order, customerName, items, totalAmount, shippingFee, orderNumber, address, discountAmount, promoCodeObj) => {
    const itemsHtml = items.map(item => `
      <tr style="border-bottom: 1px solid #eee;">
        <td style="padding: 12px 0;">
          <strong>${item.name}</strong><br/>
          <span style="color: #777; font-size: 12px;">Qté: ${item.quantity} × ${(item.price || item.unit_price || 0).toLocaleString()} FCFA</span>
          ${item.selectedColor ? `<br/><span style="color: #777; font-size: 12px;">Couleur: ${item.selectedColor.name}</span>` : ''}
          ${item.selectedSize ? `<br/><span style="color: #777; font-size: 12px;">Taille: ${item.selectedSize}</span>` : ''}
        </td>
        <td style="padding: 12px 0; text-align: right;">
          <strong>${((item.price || item.unit_price || 0) * item.quantity).toLocaleString()} FCFA</strong>
        </td>
      </tr>
    `).join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Confirmation de commande - Flashstore</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f4f2; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
          .card { background: white; border-radius: 12px; padding: 40px; box-shadow: 0 2px 20px rgba(0,0,0,0.05); }
          .logo { font-family: 'Playfair Display', Georgia, serif; font-size: 24px; letter-spacing: 4px; color: #1a1a1a; margin-bottom: 32px; text-align: center; }
          h1 { font-size: 24px; font-weight: 400; color: #1a1a1a; margin-bottom: 16px; text-align: center; }
          .success-icon { width: 64px; height: 64px; border-radius: 50%; background: #f0fdf4; display: flex; align-items: center; justify-content: center; margin: 0 auto 24px; }
          .order-number { background: #f5f5f5; padding: 12px; text-align: center; border-radius: 8px; margin: 20px 0; font-size: 14px; }
          .order-number span { font-weight: 600; color: #1a1a1a; }
          table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          th { text-align: left; padding: 12px 0; color: #999; font-weight: 400; font-size: 12px; letter-spacing: 1px; }
          .total-line { display: flex; justify-content: space-between; padding: 10px 0; border-top: 1px solid #eee; }
          .grand-total { font-size: 18px; font-weight: 600; color: #1a1a1a; padding-top: 16px; margin-top: 16px; border-top: 2px solid #1a1a1a; display: flex; justify-content: space-between; }
          .footer { margin-top: 32px; padding-top: 24px; border-top: 1px solid #eee; text-align: center; color: #999; font-size: 12px; }
          .button { display: inline-block; background: #1a1a1a; color: white; text-decoration: none; padding: 12px 24px; border-radius: 4px; margin-top: 24px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="card">
            <div class="logo">FLASHSTORE</div>
            
            <div class="success-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            </div>
            
            <h1>✅ Commande confirmée !</h1>
            
            <p style="text-align: center; color: #555; margin-bottom: 24px;">
              Bonjour <strong>${customerName}</strong>,<br/>
              Merci pour votre commande sur Flashstore !
            </p>
            
            <div class="order-number">
              Numéro de commande : <span>${orderNumber}</span>
            </div>
            
            <table>
              <thead>
                <tr><th>Article</th><th style="text-align: right;">Total</th></tr>
              </thead>
              <tbody>
                ${itemsHtml}
              </tbody>
            </table>
            
            <div style="margin: 20px 0;">
              <div class="total-line">
                <span>Sous-total</span>
                <span>${(totalAmount - shippingFee + (discountAmount || 0)).toLocaleString()} FCFA</span>
              </div>
              <div class="total-line">
                <span>Livraison</span>
                <span>${shippingFee === 0 ? 'Gratuite' : shippingFee.toLocaleString() + ' FCFA'}</span>
              </div>
              ${discountAmount > 0 ? `<div class="total-line" style="color: #10b981; font-weight: 600;"><span>🏷️ Réduction (${promoCodeObj?.code || ''})</span><span>-${discountAmount.toLocaleString()} FCFA</span></div>` : ''}
              <div class="grand-total">
                <span>Total</span>
                <span>${totalAmount.toLocaleString()} FCFA</span>
              </div>
            </div>
            
            <div style="background: #f8f8f8; padding: 16px; border-radius: 8px; margin: 24px 0;">
              <p style="margin: 0; font-size: 13px; color: #555;">
                <strong>🚚 Livraison</strong><br/>
                ${address.line1}, ${address.city}, ${address.country}
              </p>
              <p style="margin: 12px 0 0; font-size: 13px; color: #555;">
                <strong>📞 Contact</strong><br/>
                ${form.customer_phone || 'Non renseigné'}
              </p>
            </div>
            
            <div style="text-align: center;">
              <a href="${window.location.origin}/account" class="button">📦 Suivre ma commande</a>
            </div>
            
            <div class="footer">
              <p>Flashstore — Votre boutique en ligne</p>
              <p style="font-size: 11px;">Besoin d'aide ? Contactez notre support</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;
  };

  const placeOrder = async () => {
    if (!form.customer_name || !form.customer_email) {
      alert('Veuillez remplir vos informations');
      return;
    }
    
    if (!form.address_line1 || !form.city) {
      alert('Veuillez remplir l\'adresse de livraison');
      return;
    }
    
    const stockOk = await checkStock();
    if (!stockOk) return;
    
    setPlacing(true);
    try {
      const shipping_address = { line1: form.address_line1, city: form.city, country: form.country };
      const items = cart.map(i => ({
        product_id: i.id, 
        name: i.name, 
        quantity: i.quantity,
        price: i.price, 
        image: i.image, 
        unit_price: i.price,
        total_price: i.price * i.quantity,
        selectedColor: i.selectedColor,
        selectedSize: i.selectedSize
      }));

      // Créer la commande (AVEC promo)
      const { data: order, error: orderError } = await supabase.from('orders').insert({
        user_id: user?.id || null,
        is_guest: !user,
        customer_name: form.customer_name,
        customer_email: form.customer_email,
        customer_phone: form.customer_phone,
        shipping_address,
        notes: form.notes,
        items,
        subtotal: totalPrice,
        discount_amount: discount || 0,
        promo_code: promoCode?.code || null,
        shipping_fee: shippingFee,
        total,
        status: 'pending',
        payment_status: 'unpaid',
      }).select().single();

      if (orderError) throw orderError;

      // Enregistrer l'utilisation du code promo
      if (promoCode) {
        await supabase.from('promo_code_uses').insert({
          promo_code_id: promoCode.id,
          user_id: user?.id || null,
          order_id: order.id,
          discount_applied: discount,
        });
        await supabase.from('promo_codes')
          .update({ uses_count: (promoCode.uses_count || 0) + 1 })
          .eq('id', promoCode.id);
      }

      // Insert payment record
      await supabase.from('payments').insert({
        order_id: order.id,
        user_id: user?.id || null,
        amount: total,
        method: form.payment_method,
        status: 'pending',
      });

      // Initial tracking
      await supabase.from('order_tracking').insert({
        order_id: order.id, 
        status: 'pending', 
        message: 'Commande reçue et en attente de confirmation.',
      });

      // Décrémenter le stock
      for (const item of cart) {
        await supabase.rpc('decrement_stock', { product_id: item.id, qty: item.quantity });
      }

      // Envoyer l'email (AVEC promo)
      const emailHtml = generateOrderEmailHtml(
        order,
        form.customer_name,
        items,
        total,
        shippingFee,
        order.order_number,
        shipping_address,
        discount,
        promoCode
      );

      await sendOrderEmail(
        form.customer_email,
        `✅ Confirmation de commande ${order.order_number}`,
        emailHtml
      );

      await clearCart();
      setDone(order);
    } catch (e) {
      console.error('Order error:', e);
      alert('Erreur lors de la commande: ' + e.message);
    } finally {
      setPlacing(false);
    }
  };

  const inp = { width:'100%', padding:'11px 0', border:'none', borderBottom:'1px solid #ddd', background:'transparent', fontSize:'0.82rem', outline:'none', boxSizing:'border-box', fontFamily:'inherit' };
  const lbl = { fontSize:'0.58rem', letterSpacing:2, color:'#999', textTransform:'uppercase', display:'block', marginBottom:8 };

  if (done) return (
    <div style={{ background:'#fafaf8', minHeight:'100vh' }}>
      <Navbar />
      <div style={{ maxWidth: isMobile ? '90%' : 600, margin:'0 auto', padding: isMobile ? '120px 20px' : '160px 40px', textAlign:'center' }}>
        <div style={{ width: isMobile ? 50 : 60, height: isMobile ? 50 : 60, borderRadius:'50%', background:'#f0fdf4', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 24px' }}>
          <i className="fas fa-check" style={{ color:'#10b981', fontSize: isMobile ? '1.2rem' : '1.4rem' }} />
        </div>
        <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: isMobile ? '1.4rem' : '1.8rem', fontWeight: 400, marginBottom: 12 }}>Commande confirmée</h1>
        <p style={{ fontSize:'0.72rem', color:'#999', marginBottom:8, letterSpacing:1 }}>{done.order_number}</p>
        <p style={{ fontSize: isMobile ? '0.7rem' : '0.78rem', color:'#555', marginBottom:32, lineHeight:1.8 }}>
          Merci pour votre commande ! Un email de confirmation vient de vous être envoyé à <strong>{form.customer_email}</strong>.
          {promoCode && <span style={{ display:'block', marginTop:8, color:'#10b981' }}>🏷️ Code promo <strong>{promoCode.code}</strong> appliqué (−{discount.toLocaleString()} FCFA)</span>}
        </p>
        <div style={{ display:'flex', gap:16, justifyContent:'center', flexWrap:'wrap' }}>
          {user && (
            <button onClick={() => navigate('/account')} style={{ padding:'14px 28px', background:'#1a1a1a', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:3, cursor:'pointer', textTransform:'uppercase' }}>
              Mes commandes
            </button>
          )}
          <button onClick={() => navigate('/products')} style={{ padding:'14px 28px', background:'white', color:'#1a1a1a', border:'1px solid #ddd', fontSize:'0.65rem', letterSpacing:3, cursor:'pointer', textTransform:'uppercase' }}>
            Continuer mes achats
          </button>
        </div>
      </div>
    </div>
  );

  if (cart.length === 0) { 
    navigate('/cart'); 
    return null; 
  }

  return (
    <div style={{ background:'#fafaf8', minHeight:'100vh' }}>
      <Navbar />
      <div style={{ maxWidth: isMobile ? '100%' : 1100, margin:'0 auto', padding: isMobile ? '100px 16px 60px' : '110px 40px 80px' }}>
        <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize: isMobile ? '1.5rem' : '2rem', fontWeight:400, marginBottom: isMobile ? 24 : 40 }}>Commande</h1>

        {!user && (
          <div style={{ background:'#fffbeb', border:'1px solid #fde68a', padding:'14px 20px', marginBottom:28, display:'flex', alignItems:'center', gap:12, flexWrap:'wrap' }}>
            <i className="fas fa-info-circle" style={{ color:'#f59e0b' }} />
            <p style={{ fontSize:'0.72rem', color:'#92400e', margin:0 }}>
              Vous commandez en tant qu'<strong>invité</strong>. <a href="/login" style={{ color:'#1a1a1a', fontWeight:600 }}>Connectez-vous</a> pour sauvegarder votre historique.
            </p>
          </div>
        )}

        {stockErrors.length > 0 && (
          <div style={{ background:'#fef2f2', border:'1px solid #fecaca', padding:'14px 20px', marginBottom:28 }}>
            <p style={{ fontSize:'0.7rem', fontWeight:600, color:'#c0392b', marginBottom:8 }}>⚠️ Problèmes de stock :</p>
            {stockErrors.map((err, i) => (
              <p key={i} style={{ fontSize:'0.65rem', color:'#c0392b' }}>• {err}</p>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 24 : 48 }}>
          <div style={{ flex: 1 }}>
            {/* Infos client */}
            <div style={{ background:'white', padding: isMobile ? 20 : 32, marginBottom:20 }}>
              <h2 style={{ fontSize:'0.7rem', letterSpacing:3, textTransform:'uppercase', color:'#1a1a1a', marginBottom:24 }}>1. Informations client</h2>
              <div style={{ display:'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap:'16px 24px' }}>
                {[['Nom complet','customer_name','text'],['Email','customer_email','email'],['Téléphone','customer_phone','tel']].map(([l,k,t]) => (
                  <div key={k} style={{ marginBottom: isMobile ? 16 : 20, gridColumn: k==='customer_name' && !isMobile ? 'span 2' : 'span 1' }}>
                    <label style={lbl}>{l}</label>
                    <input type={t} value={form[k]} onChange={e => update(k, e.target.value)} style={inp} disabled={!!user && k==='customer_email'} />
                  </div>
                ))}
              </div>
            </div>

            {/* Adresse */}
            <div style={{ background:'white', padding: isMobile ? 20 : 32, marginBottom:20 }}>
              <h2 style={{ fontSize:'0.7rem', letterSpacing:3, textTransform:'uppercase', color:'#1a1a1a', marginBottom:24 }}>2. Adresse de livraison</h2>
              {addresses.length > 0 && (
                <div style={{ marginBottom:20 }}>
                  {addresses.map(a => (
                    <label key={a.id} style={{ display:'flex', alignItems:'flex-start', gap:12, padding:'14px', border: selectedAddr===a.id ? '1px solid #1a1a1a' : '1px solid #eee', marginBottom:10, cursor:'pointer' }}>
                      <input type="radio" name="addr" checked={selectedAddr===a.id} onChange={() => {
                        setSelectedAddr(a.id);
                        setForm(p => ({ ...p, address_line1: a.address_line1, city: a.city, country: a.country }));
                      }} style={{ marginTop:2 }} />
                      <div>
                        <p style={{ fontSize:'0.72rem', fontWeight:500 }}>{a.label} — {a.full_name}</p>
                        <p style={{ fontSize:'0.68rem', color:'#777' }}>{a.address_line1}, {a.city}</p>
                      </div>
                    </label>
                  ))}
                  <label style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 0', cursor:'pointer', fontSize:'0.68rem', color:'#777', letterSpacing:1 }}>
                    <input type="radio" name="addr" checked={selectedAddr===null} onChange={() => setSelectedAddr(null)} />
                    Utiliser une autre adresse
                  </label>
                </div>
              )}
              {(selectedAddr === null || addresses.length === 0) && (
                <div style={{ display:'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap:'16px 24px' }}>
                  {[['Adresse','address_line1','text'],['Ville','city','text'],['Pays','country','text']].map(([l,k,t]) => (
                    <div key={k} style={{ marginBottom: isMobile ? 16 : 20, gridColumn: k==='address_line1' && !isMobile ? 'span 2' : 'span 1' }}>
                      <label style={lbl}>{l}</label>
                      <input type={t} value={form[k]} onChange={e => update(k, e.target.value)} style={inp} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Paiement */}
            <div style={{ background:'white', padding: isMobile ? 20 : 32, marginBottom:20 }}>
              <h2 style={{ fontSize:'0.7rem', letterSpacing:3, textTransform:'uppercase', color:'#1a1a1a', marginBottom:24 }}>3. Paiement</h2>
              <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                <label style={{ display:'flex', alignItems:'center', gap:14, padding:'14px 16px', border: form.payment_method === 'cash' ? '1px solid #1a1a1a' : '1px solid #eee', cursor:'pointer' }}>
                  <input type="radio" name="payment" checked={form.payment_method === 'cash'} onChange={() => update('payment_method', 'cash')} />
                  <i className="fas fa-money-bill" style={{ color:'#777', width:16 }} />
                  <span style={{ fontSize:'0.75rem' }}>Paiement à la livraison</span>
                </label>
              </div>
            </div>

            {/* Code Promo */}
            <div style={{ background:'white', padding: isMobile ? 20 : 32, marginBottom:20 }}>
              <h2 style={{ fontSize:'0.7rem', letterSpacing:3, textTransform:'uppercase', color:'#1a1a1a', marginBottom:20 }}>4. Code promo</h2>
              {promoCode ? (
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'14px 16px', background:'#f0fdf4', border:'1px solid #bbf7d0', flexWrap:'wrap', gap:12 }}>
                  <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                    <i className="fas fa-tag" style={{ color:'#10b981' }} />
                    <div>
                      <p style={{ fontSize:'0.72rem', fontWeight:600, color:'#1a1a1a', fontFamily:'monospace', letterSpacing:2 }}>{promoCode.code}</p>
                      <p style={{ fontSize:'0.62rem', color:'#10b981', marginTop:2 }}>
                        {promoCode.discount_type === 'percentage'
                          ? `−${promoCode.discount_value}% → −${discount.toLocaleString()} FCFA`
                          : `−${discount.toLocaleString()} FCFA`}
                      </p>
                    </div>
                  </div>
                  <button onClick={removePromo} style={{ background:'none', border:'none', cursor:'pointer', color:'#aaa', fontSize:'0.9rem' }}>✕</button>
                </div>
              ) : (
                <div>
                  <div style={{ display:'flex', gap:0, flexDirection: isMobile ? 'column' : 'row' }}>
                    <input
                      value={promoInput}
                      onChange={e => { setPromoInput(e.target.value.toUpperCase()); setPromoError(''); }}
                      onKeyDown={e => e.key === 'Enter' && validatePromo()}
                      placeholder="Entrez votre code promo"
                      style={{ flex:1, padding:'12px 14px', border:'1px solid #ddd', borderRight: isMobile ? '1px solid #ddd' : 'none', borderBottom: isMobile ? 'none' : '1px solid #ddd', fontSize:'0.75rem', outline:'none', fontFamily:'monospace', letterSpacing:1, background:'white', textTransform:'uppercase' }}
                    />
                    <button
                      onClick={validatePromo}
                      disabled={promoLoading || !promoInput.trim()}
                      style={{ padding:'12px 20px', background:'#1a1a1a', color:'white', border:'none', fontSize:'0.62rem', letterSpacing:2, cursor: promoLoading || !promoInput.trim() ? 'not-allowed' : 'pointer', textTransform:'uppercase', opacity: !promoInput.trim() ? 0.5 : 1, whiteSpace:'nowrap' }}>
                      {promoLoading ? '...' : 'Appliquer'}
                    </button>
                  </div>
                  {promoError && (
                    <p style={{ fontSize:'0.62rem', color:'#ef4444', marginTop:8, display:'flex', alignItems:'center', gap:6 }}>
                      <i className="fas fa-exclamation-circle" /> {promoError}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Notes */}
            <div style={{ background:'white', padding: isMobile ? 20 : 32 }}>
              <h2 style={{ fontSize:'0.7rem', letterSpacing:3, textTransform:'uppercase', color:'#1a1a1a', marginBottom:16 }}>5. Notes (optionnel)</h2>
              <textarea value={form.notes} onChange={e => update('notes', e.target.value)} rows={3}
                style={{ ...inp, border:'1px solid #eee', padding:'12px', resize:'none', lineHeight:1.6 }} placeholder="Instructions de livraison, etc." />
            </div>
          </div>

          {/* Résumé */}
          <div style={{ position: isMobile ? 'relative' : 'sticky', top:100, height:'fit-content', width: isMobile ? '100%' : 'auto' }}>
            <div style={{ background:'white', padding: isMobile ? 20 : 32 }}>
              <h2 style={{ fontSize:'0.7rem', letterSpacing:3, textTransform:'uppercase', color:'#1a1a1a', marginBottom:24 }}>Récapitulatif</h2>
              {cart.map(item => (
                <div key={item.id} style={{ display:'flex', gap:12, padding:'10px 0', borderBottom:'1px solid #f8f8f8' }}>
                  <div style={{ width:48, height:48, background:'#f2f2f0', overflow:'hidden', flexShrink:0 }}>
                    <img src={item.image || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=200'} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} onError={e => e.target.src = 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=200'} />
                  </div>
                  <div style={{ flex:1 }}>
                    <p style={{ fontSize:'0.7rem', fontWeight:500 }}>{item.name}</p>
                    <p style={{ fontSize:'0.65rem', color:'#aaa' }}>× {item.quantity}</p>
                  </div>
                  <p style={{ fontSize:'0.72rem', fontWeight:500 }}>{(item.price * item.quantity).toLocaleString()} F</p>
                </div>
              ))}
              <div style={{ marginTop:20, display:'flex', flexDirection:'column', gap:10 }}>
                <div style={{ display:'flex', justifyContent:'space-between', fontSize:'0.72rem', color:'#777' }}>
                  <span>Sous-total</span><span>{totalPrice.toLocaleString()} FCFA</span>
                </div>
                {discount > 0 && (
                  <div style={{ display:'flex', justifyContent:'space-between', fontSize:'0.72rem', color:'#10b981', fontWeight:500 }}>
                    <span>🏷️ {promoCode?.code}</span>
                    <span>−{discount.toLocaleString()} FCFA</span>
                  </div>
                )}
                <div style={{ display:'flex', justifyContent:'space-between', fontSize:'0.72rem', color:'#777' }}>
                  <span>Livraison</span>
                  <span>{shippingFee === 0 ? 'Gratuite' : shippingFee.toLocaleString() + ' FCFA'}</span>
                </div>
                <div style={{ display:'flex', justifyContent:'space-between', paddingTop:12, borderTop:'1px solid #eee' }}>
                  <span style={{ fontFamily:"'Playfair Display',serif", fontSize:'0.9rem' }}>Total</span>
                  <span style={{ fontFamily:"'Playfair Display',serif", fontSize:'0.9rem' }}>{total.toLocaleString()} FCFA</span>
                </div>
              </div>
              <button onClick={placeOrder} disabled={placing || stockErrors.length > 0 || emailSending} style={{ width:'100%', marginTop:20, padding:'15px', background:'#1a1a1a', color:'white', border:'none', fontSize:'0.65rem', letterSpacing:3, cursor: (placing || emailSending) ? 'wait' : 'pointer', textTransform:'uppercase', opacity: (placing || stockErrors.length > 0 || emailSending) ? 0.7 : 1 }}>
                {placing ? 'Traitement...' : emailSending ? 'Envoi email...' : 'Confirmer la commande'}
              </button>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}