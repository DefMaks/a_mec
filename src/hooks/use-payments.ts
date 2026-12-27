import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { Paiement } from '@/types/database.types';
import { DEFAULT_SCHOOL_ID } from '@/lib/config';
import { renewAccessCode } from '@/lib/access-code-utils';

export function usePayments(statusFilter?: string, isSuperAdmin: boolean = false) {
  const supabase = createClient();

  return useQuery({
    queryKey: ['payments', statusFilter, isSuperAdmin],
    queryFn: async () => {
      let query = supabase
        .from('paiements')
        .select('*');

      if (statusFilter && statusFilter !== 'all') {
        query = query.eq('statut', statusFilter);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Erreur récupération paiements Supabase:', error.message);
        return [] as Paiement[];
      }

      const remotePayments: Paiement[] = (data || []).map((p: any) => ({
        ...p,
        created_at: p.created_at || p.date_paiement || p.date || new Date().toISOString(),
        eleve: p.eleve || {
          id: p.eleve_id,
          pseudonyme: p.eleve_nom || 'Élève Inscrit',
          nom_complet: p.eleve_nom || 'Élève Inscrit',
        },
        parent: p.parent || {
          id: p.parent_id,
          nom_complet: p.parent_nom || 'Parent Référent',
        },
      }));

      return remotePayments.sort((a, b) => {
        const dateA = new Date(a.created_at || 0).getTime();
        const dateB = new Date(b.created_at || 0).getTime();
        return dateB - dateA;
      });
    },
  });
}

export function useInitiateTwigaPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      eleve_id: string;
      eleve_nom?: string;
      parent_id?: string;
      type_forfait: 'mensuel' | 'trimestriel' | 'annuel';
      phone_number: string;
      amount?: number;
      currency?: string;
      is_test_mode?: boolean;
    }) => {
      const response = await fetch('/api/payments/twiga', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Échec de l initiation du paiement Twiga Mobile Money');
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
    },
  });
}

export function useConfirmPaymentAndRenewCode() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async (payload: {
      paymentId?: string;
      orderId: string;
      eleveId: string;
      dureeJours?: number;
      typeForfait?: 'mensuel' | 'trimestriel' | 'annuel';
    }) => {
      const durationDays = payload.dureeJours || (payload.typeForfait === 'annuel' ? 365 : payload.typeForfait === 'trimestriel' ? 90 : 30);
      const renewal = renewAccessCode(durationDays);

      // 1. Notifier le webhook callback pour persistance serveur
      try {
        await fetch('/api/payments/twiga/callback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            order_id: payload.orderId,
            status: 1,
            eleve_id: payload.eleveId,
            duration_days: durationDays,
          }),
        });
      } catch (cbErr) {
        console.warn('Notification webhook callback non bloquante:', cbErr);
      }

      // 2. Mettre à jour le statut du paiement sur Supabase
      if (payload.paymentId) {
        const { error: payErr } = await supabase
          .from('paiements')
          .update({ statut: 'completed' })
          .eq('id', payload.paymentId);
        if (payErr) console.warn('Erreur mise à jour paiement Supabase:', payErr.message);
      } else if (payload.orderId) {
        const { error: payErr } = await supabase
          .from('paiements')
          .update({ statut: 'completed' })
          .eq('order_id', payload.orderId);
        if (payErr) console.warn('Erreur mise à jour paiement Supabase:', payErr.message);
      }

      // 3. Mettre à jour le code d'accès de l'élève sur Supabase
      const { error: eleveErr } = await supabase
        .from('eleves')
        .update({
          code_acces: renewal.code_acces,
          code_acces_actif: true,
          derniere_mise_a_jour_code: renewal.derniere_mise_a_jour_code,
          date_expiration_code: renewal.date_expiration_code,
          forfait_actif: payload.typeForfait || 'mensuel',
        })
        .eq('id', payload.eleveId);

      if (eleveErr) {
        throw new Error(`Impossible de renouveler le code d'accès sur Supabase : ${eleveErr.message}`);
      }

      return renewal;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
    },
  });
}

export function useCreatePayment() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async (payload: {
      eleve_id: string;
      parent_id?: string;
      montant: number;
      devise?: string;
      mode_paiement?: string;
      numero_telephone?: string;
      telephone_payeur?: string;
    }) => {
      const orderId = `ADS-PAY-${Date.now().toString().slice(-6)}`;
      const insertData: any = {
        order_id: orderId,
        eleve_id: payload.eleve_id,
        montant: payload.montant,
        devise: payload.devise || 'USD',
        mode_paiement: payload.mode_paiement || 'orange_money',
        telephone_payeur: payload.telephone_payeur || payload.numero_telephone || null,
        statut: 'completed',
      };
      if (payload.parent_id) {
        insertData.parent_id = payload.parent_id;
      }

      const { data, error } = await supabase
        .from('paiements')
        .insert([insertData])
        .select()
        .single();

      if (error) {
        throw new Error(`Impossible d'enregistrer le paiement sur Supabase : ${error.message}`);
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
    },
  });
}

export function useUpdatePaymentStatus() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async ({
      id,
      paymentId,
      statut,
      status,
    }: {
      id?: string;
      paymentId?: string;
      statut?: string;
      status?: string;
    }) => {
      const targetId = id || paymentId;
      const targetStatus = (statut || status || 'completed') as any;
      if (!targetId) throw new Error('Missing payment ID');

      const { error } = await supabase
        .from('paiements')
        .update({ statut: targetStatus })
        .eq('id', targetId);

      if (error) {
        throw new Error(`Impossible de mettre à jour le statut du paiement : ${error.message}`);
      }

      return { id: targetId, statut: targetStatus };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
    },
  });
}
