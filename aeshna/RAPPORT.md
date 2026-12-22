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

## Limites

- Aucun prototype : la finesse (3,0 à 4,2) est l'inconnue principale.
- Non compté : effet des écailles, vent, vrillage des ailes, transition pendant l'ouverture, efforts dans les charnières.
- Les écailles du corps sont agrandies sur les images.
- Pas de recherche de brevets complète.
