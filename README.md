# Funds Manager

Gestionnaire de budget personnel gratuit, en français, sans API externe ni compte. Application web progressive (PWA), données conservées dans le navigateur.

## Démarrage

Servir le dossier avec `python -m http.server 8000`, puis ouvrir http://localhost:8000. Aucun paquet à installer.

## Publication

La démonstration publique est générée avec `npm run site:build`. Dans GitHub, choisir Settings → Pages → Source → GitHub Actions, puis lancer le workflow Publish public demo. Adresse prévue après déploiement réussi : `https://ibrah777.github.io/Funds-manager/`. HTTPS est nécessaire au service worker (localhost excepté). Sur iOS, utiliser Safari → Partager → Sur l’écran d’accueil ; sur Android et ordinateur, utiliser l’option Installer du navigateur compatible.

## Confidentialité

Les opérations restent dans le stockage local du navigateur. Pas de connexion bancaire, de synchronisation ni de chiffrement applicatif. Exporter régulièrement une sauvegarde JSON et la conserver en lieu sûr. Les exports contiennent des données financières personnelles. Une suppression des données du navigateur peut effacer les opérations.

## Version 0.1

Suivi des revenus et dépenses, budgets mensuels par catégorie, tableau de bord, historique filtrable, export CSV et sauvegarde JSON. Installation PWA et utilisation hors ligne après le premier chargement réussi.

## Version 0.2 — comptes et import bancaire

Import CSV local avec choix des colonnes (date, libellé, montant signé, devise et statut facultatifs), prévisualisation, sélection du compte, suggestions de catégories déterministes et détection de doublons. Les formats de date ISO et jour/mois/année sont acceptés, ainsi que les montants décimaux français et anglais. EUR uniquement ; un montant positif représente un revenu par défaut. Les relevés Revolut/N26 peuvent être importés si leur export comporte ces champs ; les variantes de format doivent être vérifiées dans l'aperçu. Les frais séparés, virements entre comptes et remboursements ne sont pas rapprochés automatiquement. La déduplication utilise compte/date/libellé/montant et rang des lignes identiques : deux paiements identiques dans des exports partiellement superposés peuvent être confondus. Vérifier les relevés. Le filtre de compte s'applique aux transactions et indicateurs ; les plafonds mensuels couvrent tous les comptes.

La synchronisation bancaire directe n'est PAS implémentée. Pour une future offre publique : intégration en lecture seule via un partenaire Open Banking agréé, backend authentifié avec secrets côté serveur, consentement et révocation, chiffrement et contrôle d'accès, rapprochement des écritures en attente/comptabilisées et gestion des transferts internes. Aucun identifiant bancaire ne doit être demandé ou enregistré par cette application statique. La PWA ne peut pas lire les notifications d'autres applications.

## Version 0.3 — espace financier

Navigation latérale sur ordinateur, navigation mobile, flux de trésorerie sur six mois, détection locale des dépenses récurrentes, prévision partielle des échéances restantes, marquage manuel des transferts internes. Les indicateurs et budgets excluent les transferts marqués ; le flux net n'est pas le solde réel d'un compte. Les récurrences exigent un paiement comparable par mois pendant les trois mois précédents, sur le même compte, avec même libellé normalisé, montant stable (écart max. 20 % de la médiane) et jour stable (écart max. 7 jours). Les résultats sont des estimations dépendantes des relevés disponibles et ne constituent pas une prévision complète du solde bancaire. Les données existantes restent compatibles.

Tests : `node --test tests/analytics.test.cjs` (Node.js 18+). Aucun paquet à installer. L'architecture de connexion bancaire envisagée est décrite dans `docs/open-banking.md` ; aucun accès bancaire automatique n'est encore actif.

## Version 0.4 — patrimoine

Registre des soldes de référence par compte (solde de clôture inclusif à une date choisie), mouvements ultérieurs, actifs évalués manuellement, dettes déclarées, objectifs d'épargne et estimation de l'effort mensuel. Les soldes incluent les transferts internes et excluent les opérations futures. Un compte sans référence n'est pas assimilé à zéro : le patrimoine est marqué partiel. Les objectifs ne sont pas ajoutés aux actifs. La valeur nette est indicative, dépend de l'exhaustivité des relevés et des valeurs déclarées, et n'est pas un solde bancaire certifié. Aucun amortissement de prêt n'est calculé automatiquement. Les sauvegardes JSON précédentes restent lisibles ; les sauvegardes v0.4 incluent ces quatre registres.

