# Funds Manager

Gestionnaire de budget personnel gratuit, en français, sans API externe ni compte. Application web progressive (PWA), données conservées dans le navigateur.

## Démarrage

Servir le dossier avec `python -m http.server 8000`, puis ouvrir http://localhost:8000. Aucun paquet à installer.

## Publication

Dans GitHub, ouvrir Settings → Pages → Deploy from a branch → main / (root) → Save. Le site sera disponible sous `https://ibrah777.github.io/Funds-manager/` après déploiement. HTTPS est nécessaire au service worker (localhost excepté). Sur iOS, utiliser Safari → Partager → Sur l’écran d’accueil ; sur Android et ordinateur, utiliser l’option Installer du navigateur compatible.

## Confidentialité

Les opérations restent dans le stockage local du navigateur. Pas de connexion bancaire, de synchronisation ni de chiffrement applicatif. Exporter régulièrement une sauvegarde JSON et la conserver en lieu sûr. Les exports contiennent des données financières personnelles. Une suppression des données du navigateur peut effacer les opérations.

## Version 0.1

Suivi des revenus et dépenses, budgets mensuels par catégorie, tableau de bord, historique filtrable, export CSV et sauvegarde JSON. Installation PWA et utilisation hors ligne après le premier chargement réussi.
