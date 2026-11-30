# Connexion bancaire — architecture cible

Statut : conception, non implémentée. L'application GitHub Pages reste entièrement locale. Ne pas demander de mot de passe, de PIN ni de code de validation bancaire.

## Parcours

1. L'utilisateur ouvre une connexion via un backend authentifié et choisit une banque prise en charge par le prestataire Open Banking.
2. Redirection vers le parcours de consentement hébergé par le prestataire ; retour avec état anti-CSRF et vérification côté serveur.
3. Le serveur stocke les références de connexion et secrets chiffrés, récupère les comptes et transactions en lecture seule et associe chaque connexion au propriétaire authentifié.
4. Synchronisation initiale puis périodique selon les capacités du prestataire. Réconciliation des écritures en attente/comptabilisées avec identifiant stable du prestataire, devise, montant, date et statut. Les webhooks éventuels sont vérifiés et dédupliqués.
5. L'utilisateur voit la dernière synchronisation, les erreurs, le périmètre du consentement et peut révoquer ou supprimer une connexion et ses données.

## Choix avant développement

- Choisir un prestataire autorisé pour les marchés visés et vérifier les banques/produits réellement couverts (Revolut, N26 et autres), la fréquence de rafraîchissement, le prix et les conditions contractuelles. Vérifier les obligations DSP2/RGPD et le rôle réglementaire exact de Funds Manager.
- Hébergement backend HTTPS, base de données chiffrée, contrôle d'accès par utilisateur, secrets hors du dépôt, rétention minimale, journaux expurgés, sauvegardes et procédure de suppression.
- Ne pas exposer les clés du prestataire dans la PWA ni stocker les jetons bancaires dans localStorage. Les routes backend et le mode de stockage distant nécessitent une nouvelle analyse de sécurité. Les réponses financières authentifiées ne doivent pas être mises en cache par le service worker.
- Tester d'abord dans le sandbox officiel, avec données fictives et consentement de test. N'afficher une banque comme connectée qu'après vérification serveur.

## Contrat interne proposé (pas une API existante)

POST /connections — initier le consentement ; GET /connections — lister les états ; POST /connections/:id/sync — demander une synchronisation ; DELETE /connections/:id — révoquer et supprimer ; GET /accounts ; GET /transactions?cursor=... — lecture paginée. Tous les endpoints nécessitent authentification et contrôle de propriété ; l'authentification fournisseur est traitée uniquement sur le backend. Les montants sont des unités mineures entières avec devise ISO. Le modèle distingue transferts internes, remboursements et paiements en attente.
