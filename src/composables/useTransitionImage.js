/**
 * « Agrandis le même élément » — la vignette cliquée devient la photo de la fiche.
 *
 * Entre la grille et la fiche produit, c'est le même objet : la photo qu'on
 * vient de montrer du doigt. Sans continuité, la page se remplace et il faut
 * recommencer à chercher des yeux ce qu'on avait déjà trouvé. Avec, le regard
 * n'a rien à refaire : il suit.
 *
 * Le geste se joue en deux temps, parce qu'entre les deux il y a une
 * navigation :
 *
 *  · au clic, `memoriserDepart` relève la position et la photo de la vignette ;
 *  · à l'arrivée, `jouerArrivee` pose un calque par-dessus la page, à la
 *    place d'origine, et l'amène jusqu'au cadre de la fiche.
 *
 * On ne passe pas par l'API View Transitions : la boutique enveloppe déjà ses
 * pages dans un `<Transition mode="out-in">`, qui démonte l'ancienne page
 * avant de monter la nouvelle. Les instantanés seraient pris sur un écran
 * intermédiaire, c'est-à-dire sur rien.
 *
 * Le départ se périme au bout d'un peu plus d'une seconde. Si la fiche a mis
 * plus longtemps à s'afficher, le lien entre les deux images n'existe plus
 * dans l'esprit de celui qui regarde : la rejouer serait une animation
 * décorative, pas une continuité.
 */

const VALIDITE = 1200
const DUREE = 340
/** Au-delà, on rend la main au cadre même si sa photo n'est pas encore là. */
const ATTENTE_PHOTO = 800

/** Le départ en attente. Un seul : on ne clique qu'une vignette à la fois. */
let depart = null

function reduit() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/** Le rayon du cadre, pour que les coins se transforment eux aussi. */
function rayon(el) {
  return getComputedStyle(el).borderRadius || '0px'
}

/**
 * Relève d'où part la photo. Appelé au clic, avant la navigation.
 *
 * @param {HTMLElement} cadre  le bloc encadrant la photo (pas la balise img)
 * @param {HTMLImageElement} image la photo elle-même
 * @param {string} cle  ce qui identifie le produit des deux côtés (le slug)
 */
export function memoriserDepart(cadre, image, cle) {
  depart = null
  if (reduit() || !cadre || !image || !cle) return

  const rect = cadre.getBoundingClientRect()
  const src = image.currentSrc || image.src
  if (!rect.width || !rect.height || !src) return

  depart = { cle, src, t: performance.now(), rayon: rayon(cadre), rect }
}

/**
 * Amène la photo jusqu'à son cadre d'arrivée.
 *
 * @param {HTMLElement} cadre le bloc encadrant la photo sur la fiche
 * @param {string} cle  le slug du produit affiché
 * @returns {boolean} vrai si le déplacement a bien été joué
 */
export function jouerArrivee(cadre, cle) {
  const d = depart
  depart = null

  if (reduit() || !cadre || !d || d.cle !== cle) return false
  if (performance.now() - d.t > VALIDITE) return false

  const fin = cadre.getBoundingClientRect()
  if (!fin.width || !fin.height) return false

  const calque = document.createElement('img')
  calque.src = d.src
  calque.alt = ''
  calque.setAttribute('aria-hidden', 'true')
  Object.assign(calque.style, {
    position: 'fixed',
    objectFit: 'cover',
    zIndex: '9000',
    pointerEvents: 'none',
    margin: '0',
    top: `${d.rect.top}px`,
    left: `${d.rect.left}px`,
    width: `${d.rect.width}px`,
    height: `${d.rect.height}px`,
    borderRadius: d.rayon,
  })
  document.body.appendChild(calque)

  // Le cadre d'arrivée s'efface derrière le calque : les deux superposés
  // donneraient une image doublée pendant tout le trajet.
  const opaciteAvant = cadre.style.opacity
  cadre.style.opacity = '0'

  /*
    Le calque ne part qu'une fois la photo d'arrivée réellement peinte.

    La fiche recrée sa balise `<img>` : même servie depuis le cache du
    navigateur, elle a besoin d'un instant pour être décodée. Retirer le
    calque à la fin du trajet laissait le cadre vide le temps de ce
    décodage — un trou au bout d'un mouvement qui venait justement de
    promettre une continuité.

    Avec un plafond : si la photo tarde pour de bon, mieux vaut un cadre qui
    se remplit progressivement qu'un calque figé par-dessus.
  */
  const photo = cadre.querySelector('img')
  const ranger = () => {
    if (!photo || photo.complete) return rendre()
    const minuteur = setTimeout(rendre, ATTENTE_PHOTO)
    const fini = () => { clearTimeout(minuteur); rendre() }
    photo.addEventListener('load', fini, { once: true })
    photo.addEventListener('error', fini, { once: true })
  }

  let rendu = false
  function rendre() {
    if (rendu) return
    rendu = true
    calque.remove()
    cadre.style.opacity = opaciteAvant
  }

  // `width`/`height` plutôt qu'une mise à l'échelle : les deux cadres n'ont
  // pas le même rapport (3/4 dans la grille, carré sur la fiche). Une échelle
  // déformerait le visage du flacon en cours de route.
  const vol = calque.animate(
    [
      {
        top: `${d.rect.top}px`,
        left: `${d.rect.left}px`,
        width: `${d.rect.width}px`,
        height: `${d.rect.height}px`,
        borderRadius: d.rayon,
      },
      {
        top: `${fin.top}px`,
        left: `${fin.left}px`,
        width: `${fin.width}px`,
        height: `${fin.height}px`,
        borderRadius: rayon(cadre),
      },
    ],
    { duration: DUREE, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'both' },
  )

  vol.onfinish = ranger
  vol.oncancel = ranger
  return true
}

/** Jette un départ devenu inutile (clic sur autre chose, retour arrière). */
export function oublierDepart() {
  depart = null
}