Tests : `node --test tests/*.test.cjs`.

## Version 0.5 — planification et simulateurs

Calendrier financier mensuel, échéances manuelles avec statut réalisé, projection de liquidités à la fin du mois actuel, simulateurs de crédit amortissable et d'épargne composée avec exports CSV. La projection utilise les soldes de référence actualisés par les transactions importées et les échéances non réalisées entre aujourd'hui et la fin du mois ; les échéances passées non réalisées sont signalées mais exclues. Aucune échéance ne crée de transaction automatiquement. La projection est partielle et nécessite un rapprochement manuel pour éviter de compter deux fois une opération déjà importée. Aucun rendement garanti, crédit hors frais/assurance, intérêts mensuels arrondis au centime. Les anciennes sauvegardes restent compatibles.

## Version 0.6 — espace privé facultatif

Backend Node.js 24 avec SQLite, comptes et sessions, sauvegardes financières AES-256-GCM, séparation des utilisateurs, contrôle de révision et suppression du compte. Le mode statique reste utilisable sans serveur ; aucune sauvegarde n'est envoyée automatiquement. Voir [le guide de déploiement et les limites](docs/backend.md). Ce prototype n'est pas audité et ne doit pas recevoir de données bancaires réelles avant validation. Pas encore d'intégration Open Banking.

## Version 0.7 — Open Banking sandbox

Premier connecteur Powens avec consentement hébergé, retour vérifié, jetons chiffrés, lecture des comptes courants EUR et opérations comptabilisées, dédoublonnage et suppression de l'utilisateur de test. Données de démonstration isolées du budget. Aucun accès bancaire réel ; le mode statique reste utilisable. Configuration et limites : [guide sandbox](docs/banking-sandbox.md).

## Version 0.8 — applications mobiles

Préparation Capacitor 8 pour Android et iOS, rappels locaux optionnels, export/restauration chiffrés .funds et mode natif hors ligne. Les projets natifs et binaires sont à générer ; aucun build ni test physique n'a encore été validé. Le stockage de travail non chiffré et la biométrie restent à traiter. Les connexions bancaires sont réservées au prototype web serveur. Voir [le guide mobile](docs/mobile.md).

## Version 0.9 — bêta et fiabilité

Historique paginé (50 opérations), recherche sans recalcul complet des analyses, validation stricte CSV, protection des données locales illisibles contre l'écrasement involontaire, remise à zéro des formulaires à la restauration, cache PWA versionné et vérifications syntaxiques. Les tests de navigateur et la compilation mobile doivent être validés en CI ; la publication en production, le stockage natif sécurisé et l'accès bancaire réel restent bloqués jusqu'à validation. Voir [critères de publication](docs/release-checklist.md).

## Prépublication — bêta publique 0.9

La CI du commit af6a2f6 a validé les contrôles syntaxiques, tests Node, bundle mobile et parcours Chromium. La vitrine et le build de démonstration sont séparés du backend, avec données fictives et espace de stockage distinct. Voir [publication](docs/publication.md). La version 1.0, les binaires natifs signés et la connexion réelle aux banques restent en attente.

## Version 0.10 — espaces de travail

Six espaces indépendants : accueil, transactions, comptes, patrimoine, planification et paramètres. Navigation latérale sur ordinateur et barre inférieure sur mobile, activité récente, raccourcis d'ajout et d'import, filtres conservés entre écrans, compatibilité avec les anciens liens internes. Aucun changement de format des données. Démonstration publique et bundle natif utilisent la même interface. Les nouveaux tests Chromium couvrent le changement d'espace et la navigation mobile simulée ; la validation visuelle sur appareils réels reste à effectuer.

## Version 0.10.1 — expérience mobile et démonstration

Historique réorganisé en liste sur petit écran sans défilement horizontal du tableau, accès direct à la modification depuis les opérations récentes, libellés accessibles de navigation et test Chromium dédié à la démonstration isolée. Le format des données n'est pas modifié. Les tests de la nouvelle version doivent être vérifiés dans Actions ; aucun appareil natif réel n'a encore été validé.

## Version 0.11 — coffre mobile

