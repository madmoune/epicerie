# [Épices & Riz](https://madmoune.github.io/epicerie/)

Application en français pour comparer les prix d’épicerie au Québec, préparer une liste d’achats et tenir un carnet de recettes personnel.

## Liste d’épicerie

La liste vérifie les articles non cochés provenant d’un magasin ou liés à un aliment. Choisir une suggestion à la saisie permet de vérifier les produits de cet aliment et de ses sous-catégories. Les entrées manuelles sans lien et les ingrédients sans produit lié sont exclus des requêtes. Flipp reçoit le terme de recherche et le code postal. Épiceries.ca reçoit le nom du produit ou son identifiant. Les prix se rafraîchissent toutes les 15 minutes ou avec « Actualiser les rabais ». Toucher le prix ouvre les détails et le lien source. Le montant barré correspond au prix de référence Flipp ou au dernier prix hors rabais plus élevé relevé par épiceries.ca pour ce magasin et ce format dans les huit dernières semaines. Le prix à l’ajout reste séparé.

L’accueil montre les rabais. Une recherche inclut aussi les prix courants d’épiceries.ca. Les filtres permettent de limiter la sélection aux rabais ou aux prix courants. Les prix affichés dans la liste sont ceux du moment de l’ajout.

En ouvrant un rabais, le bouton « Voir le produit chez… » mène directement à la fiche du détaillant quand épiceries.ca fournit ce lien. Sinon, un lien vers le site officiel de la chaîne est proposé quand elle est reconnue.

On peut ajouter des produits depuis les cartes ou saisir librement des articles et des quantités dans Ma liste. Sans connexion, la liste est partagée dans ce navigateur. Après connexion, la liste privée se synchronise dans Firestore sous `users/{uid}/shopping/{id}`. Le bouton de copie importe les articles locaux non cochés et absents du compte, sans supprimer la liste locale.

Une liste synchronisée peut être partagée avec « Partager cette liste ». La création du lien exige une connexion Google; toute personne qui possède ensuite le lien peut consulter, ajouter, cocher ou retirer des articles, sans compte. Les changements sont synchronisés en temps réel dans `sharedLists/{shareId}/items/{id}`. Le lien agit comme une invitation: il faut le transmettre uniquement aux personnes autorisées.

## Rabais

Flipp est limité aux enseignes alimentaires répertoriées dans `src/deals.js` et aux produits classés comme aliments ou boissons. Les commerces mixtes avec une offre d’épicerie, dont Walmart et Costco, restent inclus. Les nouveaux commerces doivent être ajoutés à cette liste. Pour épiceries.ca, les catégories 1 à 64 correspondent aux aliments et boissons.

Une seule recherche interroge Flipp et [épiceries.ca](https://epiceries.ca/developers) en parallèle. Seul Flipp reçoit le code postal. Épiceries.ca requiert deux caractères pour une recherche textuelle et renvoie jusqu’à 24 produits par enseigne et par page. Les relevés de plus de 14 jours sont écartés.

La sélection alterne les deux sources. Une carte commune conserve les deux liens lorsque le commerce, le prix et les mots du produit concordent après normalisation et que les formats sont compatibles. Si un format manque, il faut une correspondance unique et au moins deux mots significatifs. Les cas ambigus restent séparés. Les résultats d’épiceries.ca seuls n’ont ni pourcentage ni échéance et leurs favoris conservent le prix enregistré jusqu’au retrait manuel.

Montréal est le secteur initial. On peut choisir une autre ville ou saisir un code postal du Québec. Le navigateur transmet le code postal et les mots recherchés à Flipp. Le code postal, la sélection d’épiceries et les favoris sont enregistrés dans le profil Firestore du compte connecté; sans compte, ils restent dans le stockage local du navigateur.

L’accueil effectue des recherches sur une sélection de produits courants. Une recherche manuelle interroge directement Flipp. Les résultats sont conservés en mémoire 15 minutes. La source publique non officielle peut changer ou être indisponible. Les images et les prix proviennent des circulaires des détaillants diffusées par Flipp.

Le tri repose sur le pourcentage arrondi de réduction entre le prix de référence et le prix annoncé. Les offres expirées, sans prix comparable, avec préfixe de prix ou avec certaines incohérences de poids sont écartées. Par prudence, les réductions de plus de 60 % au 100 g ou à la livre sont masquées. Les catégories sont estimées par mots-clés. La couverture est partielle. Vérifier les formats, les conditions de fidélité et la disponibilité dans la circulaire.

## Mes aliments

L’onglet Aliments permet de créer un aliment générique et de choisir plusieurs références dans les suggestions de Flipp et d’épiceries.ca. Seuls les produits sélectionnés sont enregistrés. Une fiche produit permet aussi de créer un aliment ou de compléter un aliment existant. Chaque compte a son propre répertoire Firestore sous `users/{uid}/foods/{id}`.

Chaque ingrédient peut être lié à un seul aliment du répertoire. Les changements du répertoire s’appliquent alors aux recettes liées. À l’ouverture, la sélection privilégie les produits ayant un prix récent, puis les épiceries du profil et les rabais. Les formats pouvant différer, on peut changer le produit choisi avant de l’ajouter à la liste. Un aliment sans produit y est ajouté en texte libre. Les anciens liens directs restent visibles pour permettre de créer un aliment avec le produit d’origine. Seuls les produits des aliments liés servent à vérifier les prix et à préparer la liste.

## Recettes

Dans la fiche ou le formulaire de recette, on peut choisir un aliment existant, en créer un à partir du nom de l’ingrédient ou retirer le lien. La quantité et le nom restent propres à la recette.

À l’ouverture de la recette, les produits liés sont vérifiés avec le cache de 15 minutes. Pour épiceries.ca, le lien conserve l’identifiant du produit. Pour une circulaire Flipp, le rapprochement dépend du libellé, du format et du magasin. Une absence de prix ne permet pas de conclure à l’absence de rabais. La liste garde la quantité de la recette en note pour les produits liés. Le nombre d’unités à acheter se règle séparément.

Firebase Authentication avec Google et Cloud Firestore. Chaque recette occupe un document sous `users/{uid}/recipes/{id}`. Les règles exigent une connexion Google vérifiée et un identifiant correspondant au propriétaire. Les recettes sont synchronisées en temps réel. La configuration Web de Firebase est publique. Ne jamais ajouter de clé de compte de service au dépôt.

## Développement

Avec Node.js 24, exécuter `npm ci`, puis `npm run dev`. Le site local utilise le projet Firebase de production. Les commandes `npm test` et `npm run build` vérifient le traitement des offres et produisent le dossier dist.

Pour vérifier les règles avec un émulateur isolé et Java 21, lancer `npx firebase-tools@14.22.0 emulators:exec --only firestore --project demo-panier "node tests/privacy.js"`. Les refus d’accès simulés sont attendus.

Chaque envoi sur main déclenche la publication sur GitHub Pages. Les règles Firestore se déploient séparément avec `firebase deploy --only firestore:rules --project epicerie-madmoune`. Pour une copie indépendante, remplacer src/firebase.json par la configuration Web du nouveau projet, activer Google, ajouter les domaines autorisés et déployer les règles sur ce projet.
