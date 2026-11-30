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
