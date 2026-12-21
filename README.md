# [Panier frais](https://madmoune.github.io/epicerie/)

Application en français pour trouver les spéciaux d’épicerie au Québec et tenir un carnet de recettes personnel.

## Rabais

Flipp est limité aux enseignes alimentaires répertoriées dans `src/deals.js` et aux produits classés comme aliments ou boissons. Les commerces mixtes avec une offre d’épicerie, dont Walmart et Costco, restent inclus. Les nouveaux commerces doivent être ajoutés à cette liste. Pour épiceries.ca, les catégories 1 à 64 correspondent aux aliments et boissons.

Le sélecteur conserve la recherche entre Flipp et [épiceries.ca](https://epiceries.ca/developers). Ce dernier service reçoit le terme recherché et le filtre de magasin, sans code postal. La vue en ligne demande jusqu’à 24 produits en rabais par enseigne et par page, selon le magasin le moins cher. La fiche charge les prix disponibles pour le même identifiant de produit. Les dates affichées sont les mises à jour des données. L’API de recherche ne fournit ni prix régulier ni date d’expiration. Les favoris en ligne conservent donc le prix enregistré jusqu’au retrait manuel.

Montréal est le secteur initial. On peut choisir une autre ville ou saisir un code postal du Québec. Le navigateur transmet le code postal et les mots recherchés à Flipp. Le secteur et les favoris restent dans le stockage local du navigateur, partagé entre les utilisateurs de ce navigateur.

L’accueil effectue des recherches sur une sélection de produits courants. Une recherche manuelle interroge directement Flipp. Les résultats sont conservés en mémoire 15 minutes. La source publique non officielle peut changer ou être indisponible. Les images et les prix proviennent des circulaires des détaillants diffusées par Flipp.

Le tri repose sur le pourcentage arrondi de réduction entre le prix de référence et le prix annoncé. Les offres expirées, sans prix comparable, avec préfixe de prix ou avec certaines incohérences de poids sont écartées. Par prudence, les réductions de plus de 60 % au 100 g ou à la livre sont masquées. Les catégories sont estimées par mots-clés. La couverture est partielle. Vérifier les formats, les conditions de fidélité et la disponibilité dans la circulaire.

## Recettes

Firebase Authentication avec Google et Cloud Firestore. Chaque recette occupe un document sous `users/{uid}/recipes/{id}`. Les règles exigent une connexion Google vérifiée et un identifiant correspondant au propriétaire. Les recettes sont synchronisées en temps réel. La configuration Web de Firebase est publique. Ne jamais ajouter de clé de compte de service au dépôt.

## Développement

Avec Node.js 24, exécuter `npm ci`, puis `npm run dev`. Le site local utilise le projet Firebase de production. Les commandes `npm test` et `npm run build` vérifient le traitement des offres et produisent le dossier dist.

Pour vérifier les règles avec un émulateur isolé et Java 21, lancer `npx firebase-tools@14.22.0 emulators:exec --only firestore --project demo-panier "node tests/privacy.js"`. Les refus d’accès simulés sont attendus.

Chaque envoi sur main déclenche la publication sur GitHub Pages. Les règles Firestore se déploient séparément avec `firebase deploy --only firestore:rules --project epicerie-madmoune`. Pour une copie indépendante, remplacer src/firebase.json par la configuration Web du nouveau projet, activer Google, ajouter les domaines autorisés et déployer les règles sur ce projet.
