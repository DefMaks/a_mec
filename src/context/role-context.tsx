'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserRole } from '@/types/database.types';
import { createClient } from '@/lib/supabase/client';
import { IS_PROD } from '@/lib/config';

export interface RoleInfo {
  role: UserRole;
  label: string;
  description: string;
  icon: string;
  colorClass: string;
  userName: string;
  userEmail: string;
  authUserId?: string;
}

export const ROLE_DEFINITIONS: Record<string, RoleInfo> = {
  super_admin: {
    role: 'super_admin',
    label: 'Super Administrateur',
    description: 'Contrôle toute cette administration et gestion multi-écoles',
    icon: '👑',
    colorClass: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    userName: 'Super Administrateur',
    userEmail: 'admin@defmaks.com',
  },
  admin: {
    role: 'admin',
    label: "Admin d'École",
    description: 'Contrôle uniquement les écoles auxquelles il est affecté',
    icon: '🏫',
    colorClass: 'bg-teal-500/10 text-teal-400 border-teal-500/30',
    userName: 'Direction Établissement',
    userEmail: 'admin@defmaks.com',
  },
  teacher: {
    role: 'teacher',
    label: 'Professeur (Shasa)',
    description: 'Crée cours, chapitres/leçons, quiz (10 Qs) et chat avec les élèves',
    icon: '👨‍🏫',
    colorClass: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
    userName: 'Prof. Shasa Kanyinda',
    userEmail: 'mec@defmaks.com',
    authUserId: 'b6416211-0e05-4432-85e9-c5b3b243e543',
  },
  parent: {
    role: 'parent',
    label: 'Parent d’Élève',
    description: 'Gère son compte, crée des élèves et les affecte à l’école',
    icon: '👨‍👩‍👧',
    colorClass: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
    userName: 'Parent Référent',
    userEmail: 'parent@defmaks.com',
  },
};

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  super_admin: 1,
  admin: 2,
  teacher: 3,
  parent: 4,
  student: 5,
};

/**
 * Règle de gouvernance E-RDC:
 * super_admin > admin > professeur
 * - Super administrateur : CRU tout le monde (super_admin, admin, teacher, parent, student)
 * - Administrateur : CRU des Administrateurs et des Professeurs (ne peut pas créer ou modifier un super_admin)
 * - Parent : Crée et gère ses enfants (student)
 */
export function canUserManageRole(actorRole: UserRole, targetRole: UserRole): boolean {
  if (actorRole === 'super_admin') return true;
  if (actorRole === 'admin') {
    return targetRole === 'admin' || targetRole === 'teacher';
  }
  if (actorRole === 'parent') {
    return targetRole === 'student';
  }
  return false;
}

interface RoleContextType {
  role: UserRole;
  setRole: (role: UserRole) => void;
  roleInfo: RoleInfo;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  isTeacher: boolean;
  isParent: boolean;
  canManageRole: (targetRole: UserRole) => boolean;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<UserRole>('admin');
  const [authProfile, setAuthProfile] = useState<{ id?: string; email?: string; name?: string } | null>(null);

  useEffect(() => {
    const supabase = createClient();

    // 1. Détection prioritaire via la session active Supabase Auth
    const checkAuthSession = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const userMetaRole = user.user_metadata?.role as UserRole;
          let detectedRole: UserRole | null = null;

          if (userMetaRole && ROLE_DEFINITIONS[userMetaRole]) {
            detectedRole = userMetaRole;
          } else {
            // Interroger profiles si non renseigné dans metadata
            const { data: profile } = await supabase
              .from('profiles')
              .select('role, nom_complet')
              .or(`id.eq.${user.id},user_id.eq.${user.id}`)
              .maybeSingle();

            if (profile?.role && ROLE_DEFINITIONS[profile.role]) {
              detectedRole = profile.role as UserRole;
            }
          }

          // Déduire le rôle par email connu si non défini
          if (!detectedRole) {
            const email = (user.email || '').toLowerCase();
            if (email === 'admin@defmaks.com' || email.includes('superadmin')) {
              detectedRole = 'super_admin';
            } else if (email === 'mec@defmaks.com' || email.includes('teacher') || email.includes('prof')) {
              detectedRole = 'teacher';
            } else if (email.includes('parent')) {
              detectedRole = 'parent';
            }
          }

          if (detectedRole) {
            setRoleState(detectedRole);
            setAuthProfile({
              id: user.id,
              email: user.email || '',
              name: user.user_metadata?.nom_complet || user.email?.split('@')[0],
            });
            return;
          }
        }
      } catch (err) {
        console.warn('Session check warning:', err);
      }

      // 2. Fallback de développement si pas de session Supabase active
      const savedRole = localStorage.getItem('a_mec_active_role') as UserRole;
      if (savedRole && ROLE_DEFINITIONS[savedRole]) {
        setRoleState(savedRole);
      }
    };

    checkAuthSession();
  }, []);

  const setRole = (newRole: UserRole) => {
    // En production stricte, interdire le switch arbitraire sauf pour le super_admin
    if (IS_PROD && role !== 'super_admin') {
      console.warn('Le changement de rôle est verrouillé par la session Supabase en production.');
      return;
    }
    setRoleState(newRole);
    if (typeof window !== 'undefined') {
      localStorage.setItem('a_mec_active_role', newRole);
    }
  };

  const baseDef = ROLE_DEFINITIONS[role] || ROLE_DEFINITIONS.admin;
  const roleInfo: RoleInfo = {
    ...baseDef,
    userName: authProfile?.name || baseDef.userName,
    userEmail: authProfile?.email || baseDef.userEmail,
    authUserId: authProfile?.id || baseDef.authUserId,
  };

  return (
    <RoleContext.Provider
      value={{
        role,
        setRole,
        roleInfo,
        isSuperAdmin: role === 'super_admin',
        isAdmin: role === 'admin' || role === 'super_admin',
        isTeacher: role === 'teacher',
        isParent: role === 'parent',
        canManageRole: (targetRole: UserRole) => canUserManageRole(role, targetRole),
      }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error('useRole must be used within a RoleProvider');
  }
  return context;
}
