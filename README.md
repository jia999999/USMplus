# USMplus

Mon inventaire de pièces et mes projets de meubles modulaires, sur téléphone.

- **Pièces** : stock libre et total, dessiné à l'échelle
- **Meubles** : ce qui est monté, avec la composition de chacun
- **Projets** : dessin par cases, pièces manquantes, idées avec le stock disponible
- **+ Reçu** : ajouter une livraison au stock

Le site est publié avec GitHub Pages par `.github/workflows/pages.yml` à chaque envoi sur `main`. Le dépôt ne contient **aucune donnée personnelle** : l'inventaire s'importe dans l'app (Réglages → Importer un fichier).

## Sauvegarde en ligne (Cloudflare)

1. *Stockage et bases de données → D1 → Créer* : nom `usmplus`. Copier son identifiant dans `wrangler.toml`.
2. *Workers & Pages → Créer → Importer un dépôt* : ce dépôt, nom `usmplus-api`, répertoire racine `/`, commande `npx wrangler deploy`.
3. Dans le Worker, *Paramètres → Variables et secrets* : secret `MOT_DE_PASSE`, quatre ou cinq mots.
4. Dans l'app, *Réglages → Sauvegarde en ligne* : saisir le mot de passe.

Les 100 dernières versions sont conservées dans la base.

## Tests

    node --test outils/core.test.cjs
    node --no-warnings --test backend/test/*.mjs

`outils/rendu-photo/` : moteur de rendu photo 3D des meubles, mis de côté (l'app n'utilise que les schémas de `core.js`).
