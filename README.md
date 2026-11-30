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

## Version 0.2 — comptes et import bancaire

Import CSV local avec choix des colonnes (date, libellé, montant signé, devise et statut facultatifs), prévisualisation, sélection du compte, suggestions de catégories déterministes et détection de doublons. Les formats de date ISO et jour/mois/année sont acceptés, ainsi que les montants décimaux français et anglais. EUR uniquement ; un montant positif représente un revenu par défaut. Les relevés Revolut/N26 peuvent être importés si leur export comporte ces champs ; les variantes de format doivent être vérifiées dans l'aperçu. Les frais séparés, virements entre comptes et remboursements ne sont pas rapprochés automatiquement. La déduplication utilise compte/date/libellé/montant et rang des lignes identiques : deux paiements identiques dans des exports partiellement superposés peuvent être confondus. Vérifier les relevés. Le filtre de compte s'applique aux transactions et indicateurs ; les plafonds mensuels couvrent tous les comptes.

La synchronisation bancaire directe n'est PAS implémentée. Pour une future offre publique : intégration en lecture seule via un partenaire Open Banking agréé, backend authentifié avec secrets côté serveur, consentement et révocation, chiffrement et contrôle d'accès, rapprochement des écritures en attente/comptabilisées et gestion des transferts internes. Aucun identifiant bancaire ne doit être demandé ou enregistré par cette application statique. La PWA ne peut pas lire les notifications d'autres applications.
