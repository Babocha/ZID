![ZID : avance chaque jour avec Mmi Lhaja](docs/fr/banner.webp)

<p align="center"><b><a href="../../releases/latest">Télécharger pour Windows</a></b> &nbsp;·&nbsp; <a href="README.md">Read this in English</a></p>

« ZID », c'est « continue, avance » en darija. **Mmi Lhaja**, une petite grand-mère marocaine, te dit quoi faire maintenant, te le rappelle, et te félicite de vive voix quand tu as fini ta journée. Elle peut être douce, taquine ou stricte. C'est toi qui choisis.

![L'écran Aujourd'hui, avec Mmi Lhaja](docs/fr/today.webp)

## Ce que ZID fait

- **Aujourd'hui** : la prochaine tâche, et rien d'autre à décider.
- **Planning** : ta semaine, ton calendrier et ta semaine type.
- **Défis** : un défi pour le mois, avec un objectif final.
- **Progression** : ta série de jours et tes résultats par catégorie.
- **Notes** : des post-it à poser sur le bureau, avec rappel.
- **Arrêt du PC** : éteindre ou mettre en veille à l'heure que tu veux.

À activer si tu veux :

- **Prières** : horaires selon ta ville, mosquées proches et adhan.
- **Douaas** : selon le moment de la journée.
- **Sadaqa et épargne** : donner un peu, et mettre de côté pour tes projets.
- **Poids** : ta courbe, une fois par semaine.

## Aperçu

| Mode sombre | Planning |
|---|---|
| ![Mode sombre](docs/fr/dark.webp) | ![Planning](docs/fr/week.webp) |

| Progression | Notes |
|---|---|
| ![Progression](docs/fr/progress.webp) | ![Notes](docs/fr/notes.webp) |

| Prières | Sadaqa et épargne |
|---|---|
| ![Prières](docs/fr/prayers.webp) | ![Sadaqa et épargne](docs/fr/giving.webp) |

## Installer (Windows 10 et 11)

1. Va dans [**Releases**](../../releases/latest) et télécharge le fichier `ZID-Installation-….exe`.
2. Ouvre le fichier.
3. Windows peut afficher un avertissement, car l'application n'est pas signée. Clique sur **Informations complémentaires**, puis **Exécuter quand même**.

Ensuite, quand une nouvelle version sort, un bouton **Mise à jour** apparaît dans ZID avec ses nouveautés. Rien ne s'installe sans ton clic.

## Tes données

Tes tâches, tes notes et tes réglages restent sur ton PC. Pas de compte, pas de publicité, pas de suivi.

ZID utilise Internet seulement pour :

- demander à GitHub s'il existe une nouvelle version, et la télécharger si tu cliques ;
- le module Prières, si tu l'actives : trouver ta ville et les mosquées proches (OpenStreetMap), et télécharger la voix de l'adhan.

## Pour les développeurs

Il faut [Node.js](https://nodejs.org) 22 ou plus récent.

```
npm install
npm start       # lancer l'application
npm test        # lancer les tests
npm run dist    # créer l'installateur Windows
```

ZID est fait avec Electron et du JavaScript simple, sans framework. La logique est dans `src/core/`, les écrans dans `src/renderer/`.

Une idée ou un problème ? Ouvre une [issue](../../issues).

## Sources et licences

- Le code est sous licence [MIT](LICENSE).
- Mmi Lhaja (images, voix) et le logo font partie de l'identité de ZID et ne sont pas couverts par la licence MIT. Images créées avec Gemini, voix créée avec ElevenLabs.
- Douaas : Hisn al-Muslim et le Coran. Le sens en français et en anglais est une aide, pas une traduction officielle.
- Horaires de prière : [adhan-js](https://github.com/batoulapps/adhan-js) (MIT)
- Voix de l'adhan : elles viennent du projet GitHub [abodehq/Athan-MP3](https://github.com/abodehq/Athan-MP3). Merci à lui. ZID les télécharge à la demande.
- Lieux : © les contributeurs d'OpenStreetMap
- Icônes : Lucide (ISC). Police : Inter (OFL).
