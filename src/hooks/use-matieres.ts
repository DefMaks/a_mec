import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export interface MatiereItem {
  id: string;
  nom: string;
  code: string;
  description?: string | null;
  created_at?: string;
  cours_count?: number;
}

const LOCAL_MATIERES_KEY = 'e_rdc_custom_matieres';

const BASE_MATIERES: MatiereItem[] = [
  { id: 'mat-math', nom: 'Mathématiques', code: 'MATH', description: 'Algèbre, Géométrie, Calcul & Mesures' },
  { id: 'mat-lnat', nom: 'Langues Nationales', code: 'LNAT', description: 'Lingala, Swahili, Kikongo, Tshiluba (Lecture & Écriture)' },
  { id: 'mat-fr', nom: 'Français & Communication', code: 'FRAN', description: 'Vocabulaire, Expression Orale & Grammaire' },
  { id: 'mat-env', nom: 'Étude du Milieu & Éveil', code: 'EVEI', description: 'Sciences d\'Observation, Hygiène & Écosystèmes' },
  { id: 'mat-soc', nom: 'Sciences Sociales & Civisme', code: 'SOCI', description: 'Éducation Civique, Morale, Famille & Histoire' },
  { id: 'mat-arts', nom: 'Arts & Activités Pratiques', code: 'ARTS', description: 'Dessin, Chant, Musique & Travaux Manuels' },
  { id: 'mat-phys', nom: 'Physique & Technologie', code: 'PHYS', description: 'Mécanique, Énergie & Ondes' },
  { id: 'mat-chim', nom: 'Chimie', code: 'CHIM', description: 'Chimie Générale & Expérimentale' },
  { id: 'mat-svt', nom: 'Biologie / SVT', code: 'SVT', description: 'Sciences de la Vie et de la Terre' },
  { id: 'mat-info', nom: 'Informatique & Numérique', code: 'INFO', description: 'Initiation au Numérique & Algorithmique' },
  { id: 'mat-ang', nom: 'Anglais', code: 'ANGL', description: 'English Grammar, Reading & Vocabulary' },
];

export function getStoredMatieres(): MatiereItem[] {
  return [];
}

export function saveStoredMatieres(_list: MatiereItem[]) {
  // Persistance 100% live sur Supabase (plus de localStorage)
}

export function useMatieres() {
  const supabase = getSupabaseBrowserClient();

  return useQuery({
    queryKey: ['matieres'],
    queryFn: async (): Promise<MatiereItem[]> => {
      let remoteData: any[] = [];

      const { data: mData, error: mError } = await supabase
        .from('matiere')
        .select('*')
        .order('nom', { ascending: true });

      if (mError) {
        console.error('Erreur chargement matieres Supabase:', mError.message);
      } else if (mData) {
        remoteData = mData;
      }

      // Nombre de cours liés
      let coursList: any[] = [];
      const { data: cData } = await supabase.from('cours').select('id, matiere_id');
      if (cData) coursList = cData;

      // Fusionner Supabase (source de vérité) + base par défaut si table vide
      const mergedList: MatiereItem[] = [];

      remoteData.forEach((m: any) => {
        mergedList.push({
          id: m.id,
          nom: m.nom,
          code: m.code || m.nom.slice(0, 4).toUpperCase(),
          description: m.description || '',
          created_at: m.created_at || new Date().toISOString(),
          cours_count: coursList.filter(
            (c) => c.matiere_id === m.id
          ).length,
        });
      });

      if (mergedList.length === 0) {
        BASE_MATIERES.forEach((bm) => {
          mergedList.push({
            ...bm,
            created_at: new Date().toISOString(),
            cours_count: coursList.filter((c) => c.matiere_id === bm.id).length,
          });
        });
      }

      return mergedList;
    },
    staleTime: 1000 * 30,
  });
}

export function useCreateMatiere() {
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();

  return useMutation({
    mutationFn: async (payload: { nom: string; code?: string; description?: string }) => {
      const codeGen = payload.code?.trim() || payload.nom.slice(0, 4).toUpperCase();

      // Insertion directe dans la table Supabase 'matiere' (UUID généré par Postgres)
      const insertData = {
        nom: payload.nom.trim(),
        code: codeGen,
        description: payload.description || '',
      };

      const { data, error } = await supabase
        .from('matiere')
        .insert([insertData])
        .select()
        .single();

      if (error) {
        throw new Error(`Impossible de créer la matière sur Supabase : ${error.message}`);
      }

      return {
        id: data.id,
        nom: data.nom,
        code: data.code,
        description: data.description || '',
        created_at: data.created_at || new Date().toISOString(),
        cours_count: 0,
      } as MatiereItem;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['matieres'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

export function useDeleteMatiere() {
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('matiere').delete().eq('id', id);
      if (error) {
        throw new Error(`Impossible de supprimer la matière sur Supabase : ${error.message}`);
      }
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['matieres'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}
