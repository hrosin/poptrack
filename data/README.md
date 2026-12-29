# Données de Pop'Track

Agenda des battles, sessions et shows de popping. Site statique, installable sur téléphone, consultable hors connexion.

## Mettre à jour les événements

Tout est dans ce dossier ; aucune autre modification n'est nécessaire.

| Fichier | Contenu |
|---|---|
| `events.json` | les événements |
| `meta.json` | salle, jury, têtes d'affiche, format et renommée, par identifiant |
| `trips.json` | trajets en voiture, par coordonnées |
| `transit.json` | prix relevés en train, bus et avion, par identifiant |
| `sync.json` | date de la dernière mise à jour, affichée en haut du site |
| `base.json`, `roads.json` | fond de carte ; s'ils changent, augmenter `VERSION` dans `sw.js` |

Le dépôt est public : ni adresse, ni information personnelle.
