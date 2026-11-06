// a_mec/scripts/upload-apk.mjs
// Script de téléversement automatique de l'APK vers Cloudinary (resource_type: raw)
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

// Chargement automatique des fichiers d'environnement s'ils existent
const envFiles = [
  path.resolve('.env.local'),
  path.resolve('../.env.a_mec'),
  path.resolve('.env'),
];

for (const envFile of envFiles) {
  if (fs.existsSync(envFile)) {
    const lines = fs.readFileSync(envFile, 'utf8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const [k, ...v] = trimmed.split('=');
        const key = k.trim();
        const val = v.join('=').trim().replace(/^["']|["']$/g, '');
        if (!process.env[key] && val) {
          process.env[key] = val;
        }
      }
    }
  }
}

let cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'fv23oqxd';
let apiKey = process.env.CLOUDINARY_API_KEY || '276873676828696';
let apiSecret = process.env.CLOUDINARY_API_SECRET || '2zNIk7eEo_LJySIbLZM8i8ha1_s';

if (process.env.CLOUDINARY_URL) {
  try {
    const parsed = new URL(process.env.CLOUDINARY_URL);
    apiKey = parsed.username || apiKey;
    apiSecret = parsed.password || apiSecret;
    cloudName = parsed.hostname || cloudName;
  } catch (e) {}
}

const publicId = process.env.CLOUDINARY_APK_PUBLIC_ID || 'releases/newmec-latest.apk';

const apkPath = process.argv[2] || path.resolve('../newmec/android/app/build/outputs/apk/release/app-release.apk');

if (!apiSecret) {
  console.error('❌ ERREUR : La variable CLOUDINARY_API_SECRET est manquante.');
  console.error('👉 Veuillez renseigner CLOUDINARY_API_SECRET dans votre .env.a_mec');
  process.exit(1);
}

if (!fs.existsSync(apkPath)) {
  console.error(`❌ ERREUR : Fichier APK introuvable à l'emplacement : ${apkPath}`);
  console.log('Usage : node scripts/upload-apk.mjs <chemin_vers_le_fichier.apk>');
  process.exit(1);
}

async function uploadApk() {
  console.log(`🚀 Téléversement de l'APK vers Cloudinary...`);
  console.log(`📁 Fichier local : ${apkPath} (${(fs.statSync(apkPath).size / (1024 * 1024)).toFixed(2)} Mo)`);
  console.log(`☁️ Cloud Name   : ${cloudName}`);
  console.log(`🎯 Public ID    : ${publicId}`);

  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign = `public_id=${publicId}&timestamp=${timestamp}`;
  const signature = crypto.createHash('sha1').update(paramsToSign + apiSecret).digest('hex');

  const formData = new FormData();
  const fileBlob = new Blob([fs.readFileSync(apkPath)], { type: 'application/vnd.android.package-archive' });
  formData.append('file', fileBlob, path.basename(apkPath));
  formData.append('api_key', apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('public_id', publicId);
  formData.append('signature', signature);

  const url = `https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();

    if (data.secure_url) {
      console.log('✅ Téléversement réussi avec succès !');
      console.log(`🔗 URL Cloudinary Raw : ${data.secure_url}`);
      console.log(`🌐 Téléchargement forcé : https://res.cloudinary.com/${cloudName}/raw/upload/fl_attachment:academie-du-salut.apk/${publicId}`);
    } else {
      console.error('❌ Échec du téléversement :', data);
    }
  } catch (err) {
    console.error('❌ Erreur réseau lors de l’envoi à Cloudinary :', err);
  }
}

uploadApk();

