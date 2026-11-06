// a_mec/src/app/api/download/app/route.ts
import { NextResponse } from 'next/server';
import { generateSecureApkDownloadUrl } from '@/lib/cloudinary';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const secureUrl = generateSecureApkDownloadUrl({
      filename: 'academie-du-salut.apk',
    });

    // Redirection temporaire vers le CDN sécurisé Cloudinary
    return NextResponse.redirect(secureUrl, {
      status: 307,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (err: any) {
    console.error('Erreur lors de la génération du lien de téléchargement Cloudinary:', err);
    return NextResponse.json(
      { error: 'Impossible de générer le lien de téléchargement sécurisé' },
      { status: 500 }
    );
  }
}

