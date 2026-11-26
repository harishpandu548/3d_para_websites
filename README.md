# VOID FORM

VOID FORM is a fictional streetwear label for a desktop showroom demo. The collection is called **Industrial Studies**. The room, models, lighting and camera all render live in WebGL.

## Run locally

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. A desktop browser with WebGL 2 is required.

```sh
npm run build
npm run preview
```

The production build is a self-contained static site in `dist/`.

## Controls

- Drag the scene to look around. With the view focused, use the arrow keys to look or press **R** to reset.
- Use the five viewpoints to move around the showroom. Select a garment, its marker, or a listing in **Shop** to inspect it.
- Choose a color, size and quantity to add a product to the bag. The bag persists in the current browser and supports a simulated checkout.
- Press **Escape** to close a panel or skip the camera introduction. The introduction also follows the browser's reduced-motion preference.

## Catalog and assets

- Edit the fictional brand, catalog, placements and camera views in [src/catalog.ts](src/catalog.ts).
- T-Shirt, Hoodie, Bomber Jacket, Baseball Cap, Belt Bag, Cargo Pants and Court Sneaker by [vinish.dev](https://vinish.dev/free-3d-models/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Garment drape, colorways and VOID FORM graphics were adapted for the showroom. The product previews are rendered from those models.
- Full Mannequin Form by [3DAssets.dev](https://3dassets.dev/assets/clothing-rail-and-wardrobe-mannequin-full-form-e937795f) under CC0.
- [Concrete floor](https://polyhaven.com/a/concrete_floor_worn_001), [wall concrete](https://polyhaven.com/a/brushed_concrete), [textile](https://polyhaven.com/a/fabric_pattern_07), [leather](https://polyhaven.com/a/leather_red_02), [metal](https://polyhaven.com/a/metal_plate) and [studio HDRI](https://polyhaven.com/a/studio_small_03) by Poly Haven under CC0.
- [Industrial editorial wall print](public/images/industrial-editorial.webp) generated with the built-in ImageGen tool. Barlow Condensed and Space Mono are bundled with their SIL Open Font Licenses in `public/fonts/`.

<details>
<summary>Editorial wall print prompt</summary>

Photorealistic editorial print asset for a high-end underground streetwear showroom wall lightbox. Vertical 2:3 aspect ratio. Waist-up anonymous human fashion model wearing a bulky silver-gray technical ripstop parka, dark black hood and reflective obsidian wraparound eyewear, shown in 3/4 profile looking left with face partially hidden, still sculptural pose. Bright diffuse gray background, hard flash, black and white only with silver highlights, subtle 35mm grain, industrial minimal fashion editorial, stark midtone contrast with readable silvery garment folds from a distance. Fill the full frame. No printed text, no graphics, no letters, no logos, no border, no canvas surround.

</details>
