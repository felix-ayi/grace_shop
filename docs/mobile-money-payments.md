# Paiements TMoney et Flooz

SMART BOUTIQUE utilise PayGate Global pour initier et vérifier les paiements mobiles TMoney et Flooz.

## Configuration

Définir côté serveur (jamais dans le navigateur) :

- `PAYGATE_GLOBAL_API_TOKEN` : jeton API du compte marchand PayGate.
- `PAYGATE_GLOBAL_API_URL` : URL de base, par défaut `https://paygateglobal.com/api`.

Exécuter ensuite `npm run db:deploy` puis redémarrer l’application. La migration crée les intentions de paiement et leur état de rapprochement.

## Parcours

1. Le caissier sélectionne TMoney ou Flooz et saisit le numéro du client.
2. Le serveur recalcule le total depuis les prix enregistrés en base, vérifie le stock, les remises et la session de caisse, puis crée une intention unique.
3. Le serveur demande le paiement à PayGate.
4. La caisse interroge le serveur, qui vérifie le statut directement auprès de PayGate. Un retour navigateur ou une notification client ne valide jamais une vente.
5. La vente et la sortie de stock ne sont créées qu’après confirmation du prestataire.

Les paiements mixtes avec une partie TMoney/Flooz ne sont pas activés dans cette première version. Les paiements mixtes en espèces restent gérés par la caisse.

## Mise en production

La documentation API complète de PayGate est privée et doit être comparée aux routes et champs actuellement affichés dans le compte marchand avant le déploiement. PayGate ne fournit pas de sandbox selon les informations publiques consultées : faire d'abord un essai de faible montant sur un numéro de test contrôlé, puis rapprocher le relevé marchand. Les réponses de statut doivent être validées en environnement réel avant d'autoriser les ventes à grande échelle.

Si le prestataire confirme le paiement mais que la vente ne peut plus être enregistrée (par exemple stock devenu insuffisant ou caisse fermée), l'intention passe en `REVIEW_REQUIRED`. Le logiciel n'émet alors aucun reçu et ne réduit pas le stock ; un responsable doit rapprocher manuellement le paiement avant la remise des articles.

Ne jamais placer le jeton API dans une variable préfixée `NEXT_PUBLIC_`, dans le code client ou dans Git.
