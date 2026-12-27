import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { TarifCodeAcces } from '@/types/database.types';

export const DEFAULT_TARIFS: TarifCodeAcces[] = [
  {
    id: 'tarif-mensuel',
    type_forfait: 'mensuel',
    nom: 'Forfait Mensuel (30 jours)',
    montant: 5,
    devise: 'USD',
    duree_jours: 30,
    actif: true,
    description: 'Accès complet aux cours, leçons et quiz standardisés (10 Qs) pendant 1 mois.',
    updated_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  },
  {
    id: 'tarif-trimestriel',
    type_forfait: 'trimestriel',
    nom: 'Forfait Trimestriel (90 jours)',
    montant: 10,
    devise: 'USD',
    duree_jours: 90,
    actif: true,
    description: 'Accès illimité pour l ensemble d un trimestre scolaire avec suivi pédagogique.',
    updated_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  },
  {
    id: 'tarif-annuel',
    type_forfait: 'annuel',
    nom: 'Forfait Annuel (365 jours)',
    montant: 15,
    devise: 'USD',
    duree_jours: 365,
    actif: true,
    description: 'Accès complet garanti pour toute l année scolaire 2025-2026 et préparation EXETAT.',
    updated_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  },
];

export function useTarifs() {
  const supabase = createClient();

  return useQuery({
    queryKey: ['tarifs_codes_acces'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tarifs_codes_acces')
        .select('*')
        .order('montant', { ascending: true });

      if (!error && data && data.length > 0) {
        return data as TarifCodeAcces[];
      }

      if (error) {
        console.warn('Erreur lecture tarifs_codes_acces Supabase:', error.message);
      }

      return DEFAULT_TARIFS;
    },
    staleTime: 1000 * 60 * 5,
  });
}

export function useUpdateTarif() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async (updatedTarif: {
      type_forfait: 'mensuel' | 'trimestriel' | 'annuel';
      montant: number;
      devise?: 'USD' | 'CDF';
      nom?: string;
      duree_jours?: number;
      description?: string;
    }) => {
      const payload = {
        type_forfait: updatedTarif.type_forfait,
        montant: updatedTarif.montant,
        devise: updatedTarif.devise || 'USD',
        nom: updatedTarif.nom,
        duree_jours: updatedTarif.duree_jours,
        description: updatedTarif.description,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('tarifs_codes_acces')
        .upsert(payload, { onConflict: 'type_forfait' })
        .select()
        .single();

      if (error) {
        throw new Error(`Impossible de mettre à jour le tarif sur Supabase : ${error.message}`);
      }

      return data || updatedTarif;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tarifs_codes_acces'] });
    },
  });
}
