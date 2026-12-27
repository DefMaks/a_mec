import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { Eleve } from '@/types/database.types';
import { DEFAULT_SCHOOL_ID } from '@/lib/config';
import { calculateAccessCountdown, renewAccessCode } from '@/lib/access-code-utils';

const LOCAL_STUDENTS_KEY = 'e_rdc_custom_students';

export function getStoredStudents(): any[] {
  return [];
}

export function saveStoredStudents(_list: any[]) {
  // Persistance 100% live sur Supabase
}

export function useStudents(classId?: string, isSuperAdmin: boolean = false, parentId?: string) {
  const supabase = createClient();

  return useQuery({
    queryKey: ['students', classId, isSuperAdmin, parentId, DEFAULT_SCHOOL_ID],
    queryFn: async () => {
      let rawData: any[] = [];
      let query = supabase
        .from('eleves')
        .select('*')
        .order('created_at', { ascending: false });

      if (classId) {
        query = query.eq('classe_id', classId);
      }

      if (parentId) {
        query = query.eq('parent_id', parentId);
      }

      const { data, error } = await query;
      if (error) {
        console.error('Erreur chargement students Supabase:', error.message);
      } else if (data) {
        rawData = data;
      }

      // Complément serveur partagé multi-appareils (/api/sync) si présent
      let serverSyncStudents: any[] = [];
      try {
        const syncRes = await fetch('/api/sync?type=students', { cache: 'no-store' });
        if (syncRes.ok) {
          const syncJson = await syncRes.json();
          if (syncJson.success && Array.isArray(syncJson.data)) {
            serverSyncStudents = syncJson.data;
          }
        }
      } catch (syncErr: any) {
        console.warn('Erreur lecture /api/sync students:', syncErr?.message);
      }

      // Fusionner : Supabase (prioritaire) + Sync Serveur
      const mergedList: any[] = [...rawData];

      serverSyncStudents.forEach((ss) => {
        const existingIdx = mergedList.findIndex((m) => m.id === ss.id || (ss.code_acces && m.code_acces === ss.code_acces));
        if (existingIdx >= 0) {
          mergedList[existingIdx] = { ...ss, ...mergedList[existingIdx] };
        } else {
          mergedList.push(ss);
        }
      });

      // Récupérer les classes depuis Supabase pour afficher le libellé de classe
      const classesMap: Record<string, string> = {
        '730145b3-b30f-4aff-b0ab-c7550849d5fe': '1ère Primaire',
        'classe-4eme-math': '4ème Humanités Math-Physique',
        'classe-6eme-prim': '6ème Primaire (TENAFEP)',
      };

      const { data: clsData } = await supabase.from('classes').select('id, name, nom, vacation');
      if (clsData) {
        clsData.forEach((c: any) => {
          classesMap[c.id] = c.name || c.nom || `Classe #${c.id.slice(0, 5)}`;
        });
      }

      let finalResults = mergedList.map((s: any) => {
        const codeAcces = s.code_acces || `ADS-${s.id?.slice(0, 4)?.toUpperCase() || '7842'}`;
        const lastUpdated = s.derniere_mise_a_jour_code || s.created_at || new Date().toISOString();
        const expiresAt = s.date_expiration_code || new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
        const forfaitActif = s.forfait_actif || 'mensuel';

        return {
          ...s,
          nom_complet: s.nom_complet || s.pseudonyme || 'Élève',
          pseudonyme: s.pseudonyme || s.nom_complet || 'Élève',
          code_acces: codeAcces,
          code_acces_actif: s.code_acces_actif !== false,
          derniere_mise_a_jour_code: lastUpdated,
          date_expiration_code: expiresAt,
          forfait_actif: forfaitActif,
          parent: s.parent || {
            id: s.parent_id || null,
            nom_complet: s.parent_nom || 'Parent / Tuteur',
          },
          classes: s.classes || {
            id: s.classe_id,
            nom: classesMap[s.classe_id] || s.classe || 'Classe Assignée',
          },
        } as Eleve;
      });

      if (parentId) {
        finalResults = finalResults.filter((s) => s.parent_id === parentId || s.parent?.id === parentId);
      }

      if (classId) {
        finalResults = finalResults.filter((s) => s.classe_id === classId);
      }

      return finalResults;
    },
  });
}

export function useUpdateStudentAccessCode() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async ({
      studentId,
      durationDays = 30,
      typeForfait = 'mensuel',
    }: {
      studentId: string;
      durationDays?: number;
      typeForfait?: 'mensuel' | 'trimestriel' | 'annuel';
    }) => {
      const renewal = renewAccessCode(durationDays);

      const { error } = await supabase
        .from('eleves')
        .update({
          code_acces: renewal.code_acces,
          code_acces_actif: true,
          derniere_mise_a_jour_code: renewal.derniere_mise_a_jour_code,
          date_expiration_code: renewal.date_expiration_code,
          forfait_actif: typeForfait,
        })
        .eq('id', studentId);

      if (error) {
        throw new Error(`Impossible de mettre à jour le code d'accès sur Supabase : ${error.message}`);
      }

      return renewal;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
    },
  });
}

export interface CreateStudentPayload {
  nom_complet?: string;
  pseudonyme?: string;
  matricule?: string;
  classe_id?: string;
  ecole_id?: string;
  parent_id?: string;
  parent_nom?: string;
  parent_telephone?: string;
  sexe?: 'M' | 'F' | string;
}

export function useCreateStudent() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async (studentData: CreateStudentPayload) => {
      const name = studentData.nom_complet || studentData.pseudonyme || 'Élève';
      const pseudo = studentData.pseudonyme || name.split(' ')[0] + ' ' + (name.split(' ')[1] ? name.split(' ')[1][0] + '.' : '');
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 30 * 24 * 3600 * 1000);
      const code = `ADS-${Math.floor(1000 + Math.random() * 9000)}`;
      const isUUID = (val?: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val || '');

      const supabaseRow: any = {
        pseudonyme: pseudo,
        code_acces: code,
      };

      if (isUUID(studentData.classe_id)) {
        supabaseRow.classe_id = studentData.classe_id;
      }
      if (isUUID(studentData.parent_id)) {
        supabaseRow.parent_id = studentData.parent_id;
      }

      // 1. Insertion primaire live sur Supabase
      const { data, error } = await supabase
        .from('eleves')
        .insert([supabaseRow])
        .select()
        .single();

      if (error) {
        throw new Error(`Impossible de créer l'élève sur Supabase : ${error.message}`);
      }

      const savedStudent: any = {
        ...data,
        nom_complet: name,
        pseudonyme: data.pseudonyme || pseudo,
        code_acces: data.code_acces || code,
        code_acces_actif: true,
        derniere_mise_a_jour_code: now.toISOString(),
        date_expiration_code: expiresAt.toISOString(),
        forfait_actif: 'mensuel',
        matricule: studentData.matricule || `ADS-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        parent_nom: studentData.parent_nom || 'Parent Référent',
      };

      // 2. Complément serveur /api/sync pour métadonnées enrichies
      try {
        await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'save_student',
            payload: savedStudent,
          }),
        });
      } catch (syncErr: any) {
        console.warn('Complément /api/sync student non bloquant:', syncErr?.message);
      }

      return savedStudent;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['parents'] });
    },
  });
}
