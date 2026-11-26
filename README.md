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
- Signal Tee uses [T-Shirt On Hanger by Feisal Kassim](https://sketchfab.com/3d-models/5263eaaaed8041ef8413746306284bb8). Offset Tee uses [T-shirt with stripes by Rouker](https://sketchfab.com/3d-models/644f965d96904b109aa441609fcdc1c6). Decorative rails include [Hangers and Tee-shirt by dudecon](https://sketchfab.com/3d-models/44e260855c7f4c1ca611af8d2370195a).
- Core and Archive use [Virtual Pandora’s CLO3D hoodie](https://sketchfab.com/3d-models/97611a53e3b846f69e0655b210f72b2f) and [Alexander Kurmanin’s simulated hoodie](https://sketchfab.com/3d-models/d51e89bfa33646ba8771ddf972dc1af2). The Transit Bomber uses [Abby Robb’s Wilt Bomber Jacket](https://sketchfab.com/3d-models/0f3749cd30f143f9a3f2ae50fd8237e9).
- The folded stock uses a cropped photogrammetry scan, [Folded Clothes by Andrea Nesta](https://sketchfab.com/3d-models/07de2b503170432ca72c1f6cfeace05b). The rails use [Wood Clothes Hanger by roh3d](https://sketchfab.com/3d-models/3b5ada364d634aa18007f9c8d8dc79ce). The cap and sling use [vinish.dev’s Baseball Cap and Belt Bag](https://vinish.dev/free-3d-models/).
- The Cargo Pants use [vinish.dev’s Cargo Pants](https://vinish.dev/free-3d-models/pants-shorts-and-skirts), the Bucket Hat uses [vinish.dev’s Bucket Hat](https://vinish.dev/free-3d-models/hats-and-caps), and the Field Messenger uses [vinish.dev’s Messenger Bag](https://vinish.dev/free-3d-models/bags-and-backpacks). All are CC BY 4.0, no login required.
- The garment and prop sources above are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The showroom adapts model selection, mesh density, materials, pose, scan crop and branding. Catalog images render the same garment meshes and materials.
- The [clothes rail by Scopia via 1-3D.com](https://sketchfab.com/3d-models/a48dc39f05754b6ba58f7daf1077661f) retains its [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) license. The scene applies a toned display finish.
- Poly Haven CC0 fixtures include the [industrial table](https://polyhaven.com/a/industrial_coffee_table), [stone coffee table](https://polyhaven.com/a/modern_coffee_table_01), [accessories table](https://polyhaven.com/a/dining_table), [oak side table](https://polyhaven.com/a/side_table_01), [pendant](https://polyhaven.com/a/hanging_industrial_lamp), [sconce](https://polyhaven.com/a/industrial_wall_lamp), [leather chair](https://polyhaven.com/a/mid_century_lounge_chair) and [potted plant](https://polyhaven.com/a/potted_plant_04).
- Poly Haven CC0 surfaces include [worn concrete floor](https://polyhaven.com/a/concrete_floor_worn_02), [cast wall concrete](https://polyhaven.com/a/concrete_slab_wall_02), [smoked walnut](https://polyhaven.com/a/smoked_walnut_veneer), [cotton jersey](https://polyhaven.com/a/cotton_jersey), [metal plate](https://polyhaven.com/a/metal_plate) and the [studio HDRI](https://polyhaven.com/a/studio_small_03).
- [Industrial editorial wall print](public/images/industrial-editorial.webp) generated with the built-in ImageGen tool. Barlow Condensed and Space Mono are bundled with their SIL Open Font Licenses in `public/fonts/`.

<details>
<summary>Editorial wall print prompt</summary>

Photorealistic editorial print asset for a high-end underground streetwear showroom wall lightbox. Vertical 2:3 aspect ratio. Waist-up anonymous human fashion model wearing a bulky silver-gray technical ripstop parka, dark black hood and reflective obsidian wraparound eyewear, shown in 3/4 profile looking left with face partially hidden, still sculptural pose. Bright diffuse gray background, hard flash, black and white only with silver highlights, subtle 35mm grain, industrial minimal fashion editorial, stark midtone contrast with readable silvery garment folds from a distance. Fill the full frame. No printed text, no graphics, no letters, no logos, no border, no canvas surround.

</details>

## Fitted mannequin asset requirements

The featured bay stages the Transit jacket on a retail rail behind a merchandise table. The available sample forms had incompatible proportions and pose, so this bay uses the table fallback in the rework brief.

| Required asset | Delivery and fit | Intended placement and interaction |
| --- | --- | --- |
| Two professional retail display figures | Individual GLBs, Y up, +Z forward, ground-level origins, approximately 1.72–1.86 m tall and 0.44–0.51 m across the shoulders. Headless or sculpted heads, relaxed standing poses, matte resin or fiberglass with natural contours. | Featured bay near x = 0.40 and x = 1.67, z = -4.44 m. Keep figure body and display base as separate nodes. |
| Transit jacket fitted to the chosen form | Separate GLB using the figure’s coordinate frame and pose. Approximately 0.74–0.82 m long, with modeled ribbed cuffs and collar, topstitching, zipper and pockets. Supply albedo, roughness, normal and AO textures at 2K and preserve nylon detail across the three existing colors. | First form in the featured bay. Keep the `transit-jacket` product ID and a chest-level pick target. |
| Archive hoodie fitted to the second form | Separate GLB in pose, approximately 0.82–0.95 m including hood. Matte heavyweight fleece with modeled hems and pockets and 2K fabric maps. | Second form in the featured bay. The rig and garment need clearances for close inspection from the aisle. |

[Clothes and Mannequins Collection](https://sketchfab.com/3d-models/clothes-and-mannequins-collection-827430226a2c4639ada91c29f1279e87) is an attributed catalog listing worth evaluating for fit. Access to its downloadable files was unavailable in this environment.
