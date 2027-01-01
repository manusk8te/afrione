# FineoPay — intégration AfriOne

## Portée

FineoPay Business API v1, encaissement du devis confirmé (standard et urgent), callback et retour navigateur, reprise d'une demande existante, séparation sandbox/production et reçus idempotents. Jèko reste disponible pour les demandes déjà existantes. Aucun versement, remboursement ou transfert de fonds automatique n'est introduit dans cette version.

Source : [documentation officielle](https://devsandbox.fineopay.com/), y compris le schéma OpenAPI de `GET /transactions/{reference}`.

## Déploiement, impérativement dans cet ordre

1. Créer une branche Git dédiée et une prévisualisation Vercel. Vérifier la structure réelle de `public.jeko_checkouts`, notamment les contraintes de statut et d'unicité et les fonctions existantes `reserve_jeko_link`, `confirm_jeko_checkout`, `get_client_quote`, `start_paid_urgent_dispatch`. Le dépôt n'inclut pas la migration initiale complète de cette table ; une prévisualisation de la migration sur le schéma réel est indispensable.
2. Sur un environnement de test Supabase, appliquer `supabase/migrations/202701010001_fineopay_checkouts.sql` avec une sauvegarde et vérifier les politiques de service. Cette migration est additive, les colonnes existantes sont conservées. Elle doit précéder le déploiement du code : les routes de paiement et de devis lisent la nouvelle colonne `provider`.
3. Sur Vercel **Preview**, configurer les secrets serveur (jamais `NEXT_PUBLIC_*` pour la clé API) :
   - `PAYMENT_PROVIDER=fineopay`
   - `FINEOPAY_MODE=sandbox`
   - `FINEOPAY_BUSINESS_CODE` et `FINEOPAY_API_KEY` de développement
   - `NEXT_PUBLIC_APP_URL` : origine HTTPS de cette prévisualisation, accessible aux callbacks FineoPay.
   - les variables Supabase de l'environnement de test.
4. Redéployer la prévisualisation. Utiliser uniquement des comptes et des missions de test. La route refuse les missions réelles en sandbox, et le mode sandbox est désactivé sur le domaine de production.
5. Valider avec FineoPay une transaction sandbox complète (standard puis urgent). Vérifier que le lien renvoyé utilise l'origine et le chemin documentés, que `data.transaction.description` dans la réponse **authentifiée** correspond exactement au titre du lien créé, que `direction=cashin`, le montant entier en FCFA, `reference` et le statut sont corrects. Le schéma OpenAPI ne garantit pas la présence de `syncRef` dans le GET ; le titre créé inclut donc l'UUID du checkout. Une divergence laisse le paiement en attente de vérification au lieu de déclarer un faux succès.
6. Tester une tentative échouée, un retour sans callback, un callback sans retour, un callback dupliqué, une référence d'une autre demande, un montant différent, l'impossibilité de changer le devis pendant le paiement et la reprise d'un lien Jèko antérieur. Confirmer les conditions marchandes de FineoPay (marketplace, plafonds, frais, disponibilité des canaux et réutilisation/expiration des liens). Les liens réutilisables peuvent recevoir plusieurs règlements : vérifier leur usage unique côté marchand si possible, les doublons en base sont signalés pour rapprochement mais ne sont pas remboursés automatiquement.
7. Avant production : appliquer la migration sur la base de production sauvegardée, seulement après validation sur le schéma réel. Déployer d'abord avec `PAYMENT_PROVIDER=jeko` pour vérifier la régression, puis configurer `FINEOPAY_MODE=production`, clés de production et `NEXT_PUBLIC_APP_URL=https://www.afrioneapp.com`. Activer `PAYMENT_PROVIDER=fineopay` et redéployer en production depuis Vercel. La configuration production est volontairement limitée au domaine canonique et à Vercel Production. Ne jamais activer sandbox en production.
8. Ne pas supprimer les secrets Jèko tant que des demandes Jèko en attente doivent recevoir leur confirmation. En cas d'incident, remettre `PAYMENT_PROVIDER=jeko` et redéployer, sans supprimer immédiatement les tables/colonnes ni les clés FineoPay : les liens FineoPay déjà créés doivent encore être rapprochés.

## Vérification et rapprochement

- Lien émis par l'API backend `POST /api/payment/checkout`, montant calculé et réservé en base, jamais accepté du navigateur.
- Endpoint FineoPay : `POST /api/payment/fineopay/callback`. Les URLs de callback/retour sont fournies à la création du lien.
- Le callback et le statut de retour sont non fiables tant que la transaction n'a pas été vérifiée via `GET /transactions/{reference}`, authentifié avec les clés du même marchand et du même environnement.
- Le titre unique du checkout lie la transaction à son devis ; un succès vérifié est enregistré dans `fineopay_receipts`. Un autre paiement pour la même demande n'avance pas de nouveau la mission.
- La table historique `jeko_checkouts` sert de registre commun aux deux prestataires afin de conserver le verrouillage des devis et les transitions déjà présentes.
- Les paiements de statut `creating` après un résultat API ambigu ne sont pas recréés automatiquement. Rapprocher avec le tableau de bord marchand avant toute intervention.
- Exemples de contrôle administratif (lecture seule dans Supabase SQL Editor) :

```sql
SELECT * FROM fineopay_receipts
WHERE disposition IN ('review', 'duplicate')
ORDER BY received_at DESC;

SELECT id, mission_id, provider_environment, amount, status, redirect_url
FROM jeko_checkouts
WHERE provider='fineopay' AND status IN ('creating','review');
```

Pas de publication automatique des données ci-dessus. Les remboursements et versements aux prestataires sont à traiter séparément, sous réserve d'accord marchand et d'une procédure de rapprochement.

## Tests locaux

```sh
node --test scripts/test-fineopay.cjs
npx tsc --noEmit --incremental false
```

La migration dispose également d'un test PostgreSQL isolé via PGlite (fixture représentative et non copie de la production) :

```sh
npm install --prefix /tmp/afrione-fineo-test --no-save @electric-sql/pglite
PGLITE_MODULE=/tmp/afrione-fineo-test/node_modules/@electric-sql/pglite/dist/index.js node scripts/test-fineopay-sql.mjs
```

Ces tests ne font pas d'appels réels à FineoPay. Validation sandbox avec les clés du marchand indispensable avant activation.
