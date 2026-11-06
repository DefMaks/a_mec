// a_mec/src/lib/cloudinary.ts
// Gestion sécurisée des assets et des téléchargements d'APK via Cloudinary
import crypto from 'crypto';

interface CloudinaryConfig {
  cloudName: string;
  apiKey?: string;
  apiSecret?: string;
  apkPublicId: string;
}

export function getCloudinaryConfig(): CloudinaryConfig {
  let cloudName = process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || 'fv23oqxd';
  let apiKey = process.env.CLOUDINARY_API_KEY || '276873676828696';
  let apiSecret = process.env.CLOUDINARY_API_SECRET || '';

  if (process.env.CLOUDINARY_URL) {
    try {
      const parsed = new URL(process.env.CLOUDINARY_URL);
      apiKey = parsed.username || apiKey;
      apiSecret = parsed.password || apiSecret;
      cloudName = parsed.hostname || cloudName;
    } catch (e) {
      // Ignorer si format inattendu
    }
  }

  return {
    cloudName,
    apiKey,
    apiSecret,
    apkPublicId: process.env.CLOUDINARY_APK_PUBLIC_ID || 'releases/newmec-latest.apk',
  };
}

/**
 * Génère une URL de téléchargement Cloudinary sécurisée pour l'APK de newmec.
 * - Utilise resource_type: "raw" (requis pour les binaires .apk)
 * - Applique la transformation "fl_attachment:nom-fichier.apk" pour forcer le téléchargement direct sur Android
 * - Génère une signature SHA cryptographique si l'API Secret est configurée
 */
export function generateSecureApkDownloadUrl(options?: {
  filename?: string;
  expiresInSeconds?: number;
}): string {
  const config = getCloudinaryConfig();
  const filename = options?.filename || 'academie-du-salut-stem.apk';
  const cleanPublicId = config.apkPublicId.replace(/^\//, '');

  // Transformation forçant le téléchargement avec le nom de fichier personnalisé
  const attachmentTransform = `fl_attachment:${filename}`;

  // Si l'API Secret est configuré, nous pouvons générer une signature Cloudinary sécurisée
  if (config.apiSecret) {
    const timestamp = Math.floor(Date.now() / 1000);
    const toSign = `${attachmentTransform}/${cleanPublicId}${config.apiSecret}`;
    const hash = crypto.createHash('sha256').update(toSign).digest('base64');
    // Format de signature Cloudinary (s--...--)
    const signature = hash.substring(0, 8).replace(/\+/g, '-').replace(/\//g, '_');

    return `https://res.cloudinary.com/${config.cloudName}/raw/upload/s--${signature}--/${attachmentTransform}/v${timestamp}/${cleanPublicId}`;
  }

  // URL standard Cloudinary avec forçage de téléchargement (fl_attachment)
  return `https://res.cloudinary.com/${config.cloudName}/raw/upload/${attachmentTransform}/${cleanPublicId}`;
}

