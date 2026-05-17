import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ lightHero = false }) {
  const { totalItems } = useCart();
  const { user, hasRole, signOut, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/products?q=${encodeURIComponent(searchTerm.trim())}`);
      setSearchOpen(false);
      setSearchTerm('');
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/');
    setMenuOpen(false);
  };

  const isLight = lightHero && !scrolled;

  return (
    <>
      <nav style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        transition: 'all 0.4s cubic-bezier(0.165,0.84,0.44,1)',
        background: scrolled ? 'rgba(255,255,255,0.98)' : 'transparent',
        padding: scrolled ? '12px 0' : (isMobile ? '16px 0' : '28px 0'),
        backdropFilter: scrolled ? 'blur(10px)' : 'none',
        borderBottom: scrolled ? '1px solid rgba(0,0,0,0.05)' : 'none',
      }}>
        <div style={{
          maxWidth: 1400,
          margin: '0 auto',
          padding: isMobile ? '0 16px' : '0 40px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          position: 'relative',
        }}>

          {/* Menu hamburger */}
          <button
            onClick={() => setMenuOpen(true)}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              padding: 8,
              zIndex: 10,
            }}>
            <span style={{
              width: isMobile ? 20 : 24,
              height: 1.5,
              background: isLight ? 'white' : '#1a1a1a',
              display: 'block',
              transition: 'background 0.3s'
            }} />
            <span style={{
              width: isMobile ? 16 : 20,
              height: 1.5,
              background: isLight ? 'white' : '#1a1a1a',
              display: 'block',
              transition: 'background 0.3s'
            }} />
          </button>

          {/* Logo */}
          <Link
            to="/"
            style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: isMobile ? '0.85rem' : '1.1rem',
              letterSpacing: isMobile ? 3 : 5,
              textDecoration: 'none',
              color: isLight ? 'white' : '#1a1a1a',
              fontWeight: 400,
              position: 'absolute',
              left: '50%',
              transform: 'translateX(-50%)',
              transition: 'color 0.3s',
              whiteSpace: 'nowrap',
            }}>
            FLASHSTORE
          </Link>

          {/* Icons */}
          <div style={{ display: 'flex', gap: isMobile ? 12 : 20, alignItems: 'center' }}>
            <button
              onClick={() => setSearchOpen(true)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: isLight ? 'white' : '#1a1a1a',
                fontSize: isMobile ? '0.85rem' : '0.95rem',
                padding: 4,
              }}>
              <i className="fas fa-search" />
            </button>

            <Link
              to="/cart"
              style={{
                color: isLight ? 'white' : '#1a1a1a',
                position: 'relative',
                textDecoration: 'none',
                fontSize: isMobile ? '0.85rem' : '0.95rem',
              }}>
              <i className="fas fa-shopping-bag" />
              {totalItems > 0 && (
                <span style={{
                  position: 'absolute',
                  top: -8,
                  right: -10,
                  fontSize: '0.6rem',
                  background: isLight ? 'white' : '#1a1a1a',
                  color: isLight ? '#1a1a1a' : 'white',
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  {totalItems}
                </span>
              )}
            </Link>

            {!isMobile && (
              user ? (
                <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                  {hasRole('admin', 'moderator') && (
                    <Link
                      to="/admin"
                      style={{
                        color: isLight ? 'white' : '#1a1a1a',
                        textDecoration: 'none',
                        fontSize: '0.62rem',
                        letterSpacing: 2,
                        borderBottom: '1px solid currentColor',
                        paddingBottom: 2,
                        textTransform: 'uppercase',
                      }}>
                      Admin
                    </Link>
                  )}
                  <Link
                    to="/account"
                    style={{
                      color: isLight ? 'white' : '#1a1a1a',
                      textDecoration: 'none',
                      fontSize: '0.95rem',
                    }}
                    title={profile?.full_name || user.email}>
                    <i className="fas fa-user" />
                  </Link>
                  <button
                    onClick={handleLogout}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: isLight ? 'white' : '#1a1a1a',
                      fontSize: '0.95rem',
                    }}
                    title="Se déconnecter">
                    <i className="fas fa-sign-out-alt" />
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  style={{
                    color: isLight ? 'white' : '#1a1a1a',
                    textDecoration: 'none',
                    fontSize: '0.95rem',
                  }}
                  title="Connexion">
                  <i className="fas fa-user" />
                </Link>
              )
            )}
          </div>
        </div>
      </nav>

      {/* Search overlay */}
      {searchOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.9)',
          zIndex: 2000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 20px',
        }}>
          <button
            onClick={() => setSearchOpen(false)}
            style={{
              position: 'absolute',
              top: 20,
              right: 20,
              background: 'none',
              border: 'none',
              color: 'white',
              fontSize: '1.5rem',
              cursor: 'pointer',
            }}>
            <i className="fas fa-times" />
          </button>
          <form onSubmit={handleSearch} style={{ display: 'flex', gap: 16, width: '100%', maxWidth: 500 }}>
            <input
              autoFocus
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Rechercher..."
              style={{
                flex: 1,
                background: 'none',
                border: 'none',
                borderBottom: '1px solid rgba(255,255,255,0.5)',
                color: 'white',
                fontSize: isMobile ? '1rem' : '1.2rem',
                padding: '12px 0',
                outline: 'none',
              }} />
            <button type="submit" style={{
              background: 'none',
              border: 'none',
              color: 'white',
              fontSize: '1.2rem',
              cursor: 'pointer',
            }}>
              <i className="fas fa-arrow-right" />
            </button>
          </form>
        </div>
      )}

      {/* Menu latéral mobile */}
      {menuOpen && (
        <>
          <div
            onClick={() => setMenuOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.5)',
              zIndex: 1001,
            }} />
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            bottom: 0,
            width: Math.min(window.innerWidth - 40, 280),
            background: 'white',
            zIndex: 1002,
            padding: '30px 24px',
            overflowY: 'auto',
            transform: menuOpen ? 'translateX(0)' : 'translateX(-100%)',
            transition: 'transform 0.3s ease',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
              <span style={{ fontFamily: "'Playfair Display', serif", fontSize: '0.85rem', letterSpacing: 3 }}>MENU</span>
              <button onClick={() => setMenuOpen(false)} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer' }}>
                <i className="fas fa-times" />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {[
                { to: '/', label: 'Accueil' },
                { to: '/products', label: 'Tous les produits' },
                { to: '/products?cat=electronique', label: 'Électronique' },
                { to: '/products?cat=mode', label: 'Mode' },
                { to: '/products?cat=maison', label: 'Maison' },
                { to: '/products?cat=sport', label: 'Sport' },
                { to: '/cart', label: 'Panier' },
              ].map(({ to, label }) => (
                <Link
                  key={label}
                  to={to}
                  onClick={() => setMenuOpen(false)}
                  style={{
                    textDecoration: 'none',
                    color: '#1a1a1a',
                    fontSize: '0.75rem',
                    letterSpacing: 2,
                    textTransform: 'uppercase',
                    padding: '12px 0',
                    borderBottom: '1px solid #f5f5f5',
                  }}>
                  {label}
                </Link>
              ))}

              <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {user ? (
                  <>
                    <Link
                      to="/account"
                      onClick={() => setMenuOpen(false)}
                      style={{
                        textDecoration: 'none',
                        color: '#1a1a1a',
                        fontSize: '0.7rem',
                        letterSpacing: 2,
                        padding: '12px 0',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                      }}>
                      <i className="fas fa-user" style={{ width: 16 }} /> Mon compte
                    </Link>
                    {hasRole('admin', 'moderator') && (
                      <Link
                        to="/admin"
                        onClick={() => setMenuOpen(false)}
                        style={{
                          textDecoration: 'none',
                          color: '#1a1a1a',
                          fontSize: '0.7rem',
                          letterSpacing: 2,
                          padding: '12px 0',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          fontWeight: 600,
                        }}>
                        <i className="fas fa-shield-alt" style={{ width: 16 }} /> Administration
                      </Link>
                    )}
                    <button
                      onClick={handleLogout}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#ef4444',
                        fontSize: '0.7rem',
                        letterSpacing: 2,
                        padding: '12px 0',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        textAlign: 'left',
                      }}>
                      <i className="fas fa-sign-out-alt" style={{ width: 16 }} /> Déconnexion
                    </button>
                  </>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    style={{
                      textDecoration: 'none',
                      color: '#1a1a1a',
                      fontSize: '0.7rem',
                      letterSpacing: 2,
                      padding: '12px 0',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                    }}>
                    <i className="fas fa-sign-in-alt" style={{ width: 16 }} /> Connexion / Inscription
                  </Link>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}