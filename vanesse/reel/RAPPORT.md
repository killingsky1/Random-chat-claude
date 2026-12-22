# Vanesse 1 : le vrai papillon en carton

But : un premier objet réel, fait à la main ce soir, qui mesure pour vrai ce que mon calcul suppose. **Rien n'a encore volé : tous les chiffres ci-dessous sont calculés, sauf le poids des pièces et les mesures du PDF.**

## Ce que c'est
Un petit planeur civil de 20 cm : une aile d'une pièce, un corps plié, une pièce de 5 ¢ dans le nez. 8,7 g calculés (le drone Vanesse visé : 7,9 g).

| | poids | d'où vient le chiffre |
|---|---|---|
| aile, 196 cm² | 3,45 g | carton 65 lb, 176 g/m² |
| corps | 1,11 g | même carton |
| colle, ruban | 0,15 g | estimé |
| pièce de 5 ¢ | 3,95 g | Loi sur la Monnaie royale canadienne |

## Ce qui a été calculé
- **Équilibre** (`vlm.py`, réseau de tourbillons sur la vraie forme) : foyer à x = 21 mm, donc centre de gravité à x = 30 mm. Contrôle du programme sur un rectangle : pente 2,90 par radian, théorie 3,02.
- **Lancers** (`lance.py`, 6 degrés de liberté, défauts de main, de pli et d'aile) : 150 lancers par cas. Aucun ne finit sur le dos avec le bon réglage. De 0 à 35 % partent de travers.
- **Deux hypothèses de traînée**, parce que personne ne connaît la bonne pour cette forme :

| | plaque dure | plaque douce |
|---|---|---|
| finesse | 3,2 | 7,4 |
| chute | 1,20 m/s | 0,59 m/s |
| lancer de 1 m | 3,0 m en 0,8 s | 3,6 m en 0,8 s |
| lancer de 2 m | 5,6 m en 1,5 s | 10,7 m en 2,5 s |

## Le test qui tranche
5 lancers d'une hauteur de 1 m, 5 d'une hauteur de 2 m, valeur du milieu de chaque série. La différence enlève l'effet de la poussée de la main.
- finesse = distance à 2 m moins distance à 1 m ; chute = 1 ÷ (temps à 2 m moins temps à 1 m)
- 4,5 ou plus : l'aile vaut celle du drone calculé (4,86). 3 à 4,5 : elle vole, le moteur forcera plus. Moins de 3 : régler d'abord.
- poids × chute = puissance que le moteur devra vraiment fournir (45 à 105 mW calculés).

## Sensibilité (pourquoi régler avec soin)
- pli arrière de 8° au lieu de 5° : finesse 2. Le pli doit rester à 3 mm.
- pièce 4 mm trop en arrière : il cabre et tombe.
- carton coupé dans le mauvais sens du grain : l'aile peut plier. Un cure-dent sous l'avant de chaque aile règle ça.

## L'étape d'après, avec des pièces vendues ici
La pile prend la place du 5 ¢ (4,15 g contre 3,95 g). Planeur à moteur : 12 g, 4,7 m/s, 2,7 à 3,8 g de poussée. Une pile de 150 mAh donnerait 20 à 45 minutes si le moteur tient 3 à 4,7 g par watt. Bitcraze publie 4 à 4,7 g par watt pour ce moteur et cette hélice, et un banc avec une balance à 0,01 g le vérifiera chez toi.

Ce qui n'existe pas encore en magasin : des cellules solaires à 60 g/m². La version « infinie » attend ça ; la version à pile, non.

## Erreurs trouvées et corrigées en route
Calcul d'équilibre faux quatre fois (tourbillons qui traversent le pli, points mal placés, seuil trop grand, bout d'aile inversé), réglé avant le dessin. Patron : appuis d'équilibre au ras du bord, nez trop court, angle impossible à régler une fois collé. Trouvés ensuite par le modèle 3D : il manquait une fente de 11 mm derrière, au milieu (sinon le pli en V et le pli arrière se bloquent) ; pas de colle derrière le pli arrière ; pièce avancée de 1,8 mm, parce que le corps penche sous l'aile.

## Page 3D
« Vanesse 1, le vrai papillon en carton » : le modèle, le montage pas à pas, un lancer simulé et l'onglet « Mesure ton vol » qui donne le verdict. Le modèle ne montre aucune pièce qui se touche mal. La page n'a pas été vue sur un vrai iPhone.

![Le modèle](modele.png)

## Fichiers
`PATRON.pdf` (page 1 à couper, page 2 montage et mesures), `gabarit.py` et `gabarit.json` (la forme), `vlm.py`, `lance.py`, `patron.py`.
