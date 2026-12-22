# Vanesse : un papillon de 8 grammes qui vit de la lumière

Petit drone civil d'observation. Repris de zéro : l'ancien (AESHNA, 60 cm, rechargé sur un fil ou un mât) reste intact dans `aeshna/`.

**L'idée.** Au lieu de grossir le drone pour porter plus de batterie, on le rapetisse jusqu'à ce que la lumière suffise. À la taille d'une main, le plein soleil donne 3,0 W et le vol en coûte 0,22 W : 14 fois plus. Elle vole dès environ 71 W/m², un ciel gris. Au-delà de 30 cm, grossir ne rapporte presque plus rien.

| | |
|---|---|
| Ailes ouvertes | 20 cm x 14 cm (la main de référence fait 19 cm) |
| Masse | 7,9 g, dont batterie 3,6 g (300 Wh/kg, 3 888 J), deux moteurs de 0,35 g |
| Ailes | 4, indépendantes, 159 cm² mesurés sur le dessin, 83 % couverts de cellules |
| Cellules | 22 %, 60 g/m² posées (hypothèse), en écailles d'environ 4 mm qui se chevauchent |
| Hélices | 2 x 62 mm, derrière les ailes, repliées quand elle est posée |
| Yeux | 2 caméras 160 x 120, 3 capteurs d'horizon, antennes qui sentent le vent |

## Ce que chaque animal donne

| Animal | Fait trouvé | Dans Vanesse |
|---|---|---|
| Belle-dame (*Vanessa cardui*) | grande migratrice, plane beaucoup | forme, taille, ailes qui se ferment |
| Écailles de papillon | sans elles, un papillon grimpe 38 % moins bien | cellules en tuiles : l'aile plie sans les casser |
| Papillon noir | trous minuscules : +90 % de lumière absorbée de face, jusqu'à +200 % de côté | surface des cellules (pas compté dans les calculs) |
| Libellule | 4 ailes commandées séparément, nervures en plis | 4 muscles d'aile, nervures-tubes qui sont aussi les fils |
| Graine d'alsomitra | 13 cm, 0,2 g, plane seule sans pilote, finesse 3 à 4,6 | stabilité sans moteur ni cerveau |
| Papillon de nuit | duvet isolant | batterie au chaud l'hiver |
| Martinet noir | 10 mois sans se poser | le but |

Ce qui existe déjà et prouve l'échelle : CoulombFly (Chine, 2024), 4,2 g et 20 cm, a volé une heure au soleil, mais guidé par des rails, sans pilotage ni batterie. L'université de Linz a fait voler un quadricoptère de la taille d'une paume avec des cellules souples de 44 W/g. Personne, à ma connaissance, n'a réuni la batterie, le pilotage appris et les nuits posées dans 8 g.

## Ce qui a été vérifié

1. **Le modèle contre la nature.** Finesse calculée : monarque 4,2 (mesuré environ 4), alsomitra 4,6 (mesuré 3 à 4,6).
2. **Deux calculs séparés.** Moteur coupé et sans pilote, elle se redresse et plane à 0,72 à 0,77 m/s de descente ; l'autre calcul donnait 0,67 à 0,68.
3. **Elle apprend à voler de zéro.** 32 réglages de cerveau au hasard, on garde les meilleurs. Première génération : 31 chutes sur 32. Dans l'école du sandbox, 7 départs sur 8 donnent en 24 générations un cerveau qui réussit 23 ou 24 vols sur 24. Le huitième restait bloqué ; l'école repart maintenant d'une autre lignée quand ça arrive.
4. **Examen du cerveau livré** (`examen.js`, 24 vols de 25 s par vent, vents jamais vus) : 0 chute sur 216 vols.

| Vent (km/h) | 0 | 7 | 11 | 14 | 18 | 22 | 25 |
|---|---|---|---|---|---|---|---|
| Puissance (mW) | 216 | 239 | 264 | 290 | 316 | 339 | 359 |
| Retournée puis rattrapée | 0 | 0 | 0 | 0 | 0 | 0 | 1/24 |

   Avec un air plus brassé (30 %) : retournée 2/24 à 18 km/h, 7/24 à 25 km/h, toujours sans tomber. Limite retenue : 25 km/h.
