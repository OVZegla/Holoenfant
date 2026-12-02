# Fiche des assets — Les mondes de Nino (POC)

Tous les fichiers ci-dessous sont **intégrés à la livraison** et servis par le même hébergement HTTPS que l'application.
Aucun n'est chargé depuis un service tiers pendant la partie.

## Personnage principal retenu

| Élément | Auteur | Source (fiche vérifiée, fichier téléchargé) | Licence | Attribution requise | Usage dans le POC |
|---|---|---|---|---|---|
| **KayKit – Character Pack : Adventurers 1.0** — personnage « Rogue » + variante « Rogue_Hooded » (GLB riggé, 76 animations) | Kay Lousberg (kaylousberg.com) | https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 · https://kaylousberg.itch.io/kaykit-adventurers | **CC0 1.0** (fichier `LICENSE.txt` du pack) | Non (crédit donné par courtoisie) | Héros « Nino » : corps, squelette, 16 animations retenues (attente, marche, course, joie, ramasser, s'asseoir, saut, sort…). La tête à capuche = costume **explorateur**. |

**Licence et usages vérifiés** : CC0 = domaine public. Cela couvre le prototype, un futur usage commercial et l'hébergement web de fichiers visibles par le navigateur, sans obligation de crédit.
**Allègement** : 2 armes supprimées, 60 animations retirées, rééchantillonnage → `nino.glb` 759 Ko (source 3,6 Mo), `nino_hood.glb` 62 Ko. Texture atlas 1024² (16 Ko).

## Accessoires, décor et compagnons

| Élément | Auteur | Source | Licence | Attribution | Usage |
|---|---|---|---|---|---|
| **Pirate Kit** (71 modèles) | Quaternius | https://quaternius.com/packs/piratekit.html (téléchargement Google Drive lié depuis la fiche) | **CC0 1.0** (indiqué sur la fiche) | Non | **Tricorne** extrait du personnage « Captain Barbarossa » (triangles de la tête, couleurs de l'atlas) et fixé à l'os `head` de Nino = costume **pirate**. Coffre (découpé en caisse + couvercle articulé), coffre au trésor, pièces, palmiers, rochers, falaises, ponton, petit bateau, tonneau, seau. |
| **Ultimate Animated Animals** | Quaternius | https://quaternius.com/packs/ultimateanimatedanimals.html | **CC0 1.0** (`License.txt` du pack) | Non | Compagnons animés : renard (Fox), chien (Shiba Inu), poney (Horse), lama (Alpaca), biche (Deer). Les autres animaux cités par l'enfant sont racontés à l'oral (étincelles à l'écran). |
| Bouche animée, anneau « à toi de parler », pièces et plateau à trous, cristaux, ciel, mer, étincelles | ce POC (code three.js) | `src/scene/` | — | — | Géométries simples générées par le code (accessoires, pas l'avatar). |

Script de préparation reproductible : `tools/build-assets.mjs` (sources attendues dans `tools/.sources/`).

## Modèles de voix (locaux)

| Élément | Auteur | Source | Licence | Attribution | Usage |
|---|---|---|---|---|---|
| **Whisper Tiny** multilingue, ONNX quantifié int8 (encodeur 10 Mo + décodeur 31 Mo) | OpenAI ; conversion ONNX : onnx-community | https://huggingface.co/onnx-community/whisper-tiny (base : https://huggingface.co/openai/whisper-tiny) | **Apache-2.0** (fiche du modèle de base) | Conserver la mention de licence | Reconnaissance vocale dans un worker WebAssembly. |
| **Kokoro-82M v1.0**, ONNX quantifié int8 (92 Mo) + voix **ff_siwis** | hexgrad ; conversion ONNX : onnx-community | https://huggingface.co/hexgrad/Kokoro-82M · https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX | **Apache-2.0** | Conserver la mention de licence ; la voix française *ff_siwis* provient du corpus **SIWIS** (CC BY 4.0) : créditer « SIWIS French Speech Synthesis Database » | Clips préenregistrés (280 répliques, effet « cartoon » +4 demi-tons) et synthèse en direct si l'appareil est assez rapide. |
| Dictionnaire phonétique français (`public/assets/phonemes-fr.json`) | généré par ce POC avec **espeak-ng** (GPL-3.0) **hors ligne, au moment du build** | `tools/build-phonemes.py` | données générées | — | espeak-ng **n'est pas livré** : seul le résultat (phonèmes des 13 132 phrases possibles) l'est. |

## Logiciels

three.js (MIT) · Transformers.js (Apache-2.0) · ONNX Runtime Web (MIT) · Vite (MIT, outil de build).

## Candidats examinés puis écartés

| Candidat | Lien | Motif |
|---|---|---|
| Quaternius Pirate Kit — personnages Henry / Anne / Captain Barbarossa (CC0, riggés, animations *Wave, Yes, No…*) | https://quaternius.com/packs/piratekit.html | Fichiers accessibles et licence claire, mais visages renfrognés, moins adaptés à des enfants de 5 ans. Gardés comme **solution de secours** ; le tricorne du capitaine est réutilisé. |
| « Pirate clark » — photon (that one larry), CC BY, 6 animations | https://sketchfab.com/3d-models/none-794037e2316a43c190345d3e5ba5c033 | Téléchargement Sketchfab **réservé aux comptes connectés** (API : 401 sans jeton). Aucun compte n'a été créé ni contourné. |
| « Candy Pirate » — Casey DeDore, CC BY, 4 animations | https://sketchfab.com/3d-models/none-c5dc69dcbc2e4f098585d50c4ae33a71 | Même blocage (compte Sketchfab requis). |
| Mixamo, Fab, BlenderKit | — | Connexion à un compte requise : non disponible dans l'environnement de développement. |
| Voix Piper (fr_FR siwis / tom / upmc / gilles) | https://huggingface.co/rhasspy/piper-voices | Écartées à la demande du commanditaire (rendu jugé peu agréable) ; *tom* est en outre sous licence AGPL. |

Aucun personnage sous franchise, aucune imitation d'Ary. Rien n'a été acheté.
