import { ref, watch, onBeforeUnmount } from 'vue'

/**
 * L'action principale d'une page est-elle sous les yeux ?
 *
 * Pourquoi : le panier flottant se pose en bas à droite, par-dessus la page.
 * Sur la fiche produit, c'est exactement là que se trouve « Ajouter au
 * panier » — le raccourci recouvrait le bouton qu'il est censé remplacer, et
 * la cliente cliquait sur « Commander » en croyant ajouter l'article.
 *
 * Le raccourci n'a de raison d'être que là où aucun chemin vers le panier
 * n'est visible. Une page déclare donc son bouton principal, et le panier
 * flottant s'efface tant qu'il est à l'écran.
 *
 * Un seul état partagé plutôt qu'un magasin : c'est une question d'affichage,
 * vraie pour la page en cours et oubliée avec elle.
 */
export const actionPrincipaleVisible = ref(false)

/**
 * Déclare l'élément à surveiller.
 *
 *     const ctaEl = ref(null)
 *     usePrimaryAction(ctaEl)
 *
 * `cible` est une `ref` de gabarit : elle vaut `null` tant que la page
 * charge, d'où l'observation posée dans un `watch` plutôt qu'au montage.
 */
export function usePrimaryAction(cible) {
  let observateur = null

  function arreter() {
    observateur?.disconnect()
    observateur = null
    actionPrincipaleVisible.value = false
  }

  watch(
    cible,
    (element) => {
      arreter()
      if (!element || typeof IntersectionObserver === 'undefined') return

      // 40 % : un bouton à moitié coupé par le bas de l'écran ne compte pas
      // comme visible — c'est justement là que le raccourci rend service.
      observateur = new IntersectionObserver(
        ([entree]) => { actionPrincipaleVisible.value = entree.isIntersecting },
        { threshold: 0.4 },
      )
      observateur.observe(element)
    },
    { immediate: true },
  )

  onBeforeUnmount(arreter)
}
