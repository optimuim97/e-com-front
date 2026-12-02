/**
 * Le calendrier de l'opération de Noël, en un seul endroit.
 *
 * La page d'accueil lit ces dates pour savoir s'il faut monter la section.
 * Les écrire aussi dans le composant, c'est la garantie qu'un jour l'un
 * affichera ce que l'autre croit terminé.
 *
 * Rien ne s'affiche avant le 8 décembre. Une phase d'annonce — « J-8 avant la
 * grande promo » — avait été ajoutée d'après l'affiche de la campagne : elle a
 * été retirée, la boutique ne voulait rien montrer avant l'ouverture. Une
 * cliente qui lit « promo de Noël » une semaine à l'avance croit que c'est en
 * cours, et repart sans acheter en se disant qu'elle reviendra.
 */

/** Ouverture de l'opération. Rien n'est visible avant. */
export const PROMO_FROM = new Date(2026, 11, 8)

/**
 * Fin de l'opération.
 *
 * Elle n'a pas été arrêtée par la boutique. Une bannière sans fin du tout
 * resterait en place en février, donc la borne est posée à la fin décembre :
 * c'est ICI qu'on la repousse si la promotion se prolonge.
 */
export const PROMO_UNTIL = new Date(2026, 11, 31, 23, 59, 59)

/**
 * L'opération est-elle ouverte ?
 *
 * @param {Date} at
 * @returns {boolean}
 */
export function christmasIsOn(at = new Date()) {
  return at >= PROMO_FROM && at <= PROMO_UNTIL
}
