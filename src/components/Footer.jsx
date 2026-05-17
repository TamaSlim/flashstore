import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  return (
    <footer style={{
      background: '#1a1a1a',
      color: 'white',
      padding: isMobile ? '60px 20px 40px' : '80px 40px 40px',
    }}>
      <div style={{ maxWidth: 1400, margin: '0 auto' }}>
        <div style={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          gap: isMobile ? 40 : 60,
          marginBottom: 60,
        }}>
          <div style={{ textAlign: isMobile ? 'center' : 'left' }}>
            <h3 style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: '1rem',
              letterSpacing: 4,
              marginBottom: 12,
              fontWeight: 400,
            }}>FLASHSTORE</h3>
            <p style={{ fontSize: '0.7rem', opacity: 0.5, lineHeight: 1.8 }}>
              La qualité à portée de main.<br />
              Livraison partout au Gabon.
            </p>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)',
            gap: isMobile ? 30 : 40,
            flex: 1,
          }}>
            {[
              { title: 'Boutique', links: [['Tous les produits', '/products'], ['Nouveautés', '/products?sort=new'], ['Promotions', '/products?sort=promo']] },
              { title: 'Catégories', links: [['Électronique', '/products?cat=electronique'], ['Mode', '/products?cat=mode'], ['Maison', '/products?cat=maison'], ['Sport', '/products?cat=sport']] },
              { title: 'À propos', links: [['Notre histoire', '/about'], ['Contact', '/contact'], ['Livraison', '/shipping']] },
              { title: 'Légal', links: [['Confidentialité', '/privacy'], ['Conditions', '/terms'], ['Retours', '/returns']] },
            ].map(({ title, links }) => (
              <div key={title}>
                <h4 style={{
                  fontSize: '0.65rem',
                  letterSpacing: 2,
                  marginBottom: 16,
                  fontWeight: 400,
                  opacity: 0.9,
                }}>{title.toUpperCase()}</h4>
                {links.map(([label, to]) => (
                  <Link
                    key={label}
                    to={to}
                    style={{
                      display: 'block',
                      color: 'rgba(255,255,255,0.5)',
                      textDecoration: 'none',
                      fontSize: '0.65rem',
                      marginBottom: 10,
                      transition: 'color 0.3s',
                    }}>
                    {label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div style={{
          paddingTop: 40,
          borderTop: '1px solid rgba(255,255,255,0.1)',
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 20,
          textAlign: 'center',
        }}>
          <p style={{ fontSize: '0.65rem', opacity: 0.4 }}>© 2025 FLASHSTORE. Tous droits réservés.</p>
          <div style={{ display: 'flex', gap: 20 }}>
            {['instagram', 'pinterest', 'x-twitter', 'facebook-f'].map(icon => (
              <a key={icon} href="#" style={{ color: 'rgba(255,255,255,0.5)', textDecoration: 'none', fontSize: '0.9rem' }}>
                <i className={`fab fa-${icon}`} />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}