-- ============================================================
-- FLASHSTORE v8 - RECONSTRUCTION COMPLÈTE
-- ⚠️ Ce script va supprimer TOUTES les tables existantes
-- ============================================================

-- Désactiver temporairement les contraintes de clés étrangères
DROP TABLE IF EXISTS order_tracking CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS wishlist CASCADE;
DROP TABLE IF EXISTS cart_items CASCADE;
DROP TABLE IF EXISTS products CASCADE;
DROP TABLE IF EXISTS addresses CASCADE;
DROP TABLE IF EXISTS profiles CASCADE;

-- Activer l'extension pgcrypto
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- 1. TABLE PROFILES
-- ============================================================
CREATE TABLE profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name     TEXT,
  email         TEXT UNIQUE,
  phone         TEXT,
  avatar_url    TEXT,
  role          TEXT NOT NULL DEFAULT 'customer'
                  CHECK (role IN ('customer','seller','moderator','admin')),
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Trigger pour créer automatiquement un profil
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, full_name, email, role)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''), NEW.email, 'customer')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- 2. TABLE ADDRESSES
-- ============================================================
CREATE TABLE addresses (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  label         TEXT DEFAULT 'Domicile',
  full_name     TEXT NOT NULL,
  phone         TEXT,
  address_line1 TEXT NOT NULL,
  address_line2 TEXT,
  city          TEXT NOT NULL,
  postal_code   TEXT,
  country       TEXT DEFAULT 'Sénégal',
  is_default    BOOLEAN DEFAULT FALSE,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 3. TABLE PRODUCTS (avec toutes les colonnes pour Mode)
-- ============================================================
CREATE TABLE products (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id      UUID REFERENCES profiles(id) ON DELETE SET NULL,
  name           TEXT NOT NULL,
  description    TEXT,
  price          NUMERIC(12,0) NOT NULL,
  original_price NUMERIC(12,0),
  category       TEXT,
  subcategory    TEXT,
  stock          INTEGER DEFAULT 0,
  images         JSONB DEFAULT '[]'::jsonb,
  image_url      TEXT,
  active         BOOLEAN DEFAULT TRUE,
  promo          BOOLEAN DEFAULT FALSE,
  colors         JSONB DEFAULT '[]'::jsonb,
  sizes          JSONB DEFAULT '[]'::jsonb,
  size_catalog   TEXT DEFAULT 'general',
  variant_images JSONB DEFAULT '{}'::jsonb,
  sku            TEXT,
  tags           TEXT[],
  created_at     TIMESTAMPTZ DEFAULT NOW(),
  updated_at     TIMESTAMPTZ DEFAULT NOW()
);

-- Fonction pour updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS products_updated_at ON products;
CREATE TRIGGER products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Index pour les recherches
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_subcategory ON products(subcategory);
CREATE INDEX idx_products_active ON products(active);
CREATE INDEX idx_products_promo ON products(promo);
CREATE INDEX idx_products_created ON products(created_at);

-- ============================================================
-- 4. TABLE CART_ITEMS
-- ============================================================
CREATE TABLE cart_items (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  product_id  UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity    INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

DROP TRIGGER IF EXISTS cart_updated_at ON cart_items;
CREATE TRIGGER cart_updated_at BEFORE UPDATE ON cart_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 5. TABLE WISHLIST
-- ============================================================
CREATE TABLE wishlist (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  product_id  UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

-- ============================================================
-- 6. TABLE ORDERS
-- ============================================================
CREATE TABLE orders (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number     TEXT UNIQUE DEFAULT 'FS-' || upper(substr(gen_random_uuid()::text, 1, 8)),
  user_id          UUID REFERENCES profiles(id) ON DELETE SET NULL,
  is_guest         BOOLEAN DEFAULT FALSE,
  customer_name    TEXT NOT NULL,
  customer_email   TEXT NOT NULL,
  customer_phone   TEXT,
  shipping_address JSONB,
  notes            TEXT,
  items            JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal         NUMERIC(12,0) DEFAULT 0,
  shipping_fee     NUMERIC(12,0) DEFAULT 0,
  discount         NUMERIC(12,0) DEFAULT 0,
  total            NUMERIC(12,0) DEFAULT 0,
  status           TEXT DEFAULT 'pending'
                     CHECK (status IN ('pending','processing','shipped','delivered','cancelled')),
  payment_status   TEXT DEFAULT 'unpaid'
                     CHECK (payment_status IN ('unpaid','paid','refunded')),
  tracking_number  TEXT,
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

DROP TRIGGER IF EXISTS orders_updated_at ON orders;
CREATE TRIGGER orders_updated_at BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Index sur order_number pour les recherches rapides
CREATE INDEX idx_orders_number ON orders(order_number);
CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_orders_email ON orders(customer_email);
CREATE INDEX idx_orders_status ON orders(status);

-- ============================================================
-- 7. TABLE ORDER_ITEMS
-- ============================================================
CREATE TABLE order_items (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id      UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id    UUID REFERENCES products(id) ON DELETE SET NULL,
  product_name  TEXT NOT NULL,
  product_image TEXT,
  quantity      INTEGER NOT NULL DEFAULT 1,
  unit_price    NUMERIC(12,0) NOT NULL,
  total_price   NUMERIC(12,0) NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_order_items_order ON order_items(order_id);

-- ============================================================
-- 8. TABLE PAYMENTS
-- ============================================================
CREATE TABLE payments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id   UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id    UUID REFERENCES profiles(id) ON DELETE SET NULL,
  amount     NUMERIC(12,0) NOT NULL,
  method     TEXT DEFAULT 'cash' CHECK (method IN ('cash','card','mobile_money','bank_transfer')),
  status     TEXT DEFAULT 'pending' CHECK (status IN ('pending','completed','failed','refunded')),
  reference  TEXT,
  metadata   JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

DROP TRIGGER IF EXISTS payments_updated_at ON payments;
CREATE TRIGGER payments_updated_at BEFORE UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 9. TABLE ORDER_TRACKING
-- ============================================================
CREATE TABLE order_tracking (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id   UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status     TEXT NOT NULL,
  message    TEXT,
  location   TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_tracking_order ON order_tracking(order_id);
CREATE INDEX idx_tracking_created ON order_tracking(created_at);

-- ============================================================
-- FONCTION POUR DÉCRÉMENTER LE STOCK
-- ============================================================
CREATE OR REPLACE FUNCTION decrement_stock(product_id UUID, qty INTEGER)
RETURNS VOID AS $$
BEGIN
  UPDATE products
  SET stock = GREATEST(stock - qty, 0)
  WHERE id = product_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- RLS (ROW LEVEL SECURITY)
-- ============================================================

-- Activer RLS sur toutes les tables
ALTER TABLE profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses      ENABLE ROW LEVEL SECURITY;
ALTER TABLE products       ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart_items     ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlist       ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders         ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items    ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments       ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_tracking ENABLE ROW LEVEL SECURITY;

-- Fonction pour obtenir le rôle
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS TEXT AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- POLICIES PROFILES
DROP POLICY IF EXISTS "p_sel" ON profiles;
CREATE POLICY "p_sel" ON profiles FOR SELECT
  USING (auth.uid() = id OR get_user_role() IN ('admin','moderator'));

DROP POLICY IF EXISTS "p_upd" ON profiles;
CREATE POLICY "p_upd" ON profiles FOR UPDATE
  USING (auth.uid() = id OR get_user_role() = 'admin');

DROP POLICY IF EXISTS "p_ins" ON profiles;
CREATE POLICY "p_ins" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "p_adm" ON profiles;
CREATE POLICY "p_adm" ON profiles FOR ALL
  USING (get_user_role() = 'admin');

-- POLICIES ADDRESSES
DROP POLICY IF EXISTS "addr_all" ON addresses;
CREATE POLICY "addr_all" ON addresses FOR ALL
  USING (user_id = auth.uid() OR get_user_role() = 'admin');

-- POLICIES PRODUCTS
DROP POLICY IF EXISTS "prod_read" ON products;
CREATE POLICY "prod_read" ON products FOR SELECT
  USING (active = TRUE OR get_user_role() IN ('admin','moderator','seller'));

DROP POLICY IF EXISTS "prod_write" ON products;
CREATE POLICY "prod_write" ON products FOR ALL
  USING (get_user_role() IN ('admin','moderator') OR (seller_id = auth.uid() AND get_user_role() = 'seller'));

-- POLICIES CART
DROP POLICY IF EXISTS "cart_all" ON cart_items;
CREATE POLICY "cart_all" ON cart_items FOR ALL USING (user_id = auth.uid());

-- POLICIES WISHLIST
DROP POLICY IF EXISTS "wish_all" ON wishlist;
CREATE POLICY "wish_all" ON wishlist FOR ALL USING (user_id = auth.uid());

-- POLICIES ORDERS
DROP POLICY IF EXISTS "ord_sel" ON orders;
CREATE POLICY "ord_sel" ON orders FOR SELECT
  USING (user_id = auth.uid() OR customer_email = auth.email() OR get_user_role() IN ('admin','moderator'));

DROP POLICY IF EXISTS "ord_ins" ON orders;
CREATE POLICY "ord_ins" ON orders FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "ord_upd" ON orders;
CREATE POLICY "ord_upd" ON orders FOR UPDATE
  USING (get_user_role() IN ('admin','moderator'));

-- POLICIES ORDER_ITEMS
DROP POLICY IF EXISTS "oi_sel" ON order_items;
CREATE POLICY "oi_sel" ON order_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM orders WHERE orders.id = order_items.order_id
    AND (orders.user_id = auth.uid() OR get_user_role() IN ('admin','moderator')))
);

DROP POLICY IF EXISTS "oi_ins" ON order_items;
CREATE POLICY "oi_ins" ON order_items FOR INSERT WITH CHECK (true);

-- POLICIES PAYMENTS
DROP POLICY IF EXISTS "pay_sel" ON payments;
CREATE POLICY "pay_sel" ON payments FOR SELECT
  USING (user_id = auth.uid() OR get_user_role() IN ('admin','moderator'));

DROP POLICY IF EXISTS "pay_ins" ON payments;
CREATE POLICY "pay_ins" ON payments FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "pay_upd" ON payments;
CREATE POLICY "pay_upd" ON payments FOR UPDATE
  USING (get_user_role() IN ('admin','moderator'));

-- POLICIES ORDER_TRACKING
DROP POLICY IF EXISTS "track_sel" ON order_tracking;
CREATE POLICY "track_sel" ON order_tracking FOR SELECT USING (
  EXISTS (SELECT 1 FROM orders WHERE orders.id = order_tracking.order_id
    AND (orders.user_id = auth.uid() OR get_user_role() IN ('admin','moderator')))
);

DROP POLICY IF EXISTS "track_ins" ON order_tracking;
CREATE POLICY "track_ins" ON order_tracking FOR INSERT
  WITH CHECK (get_user_role() IN ('admin','moderator'));

-- ============================================================
-- STORAGE BUCKET
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

-- Politique pour le bucket
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
CREATE POLICY "Public Access" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');

-- ============================================================
-- PRODUITS DE DÉMO (avec couleurs et tailles)
-- ============================================================

-- Électronique
INSERT INTO products (name, description, price, original_price, category, stock, image_url, images, active, promo) VALUES
  ('iPhone 15 Pro','Smartphone Apple avec puce A17 Pro, 48MP, titane.',950000,NULL,'Electronique',15,'https://images.unsplash.com/photo-1695048133142-1a20484d2569?q=80&w=800','["https://images.unsplash.com/photo-1695048133142-1a20484d2569?q=80&w=800"]',true,false),
  ('Samsung Galaxy S24','Smartphone Samsung Galaxy AI, 6.2", 50MP.',780000,850000,'Electronique',10,'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?q=80&w=800','["https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?q=80&w=800"]',true,true),
  ('MacBook Air M2','Ordinateur portable Apple, M2, 8Go RAM, 256Go SSD.',1200000,NULL,'Electronique',5,'https://images.unsplash.com/photo-1611186871525-9a2e4a0c23a3?q=80&w=800','["https://images.unsplash.com/photo-1611186871525-9a2e4a0c23a3?q=80&w=800"]',true,false),
  ('AirPods Pro 2','Écouteurs sans fil Apple avec réduction de bruit.',185000,200000,'Electronique',25,'https://images.unsplash.com/photo-1608156639585-b3a032ef9689?q=80&w=800','["https://images.unsplash.com/photo-1608156639585-b3a032ef9689?q=80&w=800"]',true,true),
  ('Montre connectée Sport','GPS, cardio, 7 jours autonomie, waterproof.',120000,145000,'Electronique',12,'https://images.unsplash.com/photo-1546868871-7041f2a55e12?q=80&w=800','["https://images.unsplash.com/photo-1546868871-7041f2a55e12?q=80&w=800"]',true,true);

-- Mode (avec couleurs et tailles)
INSERT INTO products (name, description, price, original_price, category, subcategory, stock, colors, sizes, size_catalog, image_url, images, active, promo) VALUES
  ('T-Shirt Premium Coton','T-shirt en coton biologique 100%, coupe confortable.',12500,18900,'Mode','T-Shirt',50,
   '[{"name":"Blanc","hex":"#FFFFFF"},{"name":"Noir","hex":"#000000"},{"name":"Bleu marine","hex":"#1B2A6B"},{"name":"Rouge","hex":"#E53935"}]'::jsonb,
   '["XS","S","M","L","XL","XXL"]'::jsonb,'general',
   'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?q=80&w=800',
   '["https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?q=80&w=800"]',true,true),
  
  ('Jean Slim Fit Homme','Jean slim en denim stretch, confortable et élégant.',45000,55000,'Mode','Jean',30,
   '[{"name":"Bleu clair","hex":"#87CEEB"},{"name":"Bleu marine","hex":"#1B2A6B"},{"name":"Noir","hex":"#000000"}]'::jsonb,
   '["28/30","28/32","29/30","29/32","30/30","30/32","30/34","31/32","32/30","32/32","32/34","33/32","34/30","34/32","34/34"]'::jsonb,'jeans',
   'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?q=80&w=800',
   '["https://images.unsplash.com/photo-1541099649105-f69ad21f3246?q=80&w=800"]',true,false),
  
  ('Robe Bohème Fleurie','Robe longue en viscose, imprimé fleuri, parfaite pour l''été.',65000,89000,'Mode','Robe',20,
   '[{"name":"Rouge","hex":"#E53935"},{"name":"Bleu","hex":"#1E88E5"},{"name":"Beige","hex":"#D4B896"}]'::jsonb,
   '["32","34","36","38","40","42","44","46"]'::jsonb,'numeric_fr',
   'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?q=80&w=800',
   '["https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?q=80&w=800"]',true,true),
  
  ('Sneakers Classic White','Baskets blanches en cuir premium, semelle confort.',65000,75000,'Mode','Chaussures',30,
   '[{"name":"Blanc","hex":"#FFFFFF"},{"name":"Noir","hex":"#000000"}]'::jsonb,
   '["39","40","41","42","43","44","45"]'::jsonb,'shoes_eu',
   'https://images.unsplash.com/photo-1549298916-b41d501d3772?q=80&w=800',
   '["https://images.unsplash.com/photo-1549298916-b41d501d3772?q=80&w=800"]',true,true);

-- Maison, Sport, Beauté
INSERT INTO products (name, description, price, original_price, category, stock, image_url, images, active, promo) VALUES
  ('Canapé 3 places velours','Velours côtelé, bois massif, vert sauge.',380000,NULL,'Maison',3,'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?q=80&w=800','["https://images.unsplash.com/photo-1555041469-a586c61ea9bc?q=80&w=800"]',true,false),
  ('Lampe de chevet dorée','Abat-jour en lin, socle doré brossé.',28000,35000,'Maison',18,'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=800','["https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=800"]',true,true),
  ('Tapis de yoga premium','Tapis antidérapant 6mm, TPE, yoga et pilates.',22000,NULL,'Sport',40,'https://images.unsplash.com/photo-1599901860904-17e6ed7083a0?q=80&w=800','["https://images.unsplash.com/photo-1599901860904-17e6ed7083a0?q=80&w=800"]',true,false),
  ('Vélo électrique urbain','250W, batterie 36V, 25km/h.',850000,950000,'Sport',4,'https://images.unsplash.com/photo-1571068316344-75bc76f77890?q=80&w=800','["https://images.unsplash.com/photo-1571068316344-75bc76f77890?q=80&w=800"]',true,true),
  ('Sérum vitamine C','Concentré 20% vitamine C, éclat, 30ml.',18500,NULL,'Beaute',50,'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?q=80&w=800','["https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?q=80&w=800"]',true,false);

-- ============================================================
-- VÉRIFICATION FINALE hjof twey zacj eypo
-- ============================================================
SELECT '✅ Base de données reconstruite avec succès !' as status;
SELECT COUNT(*) as total_products FROM products;
SELECT column_name, data_type FROM information_schema.columns 
WHERE table_name = 'products' 
ORDER BY ordinal_position;
-- ============================================================
-- CORRECTION DU TRIGGER ET DES POLICIES
-- Exécute ce script DANS SON INTÉGRALITÉ
-- ============================================================

-- 1. Supprimer l'ancien trigger et la fonction
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

-- 2. Recréer la fonction (version corrigée)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, created_at)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    'customer',
    NOW()
  );
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE LOG 'Error creating profile for user %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Recréer le trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 4. Ajouter une politique d'insertion pour le trigger
DROP POLICY IF EXISTS "profiles_insert_trigger" ON profiles;
CREATE POLICY "profiles_insert_trigger" ON profiles
  FOR INSERT WITH CHECK (true);

-- 5. Vérifier la table profiles
SELECT * FROM profiles LIMIT 1;