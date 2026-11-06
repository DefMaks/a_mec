'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Download, 
  Smartphone, 
  QrCode, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldCheck, 
  Share2, 
  Copy, 
  Check, 
  Globe, 
  ArrowLeft 
} from 'lucide-react';

export default function TelechargerPage() {
  const [copied, setCopied] = useState(false);
  const currentDomain = typeof window !== 'undefined' ? window.location.origin : 'https://academiedusalut.com';
  const downloadUrl = `${currentDomain}/api/download/app`;
  const pageUrl = `${currentDomain}/telecharger`;

  const copyToClipboard = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(pageUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-amber-500 selection:text-slate-950">
      {/* Header minimal */}
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <Link 
          href="/" 
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Portail Académie du Salut</span>
        </Link>
        <div className="flex items-center gap-2 text-xs font-semibold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Distribution Certifiée Établissement</span>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto w-full px-4 py-12 flex-1 flex flex-col justify-center">
        {/* Hero Title */}
        <div className="text-center space-y-4 mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-medium">
            <span>✨ Application Élèves & Quiz Interactifs</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-black tracking-tight text-white">
            Télécharger l'Application <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-orange-300 to-amber-200">MEC-STEM</span>
          </h1>
          <p className="text-slate-400 max-w-xl mx-auto text-sm md:text-base leading-relaxed">
            Installez l'application mobile officielle de l'Académie du Salut pour réviser les cours, passer les examens d'État et consulter votre bulletin scolaire.
          </p>
        </div>

        {/* Content Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch">
          {/* Carte Principale de Téléchargement */}
          <div className="md:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 md:p-8 flex flex-col justify-between shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
            
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-700 to-indigo-900 border border-blue-400/30 flex items-center justify-center text-white shadow-lg">
                  <Smartphone className="w-7 h-7 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">MEC-STEM Mobile (newmec)</h3>
                  <p className="text-xs text-slate-400">Package APK Android Standalone • v1.0.0</p>
                </div>
              </div>

              <div className="space-y-3 bg-slate-950/60 border border-slate-800/80 rounded-xl p-4 text-xs text-slate-300">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Mises à jour automatiques transparentes intégrées (OTA)</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Mode hors-ligne optimisé pour la RDC (zéro perte de données)</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Connexion par Pseudonyme et Code d'accès élève</span>
                </div>
              </div>
            </div>

            <div className="pt-8 space-y-4">
              <a
                href={downloadUrl}
                download="academie-du-salut-stem.apk"
                className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold py-4 px-6 rounded-xl transition-all transform active:scale-95 shadow-lg shadow-amber-500/20 text-center text-base"
              >
                <Download className="w-5 h-5 text-slate-950" />
                <span>Télécharger l'APK Android (Direct)</span>
              </a>

              <div className="flex items-center justify-between text-xs text-slate-500 px-1">
                <span>Taille : ~48 Mo</span>
                <button
                  type="button"
                  onClick={copyToClipboard}
                  className="hover:text-slate-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Lien copié !' : 'Copier le lien'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* QR Code & Scan Mobile */}
          <div className="md:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 md:p-8 flex flex-col justify-between items-center text-center shadow-xl">
            <div className="space-y-2">
              <div className="inline-flex p-2 rounded-xl bg-slate-800/80 text-amber-400 mb-2">
                <QrCode className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-white text-base">Scanner pour Installer</h3>
              <p className="text-xs text-slate-400">
                Pointez l'appareil photo du téléphone de l'élève sur ce QR code pour lancer le téléchargement.
              </p>
            </div>

            {/* QR Code Container (SVG stylisé) */}
            <div className="my-6 p-4 bg-white rounded-2xl shadow-xl flex items-center justify-center border-4 border-amber-400/20">
              <img 
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(pageUrl)}&color=001D48`}
                alt="QR Code de téléchargement MEC-STEM"
                className="w-40 h-40 object-contain"
                loading="lazy"
              />
            </div>

            <div className="text-[11px] text-slate-400 bg-slate-950/40 px-3 py-2 rounded-lg border border-slate-800/60 w-full">
              Lien officiel : <span className="text-amber-400 font-mono font-semibold">academiedusalut.com/telecharger</span>
            </div>
          </div>
        </div>

        {/* Guide d'installation en 3 étapes */}
        <div className="mt-12 bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 md:p-8">
          <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
            <span>Guide d'installation pas-à-pas sur Android</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-400 font-bold flex items-center justify-center text-sm">
                1
              </div>
              <h4 className="font-semibold text-sm text-slate-200">Télécharger le fichier</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Cliquez sur le bouton ou scannez le QR Code. Le fichier <code className="text-amber-300 font-mono">.apk</code> se télécharge dans vos fichiers.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-400 font-bold flex items-center justify-center text-sm">
                2
              </div>
              <h4 className="font-semibold text-sm text-slate-200">Autoriser la source</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Si Android affiche <em>« Source inconnue »</em> ou <em>« Fichier potentiellement dangereux »</em>, cliquez sur <strong>Paramètres</strong> puis activez <strong>« Autoriser cette source »</strong>.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-400 font-bold flex items-center justify-center text-sm">
                3
              </div>
              <h4 className="font-semibold text-sm text-slate-200">Se connecter</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Ouvrez l'application et entrez votre <strong>Pseudonyme</strong> et votre <strong>Code d'accès</strong> fournis par l'école.
              </p>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-400 shrink-0" />
              <span>Vous utilisez un iPhone ou un ordinateur ?</span>
            </div>
            <a 
              href="https://app-diwx943adedd.appmedo.com/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-amber-400 hover:text-amber-300 font-medium underline underline-offset-4"
            >
              Accéder à la version Web en ligne &rarr;
            </a>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 px-6 py-6 text-center text-xs text-slate-500">
        <p>© {new Date().getFullYear()} Académie du Salut • MEC-STEM RDC. Tous droits réservés.</p>
        <p className="mt-1 text-[11px] text-slate-600">Distribution sécurisée sur infrastructure Cloudinary & EAS Update.</p>
      </footer>
    </div>
  );
}

