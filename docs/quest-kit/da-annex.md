# Quest Kit MCP • Annexe DA pour Fable

**15 décembre 2026 · Refonte visuelle des cinq cartes, fonctionnalités inchangées.** Lis d'abord [le brief Quest Kit v2](brief-v2.md), conservé à l'identique. Puis applique cette annexe à la présentation des cartes. Pour ce lot, la « Creative license » du brief v2 s'applique au graphisme et à la composition, pas à l'ajout d'une carte, d'une interaction ou d'une règle produit. Ne réécris pas le serveur MCP pour cette passe. Si une fonctionnalité du v2 n'existe pas encore, suis le brief de base séparément et distingue ce qui est réel, en démo ou bloqué.

## Une seule famille de cartes

Le rendu doit évoquer le carnet de route de l'athlète Stepzero, pas un mini-jeu ni une capture du site. Reprends d'abord les vrais composants et tokens Stepzero présents dans le dépôt. Construis un même cadre pour les cinq cartes : en-tête compact (titre, contexte, un motif), lignes lisibles sur surface unie, zone d'action stable. Angles droits (rayon `0` pour le cadre, badges et séparateurs), traits nets, un accent par carte. Garde une police de texte lisible et des chiffres tabulaires pour les mesures, durées et classements. Réserve le pixel art aux images; ne transforme ni le texte, ni la vidéo, ni le focus clavier en sprites. Pas de fond plein écran, de texte sur un ciel, de reflets ou de gros halo. Une frise ou une micro-vignette suffit. En hôte clair et sombre, le même accent peut avoir deux variantes; vérifier le contraste du texte (4,5:1 pour le corps) et des contrôles. Ne jamais coder un état par la seule couleur.

**Athlète.** C'est le même personnage qu'en jeu : débardeur clair, short noir, chaussures bleues, cheveux bruns, bandeau rouge, proportions du sprite d'origine. Utilise le costume et la silhouette des PNG, sans les recolorer pour le thème. La version musclée appartient à Disneyland, pas aux cartes de départ. Les atlas usuels ont des cases horizontales de 32 × 48 px, pivot (16,44), dernière ligne d'appui y=43; lire le JSON de chaque pack plutôt que supposer que tous les clips partagent le même pivot. La planche de dos originale est une référence (appui y=47, pivot y=48), pas un remplacement de l'asset en jeu. Découpe au pixel entier, garde les pixels durs (`nearest` / `image-rendering: pixelated`) et teste aux facteurs natifs 1×/2×; recadre ou redessine un mini-glyphe plutôt que de réduire un décor avec filtrage flou.

**Palettes de monde.** Les valeurs ci-dessous sont des prélèvements des PNG, pas des tokens de texte. La [carte de la quête](reference/quest-map.jpg) fixe le lien entre silhouette et monde; le monde actuel et l'ordre des phases viennent du produit, pas de la planche d'art.

| Monde / lieu | Repères d'accent | Motif à reprendre |
|---|---|---|
| Pre-prep | Or du ciel, olive `#545C3D`, terre `#6F644F` | Arche brisée / fanion, lac au soleil bas |
| The Grind | Roche `#423940`, braise `#EC7635` | Cendre, basalte, feu discret |
| Reverse Diet | Ardoise `#39404D`, pierre claire `#535864` | Porte, ouverture séparée |
| Step Zero | Rose `#DB8BAB`, eau `#274D70` | Branche de cerisier, pétale, reflet calme |
| Lean Bulk | Bronze `#AD784D`, pierre `#382B2D` | Relief de l'athlète, brasero |
| Reset | Sable `#BC875D`, grès chaud | Tête de pharaon renversée, dunes |
| Disneyland | Or `#E6BC80`, pierre `#BE8C58` | Château/banquet, athlète musclé à ce stade seulement |
| Cuisine | Bois `#492211`, cuivre chaud, fenêtre au crépuscule | Marmite, planche et assiettes pixel |