Coffre chiffré par phrase secrète au démarrage natif, migration vérifiée, verrou manuel et automatique, masquage en arrière-plan. Le web conserve son mode local. Biométrie et tests sur appareils réels non réalisés. Voir [coffre mobile](docs/vault.md). Test : npm run test:vault après npm install. Correction supplémentaire : le message de statut ne bloque plus les clics.

## Version 0.12 — rapprochement des opérations

Suggestions locales de virements internes (montant identique, comptes distincts, libellé de virement, 3 jours maximum, correspondance mutuellement unique), remboursements complets (même compte, montant et commerçant, 60 jours maximum, libellé explicite), opérations similaires à examiner. Confirmation obligatoire, aucune suppression automatique. Le remboursement reste une entrée de trésorerie brute distinctement signalée. Les sauvegardes antérieures restent lisibles. Le sandbox compare les empreintes des opérations entre lectures manuelles, index chiffré isolé par utilisateur. Aucun accès bancaire réel, synchronisation en arrière-plan ni rapprochement automatique entre le sandbox et le budget local.

## Version 0.13 — devises et abonnements déclarés

Montant d'origine facultatif pour une transaction, 13 devises étrangères et EUR, précision des unités monétaires (JPY/KRW sans décimales), montant EUR effectivement débité à renseigner séparément. Soldes étrangers déclarés et valorisés avec taux manuel EUR/unité : total indépendant, sans inclusion dans le patrimoine EUR ni recalcul automatique. Registre d'abonnements mensuels, trimestriels, semestriels et annuels, états actif/pause/résilié, coût mensuel/annuel, dates de renouvellement conservant leur jour d'ancrage et confirmation manuelle. Aucune dépense ou échéance créée automatiquement, aucune résiliation auprès du prestataire. Sauvegardes historiques compatibles. Correction de la déclaration en double du backend bancaire v0.12. Pas de flux de taux ni d'import CSV multidevise automatique, ni de compte bancaire réel connecté.


## Installer la bêta sans localhost

