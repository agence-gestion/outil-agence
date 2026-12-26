# Outil agence

Application web pour une agence immobilière : noter les loyers, savoir ce qui revient à chaque
propriétaire, voir les commissions du mois et faire les contrats de bail. Pensée d'abord pour le
téléphone, avec de gros textes et une saisie à la voix.

## Lancer l'outil

1. Installer [Node.js](https://nodejs.org), version LTS (22.12 ou plus).
2. Ouvrir ce dossier dans VS Code, puis le terminal (menu **Terminal > Nouveau terminal**).
3. La première fois : `npm install`
4. Ensuite : `npm run dev`. L'outil s'ouvre dans le navigateur ; `Ctrl + C` l'arrête.

Pour voir la taille d'un téléphone dans Chrome : `F12`, puis `Ctrl + Maj + M`.

## Données

- `npm run dev` ouvre l'outil avec des noms et des montants **inventés**, gardés dans le navigateur.
  Pour repartir de zéro : Réglages > Remettre les données d'exemple.
- Le site en ligne enregistre les vraies données dans **Supabase**, derrière une adresse e-mail et un
  mot de passe. Il lui faut internet.

L'adresse du projet Supabase et sa clé publique (`sb_publishable_…`) sont dans `.env.site`. Elles sont
faites pour être visibles : ce sont les règles de la base (`supabase/migrations`) qui protègent les
données. **La clé secrète (`sb_secret_…`) et le mot de passe ne vont jamais dans ce dossier.**

Le compte se crée dans Supabase (Authentication > Users). Les inscriptions doivent rester fermées
(Authentication > Sign In / Providers).

Supabase gratuit ne fait pas de sauvegarde. Réglages > Télécharger une copie enregistre toutes les
données dans un fichier `.json` : une fois par semaine, à ranger dans un endroit sûr, jamais dans ce
dossier (le dépôt est public).

La voix marche dans Chrome et Edge, avec internet. Le navigateur envoie le son à son service de
reconnaissance (Google pour Chrome) ; l'outil n'enregistre aucun son.

## Connecteur Claude

`supabase/functions/agence` laisse Claude lire trois choses, sans rien pouvoir changer : les loyers pas
encore payés, l'argent à reverser et les gains de l'agence. Claude ne reçoit ni téléphone ni pièce
d'identité.

- Adresse à donner à Claude : `https://nsloafmvocelqhpftmpz.supabase.co/functions/v1/agence`
- Connexion : le compte de l'agence, puis l'écran « Laisser Claude lire vos chiffres ? » (`/autoriser`),
  qui refuse toute autre application que Claude.
- La base refuse toute écriture faite avec cet accès (`supabase/migrations`).
- Réglages Supabase : Authentication > URL Configuration, Site URL
  `https://poule009.github.io/outil-agence` ; Authentication > OAuth Server, activé, chemin
  `/autoriser`, inscription automatique des applications (dynamic registration) activée.
- Après un changement du code : `npx supabase functions deploy agence`.

## Mise en ligne

GitHub Pages publie le dossier `docs` de la branche `main` (Settings > Pages). Après un changement,
`npm run site` recrée ce dossier. Ensuite, l'envoyer avec le reste du code :

```
npm run site
git add .
git commit -m "Ce qui a changé"
git push
```

## Commandes

| Commande               | Rôle                                                                             |
| ---------------------- | -------------------------------------------------------------------------------- |
| `npm run dev`          | Lancer l'outil pendant le développement                                          |
| `npm run check`        | Vérifier le style du code et les types                                           |
| `npm test`             | Tester les calculs                                                               |
| `npm run e2e`          | Tester les parcours (avant la première fois : `npx playwright install chromium`) |
| `npm run build`        | Créer la version finale dans `dist`                                              |
| `npx supabase test db` | Tester les droits d'accès de la base (demande Docker)                            |
| `npm run site`         | Créer la version pour GitHub Pages dans `docs`                                   |

## Organisation du code

- `src/domain` : les règles (loyers, commissions, contrat, voix), sans affichage, testées.
- `src/data` : lecture et enregistrement, dans Supabase ou dans le navigateur.
- `src/ui` : les éléments communs (boutons, champs, listes).
- `src/screens` : les écrans.
- `supabase` : les tables, les droits d'accès et leurs tests, le connecteur Claude.
- `e2e` : les parcours complets et l'accessibilité, dans un vrai navigateur.

## Règles de calcul

- La commission suit le taux du propriétaire, sur le loyer sans les charges. Elle est figée quand
  le loyer est noté : changer le taux ne modifie pas le passé.
- Un versement solde d'abord le mois le plus ancien.
- « À reverser » compte les loyers reçus, moins la commission, pas encore envoyés.

## À confirmer avant de signer un vrai contrat

Le texte du bail est provisoire. La durée de 3 ans, le préavis de 6 mois, la caution de 2 mois et les
frais d'un demi-mois viennent de recherches sur le droit sénégalais, pas d'un juriste.