**Motion.** Fond et contrôles fixes. Par défaut un seul mouvement décoratif à la fois, court, sans flash et sans modifier la hauteur ou le focus de la carte. Accusé visuel uniquement après un nouveau succès renvoyé par le service concerné, jamais à l'ouverture, en attente, en erreur, à la relecture d'un ancien résultat ou après reconnexion. Idempotent, sans rejeu; le succès reste lisible en texte. En `prefers-reduced-motion`, vue masquée, vieux message du transcript ou asset non chargé, rester statique. Pas d'animation à côté d'une vidéo ou d'un chrono actif. Ne charger que les petits dérivés utilisés par la carte, pas les masters, GIF ou atlas complets si un cel suffit; conserver les fichiers sources en annexe, hors bundle des vues. Le texte et les actions ne dépendent pas de l'art.

## Carte par carte

Chemins relatifs au dossier [`assets/`](assets/). La [planche de contrôle](reference/planche-assets.png) montre les sources utilisées. Elle ne représente pas des cartes intégrées.

| Carte | Composition et réemploi | Ne pas changer |
|---|---|---|
| **Today's Quests** | Un titre, date locale et progression, puis la liste. Monde actif en texte + mini-glyphe; frise fine seulement si elle ne repousse pas les actions. En attendant les glyphes, badge texte et détail fixe de `world-lab/pre-prep/ruin-broken-arch-96x96.png` ou du landmark du monde réel, si lisible. Une pose fixe de `world-lab/athlete/athlete-idle-look-up.png` suffit en en-tête large. | Garder les actions, cibles et résultats distincts : `Not logged` ≠ `0`; saisir les valeurs réelles; conserver la navigation existante vers Training et Meal. Ouverture sans écriture, pas de complétion groupée. La frise ne déverrouille ni ne sélectionne un monde. |
| **Training** | Cartouche basalte/braise à partir de `world-lab/the-grind/dark-rock-32.png`; un cel de `training/athlete-curl-front.png` pour The Grind ou de `training/athlete-burpee-profile-right.png` pour Pre-prep, comme vignette d'ambiance, jamais comme consigne d'exercice. Réserve l'espace aux séries, charges, répétitions, repos et vidéo existante. Pour un jour de repos, une pose calme ou rien. | Ne pas toucher aux variantes Gym/No-excuse, au suivi des séries, au repos, à la reprise de session ou aux clips approuvés. Le chrono n'écrit rien. Pas de remplacement vidéo par le sprite décoratif. |
| **Today's Meal** | Palette bois/cuivre de `kitchen/floor-planks-64.png` et `kitchen/stove.png`; `kitchen/plate-empty-16x8.png` ou une assiette du bon créneau comme motif, sans suggérer un état non confirmé. En vue large, un cel de `kitchen/athlete-stir.png`; `kitchen/athlete-taste-serve.png` est une option de succès ponctuel après un nouveau retour `I cooked it` réussi. Temps et contacts dans `kitchen/athlete-cooking-pivots.json`. | Recettes, quantités, étapes et créneaux du plan réel. Aucune photo alimentaire inventée. Ouverture ≠ plat cuisiné; ne pas afficher un succès avant confirmation; pas de panier ni de coût dans Meal. |
| **Friends** | Tableau de crew à bord carré. Réserver la couleur forte au monde du jalon réellement affiché. Tester le mini-glyphe auprès du nom du monde dans Activity; pour un motif générique, un cel de `later-worlds/sprites/guest-01.png` ou `guest-02.png` uniquement dans l'en-tête, jamais assigné à un membre. | Garder groupe, semaine, Leaderboard et Activity, métrique et droits existants. Aucune photo ni avatar supposé d'une personne. Préserver la revue du texte et du groupe avant l'éventuelle publication prévue par v2; pas de DM ni de données privées supplémentaires. |
| **Stepzero × Carrefour** | Journal de ravitaillement : semaine visible, catégories, quantités alignées et revue des exclusions. Utiliser `kitchen/basket.png` en emblème fixe s'il reste lisible, sinon dessiner un petit panier carré à partir de sa silhouette. Séparer visuellement revue Stepzero et transfert Carrefour. Ne pas fabriquer de logo Carrefour ni transformer les sprites de banquet en photo de produit. | Garder les quantités et exclusions réelles, références et prix vérifiés lorsqu'ils existent, états partiels et fallback liste. Le lien de panier reste un transfert, jamais un achat ni un reçu. Ne pas ajouter de paiement dans Claude ni écrire dans un panier pour une animation. |

