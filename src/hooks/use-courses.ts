import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { DEFAULT_SCHOOL_ID } from '@/lib/config';
import { getInitialAssignments } from './use-course-assignments';
import { STANDARD_PROMOTIONS, BASE_TEACHERS } from '@/lib/constants/school-structure';
import { MESURE_PRIMARY_COURSES } from '@/lib/simulation/mesure-courses-simulation';

export interface ChapterItem {
  id: string;
  cours_id?: string;
  titre: string;
  ordre?: number;
  position?: number;
  duree_minutes?: number | null;
  contenu?: string | null;
  audio_url?: string | null;
  video_url?: string | null;
  pdf_url?: string | null;
  created_at?: string;
}

export interface CourseItem {
  id: string;
  titre: string;
  description?: string;
  matiere_id?: string;
  matiere_nom?: string;
  matiere?: string;
  classe?: string;
  classe_id?: string;
  enseignant_id?: string;
  enseignant_nom?: string;
  ecole_id?: string;
  created_at?: string;
  chapitres_count?: number;
  chapitres?: ChapterItem[];
}

export type Course = CourseItem;

export const LOCAL_COURSES_KEY = 'e_rdc_custom_courses_v1';
export const LOCAL_CHAPTERS_KEY = 'e_rdc_custom_chapters_v1';

export function getStoredCourses(): CourseItem[] {
  return [];
}

export function saveStoredCourses(_courses: CourseItem[]) {
  // Persistance 100% live sur Supabase
}

export function resetAllCoursesAndContent() {
  // Persistance 100% live sur Supabase
}

const isUUID = (val?: string | null) =>
  Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));

