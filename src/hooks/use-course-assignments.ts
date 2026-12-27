import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { CoursClasse, Cours, Classe, Profile } from '@/types/database.types';
import { DEFAULT_SCHOOL_ID } from '@/lib/config';
import {
  STANDARD_PROMOTIONS,
  getStoredClassTitulaireMap,
  saveStoredClassTitulaireMap,
  getStoredTeacherClassesMap,
  saveStoredTeacherClassesMap,
  getTeacherName,
  LOCAL_COURS_CLASSES_KEY,
  LOCAL_CLASSES_KEY,
} from '@/lib/constants/school-structure';

export interface LearningDomain {
  id: string;
  nom: string;
  description: string;
  color: string;
  badgeBg: string;
  badgeText: string;
  courseIds: string[];
}

export const LEARNING_DOMAINS: LearningDomain[] = [
  {
    id: 'langues',
    nom: 'Langues & Communication',
    description: 'Langues nationales (Lingala/Swahili/Kikongo/Tshiluba) et Français fondamental',
    color: '#0F2C59',
    badgeBg: '#EFF6FF',
    badgeText: '#1E40AF',
    courseIds: [
      '98656796-d9d1-4de6-83d7-7302f4ad8d21',
      'ce832303-22f4-4bfe-93d3-d8b27becc142',
      'cfc2ee53-321e-4855-b528-53c460dfe25a',
      '2d121977-a258-4fe9-97f5-34ab0bbd2a07',
      '8e1257b9-174f-418e-990a-609dadbefcd2',
    ],
  },
  {
    id: 'maths',
    nom: 'Mathématiques & Sciences',
    description: 'Calcul mental, arithmétique, géométrie et initiation à la mesure',
    color: '#008080',
    badgeBg: '#F0FDFA',
    badgeText: '#0F766E',
    courseIds: [
      'd795462b-18ed-4ac4-b1d5-126796273389',
      '5681f0fa-bc21-495c-a219-b09162372829',
      '0430841f-f4cc-4e3d-977f-91b6adf37139',
      'sim-cours-mesure-1p',
      'sim-cours-mesure-2p',
      'sim-cours-mesure-3p',
      'sim-cours-mesure-4p',
      'sim-cours-mesure-5p',
      'sim-cours-mesure-6p',
    ],
  },
  {
    id: 'eveil',
    nom: 'Éveil Scientifique & Environnement',
    description: 'Observation du monde vivant, écosystèmes et hygiène corporelle & sanitaire',
    color: '#15803D',
    badgeBg: '#F0FDF4',
    badgeText: '#15803D',
    courseIds: [
      '181e884f-b0af-4861-a8df-eb793e2435cb',
      '163fa90d-d812-4760-a268-64eeaf80e5be',
    ],
  },
  {
    id: 'social',
    nom: 'Sciences Sociales & Civisme',
    description: 'Citoyenneté congolaise, valeurs morales, repères temporels et vie en communauté',
    color: '#C86B43',
    badgeBg: '#FFF7ED',
    badgeText: '#C2410C',
    courseIds: [
      '28ff3596-4a96-4b8c-8aae-4b01008e3a8f',
      'fa0eedb7-9f9e-43a4-901a-771c0c7fea54',
      '65bad74c-0c39-4a8e-9df1-1aa121da5849',
      '45ec3ccc-dca8-4a41-9536-8dc31dd80d26',
    ],
  },
  {
    id: 'arts_sports',
    nom: 'Arts & Activités Pratiques',
    description: 'Développement psychomoteur, motricité fine, chant, rythmes et travaux manuels',
    color: '#7C3AED',
    badgeBg: '#FAF5FF',
    badgeText: '#6D28D9',
    courseIds: [
      '9741388b-1d36-4232-b87b-e38c3eae88db',
      'a2b8c267-4467-4bb8-8637-7bdfbbae68b7',
      '9190d42b-33c7-44d5-b989-f856504536ad',
      'e58247ed-6ff8-403e-8bbc-f3f168003219',
    ],
  },
];

const LOCAL_STORAGE_KEY = LOCAL_COURS_CLASSES_KEY;

export function getInitialAssignments(): CoursClasse[] {
  return [];
}

export function saveAssignmentsLocally(_assignments: CoursClasse[]) {
  // Persistance 100% live sur Supabase
}

/**
 * Hook pour récupérer et synchroniser les assignations Cours <-> Classes depuis Supabase
 */
