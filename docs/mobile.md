# Applications Android et iOS — v0.8

Capacitor 8 encapsule les ressources locales. Ce lot prépare la compilation, sans APK, AAB ni IPA signé. Le web statique et le backend continuent de fonctionner indépendamment.

## Compilation

Prérequis : Node.js 24 (aussi requis par le backend), npm, Android Studio et SDK compatibles Capacitor 8 pour Android, macOS/Xcode pour iOS. Depuis la racine :

    npm install
    npm run mobile:build
    npx cap add android
    npx cap add ios

Ne lancer cap add qu'une fois par plateforme ; l'ajout iOS se fait sur Mac. Ensuite :

    npm run mobile:android
    npx cap open android

Sur Mac :

    npm run mobile:ios
    npx cap open ios

Utiliser Android Studio pour un APK debug, puis signer un AAB pour Google Play ; utiliser Xcode, certificat et profil de distribution pour iOS. L'identifiant com.fundsmanager.app est provisoire : vérifier sa disponibilité avant publication. Le dossier mobile-dist est généré par une liste fermée de ressources ; aucun fichier backend, secret ou base de données n'est embarqué. Pas de service worker dans la version native. Les écrans Open Banking et sauvegarde serveur sont désactivés dans cette version : un flux natif sécurisé avec retour d'autorisation doit être développé séparément.

## Rappels

Notifications locales facultatives, regroupées par jour, la veille vers 9 h (heure du téléphone), au maximum 30 dates à venir. Aucun montant ni nom de marchand dans le texte. Les permissions sont demandées uniquement au clic. Les notifications sont recalculées au changement des données et au retour au premier plan. Pas d'alarme exacte demandée ; retards possibles (économie d'énergie, réglages système). Vérifier sur appareils physiques. Pas de lecture des notifications de banques et pas de push serveur.

## Sauvegarde chiffrée

Export .funds avec PBKDF2 SHA-256 (600000 itérations), sel aléatoire 16 octets, AES-256-GCM et IV aléatoire 12 octets, via Web Crypto. Le fichier chiffré peut être partagé avec la feuille native ; la copie temporaire est supprimée après fermeture du partage, sans garantie d'effacement physique. Pour restaurer, saisir la phrase secrète puis choisir Restaurer un fichier chiffré. La phrase secrète n'est pas stockée. Limite de 2 Mo de données JSON. Les exports JSON historiques ne sont pas chiffrés.

## Sécurité et publication

Le stockage de travail demeure localStorage, non chiffré par l'application et susceptible d'être effacé. Ni coffre natif Keystore/Keychain, ni verrou biométrique, ni verrouillage de l'écran des applications récentes n'est implémenté. Ne pas utiliser de données réelles tant que l'audit, le stockage natif sécurisé et les tests n'ont pas été réalisés. Tester aussi les exports, imports, autorisations, redémarrages et mises à jour sur Android/iOS. Vérifier les règles des stores et les déclarations de confidentialité avant publication.

Docs : https://capacitorjs.com/docs/v8/getting-started/environment-setup ; https://capacitorjs.com/docs/getting-started ; https://capacitorjs.com/docs/v8/apis/local-notifications .

## Mise à jour v0.11

Le build mobile contient désormais un coffre chiffré par phrase secrète. Les indications précédentes relatives au stockage courant sont remplacées par [le guide du coffre](vault.md). Les tests physiques, Keystore/Keychain et la biométrie restent en attente.