5. **Sa vie seule dans la clairière** (`essai_vie.js`) : au début, 22 chocs contre des arbres. Trois défauts corrigés (marge en hauteur, montée sous la couronne, rayon de virage oublié). Après : 0 choc en 7 périodes de l'année, 7 h de vol simulé.
6. **L'année 2025 réelle**, heure par heure (vent, pluie, givre, orage relevés ; soleil calculé). Deux programmes séparés donnent les mêmes chiffres à 1 point près.

| % de l'année en l'air / plus long vol | Îles-de-la-Madeleine | Sherbrooke | Sept-Îles |
|---|---|---|---|
| Prudent (rendement 20 %, déjà mesuré sur 4 g) | 28 % / 17 h | 41 % / 17 h | 46 % / 17 h |
| Visé (rendement 35 %) | 34 % / 21 h | 50 % / 19 h | 55 % / 20 h |
| Audacieux (35 % et batterie 420 Wh/kg) | 37 % / 25 h | 55 % / 22 h | 61 % / 29 h |

   Elle n'a jamais besoin d'une prise. Dans le cas visé, elle vole 88 à 91 % des heures de jour où le temps le permet.

## Corrigé en route

- J'avais annoncé 202 h de vol d'affilée : c'était dans un air parfaitement calme. Avec les rafales et les virages, c'est 17 à 29 h.
- Tomber ailes ouvertes pour se recharger ne rapporte presque rien à cette taille : 100 m de haut valent 7,7 J, soit 35 secondes de vol. La lumière fait tout.
- Les ailes dessinées étaient plus petites que prévu (136 cm² au lieu de 170). Élargies à 159, puis tous les examens refaits avec cette surface.

## Ce qui n'est pas prouvé

- Rien n'est construit. À mesurer d'abord : **un moteur de 0,35 g avec hélice de 62 mm à 35 % de rendement**, et **des cellules à 22 % posées à 60 g/m²**.
- La nuit entière en vol n'est pas atteinte : la batterie tient environ 5 h.
- Elle ne vole pas sous la pluie, dans le givre, l'orage, ni au-dessus de 25 km/h. Aux Îles, le vent la cloue un tiers de l'année.
- Se percher : l'approche est volée par le cerveau appris ; la dernière seconde (agripper la branche) est une trajectoire dessinée, pas encore apprise.
- Dans la simulation, elle connaît la position des arbres à moins de 20 m. Le calcul qui les verrait dans l'image des caméras n'est pas fait.
- Loi : un drone de moins de 250 g ne demande ni immatriculation ni certificat de pilote au Canada, mais il ne doit jamais mettre en danger un avion ou une personne.

## Refaire

`node examen.js poids.json 0,2,3` ; `node essai_vie.js 172 120 60` ; `node essai_ecole.js 3 24` ; `node vraie_annee.js` ; `python formes.py`, `python rendus.py vol 1600 56 images/vol.jpg` (Blender 5.1 en module `bpy`), `python planche.py`, `python exporte.py`. Page : ouvrir `sandbox/index.html` par un petit serveur local.

## Sources

- CoulombFly : https://heise.de/-9804694 et https://petapixel.com/2024/08/02/scientists-develop-tiny-solar-powered-drone/
- Cellules souples de Linz, 44 W/g : https://research.jku.at/de/publications/flexible-quasi-2d-perovskite-solar-cells-with-high-specific-power/
- Papillon noir et lumière : https://www.kit.edu/kit/english/pi_2017_153_butterfly-wing-inspires-photovoltaics-light-absorption-can-be-enhanced-by-up-to-200-percent.php
- Écailles et vol : https://physicstoday.aip.org/quick-study/microscopic-scales-enhance-a-butterflys-flying-efficiency
- Alsomitra : https://www.researchgate.net/publication/361222417_The_flight_of_Alsomitra_macrocarpa
- Martinet noir, 10 mois : https://www.nationalgeographic.com/animals/article/swift-bird-10-month-migration
- Batteries 450 à 500 Wh/kg : https://dronelife.com/2026/09/02/amprius-drone-battery-longer-flights-500-wh-kg/
- Caméra de 0,25 g : https://washington.edu/news/2020/07/15/robotic-camera-backpack-for-insects/
- Règles canadiennes : https://tc.canada.ca/fr/aviation/securite-drones/apprenez-regles-avant-piloter-votre-drone/utiliser-votre-drone-facon-securitaire-legale
- Météo 2025 : relevés horaires d'Environnement et Changement climatique Canada
