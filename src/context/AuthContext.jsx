import React, { createContext, useState, useContext, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../services/supabase';

const AuthContext = createContext();
export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const initialLoadDone = useRef(false);

  const loadProfile = useCallback(async (authUser) => {
    if (!authUser) {
      setProfile(null);
      return null;
    }
    
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();
      
      if (error) {
        console.error('[Auth] loadProfile error:', error);
        return null;
      }
      
      if (!data && authUser) {
        // Créer le profil manquant
        const { data: newProfile, error: insertError } = await supabase
          .from('profiles')
          .insert({
            id: authUser.id,
            email: authUser.email,
            full_name: authUser.user_metadata?.full_name || '',
            role: 'customer'
          })
          .select()
          .single();
        
        if (insertError) {
          console.error('[Auth] Error creating profile:', insertError);
          return { id: authUser.id, email: authUser.email, role: 'customer' };
        }
        return newProfile;
      }
      
      return data || { id: authUser.id, email: authUser.email, role: 'customer' };
    } catch (e) {
      console.error('[Auth] loadProfile exception:', e);
      return { id: authUser.id, email: authUser.email, role: 'customer' };
    }
  }, []);

  // Initialisation au montage
  useEffect(() => {
    let mounted = true;
    
    const initAuth = async () => {
      try {
        // Récupérer la session existante
        const { data: { session } } = await supabase.auth.getSession();
        const currentUser = session?.user ?? null;
        
        if (mounted) {
          setUser(currentUser);
          
          if (currentUser) {
            const userProfile = await loadProfile(currentUser);
            if (mounted) setProfile(userProfile);
          }
          setLoading(false);
          initialLoadDone.current = true;
        }
      } catch (error) {
        console.error('[Auth] init error:', error);
        if (mounted) {
          setLoading(false);
          initialLoadDone.current = true;
        }
      }
    };
    
    initAuth();
    
    // Écouter les changements d'auth
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('[Auth] onAuthStateChange:', event, session?.user?.email);
      const newUser = session?.user ?? null;
      
      if (mounted) {
        setUser(newUser);
        
        if (newUser) {
          const userProfile = await loadProfile(newUser);
          if (mounted) setProfile(userProfile);
        } else {
          setProfile(null);
        }
        setLoading(false);
      }
    });
    
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = async (email, password) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error && data.user) {
        const userProfile = await loadProfile(data.user);
        setProfile(userProfile);
        setUser(data.user);
      }
      return { data, error };
    } finally {
      setLoading(false);
    }
  };

  // ✅ FONCTION SIGNUP CORRIGÉE avec emailRedirectTo
  const signUp = async (email, password, fullName) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: `${window.location.origin}/login`  // ← AJOUTÉ !
        }
      });
      
      if (!error && data.user) {
        // Ne PAS connecter automatiquement - l'utilisateur doit confirmer son email
        // On ne set pas user ici car email non confirmé
        // On attend juste la confirmation par email
        console.log('[Auth] Inscription réussie, email de confirmation envoyé');
      }
      return { data, error };
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    setLoading(true);
    try {
      await supabase.auth.signOut();
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const updateProfile = async (updates) => {
    if (!user) return { error: new Error('Non connecté') };
    
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({
          ...updates,
          updated_at: new Date().toISOString()
        })
        .eq('id', user.id)
        .select()
        .single();
      
      if (!error && data) {
        setProfile(data);
      }
      return { data, error };
    } catch (error) {
      return { error };
    }
  };

  const refreshProfile = useCallback(async () => {
    if (user) {
      const userProfile = await loadProfile(user);
      if (userProfile) setProfile(userProfile);
    }
  }, [user, loadProfile]);

  const role = profile?.role ?? 'guest';
  const isAdmin = role === 'admin';
  const isSeller = role === 'seller';
  const isMod = role === 'moderator';
  const hasRole = (...roles) => roles.includes(role);

  // Ne pas afficher l'enfant tant que le chargement initial n'est pas terminé
  if (loading && !initialLoadDone.current) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 36, height: 36, border: '1px solid #e0e0e0', borderTopColor: '#1a1a1a', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  const value = {
    user,
    profile,
    loading,
    role,
    isAdmin,
    isSeller,
    isMod,
    hasRole,
    signIn,
    signUp,
    signOut,
    updateProfile,
    refreshProfile,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};