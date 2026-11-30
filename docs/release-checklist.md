# Critères de publication — v0.9

## Vérifications reproductibles

- Node 24 : npm run check puis npm test.
- Navigateur Chromium : npm install --no-save playwright ; npx playwright install chromium ; npm run test:browser.
- npm install puis npm run mobile:build ; cap add android/ios sur les environnements compatibles, cap sync et compilation native.
- Vérifier le mode hors ligne, l'installation PWA, les imports/exports, les formulaires, la suppression des données et la restauration depuis plusieurs versions. Tester mobile portrait/paysage et clavier.

## Bloquants avant diffusion de données financières réelles

- Audit indépendant du backend et du client ; isolation locale par utilisateur ou stockage chiffré natif, politique de rétention, rotation de clés, récupération de compte et MFA.
- Déploiement HTTPS, limites de débit au proxy, sauvegardes testées, supervision, politique de confidentialité et conformité applicable.
- Powens : configuration sandbox et consentement de bout en bout, vérification des formats et couverture bancaire, contrat et autorisations, synchronisation incrémentale, rapprochement, suppression/révocation.
- Android/iOS : compilation et tests sur appareil, Keychain/Keystore et biométrie, gestion du cycle de vie, signature et validation des stores.
- Le site statique peut servir de démonstration avec données fictives. Ne pas annoncer la disponibilité bancaire ou des binaires non testés.

## Statut

Les tests présents dans le dépôt ne sont pas une preuve de réussite tant qu'un résultat d'exécution n'a pas été enregistré. La version 0.9 est une bêta, pas une version auditée ou certifiée.

## Point de passage vers 1.0 (30 novembre 2026)

Les lots fonctionnels 0.15–0.19 sont regroupés dans 0.19.0. Les contrôles Node, navigateur et compilation de cette version doivent être vérifiés avant distribution. Ne pas confondre code livré et fonctionnement validé.

### Confirmé sur une version précédente
- CI 0.14 réussie : tests Node, bundle mobile, coffre simulé, Chromium.
- APK Android de développement 0.13 construit et signé debug : run 46515002368, artefact Funds-Manager-Android-beta. Ce n'est pas le binaire 0.19.

### Conditions de sortie non levées
- [ ] CI 0.19 et APK 0.19 vérifiés ; tests physiques Android (installation, migration, caméra, verrouillage, pertes de réseau, restauration). Tests iOS et compilation signée.
- [ ] Déploiement HTTPS de la démonstration isolée ; réglage GitHub Pages par le propriétaire si nécessaire.
- [ ] Audit et correction de sécurité indépendante, clés natives Keystore/Keychain et authentification biométrique liée au déchiffrement, récupération de compte et sauvegarde testée.
- [ ] Hébergement backend, surveillance, clés et secrets de production, politique de confidentialité et conformité adaptées au service réel.
- [ ] Contrat fournisseur bancaire, tests bout en bout avec sandbox et production autorisée, rapprochement, synchronisation incrémentale et plan de révocation ; aucune fausse connexion.
- [ ] Signature de distribution stable, droits/licence de distribution confirmés par le propriétaire, conditions et validation des boutiques.

La version stable 1.0 ne doit pas être annoncée tant que ces exigences essentielles n'ont pas été satisfaites. La démonstration locale peut être distribuée séparément avec données fictives uniquement.
