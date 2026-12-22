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

## Vol infini (`infini/` et version « Vol infini » du sandbox)

![Vol infini](images/infini.jpg)

Tout est calculé ou simulé. Rien n'a volé.

**L'idée qui débloque tout** : ce qui empêche un petit drone de voler toujours, c'est le poids de la batterie pour la nuit. Elle reste donc au sol. Le drone vole libre quand le soleil et le vent le portent. Sinon, il attrape en vol un fil de 0,2 mm au bout d'un mât de 2,5 m, et la base le nourrit. Quand le vent dépasse environ 29 km/h, ses hélices font éolienne et c'est lui qui charge la base.

**Le drone** (HYP) : 86 g, ailes de 56 cm (300 cm², pliées en deux de plus), batterie au silicium 10 g, bras qui basculent, électronique 0,25 W.

**Le fil** (HYP) : âme en Dyneema 0,11 mm (grossie depuis, elle était à 0,08 mm) et deux conducteurs 0,08 mm, casse vers 17 N, 36 à 60 m. Pertes calculées (`fil.js`) : à 120 V il ne rend que 55 à 73 %, à 200 V 80 à 84 %. Il faut donc 200 V.

Puissance au drone, au fil, de nuit, pire de 3 vols (`essai_fil.js`, vent à 10 m du sol) :

| Vent (km/h) | 0 | 7 | 14 | 18 | 25 | 29 | 36 | 47 | 54 |
|---|---|---|---|---|---|---|---|---|---|
| Watts (+ = il en fabrique) | -4,6 | -4,9 | -4,2 | -4,0 | -4,8 | +0,6 | +2,7 | +6,5 | +10,1 |

**Seul pendant des jours, météo inventée changeante** (`sandbox/infini.js`, base 300 Wh et 60 W) : 27 jours simulés en 10 essais, 0 pose, 0 choc.

