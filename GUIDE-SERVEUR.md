# Je Code — mettre en place le serveur de classe (Supabase)

Environ 15 minutes, une seule fois. Après, chaque enseignant crée son compte dans Je Code.

Sans serveur, Je Code fonctionne en **mode démo** : tout reste sur l'ordinateur utilisé
(classe démo : code `DEMO42`, Léa = 🐶 🐱 🦊, enseignant `demo@jecode.local` / `demo1234`).

---

## Mise à jour (version 2.4 : micro:bit)

Même démarche : **SQL Editor → New query**, collez **tout** `serveur/schema.sql`, puis **Run**.
Cela ajoute l'environnement « micro:bit » aux méthodes permises et le contrôle des langages MakeCode
(le serveur refuse un projet micro:bit en Python si Python n'est pas permis à l'élève).
Si vous aviez déjà coché une liste de méthodes pour la classe, cochez **micro:bit** dans
*Réglages de la classe* pour l'ouvrir à vos élèves. L'école doit permettre le site `makecode.microbit.org`.

## Mise à jour (version 2.1 : profils élèves, emoji, projets, travail en équipe)

Si votre serveur est déjà installé : **SQL Editor → New query**, collez de nouveau **tout** le fichier
`serveur/schema.sql` (nouvelle version), puis **Run**. C'est sans danger : les classes, élèves et
résultats existants sont conservés ; seules les nouvelles colonnes, tables et fonctions sont ajoutées.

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

1. Toujours dans **SQL Editor**, cliquez *New query* (une nouvelle page vide, après avoir lancé le schéma).
2. Collez la ligne ci-dessous en remplaçant `votre-domaine.ca` par ce qui suit le **@** dans votre courriel professionnel.
3. Cliquez **Run**.

```sql
update config_serveur set domaines = '{votre-domaine.ca}';
```

Pour plusieurs domaines : `'{domaine1.ca,domaine2.ca}'`. Pour tout réouvrir : `'{}'`.

## 3. Régler la connexion des enseignants

1. **Authentication → URL Configuration** :
   - **Site URL** : l'adresse de votre Je Code, par exemple `https://votre-nom.github.io/je-code/`
   - **Redirect URLs** : ajoutez la même adresse.
2. **Authentication → Sign In / Providers → Email** : laissez *Email* activé, puis **décochez « Confirm email »** et enregistrez.

   Pourquoi : le service de courriel gratuit de Supabase n'envoie des courriels qu'aux membres de votre
   équipe Supabase (2 par heure au maximum). Avec « Confirm email » coché, vos collègues ne recevraient
   jamais le courriel de confirmation et ne pourraient pas créer leur compte.
   Sans confirmation, l'enseignant est connecté dès la création de son compte. Pour limiter qui peut
   s'inscrire, utilisez la restriction de domaine de l'étape 2.

   *Mot de passe oublié* : avec le service gratuit, seuls les membres de votre équipe Supabase reçoivent
   le courriel. Pour vos collègues, deux options : ajouter un service de courriel (Authentication →
   Emails → SMTP Settings, ex. Brevo ou Resend, gratuits pour de petits volumes), ou réinitialiser leur
   mot de passe vous-même dans Authentication → Users.

`Connect` (en haut du projet) sert seulement à lire l'adresse et la clé : il n'y a rien à y régler.

## 4. Relier Je Code au serveur

1. Dans votre projet Supabase, cliquez sur le bouton **Connect** en haut de la page. Copiez :
   - le **Project URL** (ex. `https://abcd1234.supabase.co`) → c'est `supabaseUrl` ;
   - la clé **publishable** (commence par `sb_publishable_…`) ou, sur un projet plus ancien,
     la clé **anon public** (longue, commence par `eyJ…`) → c'est `supabaseCle`.
   Toutes les clés sont aussi dans **Project Settings** (roue dentée) → **API Keys**.
   ⚠️ Jamais la clé **secret** (`sb_secret_…`) ni **service_role**.
2. Sur GitHub, ouvrez votre dépôt `je-code` (github.com/votre-nom/je-code) :
   - dans la liste des fichiers, cliquez sur le dossier **js**, puis sur **config.js** ;
     (ou appuyez sur la touche **T** et tapez `config.js`) ;
   - si `config.js` n'existe pas, c'est que le dépôt contient une ancienne version : déposez d'abord
     le contenu du dernier `je-code.zip` (Add file → Upload files) ;
   - cliquez sur l'**icône crayon** (Edit this file) en haut à droite du fichier, puis remplissez :

```js
window.JC_CONFIG = {
  supabaseUrl: 'https://abcd1234.supabase.co',
  supabaseCle: 'sb_publishable_...'   // ou 'eyJhbGciOi...' (ancienne clé anon)
};
```

3. *Commit changes*. Une minute plus tard, le bandeau « Mode démo » disparaît de l'accueil.

La clé *anon* est faite pour être publique : la sécurité repose sur les règles de la base
(chaque enseignant ne voit que ses classes ; les élèves passent par des fonctions contrôlées).

## 5. Garder le projet actif (version gratuite)

Supabase met en pause un projet gratuit sans activité pendant une semaine (congés !).
Les données ne sont pas perdues, mais il faut le relancer à la main. Pour l'éviter :

1. Dans GitHub, sur la page de votre dépôt : **Add file → Create new file**.
   Dans la case du nom, tapez exactement : `.github/workflows/garder-supabase-actif.yml`
   (les `/` créent les dossiers automatiquement). Collez ce contenu, puis *Commit changes* :

```yaml
# Je Code — garde le projet Supabase gratuit actif (il se met en pause après une semaine sans activité).
# Appelle la fonction ping() du serveur tous les 3 jours.
# Secrets à créer dans GitHub : Settings → Secrets and variables → Actions → New repository secret
#   SUPABASE_URL  (ex. https://abcd1234.supabase.co)
#   SUPABASE_CLE  (la clé « anon public » ou « publishable », la même que dans js/config.js)
name: Garder Supabase actif
on:
  schedule:
    - cron: '17 13 */3 * *'
  workflow_dispatch:
jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - name: Appeler ping()
        env:
          URL: ${{ secrets.SUPABASE_URL }}
          CLE: ${{ secrets.SUPABASE_CLE }}
        run: |
          curl -fsS -X POST "$URL/rest/v1/rpc/ping" \
            -H "apikey: $CLE" -H "Authorization: Bearer $CLE" \
            -H "Content-Type: application/json" -d '{}'
```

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
| Emoji choisi par l'élève | Supabase, Canada | L'enseignant ; les camarades (liste des prénoms, projets en équipe) |
| Projets de l'élève (titre, programme, dates, statut, membres de l'équipe) | Supabase, Canada | L'élève et les camarades invités dans ce projet ; l'enseignant |

Ce qui n'est **pas** envoyé : la voix (mode Voix, reconnue sur l'appareil par défaut), les programmes
libres hors défis, les données des robots. (Comme tout hébergeur, Supabase peut garder des journaux techniques de connexion.)

Fin d'année : *Réglages de la classe → Archiver* (plus de connexion élève) ou *Supprimer* (tout est effacé).

Vérifiez avec votre direction ou le service informatique du conseil scolaire que cet usage respecte
leurs règles sur les renseignements des élèves avant d'inscrire une classe.
