/**
 * La saison de Noël : quand la boutique peut se mettre aux couleurs de la fête.
 *
 * Ce fichier ne décide PLUS des dates de la promotion. Il l'a fait, et c'était
 * la faille : les dates commerciales vivaient ici, en dur, pendant que le
 * catalogue n'avait aucune promotion en base. La page a annoncé « jusqu'à
 * −35 % » à des clientes qui arrivaient sur des prix pleins.
 *
 * Désormais :
 *   · l'opération et ses dates vivent dans la table `promotions` — c'est elle
 *     qui remise les prix, et la page d'accueil ne montre l'affiche que si
 *     elle est en cours (`promo_campaign`) ;
 *   · ce fichier ne dit plus qu'une chose, qui ne regarde pas le commerce :
 *     à quelle période l'habillage de Noël a du sens. Une promotion lancée en
 *     mars s'affiche, mais sans neige ni ruban.
 *
 * Donc : pour décaler ou prolonger la promo, rien à changer ici. C'est la
 * date de fin de l'opération, en administration ou via `php artisan
 * promo:noel --until=…`, qui commande.
 */

/** Premier jour où l'habillage de Noël est permis. */
export const SEASON_FROM = new Date(2026, 11, 1)

/** Dernier instant où il l'est. Après, une promotion reste visible sans neige. */
export const SEASON_UNTIL = new Date(2026, 11, 31, 23, 59, 59)

/**
 * Sommes-nous dans la période où l'on peut décorer ?
 *
 * @param {Date} at
 * @returns {boolean}
 */
export function christmasIsOn(at = new Date()) {
  return at >= SEASON_FROM && at <= SEASON_UNTIL
}