## À demander seulement si le dépôt ne les a pas déjà

Ces éléments sont **des besoins identifiés, pas des assets livrés**. Aucun n'est nécessaire pour commencer la refonte ni pour faire fonctionner les cartes.

| À produire | Format et guide | Repli immédiat |
|---|---|---|
| Mini-glyphes des mondes | PNG RGBA 16 × 16 px, un par monde vérifié dans le dépôt, même emprise, silhouette nette à 1× et 2×. Partir des arches, porte, cerisier, relief, pharaon et pierre dorée fournis; pas de texte peint. | Monde en texte; une vignette fixe si elle reste nette. |
| Bandeau de phases | Petits marqueurs PNG 8 × 8 px, séparés par état (courant, passé, à venir) et action inexistante si la frise est informative. Composer le bandeau en CSS/HTML avec labels et ordre venant du produit; pas de bande à ordre figé. | Nom du monde et du stade en texte. |
| Coach pixel | Portrait neutre 24 × 24 px et variante attentive facultative, alpha dur. Valider son identité et le distinguer de l'athlète; pas d'individu réel et pas de nouvelle interface de coach. À afficher seulement avec une aide qui existe déjà. | Aucun portrait; le contenu d'aide reste identique. |
| Accusé de sauvegarde | Strip horizontal 16 × 16 px par case, 4 cels RGBA, lecture unique, par exemple 70/70/90/110 ms. Joint un JSON de rectangles et durées; pas de halo ni de confettis. Dernier cel lisible à 1×. | Coche statique + état texte existant, après retour réussi uniquement. |

## Où chercher dans le ZIP

- `assets/world-lab/` : marche face/profil, idle, settle, repères animés, ciel, ruines et matières Pre-prep, roche/ash/lave de The Grind. Les deux masters recréés et les décors larges servent de référence, pas d'arrière-plan des cartes. Les pompes v3 sont une archive de mouvement, pas la boucle PR #103 du Grind.
- `assets/training/` : curl de face et burpee profil, `athlete-training-pivots.json`.
- `assets/kitchen/` : sprites de cuisine, assiettes, panier, poêle, matériaux et packs de repères. `kitchen-master.png` est le décor de référence; le master modulaire et ses ancrages ne sont pas interchangeables avec lui.
- `assets/later-worlds/` : 26 PNG (atlas, invités, landmarks et masque, pétales, 4 tuiles, 4 ciels et flamme) et `registration.json`. Les ciels opaques à lueur d'horizon, pétales et flamme peuvent orienter la palette; pas d'effet météo obligatoire dans les cartes.
- `reference/` : carte de quête, planche de dos d'origine et planche de contrôle de sélection. Les README de chaque pack décrivent ses sources, formats et repères; leurs dossiers QA historiques ne sont pas du contenu de carte et ne sont pas recopiés ici.

## Ce que Fable doit rendre pour validation

1. Vérifier les composants métier et les assets déjà présents dans le dépôt; réutiliser les mêmes surfaces de données, actions, droits et états. Sortir d'abord Today's Quests en thème clair et sombre, puis décliner la même grammaire sur les quatre autres sans changer les parcours.
2. Montrer les cinq cartes en capture réelle du harnais local, à 320/390 px et sur une largeur bureau représentative. Tester clavier, focus, libellés longs, contraste, zoom et mouvement réduit; les données et actions restent lisibles sans illustration et sans vue étendue. Tester dans Claude si accessible; indiquer explicitement les surfaces non testées.
3. Comparer avant/après sur les fixtures du v2 : vide, attente, succès, erreur, stale et reprise; inclure zéro vs non saisi, repos/vidéo, repas non marqué à l'ouverture, droits du crew et transfert Carrefour partiel. Aucune écriture à l'ouverture, aucun appel métier ajouté par un effet et aucun changement de règle, de permissions ou de paiement. Livrer captures, fichiers UI touchés et liste des nouveaux dérivés exportés, sans déployer.
