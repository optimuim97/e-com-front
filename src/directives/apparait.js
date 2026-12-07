/**
 * `v-apparait` — un bloc se pose quand il entre dans l'écran, une seule fois.
 *
 * Les pages éditoriales (À propos, Contact) arrivent d'un bloc : tout est là
 * au premier pixel, et l'œil ne sait pas par où commencer. Cette directive
 * reprend le vocabulaire déjà posé dans `design-system.css` — même courbe,
 * même durée, même décalage de 70 ms — au lieu d'inventer une animation par
 * section.
 *
 *   v-apparait            le bloc entier se pose
 *   v-apparait.enfants    ses enfants directs se posent l'un après l'autre
 *   v-apparait.masque     la photo se découvre du haut vers le bas
 *
 * Le masque est réservé aux images. Sur du texte, il découpe les lettres en
 * cours de route et la phrase devient illisible le temps de l'animation ;
 * sur une photo, il donne exactement le geste du voile qu'on lève.
 *
 * Trois garde-fous, parce qu'une animation d'apparition qui échoue laisse du
 * texte invisible — un défaut bien pire que l'absence d'animation :
 *
 *  · `prefers-reduced-motion` : on ne touche à rien, le bloc reste visible ;
 *  · pas d'`IntersectionObserver` : idem ;
 *  · un filet : si l'observateur ne se déclenche jamais (conteneur sans
 *    hauteur, onglet jamais peint), le bloc se montre quand même.
 *
 * Six secondes pour ce filet, et non une ou deux : il ne doit se substituer à
 * l'observateur qu'en cas de panne. Trop court, il découvre toute la page
 * pendant qu'on lit encore le premier paragraphe, et l'apparition au
 * défilement ne sert plus à rien.
 *
 * Le bloc est masqué jusqu'à son tour : sans ça, il s'affiche brut le temps
 * d'un rendu avant que l'observateur ne réponde, et l'animation ressemble à
 * un sursaut.
 */

const FILET = 6000

function reduit() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export default {
  mounted(el, binding) {
    if (reduit() || typeof IntersectionObserver === 'undefined') return

    const enfants = !!binding.modifiers.enfants
    const masque = !!binding.modifiers.masque
    el.classList.add('rb-attente')

    let fait = false
    const montrer = () => {
      if (fait) return
      fait = true
      clearTimeout(minuteur)
      observateur.disconnect()

      // Les rangs se posent au dernier moment, pas au montage : certaines
      // listes ne sont peuplées qu'après la réponse du serveur (les moyens de
      // contact, par exemple) et seraient toutes parties en même temps.
      if (enfants) {
        Array.from(el.children).forEach((enfant, i) => {
          enfant.style.setProperty('--i', i)
        })
      }

      el.classList.remove('rb-attente')
      if (enfants) el.classList.add(masque ? 'rb-scene-masque' : 'rb-scene')
      else el.classList.add(masque ? 'rb-apparait-masque' : 'rb-apparait')
    }

    const observateur = new IntersectionObserver(
      ([entree]) => { if (entree.isIntersecting) montrer() },
      // Le bloc se pose quand il est franchement entré, pas quand son premier
      // pixel affleure : sinon l'animation se joue hors du regard.
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    )
    observateur.observe(el)

    const minuteur = setTimeout(montrer, FILET)
    el._apparait = () => { clearTimeout(minuteur); observateur.disconnect() }
  },

  unmounted(el) {
    el._apparait?.()
    el._apparait = null
  },
}
