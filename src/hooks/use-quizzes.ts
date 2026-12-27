import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export interface QuizQuestion {
  id?: string;
  numOrder: number;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  explication?: string;
  points?: number;
}

export interface QuizItem {
  id: string;
  titre: string;
  matiere_nom?: string;
  niveau?: string;
  classe?: string;
  total_questions: number;
  duree_minutes: number;
  created_at: string;
  questions?: QuizQuestion[];
  chapitre_id?: string | null;
  chapitre_titre?: string | null;
  cours_id?: string | null;
  cours_titre?: string | null;
}

export const LOCAL_QUIZZES_KEY = 'ads_custom_quizzes_v1';
export const LOCAL_QUIZ_ATTACHMENTS_KEY = 'ads_quiz_attachments_v1';

export function getStoredQuizzes(): QuizItem[] {
  return [];
}

export function saveStoredQuizzes(_quizzes: QuizItem[]) {
  // Persistance 100% live sur Supabase
}

export function getStoredAttachments(): Record<string, { quiz_id: string; quiz_titre?: string; chapitre_id: string; cours_id?: string }> {
  return {};
}

export function saveStoredAttachments(_map: Record<string, any>) {
  // Persistance 100% live sur Supabase
}

export function resetQuizzes() {
  // Persistance 100% live sur Supabase
}

const isUUID = (val?: string | null) =>
  Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));

/**
 * Hook pour récupérer la cartographie chapitre -> quiz depuis Supabase
 */
export function useQuizAttachments() {
  const supabase = getSupabaseBrowserClient();

  return useQuery({
    queryKey: ['quiz_attachments'],
    queryFn: async (): Promise<Record<string, { quiz_id: string; quiz_titre?: string; chapitre_id: string; cours_id?: string }>> => {
      const map: Record<string, { quiz_id: string; quiz_titre?: string; chapitre_id: string; cours_id?: string }> = {};

      // 1. Source primaire : Supabase quiz.chapitre_id
      const { data: quizRows } = await supabase
        .from('quiz')
        .select('id, titre, chapitre_id, cours_id')
        .not('chapitre_id', 'is', null);

      if (quizRows) {
        quizRows.forEach((q: any) => {
          if (q.chapitre_id) {
            map[q.chapitre_id] = {
              quiz_id: q.id,
              quiz_titre: q.titre || 'Évaluation',
              chapitre_id: q.chapitre_id,
              cours_id: q.cours_id || undefined,
            };
          }
        });
      }

      // 2. Complément serveur /api/sync
      try {
        const res = await fetch('/api/sync?type=attachments', { cache: 'no-store' });
        const json = await res.json();
        if (json.success && json.data) {
          Object.entries(json.data).forEach(([chId, info]: [string, any]) => {
            if (!map[chId]) {
              map[chId] = info;
            }
          });
        }
      } catch {}

      return map;
    },
    staleTime: 1000 * 5,
    refetchOnWindowFocus: true,
  });
}

