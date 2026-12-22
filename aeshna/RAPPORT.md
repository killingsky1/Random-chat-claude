# AESHNA : concept v1

Drone à caméra inspiré de la libellule. Il monte ailes pliées, se laisse tomber environ une seconde, ouvre quatre éventails solaires, puis plane moteurs arrêtés. Concept séparé de SAMARE : ici le corps ne tourne pas, donc la caméra reste stable.

## Fichiers

- `modele3d.py` : modèle 3D paramétrique (Blender 5.1). `ouv` règle l'ouverture des ailes, de 0 à 1.
- `rendus.py` : scènes et images. `python rendus.py plane 1600 64 sortie.png`. Une sortie en `.blend` enregistre la scène.
- `mesures.py` : mesure le modèle (dimensions, surface d'aile, jeu entre hélices et ailes), écrit `mesures.json`. À lancer avant l'étude si la forme change.
- `etude.py` : poids, énergie, plané, recharge ; écrit `resultats.json`. Reprend la polaire d'aile de `../samare/modele.py`.
- `aeshna.blend` : la scène « plané ».

## Résultats

| | Valeur | Origine |
|---|---|---|
| Plié, hélices comprises | 17,8 × 16,1 × 6,0 cm | mesuré sur le modèle |
| Envergure ouverte | 29,6 cm | mesuré sur le modèle |
| Surface d'aile, cellules | 142 cm², 58 % couverts | mesuré sur le modèle |
| Jeu hélice-corps, hélice-aile | 4,0 mm ; 5,5 mm en hauteur | mesuré sur le modèle |
| Masse | 82 g | estimé, à peser |
| Vol sur place | 9,4 W, 18 min | calcul |
| Montée de 100 m à 4 m/s | 342 J, 3,4 % de la batterie | calcul |
| Chute avant ouverture | 1,1 s, 6 m, 10,5 m/s | calcul |
| Plané depuis 100 m | 29 à 42 s, 295 à 415 m | calcul, aile prudente / optimiste |
| Solaire pendant ce plané, plein soleil | 30 à 44 J nets | calcul |
| Hélices en génératrices sur 100 m | 21 J nets | hypothèse de 30 % |
| Autonomie en montée + plané | 26 min (nuageux, prudent) à 38 min (soleil, optimiste) | calcul |
| Recharge complète perché | 1 h 47 au plein soleil | calcul |
| Recharge complète en vol | 2 h 44 au plein soleil, air montant de 2,4 à 3,4 m/s ou plus | calcul |

## Sandbox (`sandbox/`)

Page 3D : le drone vole seul, apprend, ou se pilote (manettes tactiles, flèches et W A S D). Pour l'ouvrir en local : `python3 -m http.server` dans `sandbox/`.

- `sim.js` : physique, météo, réflexes, apprentissage. `app.js`, `drone3d.js`, `index.html`, `worker.js` : affichage et entraînement.
- `drone.glb` : modèle léger, produit par `export_glb.py`. `three.min.js` et `GLTFLoader.js` : three.js 0.147, licence MIT.
- Essais : `essais.js` (moteur contre `resultats.json`), `apprend.js`, `securite.js`, `journee.js`, `chutes.js`, tous avec `node`.

Ce qu'il apprend : 8 réglages de pilotage et une carte de l'air qui monte. Ce qu'il n'apprend pas : les réflexes (sol, énergie pour rentrer, coucher du soleil, plafond, vent de plus de 32 km/h).

Durée avant de rentrer, départ à 75 % de batterie, arrêt à 60 min, moyenne de 4 vols jamais vus :

| Météo | Débutant | Après 96 vols |
|---|---|---|
| Réglages de départ (vent 25 km/h, air chaud) | 12 min, 6,8 W | 60 min, gagne 0,6 W |
| Vent sur la falaise, sans air chaud | 10 min, 7,6 W | 60 min, gagne 0,7 W |
| Air chaud, peu de vent | 24 min, 4,6 W | 47 min, 2,2 W |
| Nuageux | 10 min, 8,3 W | 60 min, 0,4 W |
| Aile prudente | 9 min, 8,6 W | 40 min, 2,5 W |
| Vent de 31 km/h | 6 min, 8,4 W | 11 min, 5,5 W |
| Air calme | 15 min, 6,8 W | 17 min, 6,0 W |

Chute de 100 m à 30 m, air calme, plein soleil : ailes (moyenne) 20 s et +19 J nets ; hélices en génératrices 4,7 s et +8 J nets.

Sécurité : 100 vols avec un pilotage au hasard et un vent jusqu'à 32 km/h, 0 choc, 0 panne, 100 retours. Trois fois 36 h seul, 0 choc.

## Limites

- Sandbox : le terrain, le vent et les colonnes d'air sont inventés et réguliers ; le vrai vent change. Pas d'obstacles : il ne voit pas les arbres. Le dépassement du plafond va jusqu'à 136 m au-dessus du sol.

- Aucun prototype : la finesse (3,0 à 4,2) est l'inconnue principale.
- Non compté : effet des écailles, vent, vrillage des ailes, transition pendant l'ouverture, efforts dans les charnières.
- Les écailles du corps sont agrandies sur les images.
- Pas de recherche de brevets complète.
