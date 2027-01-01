# AfriOne — audit fonctionnel du 1er janvier 2027

## Périmètre et décisions
Cette révision rétablit l'accueil, les composants et les styles de main
(08759cc5), sur la branche de prévisualisation existante. Le premier
redesign reste dans l'historique mais ne fait pas partie du résultat.
Aucune migration, aucune transaction réelle, aucune fusion avec main.

## Corrections
- Diagnostic accessible avant connexion, texte conservé dans le sessionStorage
  de l'onglet lors du passage à l'authentification ; l'analyse et les photos
  restent réservées aux comptes connectés. Un brouillon de visiteur utilise une
  clé distincte du brouillon utilisateur existant. Une confirmation email dans
  un autre onglet ne garantit pas de récupérer ce brouillon.
- Réservation : sélection et transmission de la commune réelle ; refus API
  si elle manque sur une création directe ; reprise de la mission ouverte
  la plus récente ; suppression du bouton Message redondant.
- Annuaire : les profils de démonstration sont masqués dans l'interface
  publique et accessibles aux comptes de test identifiés par app_metadata.
  Ce changement d'interface n'est pas une restriction d'accès au RPC public.
- Connexion : retour à la fiche, à la conversation, au suivi ou aux espaces
  client/artisan et KYC, au lieu de renvoyer au diagnostic.
- Messages : clé UUID propre à l'envoi, réutilisée en cas d'échec réseau ;
  mêmes textes distincts autorisés, retry idempotent, contrôle côté serveur
  du propriétaire de la clé. Pas de préremplissage après un échange texte,
  préservation du texte en cas d'échec, défilement automatique près du bas.
  La protection anti-spam existante demeure ; pagination et accès aux anciens
  messages à auditer séparément.
- Annulation : suppression de la promesse de remboursement automatique.
  Suppression des contacts manifestement fictifs, des liens légaux qui
  pointaient vers la FAQ et des délais/chiffres promotionnels non établis.
  Les textes légaux et les vrais contacts doivent être fournis avant lancement.

## Tests reproductibles (aucune écriture externe)
```sh
node --test scripts/test-ux-2027.cjs scripts/test-auth-recovery.cjs scripts/test-client-journey.cjs scripts/test-diagnostic-policy.cjs scripts/test-diagnostic-route.cjs scripts/test-materials-requests.cjs scripts/test-payment-simulation.cjs
```
32 tests réussis, avec dépendances externes simulées. Deux anciens mocks
ont été mis à jour pour refléter les contrats existants (neq et is_test) ;
un test supplémentaire interdit la simulation sur une mission réelle.
Ces tests vérifient les routes et la matrice de rôles, pas la réelle base
de données ni les interactions dans un navigateur authentifié.

## Avant fusion
1. Ouvrir la preview Vercel avec un compte habilité (protection active).
2. Réactiver/configurer AfriOne Test et utiliser deux comptes fictifs isolés.
3. Vérifier sur mobile et desktop : description avant connexion, retour
   après connexion, commune, réservation, artisan accepte, deux messages
   envoyés/reçus, devis, simulation, suivi et clôture. Vérifier le refus
   d'accès à un tiers et le comportement en connexion dégradée.
4. Fournir les liens légaux et les coordonnées réelles.
5. Valider visuellement les propositions ci-dessous. FineoPay reste un
   chantier distinct dans le PR #2.

## Propositions ergonomiques à discuter (non intégrées)
- Dans une conversation, deux onglets : Discussion et Mission. L'onglet
  Discussion conserve le fil et son compositeur. Mission regroupe le
  diagnostic, le devis, le suivi et les actions correspondant au rôle.
- Variante : fil unique et bandeau compact indiquant le statut et la seule
  prochaine action utile, détails accessibles sur demande.
- Raccourci Missions / Messages visible dans les espaces authentifiés.
  Ne pas ajouter de navigation mobile persistante avant validation.
- Conserver le logo, groupes typographiques, orange AfriOne (#E85D26),
  visuels métiers et tous les parcours existants.
