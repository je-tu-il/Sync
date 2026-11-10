# 📱 SyncVault & AirSync — Écosystème Synchronisation & Lecteur Multimédia (Windows ⇄ iPhone)

> Solution complète de synchronisation hors-ligne directe (type AirDrop P2P), intégrant un lecteur Obsidian natif (wikilinks cliquables, callouts, tags) et un lecteur multimédia multi-profils (Musique en aléatoire x1.0, Podcasts en x1.75 avec persistance de progression à la seconde près).

---

## 🌟 Fonctionnalités Implémentées

### 1. 📶 Mode Hors-Ligne Poussé (AirDrop P2P) & Contrôle d'Intégrité SHA-256
- **Transmission directe ultra-rapide** : Dès que l'iPhone est à proximité du PC Windows (même Wi-Fi local, point d'accès ou réseau ad-hoc), la transmission directe locale est **priorisée automatiquement** sans aucun transit par internet ou des relais lents.
- **Vérification d'intégrité bit-à-bit** : Chaque note et chaque piste audio transférée est vérifiée par calcul d'empreinte cryptographique **SHA-256**. L'application compare le hash local au hash calculé par Windows avant de valider le fichier.
- **Tolérance de Casse NTFS / APFS dans Syncthing Go** :
  - Modification du moteur Go (`lib/fs/casefs.go`) pour corriger le bug historique où Syncthing avortait les scans en cas de différences de majuscules/minuscules (ex: `.JPG` vs `.jpg`).

### 2. 📝 Lecteur Obsidian Intégré Directement dans l'Application
- **Rendu Markdown Fidèle** : Titres H1-H3, blocs de code, listes et séparateurs.
- **Wikilinks Interactifs (`[[Nom de Note]]` ou `[[Nom de Note|Alias]]`)** : Détection automatique des liens Obsidian. Un simple toucher sur un wikilink ouvre instantanément la note liée dans le coffre.
- **Prise en charge des Callouts Obsidian** : Rendu stylisé des blocs `> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`, `> [!CAUTION]`, `> [!DANGER]`.
- **Checklists Interactives** : Cases à cocher `- [ ]` et `- [x]` visualisées avec icônes dynamiques.
- **Explorateur d'Arborescence & Recherche** : Parcours des sous-dossiers du coffre (`E:\Reste\Docs\Notes`) avec filtrage temps réel sur les titres et tags.

### 3. 🎧 Lecteur Multimédia Multi-Profils avec Mémoire Individuelle de Progression
- **Profil Musique** :
  - Dossier cible : Musique
  - **Mode Aléatoire (Shuffle)** activé (algorithme de mélange Fisher-Yates)
  - Vitesse fixe **x1.0**
- **Profil Podcasts & Éducation** :
  - Dossier cible : Podcasts (`E:\Reste\Podcast`)
  - **Lecture séquentielle** avec boutons de saut rapide (+15s / -15s)
  - Vitesse accélérée **x1.75** (ajustable en un clic entre x1.0, x1.25, x1.5, x1.75, x2.0)
- **Persistance individuelle de progression par piste** :
  - La position exacte (ex: `14m32s / 42m10s`, pourcentage, timestamp) est enregistrée dans le stockage local persistant (`AsyncStorage`) toutes les 3 secondes.
  - Chaque piste reprend **exactement à la seconde près**, même après redémarrage de l'application ou alternance entre musique et podcasts.
- **Lecture en arrière-plan iOS** : Prise en charge d'`Audio.setAudioModeAsync` et `UIBackgroundModes: ["audio"]` pour continuer l'écoute écran verrouillé.

---

## 📂 Structure du Répertoire

```
E:\Reste\PROJET_PERSO\Sync/
├── airsync-bridge/                # Compagnon Serveur Windows AirSync P2P
│   ├── server.js                  # Serveur local ultra-rapide (REST, Range Audio, SHA-256)
│   └── Lancer_AirSync_Bridge.bat  # Script de démarrage 1-clic sous Windows
│
├── airsync-ios/                   # Application iPhone (Expo / React Native)
│   ├── App.tsx                    # Point d'entrée avec navigation par onglets
│   ├── app.json                   # Configuration iOS (Audio Background, Bonjour)
│   ├── package.json               # Dépendances (expo-av, expo-crypto, lucide)
│   └── src/
│       ├── types/index.ts         # Modèles (Notes, Tracks, Profiles, Verifications)
│       ├── services/
│       │   ├── syncEngine.ts      # Détection proximité AirDrop & synchronisation
│       │   ├── integrityChecker.ts# Calcul & validation des hashs SHA-256
│       │   ├── obsidianParser.ts  # Parseur wikilinks, callouts, frontmatter
│       │   ├── playbackPersistence.ts # Mémoire persistance de position piste par piste
│       │   └── audioPlayer.ts     # Moteur audio multi-profils (shuffle 1x / podcast 1.75x)
│       └── components/
│           ├── ObsidianReader.tsx # Lecteur markdown avec wikilinks cliquables
│           ├── VaultExplorer.tsx  # Explorateur d'arborescence du coffre
│           ├── MultiProfilePlayer.tsx # Lecteur audio avec profils & barre de reprise
│           └── SyncDashboard.tsx  # Tableau de bord proximité & log d'intégrité
│
└── syncthing-main/                # Moteur Syncthing Go personnalisé
    └── syncthing-main/
        ├── lib/fs/casefs.go       # Patch résolution de conflit de casse iOS/NTFS
        └── syncthing.exe          # Binaire Windows recompilé en pur Go
```

---

## 🚀 Démarrage Rapide

### 1. Démarrer le Pont Windows AirSync
Double-cliquez sur `E:\Reste\PROJET_PERSO\Sync\airsync-bridge\Lancer_AirSync_Bridge.bat`.  
Le pont démarre et affiche votre IP locale (ex: `192.168.1.164:8765`), prêt à recevoir les connexions de l'iPhone.

### 2. Lancer l'Application iPhone
Ouvrez un terminal dans `airsync-ios` et lancez :
```bash
npx expo start
```
Flashez le QR code avec l'application **Expo Go** sur votre iPhone.

### 3. Utiliser le Syncthing Recompilé (Optionnel pour synchronisation automatique continue)
Le binaire `syncthing.exe` recompilé avec la correction des conflits de casse est prêt dans `syncthing-main\syncthing-main\syncthing.exe`. Il s'exécute directement sans dépendances C++.
