/**
 * Montants en francs CFA, écrits pareil partout en administration.
 *
 * Deux formes, et deux seulement : la forme complète pour un montant qu'on
 * lit, la forme abrégée pour un chiffre d'affaires qui doit tenir dans une
 * carte. Les mélanger faisait apparaître « 1 250 000 FCFA » et « 1,3M FCFA »
 * côte à côte sur le même écran.
 */

/** « 12 500 FCFA », sans centimes : la boutique ne facture pas au centime. */
export function fmtMoney(valeur) {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency', currency: 'XOF', minimumFractionDigits: 0,
  }).format(Number(valeur ?? 0))
}

/** « 1,3M FCFA », « 820k FCFA » : pour une carte, pas pour une facture. */
export function fmtMoneyCompact(valeur) {
  const n = Number(valeur ?? 0)
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace('.0', '') + 'M FCFA'
  if (n >= 1_000)     return (n / 1_000).toFixed(0) + 'k FCFA'
  return n.toLocaleString('fr-FR') + ' FCFA'
}
