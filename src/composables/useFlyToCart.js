/**
 * L'article rejoint le panier, à l'écran.
 *
 * Pourquoi : entre le clic sur une vignette de la grille et le compteur du
 * panier, en haut à droite, il n'y a aucun lien visible. La cliente ajoute,
 * rien ne bouge là où elle regarde, et le doute s'installe — d'où les
 * doublons dans les paniers. Faire voyager l'image jusqu'au panier répond à
 * trois questions d'un coup : est-ce que ça a marché, qu'est-ce qui a été
 * ajouté, et où c'est parti.
 *
 * Comment : une copie de l'image est posée au-dessus de la page, animée de sa
 * place jusqu'à l'icône du panier, puis retirée. Rien n'est déplacé dans la
 * page — la grille ne bouge pas d'un pixel pendant le vol.
 *
 * La cible est repérée par `data-cart-target`. Il y en a deux (la barre du
 * haut sur grand écran, la barre du bas sur téléphone) : on prend celle qui
 * est réellement visible.
 */

const DUREE = 620
const REDUIT = window.matchMedia('(prefers-reduced-motion: reduce)')

/** La cible visible parmi celles qui se déclarent. */
function cible() {
  for (const noeud of document.querySelectorAll('[data-cart-target]')) {
    const boite = noeud.getBoundingClientRect()
    // Un élément masqué a une boîte de zéro, ou se trouve hors de l'écran.
    if (boite.width > 0 && boite.height > 0 && boite.top < window.innerHeight) {
      return { noeud, boite }
    }
  }
  return null
}

/** Le panier accuse réception : il grossit une fois, puis reprend sa taille. */
export function pulseCart() {
  const but = cible()
  if (!but || REDUIT.matches) return

  but.noeud.animate(
    [
      { transform: 'scale(1)' },
      { transform: 'scale(1.22)' },
      { transform: 'scale(1)' },
    ],
    { duration: 420, easing: 'cubic-bezier(0.34, 1.26, 0.64, 1)' },
  )
}

/**
 * Envoie une copie de `source` vers le panier.
 *
 * `source` est l'élément à faire voyager — l'image du produit. Sans source,
 * sans cible, ou si le système demande moins d'animations, le panier se
 * contente de réagir sur place.
 *
 * Renvoie `true` si le vol a bien eu lieu. L'appelant s'en sert pour taire le
 * message « ajouté au panier » : quand l'image part sous les yeux de la
 * cliente, le message par-dessus fait un quatrième accusé de réception pour
 * un seul geste. Quand le vol n'a pas lieu — animations réduites, panier hors
 * écran — le message reste, et c'est lui qui confirme.
 */
export function flyToCart(source) {
  const but = cible()
  if (!but) return false

  if (REDUIT.matches || !source) {
    pulseCart()
    return false
  }

  const depart = source.getBoundingClientRect()
  if (!depart.width || !depart.height) {
    pulseCart()
    return false
  }

  const copie = source.cloneNode(true)
  copie.removeAttribute('id')
  Object.assign(copie.style, {
    position: 'fixed',
    left: `${depart.left}px`,
    top: `${depart.top}px`,
    width: `${depart.width}px`,
    height: `${depart.height}px`,
    margin: '0',
    objectFit: 'cover',
    borderRadius: '14px',
    // Au-dessus de tout, mais sans jamais intercepter un clic : la cliente
    // doit pouvoir enchaîner un deuxième article pendant le vol du premier.
    zIndex: '9999',
    pointerEvents: 'none',
    boxShadow: '0 12px 32px rgba(168, 50, 80, 0.22)',
  })
  document.body.appendChild(copie)

  const dx = (but.boite.left + but.boite.width / 2) - (depart.left + depart.width / 2)
  const dy = (but.boite.top + but.boite.height / 2) - (depart.top + depart.height / 2)
  // Arriver à la taille de l'icône, pas plus petit : au-delà, la copie
  // disparaît avant d'être arrivée et le geste ne se lit plus.
  const fin = Math.max(0.12, Math.min(but.boite.width, but.boite.height) / Math.max(depart.width, depart.height))

  // Trois étapes plutôt que deux : le point du milieu soulève la copie de
  // soixante-dix pixels, ce qui courbe la trajectoire. Une ligne droite se lit
  // comme un déplacement de fichier ; une courbe, comme un geste.
  const vol = copie.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1, borderRadius: '14px' },
      {
        transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 70}px) scale(${(1 + fin) / 2})`,
        opacity: 0.92,
        offset: 0.55,
      },
      { transform: `translate(${dx}px, ${dy}px) scale(${fin})`, opacity: 0.15, borderRadius: '50%' },
    ],
    { duration: DUREE, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
  )

  vol.onfinish = () => {
    copie.remove()
    pulseCart()
  }
  // Un onglet mis en arrière-plan ne joue pas l'animation : sans ce filet, la
  // copie resterait collée en haut de la page au retour.
  vol.oncancel = () => copie.remove()

  return true
}
