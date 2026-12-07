/**
 * Le filet de secours des images du site.
 *
 * Une image qui ne charge pas laisse un trou : un carré blanc sous une
 * étiquette, une vignette de panier vide, ou le glyphe « image cassée » du
 * navigateur. Rien de tout cela ne ressemble à la boutique. Ici, un échec
 * devient la marque florale sur fond rose — exactement ce que montrent déjà
 * les emplacements sans photo, pour qu'une photo manquante et une photo
 * cassée aient le même visage.
 *
 * Un seul écouteur, posé sur la fenêtre en phase de capture. Les événements
 * `error` des ressources ne remontent pas, mais ils descendent : on les
 * attrape donc tous, y compris ceux des images rendues par `v-html` (le
 * blog) et de celles ajoutées après coup. Pas de directive à penser à poser
 * sur chaque balise — une image oubliée est précisément celle qui casse.
 *
 * Le repli est une image SVG encodée dans la page, sans requête réseau. Un
 * fichier de repli qui doit lui-même être téléchargé échoue au moment où on
 * en a besoin : hors ligne, ou quand c'est le serveur d'images qui tombe.
 *
 * Deux conduites, selon ce que porte la balise :
 *
 *   · par défaut         → la marque florale remplace l'image ;
 *   · `data-repli="fond"` → l'image s'efface et découvre le fond de son
 *                           conteneur. Pour les cartes qui ont déjà leur
 *                           propre dégradé et leur propre icône : y ajouter
 *                           une fleur ferait deux images l'une sur l'autre.
 *
 * Un composant qui gère déjà son échec n'a rien à déclarer. On ne décide
 * qu'à la frame suivante : si le composant a retiré ou masqué sa balise
 * entre-temps, on le laisse faire. Son propre remplacement est toujours
 * meilleur que le nôtre, qui ne connaît rien au contexte.
 */

const MARQUE = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
<defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#fdeef2"/><stop offset="1" stop-color="#fdf2ec"/>
</linearGradient></defs>
<rect width="96" height="96" fill="url(#f)"/>
<g transform="translate(48 48) scale(.6)" opacity=".42">
<g fill="#f06292" opacity=".9">
<ellipse cx="0" cy="-13" rx="6.5" ry="11"/>
<ellipse cx="0" cy="-13" rx="6.5" ry="11" transform="rotate(72)"/>
<ellipse cx="0" cy="-13" rx="6.5" ry="11" transform="rotate(144)"/>
<ellipse cx="0" cy="-13" rx="6.5" ry="11" transform="rotate(216)"/>
<ellipse cx="0" cy="-13" rx="6.5" ry="11" transform="rotate(288)"/>
</g>
<circle r="6" fill="#fff" opacity=".55"/><circle r="3" fill="#f06292"/>
</g></svg>`

/**
 * Le repli, utilisable aussi comme `src` quand on sait d'avance qu'il n'y a
 * pas de photo. Mieux vaut l'afficher tout de suite que demander au serveur
 * un fichier absent : la requête échoue, et c'est une 404 dans le journal
 * pour un résultat identique.
 */
export const REPLI_IMAGE = `data:image/svg+xml,${encodeURIComponent(MARQUE.replace(/\n/g, ''))}`

/** Pose l'écouteur. À appeler une fois, avant le montage de l'application. */
export function installerRepliImage() {
  if (typeof window === 'undefined') return

  window.addEventListener('error', (evenement) => {
    const image = evenement.target

    // L'écouteur reçoit aussi les erreurs de script, dont la cible est la
    // fenêtre elle-même, et celles des feuilles de style. On ne touche qu'aux
    // images, et jamais à celle qu'on vient de réparer.
    if (!image || image.tagName !== 'IMG') return
    if (image.dataset.repliVu !== undefined) return

    image.dataset.repliVu = ''

    requestAnimationFrame(() => {
      // Le composant a eu le temps de réagir : balise retirée du document, ou
      // masquée. Dans les deux cas il a déjà répondu, on se retire.
      if (!image.isConnected) return
      if (getComputedStyle(image).display === 'none') return

      if (image.dataset.repli === 'fond') {
        image.style.display = 'none'
        return
      }

      image.dataset.repliFait = ''
      image.src = REPLI_IMAGE
    })
  }, true)
}