export function useQuizzes() {
  const supabase = getSupabaseBrowserClient();

  return useQuery({
    queryKey: ['quizzes'],
    queryFn: async (): Promise<QuizItem[]> => {
      // 1. Complément liaisons serveur /api/sync
      let attachmentsMap: Record<string, any> = {};
      try {
        const resAtt = await fetch('/api/sync?type=attachments', { cache: 'no-store' });
        const jsonAtt = await resAtt.json();
        if (jsonAtt.success && jsonAtt.data) {
          attachmentsMap = jsonAtt.data;
        }
      } catch {}

      const quizToChapitreMap: Record<string, { chapitre_id: string; quiz_titre?: string; cours_id?: string }> = {};
      Object.entries(attachmentsMap).forEach(([chapitreId, info]) => {
        if (info.quiz_id) {
          quizToChapitreMap[info.quiz_id] = {
            chapitre_id: chapitreId,
            quiz_titre: info.quiz_titre,
            cours_id: info.cours_id,
          };
        }
      });

      // 2. Complément quiz serveur /api/sync
      let syncQuizzes: QuizItem[] = [];
      try {
        const resSync = await fetch('/api/sync?type=quizzes', { cache: 'no-store' });
        const jsonSync = await resSync.json();
        if (jsonSync.success && Array.isArray(jsonSync.data)) {
          syncQuizzes = jsonSync.data;
        }
      } catch {}

      // 3. Source primaire : Supabase
      const { data: quizData, error: quizError } = await supabase
        .from('quiz')
        .select('*');

      if (quizError) {
        console.error('Erreur chargement quizzes Supabase:', quizError.message);
      }

      const dbMapped: QuizItem[] = (quizData || []).map((q: any) => {
        const ans = q.answers || {};
        const rawQuestions = Array.isArray(ans?.questions)
          ? ans.questions
          : Array.isArray(q.questions)
          ? q.questions
          : Array.isArray(q.quiz)
          ? q.quiz
          : Array.isArray(q.answers)
          ? q.answers
          : [];

        const mappedQuestions: QuizQuestion[] = (rawQuestions || []).map((item: any, idx: number) => ({
          id: item.id || `q-${idx + 1}`,
          numOrder: item.num_order || item.numOrder || idx + 1,
          question: item.question || `Question n°${idx + 1}`,
          optionA: item.option_a || item.optionA || item.options?.[0] || 'Option A',
          optionB: item.option_b || item.optionB || item.options?.[1] || 'Option B',
          optionC: item.option_c || item.optionC || item.options?.[2] || 'Option C',
          optionD: item.option_d || item.optionD || item.options?.[3] || 'Option D',
          correctOption: (item.correct_option || item.correctOption || item.correct_answer || 'A').toString().toUpperCase() as 'A' | 'B' | 'C' | 'D',
          explication: item.explication || item.explanation || 'Explication détaillée disponible.',
          points: item.points || 1,
        }));

        const linkedAttachment = quizToChapitreMap[q.id];
        const resolvedChapitreId = q.chapitre_id || ans.chapitre_id || linkedAttachment?.chapitre_id || null;
        const resolvedCoursId = q.cours_id || ans.cours_id || linkedAttachment?.cours_id || null;

        return {
          id: q.id,
          titre: q.titre || ans.titre || 'Évaluation Standard',
          matiere_nom: ans.matiere_nom || q.matiere_nom || q.matiere || 'Formation Générale',
          niveau: ans.niveau || q.niveau || 'EXETAT',
          classe: ans.classe || q.classe || 'Toutes les classes',
          total_questions: mappedQuestions.length > 0 ? mappedQuestions.length : 10,
          duree_minutes: ans.duree_minutes || q.duree_minutes || 30,
          created_at: q.created_at || ans.created_at || new Date().toISOString(),
          chapitre_id: resolvedChapitreId,
          chapitre_titre: ans.chapitre_titre || null,
          cours_id: resolvedCoursId,
          cours_titre: ans.cours_titre || null,
          questions: mappedQuestions,
        };
      });

      // Combiner sans doublons par ID (Supabase prioritaire)
      const combinedMap = new Map<string, QuizItem>();
      syncQuizzes.forEach((q) => combinedMap.set(q.id, q));
      dbMapped.forEach((q) => {
        const existing = combinedMap.get(q.id) || {};
        combinedMap.set(q.id, { ...existing, ...q });
      });

      return Array.from(combinedMap.values()).map((q) => {
        const att = quizToChapitreMap[q.id];
        if (att && !q.chapitre_id) {
          return {
            ...q,
            chapitre_id: att.chapitre_id,
            cours_id: q.cours_id || att.cours_id || null,
          };
        }
        return q;
      });
    },
    staleTime: 1000 * 5,
    refetchOnWindowFocus: true,
  });
}

