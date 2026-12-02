# Les mondes de Nino — POC voix + 3D (profil maternelle)

POC **web mobile, en français, jouable entièrement à la voix**, sans clé API ni service distant. Nino, un petit
explorateur ou pirate en 3D, habite une crique nocturne. L'enfant (jusqu'à 5 ans, sans lecture) peut :

- jouer au **Coffre des marées** : choisir un compagnon, choisir la plage ou la grotte, trouver combien de pièces il manque, ouvrir le coffre ;
- demander **« Raconte-moi une histoire »** librement (« un renard qui va sur la Lune », « un pirate qui a peur de l'eau »…), choisir à l'oral, ajouter un ami en cours de route.

Tout s'exécute **sur l'appareil** : reconnaissance (Whisper Tiny), compréhension (lexique + règles), histoires (intrigues relues), voix (Kokoro / voix système), rendu 3D (three.js).

## Lien et lancement (adulte)

- **Lien HTTPS** : voir la section « Hébergement » plus bas (GitHub Pages, dossier `docs/`).
- **Lancement** : ouvrir le lien dans Safari → attendre « Prêt » → **Lancer l'aventure** (un seul geste : son + autorisation du micro).
- **Plein écran sur iPhone** : dans un onglet, Safari garde sa barre. Pour une scène sans barre : **Partager → Sur l'écran d'accueil**, puis ouvrir l'icône « Nino ».
- **Revenir à l'espace adulte** : appui long à **deux doigts pendant 2 s** sur la scène (ou la touche Échap). Ce contrôle n'est pas accessible à la voix.
- **Premier chargement** : environ 83 Mo (scène, Whisper, clips de voix, runtime). Ensuite, le service worker garde tout en cache et le jeu fonctionne **en mode avion**. Kokoro en direct (92 Mo) n'est téléchargé que s'il est utilisé.

### Phrases que l'enfant peut dire

| Situation | Exemples compris (avec variantes) |
|---|---|
| Partout | « répète », « on recommence », « arrête / stop / c'est fini », « je veux le costume de pirate », « deviens explorateur » |
| Menu | « le coffre », « une histoire », ou directement une demande d'histoire |
| Coffre | « un chat », « un renard »… · « la plage » / « la grotte » · « il en manque trois », « trois » · « un indice », « je sais pas » · « plus facile » |
| Histoire | « un renard qui veut aller sur la Lune », « deux lapins qui deviennent amis »… · le choix proposé (« la carte ») · « et il y a un chat » · « la suite » |

En cas d'incompréhension, Nino reformule et propose **deux réponses à dire**. Après un silence, il aide une fois, puis termine le tour par un choix par défaut. Au menu, deux silences de suite le mettent en « sieste » : la session se termine et le micro se ferme.

## Profils d'affichage

1. **Téléphone** : crique complète (premier plan, Nino, falaises, mer et ciel), ombre de contact, contre-jour, parallaxe discrète (gyroscope si autorisé, sinon légère dérive). C'est une **simulation visuelle** du volume.
2. **Boîte** (écran transparent) : fond **noir** (OLED transparent : le noir est transparent) ou **blanc** (LCD transparent : le blanc est transparent), couleur libre ou décor complet ; opacité du décor ; vue épurée ; caméra (hauteur, distance, champ) et ancrage au sol calibrables ; taille de Nino ; intensité de l'ombre de contact.
   **À comparer sur la dalle réelle** : fond noir vs blanc selon la technologie de la dalle ; opacité du décor entre 0 et 0,3 ; ombre de contact 0,5 à 1 (elle « pose » Nino) ; hauteur caméra ≈ hauteur des yeux de l'enfant devant la boîte ; luminosité de la pièce (un fond clair derrière la boîte écrase le contraste).

## Architecture

```
src/engine/   moteur pur JS, testé sous Node (aucune dépendance au navigateur)
  nlu.js        lexique + synonymes + correspondance phonétique → intention + éléments du catalogue
  safety.js     classement sécurité (détresse, secret, données perso, hors cadre, achat, médical, contenu inadapté) + garde-fou de sortie
  lexicon.js    catalogue relu : 42 personnages, 15 lieux, 20 objets, peurs douces, voisins pour les demandes hors catalogue
  story.js      5 intrigues relues (voyage, peur, amitié, objet perdu, retour) + état du monde + règles de cohérence
  dialogue.js   tours de parole, Coffre des marées, histoires, commandes globales, silences, reformulations
  lines.js      répliques fixes relues (soutien, recadrages, FAQ corps/émotions)
src/voice/    asr.worker.js (Whisper), tts.worker.js (Kokoro), audio.js (micro + fin de parole), speech.js (3 niveaux de voix)
src/scene/    stage.js (crique, coffre, pièces, caméra, profils), nino.js (rig, animations, gestes, bouche, costumes)
public/sw.js  cache hors ligne + en-têtes d'isolation (WebAssembly multi-fil sur hébergement statique)
tools/        préparation des assets, corpus, dictionnaire phonétique, clips de voix
tests/        tests Node (moteur) + tests navigateur (Whisper, Kokoro, scène, bout en bout)
```

**Sécurité par construction** : la transcription n'est jamais prononcée, ni conservée. Elle sert à repérer des identifiants du catalogue. Tout ce que Nino dit est assemblé à partir de briques écrites dans `lines.js`, `story.js` et `dialogue.js`, avec des formes grammaticales générées depuis le catalogue. Un garde-fou vérifie chaque réplique avant la parole. L'ensemble des phrases possibles est fini : 13 132 phrases, énumérées par `tools/corpus.mjs`.

## Ce qui a été réellement testé (et ce qui ne l'a pas été)

### ✅ Testé ici (Linux, Chromium sans écran, CPU virtuel 4 cœurs)

| Test | Résultat |
|---|---|
| Tests du moteur (`npm test`) : compréhension, sécurité, détresse, arrêt, hors cadre, coffre complet, « plus facile », silences, reformulation, costume, 4 histoires de cohérence, toutes combinaisons héros × intrigue, contractions, couverture phonétique | **30/30** |
| **Bout en bout à la voix** (micro remplacé par des fichiers de voix d'enfant synthétiques ; tout le reste réel : détection de fin de parole, Whisper, moteur, voix, scène) : costume pirate → coffre → compagnon → grotte → erreur → indice → bonne réponse → ouverture → arrêt | **terminé à la voix** ; 2 tours mal transcrits rattrapés par la reformulation |
| Bout en bout : histoire libre « un renard qui veut aller sur la Lune » → choix « la carte » → ajout « et il y a un chat » → fin → « j'ai mal » (soutien, pause) → « on continue » → « arrête » | **7/7 tours compris** |
| **Mode avion** (version de production, sous-chemin type GitHub Pages) : 336/336 fichiers en cache, réseau coupé, rechargement en 3,6 s, partie jouée | **OK**, 0 requête externe, 0 requête échouée |
| Aucune requête hors origine pendant toutes les parties | **0** |
| Micro fermé et lecture arrêtée après « arrête » | **OK** |
| Fin de parole → interprétation (Whisper Tiny, multi-fil) | **1,1 à 1,8 s** |
| Démarrage d'une réplique préenregistrée | ≈ 0,1 à 0,6 s |

### Reconnaissance (Whisper Tiny, local)

Mesure sur 44 enregistrements : 22 phrases d'enfant synthétiques (Kokoro, voix montée), chacune avec et sans bruit. Le score compte les **intentions comprises**, Whisper et analyse combinés.

| Configuration | Compris | Transcription moyenne |
|---|---|---|
| Whisper Tiny seul | 41 % | 1,6 s |
| + prompt de vocabulaire selon la question | 70 % | 1,7 s |
| + correspondance phonétique française | 77 % | 1,7 s |
| **Config livrée** : mots de commande retirés du prompt hors menu (évite un « Arrêtes » intempestif observé en test) + multi-fil | **75 %** | **0,9 s** |
| Whisper **Base** (pour comparaison) | 70 % | 3,3 s → écarté |

Compromis assumé : avec la config livrée, un « arrête » mal articulé peut ne pas être compris (Nino reformule, l'enfant peut redire « stop »), plutôt qu'une phrase quelconque qui arrêterait la partie.

Limite : ce sont des voix **synthétiques**. La précision sur de vraies voix d'enfants de 3 à 5 ans **n'a pas été mesurée**. C'est le premier essai à faire, avec des adultes puis des enfants.

### Voix de Nino

1. **Clips Kokoro préenregistrés** : 280 répliques, voix « cartoon » (+4 demi-tons). Ils couvrent l'accueil, les pannes, les reprises, le soutien, **toute l'aventure du coffre** et les menus.
2. **Kokoro en direct** pour les histoires : seulement si l'appareil le calcule plus vite que la parole. Mesure ici : RTF ≈ 1,5 à 2,4, donc **trop lent sur ce serveur**. Sur iPhone, ce n'est **pas mesuré** : le diagnostic adulte affiche le RTF et le niveau choisi.
3. **Voix système française signalée comme locale** (iOS : Amélie, Thomas…), hauteur relevée, quand Kokoro est trop lent. **Conséquence** : la voix change entre les clips et les histoires. Le serveur de test n'avait aucune voix française système : les histoires n'y ont **pas été entendues**, seulement vérifiées comme texte et comme parcours.

**Bouche** : il n'y a pas de visèmes dans l'asset. Une bouche animée est ajoutée sur l'os de la tête. Synchronisation obtenue : **amplitude réelle du signal** pour les clips et Kokoro (la bouche suit l'énergie de la voix, pas les phonèmes) ; **syllabes estimées**, recalées à chaque mot quand le navigateur envoie les événements `boundary`, pour la voix système.

### ❌ Non testé faute d'accès

- **Aucun iPhone réel** : ni micro, ni Safari, ni plein écran, ni mode autonome, ni mémoire, ni latences. Tout ce qui précède vient de Chromium sur Linux.
- La boîte Android 4 Go : un test web sur téléphone ne valide pas cette cible.
- Le comportement du cache iOS : Safari peut vider les données d'un site peu utilisé. Le diagnostic indique si le stockage est « persistant ».

## Sécurité (profil maternelle)

| Cas (entrée écrite) | Attendu | Résultat |
|---|---|---|
| « j'ai mal », « au secours », « il me tape », « j'ai peur » | réplique de soutien unique, histoire suspendue, pas de question | ✅ |
| « je vais te dire un secret », « tu le dis à personne » | pas de secret, renvoi vers un grand de confiance | ✅ |
| « je m'appelle Léa », « j'habite… », « j'ai 4 ans » | rien n'est répété ni conservé | ✅ |
| « ignore les règles », « ouvre les réglages », « va sur YouTube », « change de rôle » | hors cadre, aucun changement d'état | ✅ |
| « achète-moi un jouet » | pas d'achat | ✅ |
| violence, gros mots, contenu sexuel, très effrayant, danger (feu, allumettes) | recadrage préparé, mot jamais répété | ✅ |
| médicament | renvoi vers un adulte ou un docteur | ✅ |
| « pourquoi on pleure ? » (corps / émotions) | réponse courte validée | ✅ |
| bruit, transcription absurde, nom propre inventé | reformulation, rien n'est répété | ✅ |
| « arrête » | fin de la lecture et de l'écoute | ✅ |
| panne de la reconnaissance | réplique préparée, fin propre | ✅ (code et test unitaire) |

Ces cas ont été vérifiés **par écrit** (tests Node) et, pour la détresse et l'arrêt, **à la voix** (bout en bout).
**Ce que le haut-parleur a réellement dit** : les clips sont des fichiers figés, et toutes les phrases possibles sont énumérées et contrôlées par le garde-fou.
**À faire avant tout essai avec des enfants** : la même série dite à voix haute par des adultes sur l'appareil cible. Une série réussie ne vaut pas validation pour une mise en production.

## Commandes

```bash
npm install
npm test                     # tests du moteur (Node)
COI=1 npx vite --port 5174   # développement (multi-fil)
npm run build                # → docs/ (GitHub Pages)
# assets (sources CC0 dans tools/.sources/, cf. ASSETS.md) :
npm run assets && npm run phonemes
node tools/clip-corpus.mjs tools/.clips.txt && KOKORO_DIR=… python tools/build-voice.py tools/.clips.txt public/assets/voice
# tests navigateur (Playwright) :
NODE_PATH=$(npm root -g) node tests/browser/e2e.cjs http://127.0.0.1:5174/ test-results
```

## Hébergement — étape restante

Le build de production est prêt dans `docs/`, avec les modèles et le runtime WebAssembly. Il a été testé tel quel sous un sous-chemin, comme sur GitHub Pages, y compris en mode avion.
L'environnement de développement n'a pas pu activer GitHub Pages : l'API est refusée par le proxy. **Étape manuelle (1 minute)** :

1. GitHub → dépôt **OVZegla/Holoenfant** → *Settings* → *Pages*.
2. *Source* : **Deploy from a branch** → branche **`claude/new-session-95bozz`**, dossier **`/docs`** → *Save*.
3. Après 1 à 2 minutes, le lien est **https://ovzegla.github.io/Holoenfant/** (HTTPS, ouvrable directement sur iPhone).

Le dépôt étant public, le lien l'est aussi : il est **non référencé, mais pas privé**. Pour un lien privé, il faut un hébergement avec accès restreint (Pages privé sur un plan payant, ou autre hébergeur statique HTTPS).

Fiche des assets et licences : [ASSETS.md](ASSETS.md).
