/**
 * Vocabulaire des promotions, partagé par la liste et le formulaire.
 * Les valeurs doivent rester alignées sur Promotion::TYPES côté serveur.
 */

export const TYPES = [
  { value: 'standard',  label: 'Opération courante', hint: 'Remise commerciale ordinaire.' },
  { value: 'clearance', label: 'Déstockage',         hint: 'Écouler un stock qui dort ou approche de sa date.' },
  { value: 'seasonal',  label: 'Offre de saison',    hint: 'Soldes, fêtes, Ramadan, fête des mères…' },
  { value: 'launch',    label: 'Lancement',          hint: 'Faire découvrir un nouveau produit.' },
  { value: 'loyalty',   label: 'Fidélité',           hint: 'Geste envers les clientes régulières.' },
]

export const SCOPES = [
  { value: 'global',  label: 'Tout le catalogue', hint: 'S’applique à chaque article de la boutique.' },
  { value: 'product', label: 'Articles choisis',  hint: 'Ne concerne que les articles que vous sélectionnez.' },
]

export const DISCOUNT_TYPES = [
  { value: 'percent', label: 'Pourcentage (%)' },
  { value: 'fixed',   label: 'Montant fixe (F CFA)' },
]

export function typeLabel(value) {
  return TYPES.find((t) => t.value === value)?.label ?? value
}

/*
 * L'état d'une opération, dit pareil partout.
 *
 * « En cours » n'est pas « active » : une opération peut être activée et
 * programmée pour la semaine prochaine. Trois écrans posent la question — la
 * liste des opérations, l'onglet des commandes de la promo, le tableau de bord
 * — et deux réponses différentes suffiraient à faire apparaître dans l'onglet
 * une opération que la liste annonce « Programmée ».
 */

/** L'opération est-elle ouverte à cet instant ? */
export function isRunning(promo) {
  if (!promo?.is_active) return false
  const now = Date.now()
  if (promo.starts_at && new Date(promo.starts_at).getTime() > now) return false
  if (promo.ends_at   && new Date(promo.ends_at).getTime()   < now) return false
  return true
}

/** Période lisible : « 07/12/2026 → 15/12/2026 », « dès le … », « sans limite ». */
export function periodLabel(promo) {
  const d = (v) => v ? new Date(v).toLocaleDateString('fr-FR') : null
  const from = d(promo?.starts_at)
  const to   = d(promo?.ends_at)
  if (from && to) return `${from} → ${to}`
  if (from)       return `dès le ${from}`
  if (to)         return `jusqu'au ${to}`
  return 'sans limite'
}

export function stateLabel(promo) {
  if (!promo?.is_active) return 'Désactivée'
  if (isRunning(promo)) return 'En cours'
  if (promo.starts_at && new Date(promo.starts_at) > new Date()) return 'Programmée'
  return 'Terminée'
}

export function stateClass(promo) {
  if (isRunning(promo)) return 'badge badge-success'
  if (!promo?.is_active) return 'badge badge-muted'
  return 'badge badge-warning'
}