export function useCreateQuiz() {
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();

  return useMutation({
    mutationFn: async (payload: {
      titre: string;
      classe: string;
      niveau: 'TENAFEP' | 'EXETAT' | 'Classe_Standard';
      duree_minutes: number;
      matiere_id?: string;
      matiere_nom?: string;
      matiere?: string;
      cours_id?: string;
      cours_titre?: string;
      chapitre_id?: string;
      chapitre_titre?: string;
      ecole_id?: string;
      questions: QuizQuestion[];
    }) => {
      if (payload.questions.length !== 10) {
        throw new Error('Chaque quiz doit obligatoirement contenir exactement 10 questions.');
      }

      const structuredQuestions = payload.questions.map((q) => ({
        num_order: q.numOrder,
        question: q.question,
        option_a: q.optionA,
        option_b: q.optionB,
        option_c: q.optionC,
        option_d: q.optionD,
        correct_option: q.correctOption,
        explication: q.explication,
        points: q.points || 1,
        correct_answer: {
          content: (q[`option${q.correctOption}` as 'optionA' | 'optionB' | 'optionC' | 'optionD'] as string) || 'Option',
        },
        incorrect_answers: (['A', 'B', 'C', 'D'] as const)
          .filter((opt) => opt !== q.correctOption)
          .map((opt) => ({
            content: (q[`option${opt}` as 'optionA' | 'optionB' | 'optionC' | 'optionD'] as string) || 'Option',
          })),
      }));

      // 1. Insertion primaire live dans Supabase
      const sbPayload: any = {
        titre: payload.titre,
        answers: {
          questions: structuredQuestions,
          matiere_nom: payload.matiere_nom || payload.matiere || 'Formation Générale',
          classe: payload.classe,
          niveau: payload.niveau,
          duree_minutes: payload.duree_minutes,
          cours_id: payload.cours_id || null,
          cours_titre: payload.cours_titre || null,
          chapitre_id: payload.chapitre_id || null,
          chapitre_titre: payload.chapitre_titre || null,
        },
      };
      if (isUUID(payload.chapitre_id)) {
        sbPayload.chapitre_id = payload.chapitre_id;
      }

      const { data: sbData, error: sbError } = await supabase
        .from('quiz')
        .insert([sbPayload])
        .select()
        .single();

      if (sbError || !sbData) {
        throw new Error(`Impossible de créer le quiz sur Supabase : ${sbError?.message || 'Erreur inconnue'}`);
      }

      const newQuizItem: QuizItem = {
        id: sbData.id,
        titre: payload.titre,
        matiere_nom: payload.matiere_nom || payload.matiere || 'Formation Générale',
        classe: payload.classe,
        niveau: payload.niveau,
        total_questions: 10,
        duree_minutes: payload.duree_minutes,
        created_at: sbData.created_at || new Date().toISOString(),
        chapitre_id: payload.chapitre_id || null,
        chapitre_titre: payload.chapitre_titre || null,
        cours_id: payload.cours_id || null,
        cours_titre: payload.cours_titre || null,
        questions: payload.questions,
      };

      // 2. Complément serveur /api/sync
      try {
        await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'save_quiz',
            payload: newQuizItem,
          }),
        });
      } catch (err: any) {
        console.warn('Complément API sync save_quiz:', err?.message);
      }

      if (payload.chapitre_id) {
        try {
          await fetch('/api/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'attach_quiz',
              payload: {
                quiz_id: newQuizItem.id,
                quiz_titre: payload.titre,
                chapitre_id: payload.chapitre_id,
                cours_id: payload.cours_id,
              },
            }),
          });
        } catch {}
      }

      return newQuizItem;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      queryClient.invalidateQueries({ queryKey: ['quiz_attachments'] });
      queryClient.invalidateQueries({ queryKey: ['teacher_chapters'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

/**
 * Mutation pour lier / attacher un quiz existant à une leçon (chapitre) sur Supabase
 */
export function useAttachQuizToLesson() {
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();

  return useMutation({
    mutationFn: async (payload: {
      quiz_id: string;
      quiz_titre?: string;
      chapitre_id: string;
      chapitre_titre?: string;
      cours_id?: string;
      cours_titre?: string;
    }) => {
      // 1. Mise à jour live sur Supabase
      if (isUUID(payload.quiz_id) && isUUID(payload.chapitre_id)) {
        const { error } = await supabase
          .from('quiz')
          .update({ chapitre_id: payload.chapitre_id })
          .eq('id', payload.quiz_id);

        if (error) {
          throw new Error(`Impossible de lier le quiz au chapitre sur Supabase : ${error.message}`);
        }
      }

      // 2. Complément serveur /api/sync
      try {
        await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'attach_quiz',
            payload: {
              quiz_id: payload.quiz_id,
              quiz_titre: payload.quiz_titre,
              chapitre_id: payload.chapitre_id,
              cours_id: payload.cours_id,
            },
          }),
        });
      } catch (err: any) {
        console.warn('Complément sync attach_quiz:', err?.message);
      }

      return {
        quiz_id: payload.quiz_id,
        quiz_titre: payload.quiz_titre,
        chapitre_id: payload.chapitre_id,
        cours_id: payload.cours_id,
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      queryClient.invalidateQueries({ queryKey: ['quiz_attachments'] });
      queryClient.invalidateQueries({ queryKey: ['teacher_chapters'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

/**
 * Mutation pour détacher un quiz d'une leçon (chapitre) sur Supabase
 */
export function useDetachQuizFromLesson() {
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();

  return useMutation({
    mutationFn: async (payload: { chapitre_id: string; quiz_id?: string }) => {
      // 1. Mise à jour live sur Supabase
      if (isUUID(payload.quiz_id)) {
        const { error } = await supabase
          .from('quiz')
          .update({ chapitre_id: null })
          .eq('id', payload.quiz_id!);

        if (error) {
          throw new Error(`Impossible de détacher le quiz sur Supabase : ${error.message}`);
        }
      } else if (isUUID(payload.chapitre_id)) {
        const { error } = await supabase
          .from('quiz')
          .update({ chapitre_id: null })
          .eq('chapitre_id', payload.chapitre_id);

        if (error) {
          throw new Error(`Impossible de détacher le quiz sur Supabase : ${error.message}`);
        }
      }

      // 2. Complément serveur /api/sync
      try {
        await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'detach_quiz',
            payload,
          }),
        });
      } catch (err: any) {
        console.warn('Complément sync detach_quiz:', err?.message);
      }

      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      queryClient.invalidateQueries({ queryKey: ['quiz_attachments'] });
      queryClient.invalidateQueries({ queryKey: ['teacher_chapters'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

/**
 * Mutation pour soumettre les réponses d'un élève à un quiz sur Supabase
 */
export function useSubmitQuizAnswers() {
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();

  return useMutation({
    mutationFn: async (payload: {
      quiz_id: string;
      eleve_id?: string;
      score: number;
      total_questions: number;
      reponses: Record<number, string>;
    }) => {
      const reussi = payload.total_questions > 0 ? (payload.score / payload.total_questions) >= 0.5 : false;
      const attemptPayload: any = {
        quiz_id: payload.quiz_id,
        score: payload.score,
        total_questions: payload.total_questions,
        reponses: payload.reponses,
        reussi,
      };
      if (isUUID(payload.eleve_id)) {
        attemptPayload.eleve_id = payload.eleve_id;
      }

      const { error } = await supabase.from('quiz_attempts').insert([attemptPayload]);
      if (error) {
        console.warn('Avertissement enregistrement quiz_attempts Supabase:', error.message);
      }

      return payload;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quiz_results'] });
      queryClient.invalidateQueries({ queryKey: ['student_quizzes'] });
    },
  });
}