export function useCourses(classeId?: string, isSuperAdmin: boolean = false) {
  const supabase = getSupabaseBrowserClient();

  return useQuery({
    queryKey: ['courses', classeId, isSuperAdmin],
    queryFn: async (): Promise<CourseItem[]> => {
      try {
        // 1. Récupérer les cours depuis Supabase (source de vérité)
        let coursData: any[] = [];
        const { data, error } = await supabase
          .from('cours')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Erreur chargement cours Supabase:', error.message);
        } else if (data) {
          coursData = data;
        }

        // 2. Complément serveur (/api/sync) si présent
        let syncCourses: any[] = [];
        try {
          const resSync = await fetch('/api/sync?type=courses', { cache: 'no-store' });
          const jsonSync = await resSync.json();
          if (jsonSync.success && Array.isArray(jsonSync.data)) {
            syncCourses = jsonSync.data;
          }
        } catch {}

        // 3. Fusionner (Supabase prioritaire)
        const coursesMap = new Map<string, any>();
        syncCourses.forEach((c) => coursesMap.set(c.id, c));
        coursData.forEach((c) => {
          const prev = coursesMap.get(c.id) || {};
          coursesMap.set(c.id, { ...prev, ...c });
        });

        const mergedCourses = Array.from(coursesMap.values());

        let matieresList: any[] = [];
        let chapitresList: any[] = [];
        let assignments: any[] = [];

        const [{ data: mData }, { data: chData }, { data: ccData }] = await Promise.all([
          supabase.from('matiere').select('*'),
          supabase.from('chapitres').select('*'),
          supabase.from('cours_classes').select('*'),
        ]);

        if (mData) matieresList = mData;
        if (chData) chapitresList = chData;
        if (ccData) assignments = ccData;

        // Complément chapitres serveur (/api/sync)
        try {
          const resCh = await fetch('/api/sync?type=chapitres', { cache: 'no-store' });
          const jsonCh = await resCh.json();
          if (jsonCh.success && Array.isArray(jsonCh.data)) {
            jsonCh.data.forEach((sch: any) => {
              if (!chapitresList.some((c) => c.id === sch.id)) {
                chapitresList.push(sch);
              }
            });
          }
        } catch {}

        const allMapped = mergedCourses.map((item: any) => {
          const matchedMatiere = matieresList.find((m) => m.id === item.matiere_id);

          // Chapitres associés
          let matchedChapitres = chapitresList.filter((ch) => ch.cours_id === item.id);
          if (matchedChapitres.length === 0 && Array.isArray(item.chapitres)) {
            matchedChapitres = item.chapitres;
          }

          const chapitres = matchedChapitres.map((ch: any, idx: number) => ({
            id: ch.id || `ch-${idx + 1}`,
            cours_id: item.id,
            titre: ch.titre || `Chapitre ${idx + 1}`,
            position: ch.position || ch.ordre || idx + 1,
            duree_minutes: ch.duree_minutes || 25,
            contenu: ch.contenu || ch.contenu_html || '',
            audio_url: ch.audio_url || null,
            pdf_url: ch.pdf_url || null,
          }));

          const matiereNom =
            matchedMatiere?.nom || item.matiere_nom || item.matiere || 'Mathématiques';

          // Résolution dynamique de la classe et de l'enseignant
          const assignedClasse = assignments.find((a) => a.cours_id === item.id);
          const targetClassId = assignedClasse?.classe_id || item.classe_id;
          const promo = STANDARD_PROMOTIONS.find((p) => p.id === targetClassId);
          const targetClassName = promo?.nom || item.classe || (assignedClasse ? 'Classe Assignée' : 'Toutes les Classes');

          const targetTeacherId = assignedClasse?.enseignant_id || item.enseignant_id || promo?.titulaire_id;
          const matchedTeacher = BASE_TEACHERS.find((t) => t.id === targetTeacherId);
          const targetTeacherName = matchedTeacher?.nom_complet || item.enseignant_nom || 'Professeur Titulaire';

          return {
            id: item.id,
            titre: item.titre || 'Cours Pédagogique',
            description: item.description || '',
            matiere_id: item.matiere_id,
            matiere_nom: matiereNom,
            matiere: matiereNom,
            classe: targetClassName,
            classe_id: targetClassId,
            enseignant_id: targetTeacherId,
            enseignant_nom: targetTeacherName,
            chapitres_count: chapitres.length,
            chapitres: chapitres,
            created_at: item.created_at || new Date().toISOString(),
          };
        });

        if (classeId) {
          // Filtrer selon la classe
          const assignedCourseIds = assignments
            .filter((a) => a.classe_id === classeId && a.est_actif !== false)
            .map((a) => a.cours_id);

          return allMapped.filter(
            (c) => assignedCourseIds.includes(c.id) || c.classe_id === classeId
          );
        }

        return allMapped;
      } catch (err: any) {
        console.error('Erreur chargement cours:', err?.message);
        return [];
      }
    },
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();

  return useMutation({
    mutationFn: async (courseData: {
      titre: string;
      description?: string;
      classe?: string;
      classe_id?: string;
      target_classe_ids?: string[];
      matiere_id?: string;
      matiere_nom?: string;
      matiere?: string;
      enseignant_id?: string;
      ecole_id?: string;
    }) => {
      const insertPayload: any = {
        titre: courseData.titre,
        description: courseData.description || '',
        is_published: true,
      };

      if (isUUID(courseData.matiere_id)) insertPayload.matiere_id = courseData.matiere_id;
      if (isUUID(courseData.classe_id)) insertPayload.classe_id = courseData.classe_id;
      if (isUUID(courseData.enseignant_id)) insertPayload.enseignant_id = courseData.enseignant_id;

      const { data: insertedCourse, error } = await supabase
        .from('cours')
        .insert([insertPayload])
        .select()
        .single();

      if (error || !insertedCourse) {
        throw new Error(`Impossible de créer le cours sur Supabase : ${error?.message || 'Erreur inconnue'}`);
      }

      // Complément serveur /api/sync
      try {
        await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'save_course',
            payload: insertedCourse,
          }),
        });
      } catch {}

      // Assigner à la table cours_classes sur Supabase
      const targetClasses = (
        courseData.target_classe_ids && courseData.target_classe_ids.length > 0
          ? courseData.target_classe_ids
          : courseData.classe_id
          ? [courseData.classe_id]
          : []
      ).filter((clId) => isUUID(clId));

      if (targetClasses.length > 0) {
        const rows = targetClasses.map((clId) => ({
          cours_id: insertedCourse.id,
          classe_id: clId,
          enseignant_id: isUUID(courseData.enseignant_id) ? courseData.enseignant_id : null,
          est_actif: true,
        }));

        const { error: ccError } = await supabase.from('cours_classes').insert(rows);
        if (ccError) {
          console.warn('Avertissement assignation cours_classes Supabase:', ccError.message);
        }
      }

      return insertedCourse;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['cours_classes'] });
      queryClient.invalidateQueries({ queryKey: ['teacher_chapters'] });
    },
  });
}
