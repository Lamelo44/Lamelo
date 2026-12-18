# FMX Infinite

Jeu de motocross freestyle 3D jouable dans le navigateur, sans serveur ni étape de compilation. Three.js est chargé depuis jsDelivr; le reste du jeu est servi en fichiers statiques.

## Jouer

Ouvre `index.html` depuis un serveur statique ou la page GitHub Pages du dépôt.

- `Z` accélérer · `S` freiner · `Q` / `D` tourner; les commandes sont lissées pour éviter les virages brusques
- Maintenir puis relâcher `Espace` pour charger et déclencher un saut
- `↑` / `↓` en l'air : frontflip / backflip · maintenir `Q` / `D` en l'air : spin
- `A`/`1` No Hander · `E`/`2` Superman · `R`/`3` Heel Clicker · `F`/`4` Can Can · `T`/`5` Tsunami · `W`/`6` Whip
- `G`/`7` Nac Nac · `C`/`8` Cordova · `V`/`9` Indian Air · `B`/`0` Lazy Boy · `N` Cliffhanger · `Y` Kiss of Death
- `M` changer d'ambiance lumineuse (Plein jour, Coucher de soleil, Crépuscule, Aube brumeuse) · `Échap` pause

Les points des figures ne sont accordés qu'après une réception correcte. Le score, le record, la couleur de la moto et le meilleur combo sont conservés dans `localStorage`. Le bouton `♫` coupe ou réactive l'ambiance et le moteur.

## Publier sur GitHub Pages

1. Dans GitHub, ouvre le dépôt **Settings → Pages**.
2. Dans **Build and deployment**, choisis **Deploy from a branch**.
3. Choisis la branche `main`, le dossier `/ (root)`, puis **Save**.
4. Attends la fin du déploiement affiché dans l'onglet **Actions**. L'URL du jeu apparaît dans **Settings → Pages**.

Le dépôt doit être public pour publier avec GitHub Pages sur les offres GitHub Free. Les réglages Pages ne sont pas modifiés automatiquement par ce dépôt.

## Version actuelle

La version actuelle est un jeu de motocross freeride en pleine nature : un sentier de terre sinueux avec virages relevés naturels traverse forêts de pins et bouleaux, canyons rocheux, arches de pierre naturelles, rondins moussus, souches, fleurs sauvages, mesas et montagnes, sans aucun décor de course ni bonus arcade. Les sauts naturels en terre sont répartis régulièrement tous les 45 mètres le long du sentier. La moto dispose d'une fourche directionnelle et d'une suspension ressort-amortisseur, et le pilote articulé (tête, torse, coudes, genoux et déplacement du corps) adapte sa posture en virage, au saut, en figure et à la réception.

## Limites connues

- Le jeu requiert WebGL et une connexion pour charger Three.js depuis jsDelivr.
- Le test visuel dans un navigateur et le réglage réel du déploiement Pages restent à vérifier.
- Les sons sont synthétisés au lancement dans le navigateur; aucun fichier audio externe n'est requis.
- Les paysages et modèles sont générés par le code; aucun fichier d'image externe n'est requis.
