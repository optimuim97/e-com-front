/**
 * « Seuil de Doherty » — la fiche produit est déjà là quand on clique.
 *
 * Entre le survol d'une vignette et le clic, il s'écoule presque toujours
 * plusieurs centaines de millisecondes : le temps de lire le nom, le prix,
 * de décider. Cette attente-là ne coûte rien, elle est déjà occupée. C'est
 * elle qu'on utilise pour aller chercher la fiche, de sorte que le clic
 * tombe sur des données présentes plutôt que sur un chargeur.
 *
 * C'est le geste déjà posé sur la file « À traiter » de l'admin, appliqué à
 * la boutique.
 *
 * Trois précautions :
 *
 *  · 150 ms de délai avant de partir — un pointeur qui traverse la grille
 *    survole six vignettes sans en vouloir aucune ;
 *  · une promesse en vol par produit, pour que le clic pendant la requête du
 *    survol réutilise cette requête au lieu d'en lancer une deuxième ;
 *  · rien du tout en mode économie de données ou sur réseau lent : précharger
 *    ce qui ne sera peut-être pas demandé se paie en forfait.
 */
import api from '@/api'

/** Combien de temps une fiche en cache reste bonne à afficher d'emblée. */
const FRAICHEUR = 60_000

const cache = new Map()   // slug → { produit, t }
const enVol = new Map()   // slug → Promise

function economise() {
  const lien = navigator.connection
  if (!lien) return false
  return !!lien.saveData || /^(slow-)?2g$/.test(lien.effectiveType ?? '')
}

/**
 * Va chercher la fiche, ou rend celle qui est déjà en route.
 * Ne rejette jamais : un préchargement raté ne doit rien casser.
 */
export function prechargerProduit(slug) {
  if (!slug) return Promise.resolve(null)

  const connu = cache.get(slug)
  if (connu && Date.now() - connu.t <= FRAICHEUR) return Promise.resolve(connu.produit)
  // Une copie périmée ne sert plus à rien : on la jette plutôt que de la rendre.
  if (connu) cache.delete(slug)
  if (enVol.has(slug)) return enVol.get(slug)

  const promesse = api.get(`/products/${slug}`)
    .then((reponse) => {
      const produit = reponse.data.data ?? reponse.data
      cache.set(slug, { produit, t: Date.now() })
      return produit
    })
    .catch(() => null)
    .finally(() => { enVol.delete(slug) })

  enVol.set(slug, promesse)
  return promesse
}

/** La fiche déjà en mémoire, si elle est assez fraîche pour être montrée. */
export function ficheDejaLa(slug) {
  const connu = cache.get(slug)
  if (!connu) return null
  if (Date.now() - connu.t > FRAICHEUR) return null
  return connu.produit
}

/** Une fiche affichée d'après le cache est systématiquement revérifiée :
 *  un prix ou un stock a pu changer depuis. */
export function oublierProduit(slug) {
  cache.delete(slug)
}

/**
 * Le survol d'une vignette. Rend la fonction d'annulation à poser sur la
 * sortie du pointeur.
 */
export function surDepartSurvol() {
  let minuteur = null

  return {
    survoler(slug) {
      if (economise()) return
      clearTimeout(minuteur)
      minuteur = setTimeout(() => prechargerProduit(slug), 150)
    },
    quitter() {
      clearTimeout(minuteur)
    },
  }
}