**Web :** activer GitHub Pages dans Settings > Pages, Source = GitHub Actions. Lancer [Publish public demo](https://github.com/Ibrah777/Funds-manager/actions/workflows/pages.yml) et ouvrir l'adresse indiquée par le déploiement. La démonstration est locale au navigateur et destinée aux données fictives.

**Android :** ouvrir [Build Android APK](https://github.com/Ibrah777/Funds-manager/actions/workflows/android.yml). Après une exécution réussie, télécharger l'artefact Funds-Manager-Android-beta (connexion GitHub nécessaire), extraire Funds-Manager-beta.apk, et installer sur un appareil Android compatible. Aucun serveur local ni ordinateur à laisser allumé. Le SHA256SUMS.txt permet de vérifier l'intégrité de l'APK. Ne pas désactiver les protections système globalement ; autoriser uniquement l'installation de cette application de test si nécessaire.

Ce binaire de développement est signé avec une clé debug éphémère de la CI ; deux builds peuvent avoir des signatures différentes. Ne pas désinstaller une version contenant des données non sauvegardées. Une clé de distribution stable et protégée est nécessaire pour les mises à jour et Google Play. Ne saisir que des données fictives avant audit et tests sur appareil. Aucun APK iOS, accès bancaire réel ou synchronisation serveur dans ce build.

## Version 0.14 — scanner de tickets

OCR expérimental local via Tesseract.js 6.0.1, modèles français/anglais installés avec npm et intégrés aux builds public et mobile. Sélection d’image ou capture compatible, extraction prudente des dates, commerçant et total TTC, correction manuelle, puis préremplissage d'une dépense sans enregistrement automatique. Les images et le texte restent en mémoire, non ajoutés aux sauvegardes. Le build natif embarque les modèles ; sur le web le moteur doit être chargé depuis le site et n'est pas garanti hors ligne. Pour le serveur local : npm install puis npm run ocr:prepare puis npm start. Le collage manuel reste possible sans moteur. Le scanner ne constitue pas un archivage de justificatifs ni une reconnaissance garantie ; tester avec des tickets fictifs. L'APK utilise désormais une action dédiée à l'installation du SDK Android. Les résultats des nouvelles CI et compilation sont à vérifier.

## Version 0.19 — phases 0.15 à 0.19 regroupées

Rapports mensuels et cumul annuel filtrés par compte, comparaison de périodes et export CSV ; règles locales de catégorisation ordonnées appliquées aux imports CSV et prévisualisation avant correction des transactions existantes ; scénarios de rendement et inflation à long terme ; registre indépendant de positions et allocation manuelle ; signaux financiers déterministes à partir des flux, budgets et renouvellements. Aucun conseil d'investissement, aucune cotation en direct, aucun ordre, aucune IA externe, aucune modification automatique des anciennes opérations. Format de sauvegarde enrichi avec valeurs par défaut pour les anciennes versions. Version bêta, non auditée ; voir [conditions de publication](docs/release-checklist.md).

## Préparation de la version stable

Les phases fonctionnelles planifiées sont désormais regroupées. La version 1.0 reste conditionnée aux validations de [la checklist](docs/release-checklist.md). Une première compilation Android 0.13 a réussi ; pour le dernier APK, consulter [Build Android APK](https://github.com/Ibrah777/Funds-manager/actions/workflows/android.yml). Les artefacts debug expirent et ne remplacent pas une distribution signée stable.

## Lot 0.20 — en validation

Import CSV : rejet des groupements de milliers mal formés pour les montants à séparateurs mixtes. Export CSV des positions courantes (coût, valeur, écart latent et inclusion dans le total). Les modifications de valorisation à une date ultérieure conservent le coût et la valeur précédents, jusqu’à 100 anciennes valorisations par position. Une correction le même jour remplace la valeur du jour ; les dates rétroactives sont refusées lorsqu’un historique existe. Les anciennes sauvegardes restent lisibles ; les nouvelles sauvegardes JSON incluent l’historique. Supprimer une position supprime son historique. L’export CSV actuel contient les positions courantes, pas l’ensemble des valorisations historiques. Pas de cotations en direct, ni de rendement calculé à partir de flux d’investissement. CI et essais physiques restent à valider.

### Graphiques et export historique

Sélection d’une position pour tracer son coût et sa valeur déclarés sur une échelle temporelle, à partir de ses valorisations datées passées et présentes. Les dates futures restent exclues du graphique. Le CSV historique séparé contient toutes les valorisations, y compris les dates futures signalées. Les noms et types sont ceux de la position actuelle. Ce graphique n’est pas un rendement, ni une cotation en direct, ni une reconstitution des positions supprimées.

### Dividendes et concentration

Registre indépendant des distributions encaissées, en EUR, avec date, émetteur, brut et retenue déclarée. Ajout, modification, suppression, totaux annuels et ventilation mensuelle ; l’année dépend du mois sélectionné. Les dates futures ne sont pas incluses dans les totaux. Les données sont sauvegardées dans le JSON, sans création de transaction ni ajout au patrimoine ; aucun calcul fiscal ou rendement total. Le poids de chaque position positive datée est affiché en proportion des valorisations courantes déclarées. Ce sont des informations descriptives, pas des recommandations. Les anciens fichiers restent lisibles.

### Rapports imprimables et export des dividendes

Depuis le bilan financier, Imprimer / PDF prépare un document isolé du tableau de bord, pour la période et le compte sélectionnés, avec synthèse, comparaison, catégories et détail mensuel. L’enregistrement en PDF dépend de la fonction d’impression du navigateur ou de l’appareil ; pas de générateur PDF natif. L’export CSV des distributions contient l’année sélectionnée, les encaissements jusqu’à la date du jour, les montants bruts, retenues et nets. Les exports contiennent des données personnelles et ne sont pas des documents bancaires ou fiscaux certifiés.

### Tableau de bord et sauvegardes chiffrées

Le portefeuille affiche les positions en plus-value, moins-value ou à l’équilibre par rapport au coût déclaré, les écarts extrêmes et la date de valorisation la plus ancienne. Les positions à date future sont exclues. Une option de sauvegarde locale chiffre le fichier JSON avec AES-256-GCM, un sel aléatoire de 16 octets, un IV aléatoire de 12 octets, PBKDF2-SHA256 (600 000 itérations) et une phrase secrète de 12 à 256 caractères. Le format versionné est authentifié. La restauration vérifie le contenu et demande une confirmation avant remplacement. Nécessite Web Crypto en contexte sécurisé ; aucun mécanisme de récupération du mot de passe. Le stockage navigateur et les exports ordinaires restent non chiffrés par cette fonction. Une revue indépendante et des essais sur appareils restent nécessaires.
