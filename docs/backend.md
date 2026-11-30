# Backend facultatif (v0.6)

Le site GitHub Pages reste statique et local. Pour utiliser l'espace privé, servir toute l'application depuis le backend Node.js 24+. Aucun paquet externe.

## Démarrage local

Générer une clé de 32 octets : `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.

Configurer les variables d'environnement :
- FUNDS_KEY : clé hexadécimale de 64 caractères, à conserver hors du dépôt.
- APP_ORIGIN : http://localhost:8787
- ALLOW_REGISTRATION : true pour permettre les inscriptions (false par défaut).
- DATA_DIR : dossier privé persistant, par défaut ./data.
- PORT : 8787 ; HOST : 127.0.0.1 par défaut.

Lancer `npm start`, ouvrir http://localhost:8787, puis Espace privé > Vérifier le serveur. Tester avec des données fictives. `npm test` lance les tests Node.

## Déploiement envisagé

HTTPS via reverse proxy, APP_ORIGIN exactement égal à l'origine publique, volume privé persistant et permissions strictes, un seul processus backend par base pour les limites de débit en mémoire. Ne pas exposer directement le port HTTP ni faire confiance à X-Forwarded-For fourni par un client. Le proxy doit aussi limiter les requêtes et leur taille ; les limites internes par IP verront l'IP du proxy. Configurer supervision et sauvegardes chiffrées, garder la clé séparément. Perdre la clé rend les sauvegardes illisibles. Pas de procédure de rotation de clé dans cette version.

## Mesures et limites

- Scrypt avec sel individuel, identifiants de session aléatoires hachés, expiration 12 h, cookie HttpOnly/SameSite Strict/Secure en HTTPS, contrôle Origin, pas de CORS.
- AES-256-GCM des sauvegardes financières, IV aléatoire et AAD associant utilisateur et révision. La clé serveur peut déchiffrer : ce n'est pas du chiffrement de bout en bout. Les identifiants, dates et métadonnées SQLite ne sont pas chiffrés par l'application.
- Accès limité au compte authentifié, contrôle de révision, sauvegarde manuelle et remplacement explicite. API sans cache, service worker limité aux assets publics. Les sauvegardes locales restent en clair dans le navigateur.
- Suppression du compte et de la sauvegarde logique ; les copies système, pages libres SQLite et WAL nécessitent une politique de rétention/effacement distincte.
- Pas de MFA, récupération de compte, vérification d'adresse, rotation de session périodique ni audit externe. Protection limitée contre le déni de service. Aucun stockage de secrets bancaires ni connexion Open Banking.
- Avant publication avec des données réelles : tests d'intégration et navigateur sur l'environnement cible, audit sécurité indépendant, obligations RGPD et réglementaires, procédures incident, rétention, droits d'accès et suppression, choix du prestataire bancaire. Ne pas considérer ce prototype comme prêt pour une exploitation publique financière.
