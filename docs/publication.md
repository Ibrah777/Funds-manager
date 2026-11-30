# Publication de la bêta publique

Le build public ne contient que la vitrine, le guide, la notice de confidentialité et une application locale de démonstration. Pas de backend, de connecteur bancaire ni de secret. Ne saisir que des données fictives. Le stockage de démonstration est distinct de la clé de l'application principale.

## Déploiement GitHub Pages

1. Settings → Pages → Build and deployment → Source : GitHub Actions.
2. Actions → Publish public demo → Run workflow (branche main).
3. Attendre la réussite du job deploy et ouvrir l'URL de l'environnement GitHub Pages.

Ce réglage nécessite des droits administrateur/mainteneur. L'adresse prévue est https://ibrah777.github.io/Funds-manager/ ; ne l'annoncer comme disponible qu'après confirmation du déploiement.

## Local

Node.js 24 : npm run site:build, puis python -m http.server 8000 --directory public-dist. Ouvrir http://localhost:8000. Le mode serveur existant utilise npm start et reste séparé. Le build public ne publie pas les fichiers du backend.

## Stores et production

Aucune soumission Google Play ou App Store n'a été effectuée. Préparer comptes développeur, nom et identifiant d'application définitifs, icônes et captures vérifiées, notices de confidentialité adaptées, formulaire de sécurité des données, signature, tests sur appareils et validation bancaire/réglementaire avant de soumettre. Pas de promesse d'accès réel aux banques. Le choix de licence de distribution reste au propriétaire du dépôt.

## Mise à jour 0.19

Les phases de développement 0.15 à 0.19 sont regroupées ; publier la démonstration ou télécharger un APK de développement ne transforme pas le projet en service financier de production. Une première compilation Android 0.13 a réussi : https://github.com/Ibrah777/Funds-manager/actions/runs/46515002368. Les nouveaux builds et tests sont lancés par GitHub Actions. Pour le web, l'activation GitHub Pages reste nécessaire si non effectuée. L'adresse finale n'est confirmée qu'après le déploiement. Les APK debug peuvent avoir des signatures différentes : sauvegarder avant toute réinstallation. Voir release-checklist.md.
