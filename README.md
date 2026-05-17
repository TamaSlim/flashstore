# FlashStore v6 — E-Commerce Complet

Application e-commerce React + Supabase avec système complet d'authentification, gestion des rôles, paniers persistants, et espace utilisateur.

---

## 🚀 Installation

```bash
npm install
npm run dev
```

---

## 🗄️ Base de données Supabase

**Étape obligatoire** : Copiez et exécutez le fichier `supabase_schema.sql` dans votre **Supabase > SQL Editor**.

Ce script crée toutes les tables, les politiques RLS, les triggers, et insère des produits de démo.

---

## 📋 Tables créées

| Table | Description |
|---|---|
| `profiles` | Utilisateurs avec rôles (customer, seller, moderator, admin) |
| `addresses` | Adresses de livraison par utilisateur |
| `products` | Produits avec tableau `images[]` (JSONB), multi-images |
| `cart_items` | Paniers persistants liés à chaque `user_id` |
| `wishlist` | Favoris par utilisateur |
| `orders` | Commandes (connecté + invité) avec `order_number` unique |
| `order_items` | Lignes de commandes |
| `payments` | Paiements avec méthode et statut |
| `order_tracking` | Suivi de commandes (historique de statuts) |

---

## 👥 Rôles et permissions

| Rôle | Accès |
|---|---|
| `customer` | Panier, commandes, wishlist, espace personnel |
| `seller` | Gestion de ses propres produits |
| `moderator` | Admin (sauf gestion des rôles) |
| `admin` | Accès complet + gestion des rôles |

### Créer un admin

Après inscription, exécutez dans Supabase SQL Editor :
```sql
UPDATE profiles SET role = 'admin' WHERE email = 'votre@email.com';
```

---

## 🛒 Fonctionnalités

### Authentification
- ✅ Inscription / Connexion / Déconnexion sécurisée (Supabase Auth)
- ✅ Sessions persistantes avec suppression à la déconnexion
- ✅ Hashage des mots de passe (géré par Supabase)
- ✅ Modification du mot de passe depuis l'espace personnel
- ✅ Commande invité (guest checkout) sans compte

### Panier
- ✅ Panier persistant en DB pour les utilisateurs connectés
- ✅ Panier temporaire (localStorage) pour les invités
- ✅ Fusion automatique du panier invité → compte lors de la connexion
- ✅ Isolation totale : chaque panier est lié à son `user_id`

### Espace utilisateur (`/account`)
- ✅ Modifier nom, email, téléphone
- ✅ Changer le mot de passe
- ✅ Gérer plusieurs adresses de livraison (défaut, ajout, suppression)
- ✅ Historique des commandes avec détail et suivi
- ✅ Wishlist / Favoris
- ✅ Historique des paiements
- ✅ Paramètres de sécurité

### Produits
- ✅ Plusieurs images par produit (colonne `images` JSONB)
- ✅ Ajout d'images par URL ou upload direct (Supabase Storage)
- ✅ Image de fallback si image manquante
- ✅ CRUD complet depuis l'admin
- ✅ Toggle actif/inactif, promotions

### Commandes
- ✅ Statuts : En attente → En préparation → Expédiée → Livrée / Annulée
- ✅ Suivi avec historique horodaté
- ✅ Notes de suivi ajoutables par admin/modérateur
- ✅ `order_number` unique au format `FS-XXXXXXXX`
- ✅ Support commandes invité (is_guest = true)

### Paiements
- ✅ Méthodes : Livraison, Mobile Money, Carte, Virement
- ✅ Historique par utilisateur

### Administration (`/admin`)
- ✅ Tableau de bord avec statistiques
- ✅ Gestion produits avec upload d'images
- ✅ Gestion commandes avec changement de statut + suivi
- ✅ Gestion clients et rôles (admin uniquement)

---

## 🔒 Sécurité

- RLS (Row Level Security) activé sur toutes les tables
- Politique `get_user_role()` sécurisée en `SECURITY DEFINER`
- Routes frontend protégées par rôle
- Validation côté frontend + contraintes SQL côté backend
- Isolation complète des données entre utilisateurs
- Aucun accès croisé possible entre paniers/commandes

---

## 📁 Structure

```
src/
  context/
    AuthContext.jsx    — Auth + profil + rôles
    CartContext.jsx    — Panier DB (connecté) + localStorage (invité)
  pages/
    Home.jsx           — Page d'accueil
    Products.jsx       — Catalogue
    ProductDetail.jsx  — Fiche produit + wishlist
    Cart.jsx           — Panier
    Checkout.jsx       — Commande (connecté + invité)
    Auth.jsx           — Connexion / Inscription
    Account.jsx        — Espace client complet
    Admin.jsx          — Back-office (admin/modérateur)
  components/
    Navbar.jsx         — Navigation avec liens dynamiques selon rôle
    Footer.jsx
  services/
    supabase.js        — Client Supabase
```
