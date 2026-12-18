# FMX Infinite

Jeu de motocross freestyle 3D jouable dans le navigateur, sans serveur ni étape de compilation. Three.js est chargé depuis jsDelivr; le reste du jeu est servi en fichiers statiques.

## Jouer

Ouvre `index.html` depuis un serveur statique ou la page GitHub Pages du dépôt.

- `Z` accélérer · `S` freiner · `Q` / `D` tourner; les commandes sont lissées pour éviter les virages brusques
- Maintenir puis relâcher `Espace` pour charger et déclencher un saut
- `↑` / `↓` en l'air : frontflip / backflip · maintenir `Q` / `D` en l'air : spin
- `A` No Hander · `E` Superman · `R` Heel Clicker · `F` Can Can · `T` Tsunami · `W` Whip
- Caméra isométrique verrouillée sur la moto · `Échap` pause

Les points des figures ne sont accordés qu'après une réception correcte. Le score, le record, la couleur de la moto et le meilleur combo sont conservés dans `localStorage`. Le bouton `♫` coupe ou réactive l'ambiance et le moteur.

## Publier sur GitHub Pages

1. Dans GitHub, ouvre le dépôt **Settings → Pages**.
2. Dans **Build and deployment**, choisis **Deploy from a branch**.
3. Choisis la branche `main`, le dossier `/ (root)`, puis **Save**.
4. Attends la fin du déploiement affiché dans l'onglet **Actions**. L'URL du jeu apparaît dans **Settings → Pages**.

Le dépôt doit être public pour publier avec GitHub Pages sur les offres GitHub Free. Les réglages Pages ne sont pas modifiés automatiquement par ce dépôt.

## Version actuelle

La version actuelle comprend une moto low-poly, un pilote articulé en tenue de motocross, des commandes fluides avec suivi de pente sur les rampes et une caméra isométrique verrouillée sur la moto avec ombres dynamiques. La piste de terre est bordée de talus, d'arches FMX, de tentes paddock, de bottes de paille, de piles de pneus, de tours d'éclairage, de panneaux, de barrières, de cactus, d'arbres multi-niveaux, de rochers groupés, de mesas à sommet plat et de couverture végétale. La poussière suit la moto et les réceptions déclenchent un anneau au sol et une gerbe de poussière. L'ambiance de vent et le moteur sont synthétisés localement par Web Audio.

## Limites connues

- Le jeu requiert WebGL et une connexion pour charger Three.js depuis jsDelivr.
- Le test visuel dans un navigateur et le réglage réel du déploiement Pages restent à vérifier.
- Les sons sont synthétisés au lancement dans le navigateur; aucun fichier audio externe n'est requis.
- Les paysages et modèles sont générés par le code; aucun fichier d'image externe n'est requis.
