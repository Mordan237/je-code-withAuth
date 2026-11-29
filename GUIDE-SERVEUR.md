# Je Code — mettre en place le serveur de classe (Supabase)

Environ 15 minutes, une seule fois. Après, chaque enseignant crée son compte dans Je Code.

Sans serveur, Je Code fonctionne en **mode démo** : tout reste sur l'ordinateur utilisé
(classe démo : code `DEMO42`, Léa = 🐶 🐱 🦊, enseignant `demo@jecode.local` / `demo1234`).

---

## 1. Créer le projet Supabase

1. Allez sur **supabase.com** → *Start your project* → créez un compte (gratuit).
2. *New project* :
   - **Name** : `je-code`
   - **Database Password** : un mot de passe solide, à noter (vous n'en aurez presque jamais besoin).
   - **Region** : **Canada (Central)** ← important : les données restent au Canada.
   - Plan : **Free**.
3. Attendez 1 à 2 minutes que le projet soit prêt.

## 2. Installer la base de données de Je Code

1. Menu de gauche → **SQL Editor** → *New query*.
2. Ouvrez le fichier `serveur/schema.sql` (dans le dossier de Je Code), copiez **tout** son contenu, collez-le.
3. Cliquez **Run**. Le message « Success. No rows returned » confirme que c'est fait.

*(Facultatif)* Réserver les comptes enseignants aux courriels de votre conseil scolaire :

```sql
update config_serveur set domaines = '{votre-domaine.ca}';
```

## 3. Régler la connexion des enseignants

1. **Authentication → URL Configuration** :
   - **Site URL** : l'adresse de votre Je Code, par exemple `https://votre-nom.github.io/je-code/`
   - **Redirect URLs** : ajoutez la même adresse.
2. **Authentication → Sign In / Providers → Email** : laissez *Email* activé et *Confirm email* coché
   (chaque enseignant confirme son adresse une fois).

## 4. Relier Je Code au serveur

1. **Project Settings → API** (ou *API Keys*) : copiez
   - le **Project URL** (ex. `https://abcd1234.supabase.co`) ;
   - la clé **anon public** (ou **publishable**). ⚠️ Jamais la clé *service_role* / *secret*.
2. Sur GitHub, dans votre dépôt `je-code`, ouvrez `js/config.js` → icône crayon → remplissez :

```js
window.JC_CONFIG = {
  supabaseUrl: 'https://abcd1234.supabase.co',
  supabaseCle: 'eyJhbGciOi...'
};
```

3. *Commit changes*. Une minute plus tard, le bandeau « Mode démo » disparaît de l'accueil.

La clé *anon* est faite pour être publique : la sécurité repose sur les règles de la base
(chaque enseignant ne voit que ses classes ; les élèves passent par des fonctions contrôlées).

## 5. Garder le projet actif (version gratuite)

Supabase met en pause un projet gratuit sans activité pendant une semaine (congés !).
Les données ne sont pas perdues, mais il faut le relancer à la main. Pour l'éviter :

1. Dans GitHub : **Add file → Create new file**, nom : `.github/workflows/garder-supabase-actif.yml`,
   collez le contenu du fichier du même nom fourni avec Je Code, puis *Commit*.
2. **Settings → Secrets and variables → Actions → New repository secret** : créez
   `SUPABASE_URL` et `SUPABASE_CLE` (mêmes valeurs qu'à l'étape 4).
3. Onglet **Actions** → *Garder Supabase actif* → *Run workflow* pour vérifier (coche verte).

GitHub peut désactiver une tâche planifiée si le dépôt n'a eu aucune activité depuis longtemps :
s'il vous envoie un courriel à ce sujet, réactivez-la dans l'onglet *Actions*.
Autre option : le plan payant de Supabase n'a pas de mise en pause.

## 6. Première utilisation

**Enseignant** : Je Code → *Je suis enseignant* → *Créer un compte* → confirmez le courriel → connectez-vous.

1. Créez une classe : vous obtenez un **code de classe** (6 caractères).
2. Onglet *Élèves* : collez les prénoms (un par ligne) → *Imprimer les cartes* (prénom, code de classe, 3 images).
3. Onglet *Planification* : *Ajouter des défis…*, choisissez les dates.
4. Onglet *Résultats* : ★ / ✓ / essais par élève ; cliquez une case pour voir le programme de l'élève.

**Élève** : Je Code → *Je suis élève* → code de classe → son prénom → ses 3 images dans l'ordre.
Il ne voit que les défis planifiés. Ses résultats arrivent chez l'enseignant (ou plus tard, s'il n'y a pas Internet).

---

## Données conservées (à présenter à la direction ou au conseil scolaire)

| Donnée | Où | Qui la voit |
|---|---|---|
| Courriel et mot de passe de l'enseignant (chiffré) | Supabase, Canada | L'enseignant |
| Nom de la classe, code de classe | Supabase, Canada | L'enseignant |
| **Prénom** de l'élève (pas de nom de famille, pas de courriel) | Supabase, Canada | L'enseignant ; les élèves de la classe voient la liste des prénoms en entrant le code |
| Code en images (3 images, comme une carte de bibliothèque) | Supabase, Canada | L'enseignant |
| Défis planifiés, réussites, nombre d'essais, dernier programme | Supabase, Canada | L'enseignant |

Ce qui n'est **pas** envoyé : la voix (mode Voix, reconnue sur l'appareil par défaut), les programmes
libres hors défis, les données des robots. (Comme tout hébergeur, Supabase peut garder des journaux techniques de connexion.)

Fin d'année : *Réglages de la classe → Archiver* (plus de connexion élève) ou *Supprimer* (tout est effacé).

Vérifiez avec votre direction ou le service informatique du conseil scolaire que cet usage respecte
leurs règles sur les renseignements des élèves avant d'inscrire une classe.