**Une année de vraie météo** (`annee.js`, relevés horaires 2025 d'Environnement Canada, toujours au fil) :

| Station | Plus long vol sans se poser | En l'air | Base qu'il faut |
|---|---|---|---|
| Îles-de-la-Madeleine | 106 jours | 96 % | 600 Wh + 100 W |
| Sherbrooke | 115 jours | 98 % | 1 kWh + 200 W |
| Sept-Îles | 202 jours | 97 % | 1 kWh + 200 W |

Sur une prise de courant : mêmes durées, 20 à 42 kWh par an. Ce qui le force à se poser : le givre surtout (compté large : toute précipitation entre -6 et 0 °C), puis l'orage et le vent de plus de 54 km/h. Le soleil est calculé d'après sa hauteur et le ciel observé, pas mesuré ; à 70 % de ce soleil, 1 kWh + 200 W suffit encore.

**La cavité et la bulle (sonoluminescence)** : simulée dans `bulle.js` (Keller-Miksis). La bulle de 4,5 µm gonfle à 39 µm, s'écrase à 0,85 µm et atteint environ 21 900 K, plus chaud que la surface du Soleil. Mais un écrasement ne contient que 24,5 nJ et 0,0065 % sort en lumière. Une cavité parfaite ne perd rien, mais ne rend jamais plus que le son qu'on y met : pour nourrir le drone il faudrait 169 millions de bulles et 110 kW de son.

**Ce que l'idée donne quand on y met de la lumière** (`cavite.js`) : au bout d'une fibre de verre, une boîte miroir de 6 mm garde la lumière jusqu'à ce que la cellule l'avale : 96 à 99 % captée, contre 70 % pour une cellule nue. Chaîne complète 26 % au lieu de 19 %. Fil sans électricité, 23 % moins de traînée. Prix à payer : 80 à 125 kWh par an, prise de courant obligatoire en hiver, le drone ne peut plus renvoyer d'énergie, et laser de classe 4 si la fibre casse (coupure automatique obligatoire).

**Écarté, avec les chiffres** : bulles comme source, brûleur miniature (2,5 % démontré), vol électrostatique des araignées (environ 2400 fois trop faible), laser à l'air libre (dangereux pour les yeux), ballon (52 cm de diamètre).

**Limites** : le vol libre et l'accrochage au mât sont simulés sans arbres ni oiseaux. 200 V dans un fil fin : il faut une limite de courant et une coupure si l'isolant est abîmé. Usure des moteurs non simulée : 200 jours font 4800 h, bien plus qu'un petit moteur courant. Tension du fil : pointes vers 10 N, casse vers 17 N (HYP). Foudre : il faut descendre avant l'orage.

## Plus loin (`plusloin/` et version « Évolué » du sandbox)

![Évolution et relais](images/evolution.jpg)

Tout est calculé ou simulé. Rien n'a volé.

**Le relais** (`sandbox/relais.js`) : deux drones, deux mâts à 115 m. L'un patrouille libre, l'autre se recharge en volant au fil, puis ils échangent. Aucun ne se pose.

| Météo | Au moins un drone libre | Base, pour les deux |
|---|---|---|
| 1 jour, vent constant 11 km/h | 100 % | 107 Wh/jour |
| 1 jour, vent constant 18 km/h | 100 % (nuit 99 %) | 123 Wh/jour |
| 1 jour changeant, sans grand vent | 99 % (nuit 98 %) | 93 Wh/jour |
| 1 jour changeant, 25 à 32 km/h le soir | 40 % (nuit 13 %) | 11 Wh/jour |
| 3 jours changeants, 3 essais | 56, 66 et 92 % | 27, 25 et 101 Wh/jour |

Dans les 7 essais : 0 pose, 0 choc, 0 batterie vide, écart minimum entre les deux 36 m. Au-delà d'environ 27 km/h au fil, les deux restent au fil : le vent les porte et la base ne donne presque rien.

**L'évolution du corps** (`sandbox/evolue.js`, `plusloin/evolution.js`) : environ 10 000 drones par lignée vivent l'année réelle 2025 à trois stations. Gènes : envergure, surface, cellules, batterie, hélices, épaisseur. Règle : replié, il tient dans une main. 6 lignées sur 6 donnent le même corps, qu'elles partent du hasard ou du premier drone.

| | Premier | Vol infini | Évolué |
|---|---|---|---|
| Masse, envergure | 89 g, 30 cm | 90 g, 56 cm | 86 g, 60 cm |
| Batterie | 25 g | 10 g | 8 g |
| Puissance en vol calme | 5,9 W | 3,1 W | 2,4 W |
| Part de l'année en vol libre (Îles-de-la-Madeleine, Sherbrooke, Sept-Îles) | 34, 37, 38 % | 65, 74, 76 % | 67, 80, 83 % |

« Vol libre » : il se recharge au fil entre deux vols. Ce n'est pas le soleil seul. Contrôle dans le moteur de vol, de nuit, vent 11 km/h : vols de 47 min, soit 75 % du temps utile, contre 77 % prévu en moyenne. La puissance mesurée y est de 2,5 à 3,2 W, un peu plus que prévu. L'évolution améliore nettement le premier concept, mais seulement un peu « Vol infini ».

**Un défaut trouvé en chemin** : ailes ouvertes, le pilote faisait des montagnes russes (vitesse de 0 à 12 m/s) et décrochait 11 à 15 % du temps dans le vent. Un amortisseur de tangage ramène le décrochage à 0 %. « Vol infini » avait le même défaut, il est corrigé aussi. Une première règle d'évolution comptait mal les recharges et donnait un corps trop lourd (148 g) : elle est refaite.

**Zéro pose dans l'année** (`abri.js`) : au lieu de se poser par givre ou orage, il peut attendre en vol sur place sous un toit, au pied du mât, nourri par le fil. 9,1 W au drone. Il faut 1,9 à 3,5 kWh par an et jusqu'à 236 Wh d'un coup, donc une prise de courant. Possible en énergie, déconseillé : se poser à l'abri ménage les moteurs, qui sont la vraie limite.

**Essayé, limité** :

- Deux drones liés par 160 m de fil, sans sol (`duo.js`, `duo_vol.js`, `voyage.js`) : l'un dans le vent fort, l'autre dans le vent faible. Ça marche les nuits très stables (0,4 W au lieu de 2,4 W à 11 km/h), mais ils dérivent avec le vent. Sur l'année réelle, aucun gain : 16 à 21 % en l'air, contre 18 à 22 % seul. La NASA a étudié l'idée pour de grands avions en haute altitude.
- Le vol de l'albatros (`albatros.js`), derrière une crête : 34 % de moteur en moins à 22 km/h, 69 % à 29 km/h, 97 % à 36 km/h. Au ras de la mer : 6 à 11 %. Il dérive aussi de 7 à 18 km/h.
- Le soleil seul, sans fil ni sol : record 12 h. Pas de vol de 24 h sous la météo du Québec à cette taille.

**Limites** : l'année de l'évolution ignore la pente et l'air chaud (prudent), et le sandbox n'a ni arbres ni oiseaux. Les lois de masse, la finesse et la casse du fil sont des hypothèses. L'usure des moteurs n'est pas simulée.

## Limites

- Sandbox : le terrain, le vent et les colonnes d'air sont inventés et réguliers ; le vrai vent change. Pas d'obstacles : il ne voit pas les arbres. Le dépassement du plafond va jusqu'à 136 m au-dessus du sol.

- Aucun prototype : la finesse (3,0 à 4,2) est l'inconnue principale.
- Non compté : effet des écailles, vent, vrillage des ailes, transition pendant l'ouverture, efforts dans les charnières.
- Les écailles du corps sont agrandies sur les images.
- Pas de recherche de brevets complète.