export function useCourseAssignments(classeId?: string) {
  const supabase = createClient();

  return useQuery({
    queryKey: ['cours_classes', classeId],
    queryFn: async (): Promise<CoursClasse[]> => {
      let query = supabase.from('cours_classes').select('*');
      if (classeId) {
        query = query.eq('classe_id', classeId);
      }

      const { data, error } = await query;
      if (error) {
        console.error('Erreur chargement cours_classes Supabase:', error.message);
        return [];
      }

      return (data || []) as CoursClasse[];
    },
    staleTime: 1000 * 30,
  });
}

/**
 * Hook pour assigner un cours unique à une classe avec option enseignant (Supabase live)
 */
export function useAssignCourseToClass() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async ({
      cours_id,
      classe_id,
      enseignant_id,
      annee_scolaire = '2025-2026',
    }: {
      cours_id: string;
      classe_id: string;
      enseignant_id?: string | null;
      annee_scolaire?: string;
    }) => {
      const { error } = await supabase.from('cours_classes').upsert(
        {
          cours_id,
          classe_id,
          enseignant_id: enseignant_id || null,
          est_actif: true,
          annee_scolaire,
        },
        { onConflict: 'cours_id,classe_id' }
      );

      if (error) {
        throw new Error(`Impossible d'assigner le cours à la classe sur Supabase : ${error.message}`);
      }

      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cours_classes'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['teachers'] });
      queryClient.invalidateQueries({ queryKey: ['classes_list'] });
      queryClient.invalidateQueries({ queryKey: ['teacher_chapters'] });
      queryClient.invalidateQueries({ queryKey: ['student-courses'] });
    },
  });
}

/**
 * Hook pour dissocier un cours d'une classe (Supabase live)
 */
export function useUnassignCourseFromClass() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async ({ cours_id, classe_id }: { cours_id: string; classe_id: string }) => {
      const { error } = await supabase
        .from('cours_classes')
        .delete()
        .match({ cours_id, classe_id });

      if (error) {
        throw new Error(`Impossible de dissocier le cours sur Supabase : ${error.message}`);
      }

      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cours_classes'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['student-courses'] });
    },
  });
}

/**
 * Hook pour assigner en lot une liste de cours à une classe (Supabase live)
 */
export function useBulkAssignCourses() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async ({
      cours_ids,
      classe_id,
      enseignant_id,
      annee_scolaire = '2025-2026',
    }: {
      cours_ids: string[];
      classe_id: string;
      enseignant_id?: string | null;
      annee_scolaire?: string;
    }) => {
      const newRows = cours_ids.map((cId) => ({
        cours_id: cId,
        classe_id,
        enseignant_id: enseignant_id || null,
        est_actif: true,
        annee_scolaire,
      }));

      if (newRows.length > 0) {
        const { error } = await supabase
          .from('cours_classes')
          .upsert(newRows, { onConflict: 'cours_id,classe_id' });

        if (error) {
          throw new Error(`Impossible d'assigner les cours en lot sur Supabase : ${error.message}`);
        }
      }

      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cours_classes'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['teachers'] });
      queryClient.invalidateQueries({ queryKey: ['classes_list'] });
      queryClient.invalidateQueries({ queryKey: ['teacher_chapters'] });
      queryClient.invalidateQueries({ queryKey: ['student-courses'] });
    },
  });
}

/**
 * Hook pour désassigner un lot de cours d'une classe (Supabase live)
 */
export function useBulkUnassignCourses() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async ({
      cours_ids,
      classe_id,
    }: {
      cours_ids: string[];
      classe_id: string;
    }) => {
      if (cours_ids.length > 0) {
        const { error } = await supabase
          .from('cours_classes')
          .delete()
          .eq('classe_id', classe_id)
          .in('cours_id', cours_ids);

        if (error) {
          throw new Error(`Impossible de désassigner les cours sur Supabase : ${error.message}`);
        }
      }

      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cours_classes'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['student-courses'] });
    },
  });
}

/**
 * Hook pour assigner un professeur spécifiquement à des cours dans une promotion (Supabase live)
 */
