import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../services/supabase';

export default function Auth() {
  const location = useLocation();
  const navigate = useNavigate();

  // Détecter si on revient d'un lien de reset (hash contient type=recovery)
  const isRecoveryLink = () => {
    const hash = window.location.hash;
    return hash.includes('type=recovery') || hash.includes('access_token');
  };

  const getInitialMode = () => {
    if (location.pathname === '/reset-password' || isRecoveryLink()) return 'reset';
    if (location.pathname === '/register') return 'register';
    if (location.pathname === '/forgot-password') return 'forgot';
    return 'login';
  };

  const [mode, setMode] = useState(getInitialMode);
  const [form, setForm] = useState({ email: '', password: '', fullName: '', confirmPassword: '', newPassword: '', confirmNewPassword: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showConfirmationMsg, setShowConfirmationMsg] = useState(false);

  // ─── Gérer retour après lien email (confirmation + reset) ────────────────
  useEffect(() => {
    const handleAuthRedirect = async () => {
      const hash = window.location.hash;

      if (hash && hash.includes('type=recovery')) {
        // Lien de reset password → passer en mode reset
        setMode('reset');
        // Supabase JS v2 gère le hash automatiquement via onAuthStateChange
        return;
      }

      if (hash && (hash.includes('access_token') || hash.includes('type=signup'))) {
        try {
          const { data: { session }, error } = await supabase.auth.getSession();
          if (error) throw error;
          if (session) {
            window.history.replaceState(null, '', window.location.pathname);
            navigate('/');
            return;
          }
        } catch (err) {
          console.error('Erreur confirmation:', err);
        }
      }

      const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (event === 'PASSWORD_RECOVERY') {
          // Token de reset valide → afficher le formulaire de nouveau mot de passe
          setMode('reset');
          window.history.replaceState(null, '', '/reset-password');
        }
        if (event === 'SIGNED_IN' && session && mode !== 'reset') {
          window.history.replaceState(null, '', window.location.pathname);
          navigate('/');
        }
        if (event === 'USER_UPDATED') {
          navigate('/');
        }
      });

      return () => subscription.unsubscribe();
    };

    handleAuthRedirect();
  }, [navigate]);

  // ─── Vérifier si déjà connecté (sauf reset) ──────────────────────────────
  useEffect(() => {
    const checkUser = async () => {
      if (window.location.hash || mode === 'reset') return;
      const { data: { user } } = await supabase.auth.getUser();
      if (user) navigate('/');
    };
    checkUser();
  }, [navigate, mode]);

  const update = (k, v) => setForm(p => ({ ...p, [k]: v }));
  const clearMessages = () => { setError(''); setSuccess(''); };

  // ─── Connexion / Inscription ──────────────────────────────────────────────
  const handleSubmit = async () => {
    clearMessages();

    if (!form.email || !form.password) { setError('Veuillez remplir tous les champs.'); return; }

    if (mode === 'register') {
      if (!form.fullName) { setError('Veuillez entrer votre nom complet.'); return; }
      if (form.password !== form.confirmPassword) { setError('Les mots de passe ne correspondent pas.'); return; }
      if (form.password.length < 6) { setError('Le mot de passe doit contenir au moins 6 caractères.'); return; }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.password });
        if (error) throw error;
        navigate('/');
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: form.email,
          password: form.password,
          options: {
            data: { full_name: form.fullName },
            emailRedirectTo: `${window.location.origin}/login`
          }
        });
        if (error) throw error;
        if (data.user) {
          if (data.user.email_confirmed_at) {
            navigate('/');
          } else {
            setShowConfirmationMsg(true);
          }
        }
      }
    } catch (e) {
      console.error('Auth error:', e);
      if (e.message === 'Invalid login credentials') setError('Email ou mot de passe incorrect.');
      else if (e.message?.includes('already registered') || e.message?.includes('User already registered')) setError('Cet email est déjà utilisé. Connectez-vous ou vérifiez votre boîte mail.');
      else if (e.message?.includes('Email not confirmed')) setError('Votre email n\'est pas encore confirmé. Vérifiez votre boîte mail.');
      else setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // ─── Mot de passe oublié → envoi email ───────────────────────────────────
  const handleForgotPassword = async () => {
    clearMessages();
    if (!form.email) { setError('Veuillez entrer votre adresse email.'); return; }

    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(form.email, {
        redirectTo: `${window.location.origin}/reset-password`
      });
      if (error) throw error;
      setSuccess('✅ Email envoyé ! Vérifiez votre boîte mail (et vos spams).');
    } catch (e) {
      console.error('Forgot password error:', e);
      setError(e.message || 'Une erreur est survenue. Réessayez.');
    } finally {
      setLoading(false);
    }
  };

  // ─── Réinitialisation du mot de passe ────────────────────────────────────
  const handleResetPassword = async () => {
    clearMessages();
    if (!form.newPassword) { setError('Veuillez entrer un nouveau mot de passe.'); return; }
    if (form.newPassword.length < 6) { setError('Le mot de passe doit contenir au moins 6 caractères.'); return; }
    if (form.newPassword !== form.confirmNewPassword) { setError('Les mots de passe ne correspondent pas.'); return; }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: form.newPassword });
      if (error) throw error;
      setSuccess('✅ Mot de passe mis à jour ! Redirection...');
      setTimeout(() => navigate('/'), 1800);
    } catch (e) {
      console.error('Reset password error:', e);
      if (e.message?.includes('Auth session missing')) {
        setError('Lien expiré ou invalide. Faites une nouvelle demande de réinitialisation.');
      } else {
        setError(e.message || 'Une erreur est survenue.');
      }
    } finally {
      setLoading(false);
    }
  };

  const resendConfirmation = async () => {
    setLoading(true);
    clearMessages();
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: form.email,
        options: { emailRedirectTo: `${window.location.origin}/login` }
      });
      if (error) throw error;
      setSuccess('✅ Nouvel email de confirmation envoyé !');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // ─── Styles communs ───────────────────────────────────────────────────────
  const inp = {
    width: '100%', padding: '12px 0', border: 'none', borderBottom: '1px solid #ddd',
    background: 'transparent', fontSize: '0.85rem', outline: 'none',
    transition: 'border-color 0.3s', boxSizing: 'border-box'
  };
  const label = { fontSize: '0.6rem', letterSpacing: 2, color: '#999', textTransform: 'uppercase', display: 'block', marginBottom: 10 };
  const btnPrimary = (isLoading) => ({
    padding: 15, background: '#1a1a1a', color: 'white', border: 'none', width: '100%',
    fontSize: '0.65rem', letterSpacing: 3, cursor: isLoading ? 'wait' : 'pointer',
    textTransform: 'uppercase', opacity: isLoading ? 0.7 : 1, marginTop: 8, transition: 'opacity 0.3s'
  });
  const linkBtn = {
    background: 'none', border: 'none', cursor: 'pointer', color: '#1a1a1a',
    fontSize: '0.62rem', letterSpacing: 1, textDecoration: 'underline'
  };
  const errorBox = { padding: '12px 16px', background: '#fef2f2', border: '1px solid #fecaca', marginBottom: 24, fontSize: '0.72rem', color: '#c0392b', borderRadius: 2 };
  const successBox = { padding: '12px 16px', background: '#f0fdf4', border: '1px solid #bbf7d0', marginBottom: 24, fontSize: '0.72rem', color: '#166534', borderRadius: 2 };

  // ─── Écran confirmation email après inscription ───────────────────────────
  if (showConfirmationMsg) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fafaf8' }}>
        <div style={{ background: 'white', padding: 48, borderRadius: 8, width: '100%', maxWidth: 450, textAlign: 'center', boxShadow: '0 2px 24px rgba(0,0,0,0.06)' }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
            <i className="fas fa-envelope" style={{ color: '#10b981', fontSize: '1.5rem' }} />
          </div>
          <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.5rem', marginBottom: 16 }}>Vérifiez votre email</h2>
          <p style={{ color: '#666', marginBottom: 8 }}>Un email de confirmation a été envoyé à</p>
          <p style={{ fontWeight: 600, marginBottom: 16 }}>{form.email}</p>
          <p style={{ fontSize: '0.75rem', color: '#999', marginBottom: 8 }}>Cliquez sur le lien dans l'email pour activer votre compte.</p>
          <p style={{ fontSize: '0.72rem', color: '#bbb', marginBottom: 32 }}>Pensez à vérifier vos spams si vous ne le recevez pas.</p>
          {error && <div style={errorBox}>{error}</div>}
          {success && <div style={successBox}>{success}</div>}
          <button onClick={resendConfirmation} disabled={loading} style={btnPrimary(loading)}>
            {loading ? 'Envoi...' : "Renvoyer l'email"}
          </button>
          <button onClick={() => { setShowConfirmationMsg(false); setMode('login'); clearMessages(); }}
            style={{ background: 'none', border: 'none', color: '#666', cursor: 'pointer', fontSize: '0.78rem', marginTop: 16 }}>
            ← Retour à la connexion
          </button>
        </div>
      </div>
    );
  }

  // ─── Écran mot de passe oublié ────────────────────────────────────────────
  if (mode === 'forgot') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fafaf8', padding: '20px' }}>
        <div style={{ background: 'white', padding: 48, borderRadius: 8, width: '100%', maxWidth: 420, boxShadow: '0 2px 24px rgba(0,0,0,0.06)' }}>
          {/* Logo */}
          <Link to="/" style={{ fontFamily: "'Playfair Display',serif", fontSize: '1rem', letterSpacing: 4, color: '#1a1a1a', textDecoration: 'none', display: 'block', marginBottom: 40 }}>
            FLASHSTORE
          </Link>

          <div style={{ marginBottom: 32 }}>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.5rem', fontWeight: 400, marginBottom: 10 }}>
              Mot de passe oublié ?
            </h2>
            <p style={{ fontSize: '0.75rem', color: '#888', lineHeight: 1.7 }}>
              Entrez votre email et nous vous enverrons un lien pour réinitialiser votre mot de passe.
            </p>
          </div>

          {error && <div style={errorBox}>{error}</div>}
          {success && (
            <div style={successBox}>
              {success}
              <p style={{ marginTop: 10, fontSize: '0.7rem', color: '#166534' }}>
                Pensez à vérifier vos spams si vous ne le recevez pas dans quelques minutes.
              </p>
            </div>
          )}

          {!success && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div>
                <label style={label}>Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={e => update('email', e.target.value)}
                  placeholder="vous@exemple.com"
                  style={inp}
                  onKeyDown={e => e.key === 'Enter' && handleForgotPassword()}
                  onFocus={e => e.target.style.borderBottomColor = '#1a1a1a'}
                  onBlur={e => e.target.style.borderBottomColor = '#ddd'}
                />
              </div>
              <button onClick={handleForgotPassword} disabled={loading} style={btnPrimary(loading)}>
                {loading ? 'Envoi en cours...' : 'Envoyer le lien de réinitialisation'}
              </button>
            </div>
          )}

          <div style={{ marginTop: 28, textAlign: 'center' }}>
            <button onClick={() => { setMode('login'); clearMessages(); }} style={{ ...linkBtn, color: '#666' }}>
              ← Retour à la connexion
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── Écran réinitialisation du mot de passe ───────────────────────────────
  if (mode === 'reset') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fafaf8', padding: '20px' }}>
        <div style={{ background: 'white', padding: 48, borderRadius: 8, width: '100%', maxWidth: 420, boxShadow: '0 2px 24px rgba(0,0,0,0.06)' }}>
          {/* Logo */}
          <Link to="/" style={{ fontFamily: "'Playfair Display',serif", fontSize: '1rem', letterSpacing: 4, color: '#1a1a1a', textDecoration: 'none', display: 'block', marginBottom: 40 }}>
            FLASHSTORE
          </Link>

          <div style={{ marginBottom: 32 }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
              <i className="fas fa-lock" style={{ color: '#3b82f6', fontSize: '1.1rem' }} />
            </div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.5rem', fontWeight: 400, marginBottom: 10 }}>
              Nouveau mot de passe
            </h2>
            <p style={{ fontSize: '0.75rem', color: '#888', lineHeight: 1.7 }}>
              Choisissez un mot de passe fort d'au moins 6 caractères.
            </p>
          </div>

          {error && <div style={errorBox}>{error}</div>}
          {success && <div style={successBox}>{success}</div>}

          {!success && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div>
                <label style={label}>Nouveau mot de passe</label>
                <input
                  type="password"
                  value={form.newPassword}
                  onChange={e => update('newPassword', e.target.value)}
                  placeholder="••••••••"
                  style={inp}
                  onFocus={e => e.target.style.borderBottomColor = '#1a1a1a'}
                  onBlur={e => e.target.style.borderBottomColor = '#ddd'}
                />
              </div>
              <div>
                <label style={label}>Confirmer le mot de passe</label>
                <input
                  type="password"
                  value={form.confirmNewPassword}
                  onChange={e => update('confirmNewPassword', e.target.value)}
                  placeholder="••••••••"
                  style={inp}
                  onKeyDown={e => e.key === 'Enter' && handleResetPassword()}
                  onFocus={e => e.target.style.borderBottomColor = '#1a1a1a'}
                  onBlur={e => e.target.style.borderBottomColor = '#ddd'}
                />
              </div>
              {/* Indicateur de force */}
              {form.newPassword && (
                <div style={{ display: 'flex', gap: 4, marginTop: -12 }}>
                  {[1, 2, 3].map(i => (
                    <div key={i} style={{
                      flex: 1, height: 3, borderRadius: 2,
                      background: form.newPassword.length >= i * 3
                        ? (form.newPassword.length >= 9 ? '#10b981' : form.newPassword.length >= 6 ? '#f59e0b' : '#ef4444')
                        : '#e5e7eb',
                      transition: 'background 0.3s'
                    }} />
                  ))}
                  <span style={{ fontSize: '0.6rem', color: '#999', whiteSpace: 'nowrap', alignSelf: 'center', marginLeft: 6 }}>
                    {form.newPassword.length < 6 ? 'Trop court' : form.newPassword.length < 9 ? 'Moyen' : 'Fort'}
                  </span>
                </div>
              )}
              <button onClick={handleResetPassword} disabled={loading} style={btnPrimary(loading)}>
                {loading ? 'Mise à jour...' : 'Enregistrer le nouveau mot de passe'}
              </button>
            </div>
          )}

          {error?.includes('expiré') && (
            <div style={{ marginTop: 20, textAlign: 'center' }}>
              <button onClick={() => { setMode('forgot'); clearMessages(); }} style={linkBtn}>
                Faire une nouvelle demande
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ─── Formulaire principal Connexion / Inscription ─────────────────────────
  return (
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: '1fr 1fr', background: '#fafaf8' }}>
      {/* Panneau image gauche */}
      <div style={{ position: 'relative', overflow: 'hidden' }}>
        <img src="https://images.unsplash.com/photo-1607082349566-187342175e2f?q=80&w=2070" alt=""
          style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.35)' }} />
        <Link to="/" style={{ position: 'absolute', top: 40, left: 40, fontFamily: "'Playfair Display',serif", fontSize: '1.1rem', letterSpacing: 4, color: 'white', textDecoration: 'none', fontWeight: 400 }}>
          FLASHSTORE
        </Link>
        <div style={{ position: 'absolute', bottom: 60, left: 40, right: 40 }}>
          <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.65rem', letterSpacing: 3, textTransform: 'uppercase', marginBottom: 12 }}>Rejoignez-nous</p>
          <h2 style={{ fontFamily: "'Playfair Display',serif", fontSize: '2rem', color: 'white', fontWeight: 400, lineHeight: 1.3 }}>
            Une expérience<br />shopping unique
          </h2>
        </div>
      </div>

      {/* Formulaire droite */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px' }}>
        <div style={{ width: '100%', maxWidth: 400 }}>
          {/* Toggle Connexion / Inscription */}
          <div style={{ display: 'flex', borderBottom: '1px solid #eee', marginBottom: 48 }}>
            {['login', 'register'].map(m => (
              <button key={m} onClick={() => { setMode(m); clearMessages(); }}
                style={{ flex: 1, background: 'none', border: 'none', padding: '0 0 16px', fontSize: '0.65rem', letterSpacing: 3, cursor: 'pointer', textTransform: 'uppercase', color: mode === m ? '#1a1a1a' : '#aaa', borderBottom: mode === m ? '2px solid #1a1a1a' : '2px solid transparent', marginBottom: -1, transition: 'all 0.3s' }}>
                {m === 'login' ? 'Connexion' : 'Inscription'}
              </button>
            ))}
          </div>

          {error && <div style={errorBox}>{error}</div>}
          {success && <div style={successBox}>{success}</div>}

          {mode === 'register' && (
            <div style={{ padding: '12px 16px', background: '#eff6ff', border: '1px solid #bfdbfe', marginBottom: 24, fontSize: '0.72rem', color: '#1e40af', display: 'flex', alignItems: 'center', gap: 10, borderRadius: 2 }}>
              <i className="fas fa-envelope" style={{ fontSize: '0.9rem' }} />
              Un email de confirmation vous sera envoyé
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {mode === 'register' && (
              <div>
                <label style={label}>Nom complet</label>
                <input value={form.fullName} onChange={e => update('fullName', e.target.value)} placeholder="Jean Dupont" style={inp}
                  onFocus={e => e.target.style.borderBottomColor = '#1a1a1a'}
                  onBlur={e => e.target.style.borderBottomColor = '#ddd'} />
              </div>
            )}
            <div>
              <label style={label}>Email</label>
              <input type="email" value={form.email} onChange={e => update('email', e.target.value)} placeholder="vous@exemple.com" style={inp}
                onFocus={e => e.target.style.borderBottomColor = '#1a1a1a'}
                onBlur={e => e.target.style.borderBottomColor = '#ddd'} />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <label style={{ ...label, marginBottom: 0 }}>Mot de passe</label>
                {mode === 'login' && (
                  <button onClick={() => { setMode('forgot'); clearMessages(); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.6rem', color: '#888', letterSpacing: 0.5, textDecoration: 'underline' }}>
                    Mot de passe oublié ?
                  </button>
                )}
              </div>
              <input type="password" value={form.password} onChange={e => update('password', e.target.value)} placeholder="••••••••" style={inp}
                onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                onFocus={e => e.target.style.borderBottomColor = '#1a1a1a'}
                onBlur={e => e.target.style.borderBottomColor = '#ddd'} />
            </div>

            {mode === 'register' && (
              <div>
                <label style={label}>Confirmer le mot de passe</label>
                <input type="password" value={form.confirmPassword} onChange={e => update('confirmPassword', e.target.value)} placeholder="••••••••" style={inp}
                  onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                  onFocus={e => e.target.style.borderBottomColor = '#1a1a1a'}
                  onBlur={e => e.target.style.borderBottomColor = '#ddd'} />
              </div>
            )}

            <button onClick={handleSubmit} disabled={loading} style={btnPrimary(loading)}>
              {loading ? 'Chargement...' : mode === 'login' ? 'Se connecter' : "S'inscrire"}
            </button>

            {mode === 'login' && (
              <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <p style={{ fontSize: '0.62rem', color: '#aaa', letterSpacing: 1 }}>
                  Pas encore de compte ?{' '}
                  <button onClick={() => { setMode('register'); clearMessages(); }} style={linkBtn}>
                    S'inscrire
                  </button>
                </p>
                <p style={{ fontSize: '0.62rem', color: '#aaa', letterSpacing: 1 }}>
                  Continuer sans compte ?{' '}
                  <Link to="/checkout" style={{ color: '#1a1a1a', fontSize: '0.62rem', letterSpacing: 1, textDecoration: 'underline' }}>
                    Commander en invité
                  </Link>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 768px) {
          div[style*="grid-template-columns"] { grid-template-columns: 1fr !important; }
          div[style*="position: relative; overflow: hidden"] { display: none; }
        }
      `}</style>
    </div>
  );
}