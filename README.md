# Video feed

Un fil de vidéos courtes (30 secondes maximum), sans compte : on choisit un username au moment de publier. Chaque vidéo peut porter un lien, affiché avec son image au-dessus du username et dans les commentaires.

Site statique : aucun outil à installer, aucune compilation. La caméra demande une adresse en `https` ou `localhost`.

## Partager les vidéos avec tous les visiteurs

GitHub n'héberge que des pages, pas les vidéos envoyées par les visiteurs. Tant que cette étape n'est pas faite, chaque vidéo reste sur l'appareil de la personne qui l'a publiée.

1. Crée un projet gratuit sur [supabase.com](https://supabase.com).
2. Dans **SQL Editor**, colle tout le contenu de `supabase.sql`, puis **Run**.
3. Dans les réglages du projet, copie l'adresse du projet (`https://xxxx.supabase.co`) et la clé **publishable** (`sb_publishable_…`).
4. Colle-les dans `js/config.js` (sur GitHub : ouvre le fichier, puis l'icône crayon) :

   ```js
   supabaseUrl:"https://xxxx.supabase.co",
   supabaseKey:"sb_publishable_…",
   ```

N'utilise jamais la clé **secret** : `config.js` est lisible par tout le monde.

Pour retirer les vidéos de démonstration, mets `demos:false` dans le même fichier.

## À savoir

- **Modération.** N'importe qui peut publier. Les signalements arrivent dans la table `reports` de Supabase. Pour retirer une vidéo, supprime sa ligne dans la table `videos`, puis son fichier dans **Storage**.
- **Suppression.** On peut supprimer sa vidéo depuis le navigateur qui l'a publiée (menu `…`). Si les données du navigateur sont effacées, seul le propriétaire du site peut le faire.
- **Images des liens.** Les adresses des liens sont envoyées à YouTube, `r.jina.ai` ou `api.microlink.io` pour trouver leur image. Si rien n'est trouvé, la carte reste grise. Pour le lien d'une vidéo, la recherche est faite une seule fois, à la publication, puis enregistrée avec la vidéo.
- **Coche des liens.** Elle apparaît quand la page répond sans erreur, en `https`, et que son site n'est pas sur la liste de Cloudflare des sites malveillants ou de phishing (seul le nom du site est envoyé à Cloudflare). Ce n'est pas une garantie sur le contenu de la page. Sans confirmation, pas de coche.
- **Limites gratuites de Supabase.** 50 Mo par fichier. L'espace et le trafic sont plafonnés, et un projet inutilisé est mis en pause : à surveiller si le site a du succès.
- **Photos de profil.** Elles sont facultatives : sans photo, la première lettre du username s'affiche. La photo choisie est réduite à 96 × 96 pixels, retenue sur l'appareil et publiée avec chaque vidéo et chaque commentaire. Comme il n'y a pas de comptes, rien n'empêche d'utiliser le username ou la photo de quelqu'un d'autre.
- **« J'aime » (vidéos et commentaires), favoris et abonnements** restent propres à chaque appareil. On suit un username : toutes les vidéos publiées sous ce nom sont concernées.

## Essayer sur son ordinateur

```bash
python3 -m http.server 4173
```

Puis ouvrir `http://localhost:4173`.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `js/config.js` | Réglages |
| `js/app.js` | Fil, commentaires, menus |
| `js/recorder.js` | Caméra, limite de 30 s, publication |
| `js/links.js` | Liens et images |
| `js/storage.js` | Stockage local ou partagé |
| `supabase.sql` | Mise en place du stockage partagé |
