# FMX Infinite

Jeu de motocross freestyle 3D jouable dans le navigateur, sans serveur ni étape de compilation. Three.js est chargé depuis jsDelivr; le reste du jeu est servi en fichiers statiques.

## Jouer

Ouvre `index.html` depuis un serveur statique ou la page GitHub Pages du dépôt.

- `Z` accélérer · `S` freiner · `Q` / `D` tourner
- Maintenir puis relâcher `Espace` pour charger et déclencher un saut
- `↑` / `↓` en l'air : backflip / frontflip · `Q` / `D` en l'air : rotation
- `A` No Hander · `E` Superman · `R` Heel Clicker · `F` Can Can · `T` Tsunami · `W` Whip
- `C` changer la caméra · `Échap` pause

Les points des figures ne sont accordés qu'après une réception correcte. Le score, le record, la couleur de la moto et le meilleur combo sont conservés dans `localStorage`.

## Publier sur GitHub Pages

1. Dans GitHub, ouvre le dépôt **Settings → Pages**.
2. Dans **Build and deployment**, choisis **Deploy from a branch**.
3. Choisis la branche `main`, le dossier `/ (root)`, puis **Save**.
4. Attends la fin du déploiement affiché dans l'onglet **Actions**. L'URL du jeu apparaît dans **Settings → Pages**.

Le dépôt doit être public pour publier avec GitHub Pages sur les offres GitHub Free. Les réglages Pages ne sont pas modifiés automatiquement par ce dépôt.

## Version actuelle

La première version comprend une moto et un pilote low-poly en 3D, une piste procédurale qui se renouvelle, des tremplins, des commandes clavier, des rotations aériennes, six figures de style déclenchées par le pilote, un score avec combo, des réceptions validées, pause, reprise, redémarrage, choix de peinture et sauvegarde locale. Le garage complet avec pièces et équipements déblocables, ainsi que des animations corporelles dédiées à toutes les figures, restent des évolutions futures.

## Limites connues

- Le jeu requiert WebGL et une connexion pour charger Three.js depuis jsDelivr.
- Le test visuel dans un navigateur et le réglage réel du déploiement Pages restent à faire après activation Pages.
- Les paysages et modèles sont générés par le code; aucun fichier d'image externe n'est requis.
