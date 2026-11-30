# Open Banking v0.7 — Powens sandbox

Prototype de lecture uniquement. Le backend refuse les domaines hors sandbox ; aucun accès réel, aucun paiement ni virement, aucun webhook, aucune tâche périodique. Les relevés fictifs sont affichés séparément du budget local. Aucun jeton permanent n'est transmis au navigateur.

## Configuration

1. Créer un domaine sandbox et un client dans https://console.powens.com/ ; vérifier les modalités d'accès et les conditions du fournisseur.
2. Choisir et activer exclusivement un connecteur de démonstration avec des comptes fictifs, noter son identifiant numérique. Ne pas activer de banque réelle dans ce prototype.
3. Déclarer l'URL de retour exacte : APP_ORIGIN + /bank-callback.html. Utiliser HTTPS sur une instance distante. Conserver les secrets dans l'environnement du serveur, jamais dans le dépôt.
4. En plus de FUNDS_KEY, APP_ORIGIN et autres paramètres du guide backend, définir POWENS_DOMAIN (nom complet se terminant par -sandbox.biapi.pro), POWENS_CLIENT_ID, POWENS_CLIENT_SECRET, POWENS_TEST_CONNECTOR_IDS (identifiants numériques des seuls connecteurs fictifs, séparés par des virgules).
5. Lancer npm start, se connecter via Espace privé, puis Connexions bancaires > Vérifier la disponibilité > Connecter une banque de test. Le parcours de consentement s'ouvre chez Powens. Ne saisir que les identifiants fictifs du connecteur de démonstration.
6. Revenir dans le même navigateur et la même session, puis actualiser les opérations. Si la connexion initiale est encore en cours, réessayer après disponibilité côté fournisseur. Supprimer l'utilisateur sandbox depuis le bouton de suppression avant de supprimer le compte Funds Manager.

## Conception

Un utilisateur fournisseur par utilisateur Funds Manager. Jeton permanent AES-GCM lié à l'identifiant local. Code Webview temporaire ; retour protégé par état aléatoire haché, expirant et à usage unique, puis vérification de propriété côté fournisseur. API authentifiée, requêtes de même origine et limitation de débit. Pagination bornée à cinq pages, adresse de pagination vérifiée et dédoublonnage par compte + ID transaction. Aucun stockage du relevé sandbox sur le serveur ni dans le budget local. Seuls comptes courants EUR et mouvements comptabilisés actifs sont affichés ; les cartes, autres devises, opérations en attente et mouvements supprimés sont exclus. L'actualisation lit les données disponibles chez le fournisseur, sans déclencher de paiement ou promettre du temps réel.

## Limites / production

Les clés sandbox, la configuration du client et le parcours externe n'ont pas encore été testés avec un compte fournisseur. Les erreurs de consentement et SCA sont signalées ; la gestion complète de renouvellement, réconciliation des modifications et webhooks reste à faire. Une autorisation dans une autre application peut nécessiter un retour dans le navigateur d'origine. Une interruption lors de la création d'un utilisateur fournisseur peut nécessiter un nettoyage dans la console. L'accès réel doit être évalué avec Powens : disponibilité exacte Revolut/N26 en France, contrat, rôle réglementaire, prix, consentement, audit et RGPD. Pas de passage en production par simple changement de domaine.

## Références officielles

- https://docs.powens.com/documentation/integration-guides/quick-start/add-a-first-user-and-connection
- https://docs.powens.com/api-reference/overview/authentication
- https://docs.powens.com/api-reference/overview/webview
- https://docs.powens.com/api-reference/products/data-aggregation/bank-accounts
- https://docs.powens.com/api-reference/products/data-aggregation/bank-transactions
- https://docs.powens.com/api-reference/user-connections/users

## Mise à jour v0.12

Les actualisations explicites enregistrent un index chiffré des identifiants et empreintes des opérations normalisées, lié à l'utilisateur fournisseur. Pas de libellés, montants ni relevés complets dans cet index. La comparaison indique les nouvelles opérations, modifications, opérations inchangées et non retrouvées. Une absence n'est pas une suppression : les fenêtres historiques peuvent varier. L'index n'est pas avancé si une connexion signale un état non nul ; la suppression réussie de l'utilisateur sandbox supprime l'index par cascade. Pas de tâche automatique ni webhook ; un flux de test complet avec le fournisseur reste nécessaire.
