# Stepzero • Pixels du Quest Kit

Pack complémentaire à l'annexe DA. Il habille les cinq cartes MCP sans changer leurs données, états, droits ou actions. Les PNG sont RGBA sur grille native, sans texte peint ni antialiasing. Les sprites et pictos ont un contour sombre d'un pixel. Les deux tuiles sont opaques et n'ont pas de cadre extérieur, pour se raccorder; leurs joints sont sombres.

| Dossier | Assets |
|---|---|
| `worlds/` | 8 glyphes, 16 × 16 : arche cassée (Pre-prep), roche braise (The Grind), porte (Reverse Diet), cerisier (Step Zero), brasero (Lean Bulk), pharaon (Reset), château (Disneyland), marmite (Kitchen). Même boîte de placement. |
| `phase/` | 3 marqueurs 8 × 8 : passé (carré coché), courant (losange), à venir (carré creux). Les libellés et le statut réel restent en HTML. |
| `coach/` | Deux portraits 24 × 24 (neutre et attentif), redessinés d’après l’export fourni du coach du dépôt : bonnet violet, barbe brune, veste violette et fermeture jaune. N’afficher la variante attentive que dans un contexte d’aide déjà présent. |
| `quests/` | 4 icônes 16 × 16 : balance, botte, haltère, feu de camp. Les plats restent dans le pack Kitchen précédent. |
| `crew/` | 4 icônes 16 × 16 : laurier, fanion horizontal, fanion vertical, flamme. Afficher aussi le rang en texte. |
| `grocery/` | 6 icônes 16 × 16 : fruits/légumes, viande/poisson, laitages/œufs, épicerie sèche, surgelés, épices/huiles. Le pictogramme seul ne remplace pas le nom de catégorie. |
| `workout/` | 2 emblèmes 16 × 16 : disque Gym, silhouette No-excuse. |
| `tiles/` | Ardoise Reverse Diet et bronze Lean Bulk, 32 × 32, répétables en X/Y. Pour frise décorative uniquement. |
| `milestone/` | `world-reached-frame.png`, 32 × 32, cadre passeport vide. Poser le glyphe 16 × 16 non redimensionné en `(8,8)`. Afficher seulement un jalon réel; ne pas en faire un bouton de progression. |
| `animation/` | Deux bandes PNG et leurs JSON côte à côte; chacune a un PNG statique de repli. |

## Animations et import

- `animation/save-ack.png` : 64 × 16, 4 cases 16 × 16, `70 / 70 / 90 / 110 ms` (340 ms), une fois après un nouveau succès de sauvegarde confirmé. Sans halo ni confettis. Repli : `save-steady.png` avec le même libellé de statut, sans nouvelle écriture.
- `animation/athlete-day-complete.png` : 192 × 48, 6 cases 32 × 48, `90 / 100 / 100 / 135 / 110 / 200 ms` (735 ms), pivot local `(16,44)` juste sous les chaussures (rang 43). Le sprite normal garde son débardeur clair, son short noir, ses chaussures bleues et son bandeau rouge. Déclencher une fois lors du passage confirmé à « All done », pas en rouvrant une carte déjà terminée. Repli statique : `athlete-day-complete-steady.png`.
- Les rectangles sont `[x, y, largeur, hauteur]` en pixels dans les PNG, origine haut-gauche. Utiliser le voisin le plus proche et un facteur entier. Ne pas faire jouer les deux clips en même temps; garder le texte visible et prévoir `prefers-reduced-motion`.

## Contrôle

`qa/planche.png` montre les icônes sur fonds sombre et clair, aux échelles 1× et 3×, l'ordre des cels, un exemple de tampon assemblé et les raccords de tuiles. La planche est une preuve hors moteur, pas une maquette de carte ni un test dans Claude. Aucun changement du dépôt ou des fonctionnalités.
