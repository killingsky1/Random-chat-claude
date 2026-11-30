# SAMARE v3 : calculs de dimensionnement

Concept : une double samare (2 ailes, 2 moteurs). Chaque aile est inspirée de la libellule. En descente, le drone peut passer en « mode graine ».
Code : `modele.py` (modèle physique) et `etude.py` (étude complète). Lancer `python3 etude.py`, puis `python3 graphiques.py`.
Résultats : `resultats/resultats.json` et `resultats/tableau.png`.

## Méthode

- **Modèle de l'aile qui tourne.** On découpe l'aile en tranches et on calcule la poussée et la résistance de chacune (théorie de l'élément de pale). On y combine la quantité d'air poussée (théorie de la quantité de mouvement).
- **Descente et autorotation.** On utilise la courbe empirique de Leishman. La zone où le rotor retombe dans son propre tourbillon (« anneau tourbillonnaire ») est exclue, car la théorie y donne des résultats impossibles.
- **Profil de l'aile.** Plaque mince cambrée à 5 %. C'est le meilleur profil sous Re 70 000 selon Laitone (1997). Après le décrochage, on prend en compte le tourbillon de bord d'attaque.
- **Deux bornes.** L'aile « optimiste » est lisse. L'aile « prudente » a la traînée en plus calée sur une vraie graine d'érable.

### Validation sur la graine d'érable

| | Modèle (prudent) | Mesuré |
|---|---|---|
| Vitesse de descente | 1,22 m/s | 1,0 à 1,1 m/s (labo et terrain) ; 1,2 m/s (*A. palmatum*) |
| Rotation | 17,5 Hz | 16 ± 5 Hz |

Graine utilisée : érable de Norvège, 130 mg, aile de 43 mm et de 12 mm de corde, centre de gravité à 28,5 % de l'envergure.
Limite : une seule espèce, et un Reynolds plus bas (environ 1 500) que celui de SAMARE (environ 40 000).

## Résultats principaux (30 g, batterie 1S 300 mAh)

| Quoi | Aile prudente | Aile optimiste |
|---|---|---|
| Rotation en vol sur place | 5,7 tours/s | 5,7 tours/s |
| Vitesse du bout d'aile | 10,4 m/s | 10,3 m/s |
| Puissance électrique en vol sur place | 3,4 W | 1,6 W |
| **Autonomie en vol sur place** | **17 min** | **36 min** |
| Quadricoptère de même masse (même modèle) | 5,8 W, 10 min | |

- **Calage de l'aile :** le vol le plus économe est à 8°, mais au-dessus de 4 à 6° l'aile ne repart plus en autorotation moteurs coupés. On retient 4° : 18 % de puissance en plus (aile prudente), mais la chute douce reste assurée. Piste à explorer : un calage qui change tout seul quand les moteurs s'arrêtent.
- **Altitude (aile prudente) :** puissance +4,5 % à 1 000 m et +14,5 % à 3 000 m. Le froid sur la batterie n'est pas compté : à mesurer.
- **Montée à 1 m/s :** 7,4 W. Avec 60 % de la batterie, on monte jusqu'à 283 m. La loi limite à 122 m sans permis spécial.

### Vitesse de chute, moteurs coupés (aile prudente / optimiste)

| Masse | Ailes ouvertes | Mode graine |
|---|---|---|
| 30 g | 1,8 / 1,6 m/s | 2,8 / 2,4 m/s |
| 50 g | 2,4 / 2,1 m/s | 3,6 / 3,1 m/s |
| 100 g | 3,3 / 2,9 m/s | 5,1 / 4,3 m/s |

- **Énergie à l'impact (30 g, ailes ouvertes) :** 0,05 J. En chute libre de 10 m, sans frein, ce serait jusqu'à 2,9 J.
- **Le mode graine tombe environ 50 % plus vite que les ailes ouvertes.** Il sert donc à l'atterrissage et au rangement, pas à la descente douce.

### Recharge en descente

Descendre de 122 m rend au mieux 36 J, soit 1 % de la batterie, même à 100 % de rendement. Avec une hélice qui tourne au vent et un moteur en génératrice (30 %, hypothèse), on récupère 0,25 %. C'est négligeable.

### Solaire (cellules sur la partie lisse de l'aile, de 0 à 54 % de sa surface)

- **Le coût en masse :** 54 % de couverture ajoute 14 g. Le ptérostigma doit passer de 0,4 à 3,3 g par aile, parce que les cellules reculent le centre de gravité de la corde.
- **Autonomie en vol (aile prudente) :** été à midi, 17 → 21 min ; équinoxe, aucun gain ; hiver et ciel nuageux, perte (13 et 11 min).
- **Aile optimiste, en été à midi :** le soleil couvre tout le vol sur place. L'autonomie devient illimitée.
- **Recharge au sol, ailes ouvertes au soleil :** 22 min en été, 29 min à l'équinoxe, 57 min en hiver, 2 h 15 par ciel nuageux.

## Conclusions

1. **L'inconnue n° 1, c'est la traînée de l'aile :** elle donne 17 ou 36 min d'autonomie. Premier vrai test : faire tourner une aile sur une balance de cuisine et mesurer la poussée et la puissance.
2. **SAMARE dépense moins qu'un quadricoptère de même masse :** de 1,7 à 3,6 fois moins selon l'aile.
3. **La recharge vient du soleil une fois posé, pas de la descente.** Le cycle utile, comme la libellule qui se chauffe : voler, se poser au soleil ailes ouvertes, repartir.
4. **En vol, le solaire ne paie qu'en plein soleil d'été.** Au Québec l'hiver, il coûte. Couverture recommandée au départ : de 20 à 30 %, à revoir après le banc d'essai.
5. **Masse de 30 à 44 g :** bien sous 250 g, donc pas de certificat de pilote ni d'immatriculation.

## Hypothèses à mesurer (marquées HYP dans le code)

- **Rendements :** moteur et contrôleur 60 % ; pertes de l'hélice 80 % du rendement idéal ; électronique de bord 0,5 W ; batterie utilisable à 85 %.
- **Masses à peser :** carte ESP32-C3, contrôleurs de moteur, nacelle, fils, hélices, mécanisme du mode graine.
- **Cellules solaires :** 22 % de rendement ; 0,49 kg/m² une fois montées (silicium de 150 µm, plus 40 % pour les contacts et le collage).
- **Ciel couvert :** 150 W/m².

## Sources

- **Graine d'érable :**
  - [Maple samara flight is robust to morphological perturbation (2023)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10907639/)
  - [Wind dispersal of natural and biomimetic maple samaras](https://arxiv.org/pdf/2010.12553)
  - [Mesures de samares (2014)](https://link.springer.com/doi/10.1007/s00348-014-1718-4)
- **Profil à bas Reynolds :** [Laitone 1997, Exp. in Fluids](https://link.springer.com/content/pdf/10.1007%2Fs003480050128.pdf)
- **Batteries :**
  - [EMAX 300 mAh](https://www.getfpv.com/emax-300mah-1s-75c-lipo-battery-em2-0.html)
  - [comparatif 1S](https://oscarliang.com/whoop-toothpick-lipo-battery/)
- **Moteurs :**
  - [BETAFPV 0802SE](https://betafpv.com/products/0802se-22000kv-brushless-motors)
  - [T-Motor M0802](https://www.getfpv.com/distribution/tiger-motors/motors/t-motor-m0802-micro-motor-22000kv-25000kv.html)
- **Capteurs et radio :**
  - [Pololu VL53L1X](https://Pololu.com/product/3415)
  - [Makerfabs DWM3000](https://www.tindie.com/products/makerfabs/mauwb_dw3000-chipsetce-version/)
- **Cellules solaires :** [Maxeon Gen III (épaisseur, rendement)](https://www.enfsolar.com/pv/cell-datasheet/1740)
- **Libellule :**
  - [Norberg 1972, ptérostigma](https://link.springer.com/doi/10.1007/BF00693547)
  - [Wang & Russell 2007](https://www.ncbi.nlm.nih.gov/pubmed/17930724)
  - [Mischiati 2015](https://www.nature.com/articles/nature14045)
  - [réflexe de redressement 2022](https://news.cornell.edu/node/324295)
