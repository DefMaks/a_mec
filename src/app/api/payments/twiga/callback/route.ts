import { NextRequest, NextResponse } from 'next/server';
import { renewAccessCode } from '@/lib/access-code-utils';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/config';

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();

    // Payload envoyé par la passerelle Twiga Paie / Opérateur Mobile
    // Ex: { order_id: 'ADS-TWG-...', status: 1, transaction_id: '...', amount: 15, customer_phone: '...' }
    const {
      order_id,
      status,
      transaction_id,
      amount,
      currency,
      duration_days = 30,
      eleve_id,
    } = payload;

    if (!order_id) {
      return NextResponse.json(
        { success: false, message: 'order_id manquant dans le callback' },
        { status: 400 }
      );
    }

    const isSuccessful = status === 1 || status === '1' || status === 'completed' || status === 'SUCCESS';

    if (!isSuccessful) {
      console.warn(`[Twiga Webhook] Paiement échoué ou annulé pour la commande : ${order_id}`);
      return NextResponse.json({
        success: false,
        message: 'Transaction marquée comme échouée',
        order_id,
      });
    }

    // 1. Calcul du renouvellement officiel du code d'accès
    const renewal = renewAccessCode(Number(duration_days));

    // 2. Mise à jour de la table Supabase paiements & eleves si configurée
    try {
      const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

      // Mettre à jour le statut du paiement
      await supabase
        .from('paiements')
        .update({
          statut: 'completed',
          reference_twiga: transaction_id || order_id,
          updated_at: new Date().toISOString(),
        })
        .eq('order_id', order_id);

      // Si l'identifiant élève est fourni, prolonger son accès dans Supabase
      if (eleve_id) {
        await supabase
          .from('eleves')
          .update({
            code_acces_actif: true,
            date_expiration_code: renewal.date_expiration_code,
            derniere_mise_a_jour_code: renewal.derniere_mise_a_jour_code,
          })
          .eq('id', eleve_id);
      }
    } catch (dbErr: any) {
      console.warn('[Twiga Webhook] Avertissement écriture DB Supabase:', dbErr?.message);
    }

    console.log(`[Twiga Webhook] Paiement validé avec succès pour order_id: ${order_id}`);

    return NextResponse.json({
      success: true,
      message: 'Paiement confirmé par l\'opérateur. Code d\'accès prolongé avec succès.',
      order_id,
      transaction_id,
      renewal_data: renewal,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('[Twiga Webhook] Erreur de traitement callback:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Erreur interne callback' },
      { status: 500 }
    );
  }
}

