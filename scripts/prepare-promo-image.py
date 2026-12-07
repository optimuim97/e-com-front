# -*- coding: utf-8 -*-
"""
Prépare l'affiche d'une campagne pour le bandeau d'accueil.

    python scripts/prepare-promo-image.py "C:\\...\\image-tous-promo.jpeg" noel-2026

Ce que le script fait, et pourquoi :

1. REDIMENSIONNE. Les visuels fournis font 1 200 à 4 000 px pour une colonne
   qui n'en affiche jamais plus de 430. 900 px couvre les écrans à deux fois
   la densité, et rien de plus.

2. DÉGRADE LES BORDS vers la transparence. Posée telle quelle, l'affiche a
   son propre rose et se voit comme une photo collée sur le bandeau. Un
   rectangle flouté en couche alpha la fait fondre dans le fond.

3. SORT DEUX FICHIERS :
     · .webp — avec la transparence, c'est ce que les navigateurs prennent ;
     · .jpg  — aplati sur FOND, pour les rares qui ne lisent pas le webp.
   D'où la règle : le fond du bandeau, derrière l'image, doit porter la même
   couleur que FOND. Elle est posée dans ChristmasPromoSection.vue, en
   dégradé radial. Changer l'une sans l'autre fait réapparaître un halo.

Les fichiers vont dans public/promo/. C'est une exception assumée à la règle
« les médias vont dans storage » : une affiche de campagne est référencée par
le code qui l'affiche, elle doit voyager avec lui. Un fichier manquant le
8 décembre au matin coûte plus cher que 130 ko dans l'image Docker.
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFilter

# Le rose du bandeau derrière l'image, mesuré sur les bords de la source.
FOND = (233, 167, 183)

# Ce que le dégradé mange sur chaque bord, et sa douceur, en pixels de sortie.
MARGE = 64
FLOU = 58

LARGEUR_MAX = 900


def preparer(source: str, nom: str) -> None:
    racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    sortie = os.path.join(racine, "public", "promo")
    os.makedirs(sortie, exist_ok=True)

    brute = Image.open(source)
    print("source :", brute.size, brute.mode, os.path.getsize(source) // 1024, "ko")

    image = brute.convert("RGB")
    image.thumbnail((LARGEUR_MAX, LARGEUR_MAX), Image.LANCZOS)
    largeur, hauteur = image.size

    # Rectangle flouté plutôt qu'ellipse : une ellipse mangerait les coins,
    # où les compositions posent en général des fleurs ou un ruban.
    masque = Image.new("L", (largeur, hauteur), 0)
    ImageDraw.Draw(masque).rectangle(
        [MARGE, MARGE, largeur - MARGE, hauteur - MARGE], fill=255
    )
    masque = masque.filter(ImageFilter.GaussianBlur(FLOU))

    rgba = image.convert("RGBA")
    rgba.putalpha(masque)

    webp = os.path.join(sortie, f"{nom}.webp")
    rgba.save(webp, "WEBP", quality=82, method=6)

    aplati = Image.alpha_composite(
        Image.new("RGBA", (largeur, hauteur), FOND + (255,)), rgba
    ).convert("RGB")
    jpg = os.path.join(sortie, f"{nom}.jpg")
    aplati.save(jpg, "JPEG", quality=82, progressive=True, optimize=True)

    for chemin in (webp, jpg):
        print(os.path.basename(chemin), (largeur, hauteur), os.path.getsize(chemin) // 1024, "ko")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        raise SystemExit(1)

    preparer(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "promo")