export function useAssignTeacherToPromotionCourses() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async ({
      teacherId,
      classId,
      assignedCourseIds,
      unassignedCourseIds = [],
    }: {
      teacherId: string;
      classId: string;
      assignedCourseIds: string[];
      unassignedCourseIds?: string[];
    }) => {
      if (assignedCourseIds.length > 0) {
        const upsertRows = assignedCourseIds.map((cId) => ({
          cours_id: cId,
          classe_id: classId,
          enseignant_id: teacherId,
          est_actif: true,
          annee_scolaire: '2025-2026',
        }));

        const { error } = await supabase
          .from('cours_classes')
          .upsert(upsertRows, { onConflict: 'cours_id,classe_id' });

        if (error) {
          throw new Error(`Impossible d'assigner le professeur aux cours sur Supabase : ${error.message}`);
        }
      }

      if (unassignedCourseIds.length > 0) {
        const { error } = await supabase
          .from('cours_classes')
          .update({ enseignant_id: null })
          .eq('classe_id', classId)
          .eq('enseignant_id', teacherId)
          .in('cours_id', unassignedCourseIds);

        if (error) {
          throw new Error(`Impossible de retirer le professeur des cours sur Supabase : ${error.message}`);
        }
      }

      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cours_classes'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['teachers'] });
      queryClient.invalidateQueries({ queryKey: ['classes_list'] });
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      queryClient.invalidateQueries({ queryKey: ['all_classes'] });
      queryClient.invalidateQueries({ queryKey: ['teacher_chapters'] });
    },
  });
}

/**
 * Hook pour changer ou définir le titulaire d'une promotion (Supabase live)
 */
export function useUpdateClassTitulaire() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async ({ classId, titulaireId }: { classId: string; titulaireId?: string | null }) => {
      const { error } = await supabase
        .from('classes')
        .update({ titulaire_id: titulaireId || null })
        .eq('id', classId);

      if (error) {
        throw new Error(`Impossible de mettre à jour le titulaire sur Supabase : ${error.message}`);
      }

      return { classId, titulaireId };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classes_list'] });
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      queryClient.invalidateQueries({ queryKey: ['all_classes'] });
      queryClient.invalidateQueries({ queryKey: ['teachers'] });
      queryClient.invalidateQueries({ queryKey: ['cours_classes'] });
    },
  });
}

/**
 * Hook pour gérer les classes (lecture depuis Supabase)
 */
export function useAllClasses() {
  const supabase = createClient();

  return useQuery({
    queryKey: ['classes_list'],
    queryFn: async (): Promise<Classe[]> => {
      let remoteClasses: Classe[] = [];
      const { data, error } = await supabase
        .from('classes')
        .select('*, niveaux(*), profiles(*)');

      if (error) {
        console.error('Erreur chargement classes Supabase:', error.message);
      } else if (data && data.length > 0) {
        remoteClasses = data.map((c: any) => ({
          ...c,
          nom: c.name || c.nom || 'Classe',
          titulaire_id: c.titulaire_id || null,
        })) as Classe[];
      }

      const mergedMap = new Map<string, Classe>();

      STANDARD_PROMOTIONS.forEach((sc) => {
        mergedMap.set(sc.id, { ...sc });
      });

      remoteClasses.forEach((rc) => {
        const existing = mergedMap.get(rc.id);
        mergedMap.set(rc.id, {
          ...(existing || {}),
          ...rc,
          nom: rc.nom || existing?.nom || 'Classe',
        } as Classe);
      });

      return Array.from(mergedMap.values()).map((c) => {
        const titulaireId = c.titulaire_id;
        const teacherName = c.profiles?.nom_complet || getTeacherName(titulaireId);
        return {
          ...c,
          titulaire_id: titulaireId,
          profiles: titulaireId
            ? {
                id: titulaireId,
                nom_complet: teacherName,
                role: 'teacher',
                ecole_id: DEFAULT_SCHOOL_ID,
                created_at: '',
              }
            : undefined,
        } as Classe;
      });
    },
    staleTime: 1000 * 30,
  });
}

/**
 * Hook pour créer une nouvelle classe par l'Admin (Supabase live)
 */
export function useCreateAdminClass() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async ({
      nom,
      niveau_id = '53b37e2f-110b-4551-ac31-e018305f74d5',
      titulaire_id,
      ecole_id = DEFAULT_SCHOOL_ID,
    }: {
      nom: string;
      niveau_id?: string;
      titulaire_id?: string;
      ecole_id?: string;
    }) => {
      const insertRow: any = {
        name: nom,
        niveau_id,
        ecole_id,
      };
      if (titulaire_id) {
        insertRow.titulaire_id = titulaire_id;
      }

      const { data, error } = await supabase
        .from('classes')
        .insert([insertRow])
        .select()
        .single();

      if (error || !data) {
        throw new Error(`Impossible de créer la classe sur Supabase : ${error?.message || 'Erreur inconnue'}`);
      }

      return {
        ...data,
        nom: data.name || data.nom || nom,
      } as Classe;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classes_list'] });
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      queryClient.invalidateQueries({ queryKey: ['teachers'] });
    },
  });
}
