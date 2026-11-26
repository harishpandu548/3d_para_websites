export const brand = { name: 'VOID FORM', mark: 'VF', drop: 'DROP 01', collection: 'Industrial Studies', accent: '#d9fa42' }

export type Point = [number, number, number]
export type Area = 'overview' | 'tees' | 'hoodies' | 'featured' | 'accessories'
export type Garment = 'tee' | 'hoodie' | 'jacket' | 'cap' | 'bag' | 'pants' | 'ring' | 'relic'
export type Colorway = { name: string; hex: string }
export type Pose = { position: Point; target: Point; fov: number }
export type Product = {
  id: string
  name: string
  price: number
  area: Exclude<Area, 'overview'>
  type: Garment
  description: string
  sizes: string[]
  colors: Colorway[]
  position: Point
  rotation: number
  height: number
  graphic?: 'signal' | 'offset' | 'wordmark' | 'archive' | 'label' | 'mark'
  camera: Point
  image: string
}

const onyx = { name: 'Onyx', hex: '#292b29' }
const bone = { name: 'Bone', hex: '#d1c9b4' }
const alloy = { name: 'Alloy', hex: '#777a74' }
const moss = { name: 'Moss', hex: '#626a48' }
const carbon = { name: 'Carbon', hex: '#464642' }
const clay = { name: 'Clay', hex: '#8b6553' }
const platinum = { name: 'Platinum', hex: '#d8d7d0' }
const yellowGold = { name: 'Yellow Gold', hex: '#cda431' }
const roseGold = { name: 'Rose Gold', hex: '#cf9d87' }
const sizes = ['XS', 'S', 'M', 'L', 'XL']
const left = Math.PI * 0.39
const right = -Math.PI * 0.39

const collection: Omit<Product, 'image'>[] = [
  {
    id: 'signal-tee', name: 'Signal Tee', price: 58, area: 'tees', type: 'tee',
    description: 'Heavyweight 260 GSM cotton jersey with a screen-printed signal graphic. Cut boxy, with dropped shoulders and a ribbed crew neck.',
    sizes, colors: [bone, onyx, moss], position: [-6.0, 1.26, 1.82], rotation: left, height: .77,
    graphic: 'signal', camera: [-3.59, 1.71, 1.95],
  },
  {
    id: 'offset-tee', name: 'Offset Tee', price: 64, area: 'tees', type: 'tee',
    description: 'Pigment-dyed cotton with a dry hand and a wide, cropped fit. The oversized Offset print is designed to soften with wear.',
    sizes, colors: [carbon, bone, clay], position: [-6.0, 1.27, -1.72], rotation: left, height: .76,
    graphic: 'offset', camera: [-3.89, 1.71, -.86],
  },
  {
    id: 'tshirt-crew', name: 'Crew Tee', price: 58, area: 'tees', type: 'tee',
    description: 'A classic crew neck tee in soft combed cotton, cut with a straight hem and a clean ribbed neckline.',
    sizes, colors: [bone, onyx, moss], position: [-6.0, 1.26, 4.15], rotation: left, height: .76,
    graphic: 'mark', camera: [-3.80, 1.71, 4.55],
  },
  {
    id: 'polo-classic', name: 'Classic Polo', price: 68, area: 'tees', type: 'tee',
    description: 'A pique cotton polo with a ribbed knit collar, a two-button placket and ribbed bands on the sleeves.',
    sizes, colors: [moss, bone, carbon], position: [-6.0, 1.27, 2.15], rotation: left, height: .77,
    camera: [-3.80, 1.71, 2.55],
  },
  {
    id: 'breton-stripe', name: 'Breton Stripe Tee', price: 62, area: 'tees', type: 'tee',
    description: 'A long-sleeve striped tee with a wide boat neck, cut slightly cropped at the sleeve for a cleaner line.',
    sizes, colors: [bone, onyx, clay], position: [-6.0, 1.25, -.30], rotation: left, height: .75,
    camera: [-3.80, 1.71, .10],
  },
  {
    id: 'jersey-mesh', name: 'Mesh Jersey', price: 72, area: 'tees', type: 'tee',
    description: 'A mesh sport jersey with a V neck and contrast trim, built loose for layering over a base tee.',
    sizes, colors: [clay, onyx, moss], position: [-6.0, 1.28, -1.05], rotation: left, height: .78,
    graphic: 'wordmark', camera: [-3.80, 1.71, -.65],
  },
  {
    id: 'dress-oxford', name: 'Oxford Shirt', price: 86, area: 'tees', type: 'tee',
    description: 'A button-front oxford shirt with a pointed collar, a chest pocket and a curved hem, cut for layering.',
    sizes, colors: [bone, alloy, onyx], position: [-6.0, 1.26, -4.55], rotation: left, height: .76,
    camera: [-3.80, 1.71, -4.15],
  },
  {
    id: 'plain-tshirt', name: 'Plain Tee', price: 54, area: 'tees', type: 'tee',
    description: 'An unprinted crew tee in soft jersey, cut simple and boxy for layering under the heavier pieces.',
    sizes, colors: [bone, onyx, carbon], position: [-6.0, 1.25, -5.00], rotation: left, height: .75,
    camera: [-3.80, 1.71, -4.60],
  },
  {
    id: 'core-hoodie', name: 'Core Hoodie', price: 118, area: 'hoodies', type: 'hoodie',
    description: 'A dense brushed-cotton fleece hoodie with rib cuffs, a kangaroo pocket and a double-layer hood. Finished with a small VOID FORM chest print.',
    sizes, colors: [onyx, alloy, bone], position: [6.0, 1.13, 1.87], rotation: right, height: .95,
    graphic: 'wordmark', camera: [3.85, 1.73, 2.48],
  },
  {
    id: 'archive-hoodie', name: 'Archive Hoodie', price: 132, area: 'hoodies', type: 'hoodie',
    description: 'Brushed fleece in a relaxed fit with a worn-in pigment wash and an oversized Archive print. The deep rib hem keeps its shape.',
    sizes, colors: [alloy, clay, onyx], position: [6.0, 1.14, -1.7], rotation: right, height: .93,
    graphic: 'archive', camera: [3.72, 1.71, 1.11],
  },
  {
    id: 'studio-hoodie', name: 'Studio Hoodie', price: 124, area: 'hoodies', type: 'hoodie',
    description: 'A clean mid-weight fleece hoodie with a rounded hood, set-in sleeves and a plain kangaroo pocket. Finished with a small VOID FORM chest print.',
    sizes, colors: [alloy, onyx, clay], position: [6.0, 1.13, -.30], rotation: right, height: .91,
    graphic: 'wordmark', camera: [3.80, 1.73, .90],
  },
  {
    id: 'turtle-rib', name: 'Ribbed Turtleneck', price: 78, area: 'hoodies', type: 'hoodie',
    description: 'A slim ribbed turtleneck with a tall rolled neck and long sleeves, in a dense cotton-blend knit.',
    sizes, colors: [onyx, alloy, bone], position: [6.0, 1.12, 4.10], rotation: right, height: .89,
    camera: [3.80, 1.71, 5.00],
  },
  {
    id: 'rugby-stripe', name: 'Rugby Shirt', price: 98, area: 'hoodies', type: 'hoodie',
    description: 'A heavyweight rugby shirt with a woven collar, placket buttons and a ribbed hem built to take wear.',
    sizes, colors: [bone, moss, onyx], position: [6.0, 1.14, 2.25], rotation: right, height: .93,
    camera: [3.80, 1.71, 3.15],
  },
  {
    id: 'fleece-studio', name: 'Fleece Pullover', price: 124, area: 'hoodies', type: 'hoodie',
    description: 'A brushed fleece pullover hoodie with a lined hood, metal-tipped drawstrings and a front pocket.',
    sizes, colors: [alloy, onyx, clay], position: [6.0, 1.13, .60], rotation: right, height: .92,
    graphic: 'mark', camera: [3.80, 1.71, 1.50],
  },
  {
    id: 'cable-knit', name: 'Cable Knit Sweater', price: 118, area: 'hoodies', type: 'hoodie',
    description: 'A cable knit crew sweater in a dense wool blend, with a ribbed neck, cuffs and hem.',
    sizes, colors: [bone, clay, alloy], position: [6.0, 1.11, -1.00], rotation: right, height: .88,
    camera: [3.80, 1.71, -.10],
  },
  {
    id: 'knit-cardigan', name: 'Knit Cardigan', price: 132, area: 'hoodies', type: 'hoodie',
    description: 'A V neck cardigan in a soft knit with a ribbed front band, five buttons and two patch pockets.',
    sizes, colors: [clay, bone, onyx], position: [6.0, 1.15, -2.15], rotation: right, height: .95,
    camera: [3.80, 1.71, -1.25],
  },
  {
    id: 'flannel-check', name: 'Flannel Overshirt', price: 94, area: 'hoodies', type: 'hoodie',
    description: 'A brushed check flannel overshirt with two flap chest pockets, built to layer over a tee.',
    sizes, colors: [clay, onyx, moss], position: [6.0, 1.13, -4.40], rotation: right, height: .91,
    camera: [3.80, 1.71, -3.50],
  },
  {
    id: 'transit-jacket', name: 'Transit Bomber', price: 196, area: 'featured', type: 'jacket',
    description: 'A compact nylon flight jacket with brushed hardware, ribbed trims and angled hand pockets. Cut to sit just below the waist.',
    sizes: ['S', 'M', 'L', 'XL'], colors: [moss, onyx, clay], position: [.40, .75, -4.44], rotation: .08, height: .80,
    graphic: 'label', camera: [1.38, 1.69, -1.46],
  },
  {
    id: 'shell-jacket', name: 'Shell Jacket', price: 212, area: 'featured', type: 'jacket',
    description: 'A navy technical shell jacket with a full front zip, ribbed collar and cuffs, and angled zip pockets.',
    sizes: ['S', 'M', 'L', 'XL'], colors: [onyx, alloy, moss], position: [2.60, 1.20, -4.42], rotation: -.18, height: .76,
    camera: [1.55, 1.70, -1.60],
  },
  {
    id: 'field-cap', name: 'Field Cap', price: 42, area: 'accessories', type: 'cap',
    description: 'A six-panel cap in cotton twill with a pre-curved brim, embroidered VF mark and adjustable back strap.',
    sizes: ['One size'], colors: [onyx, moss, bone], position: [3.82, 1.02, -.15], rotation: -.52, height: .19,
    graphic: 'mark', camera: [2.50, 1.68, .92],
  },
  {
    id: 'utility-sling', name: 'Utility Sling', price: 74, area: 'accessories', type: 'bag',
    description: 'A compact ripstop sling with two zip compartments, a quick-release buckle and an adjustable webbing strap.',
    sizes: ['One size'], colors: [carbon, moss, onyx], position: [4.62, .92, -.51], rotation: -.28, height: .19,
    graphic: 'label', camera: [3.02, 1.66, 1.09],
  },
  {
    id: 'cargo-pants', name: 'Cargo Pants', price: 128, area: 'accessories', type: 'pants',
    description: 'Roomy straight-leg cargo pants in washed cotton twill, with flapped thigh pockets, back patch pockets and reinforced belt loops.',
    sizes, colors: [moss, onyx, clay], position: [3.08, 0, 1.0], rotation: .32, height: .95,
    camera: [1.85, 1.65, 1.85],
  },
  {
    id: 'bucket-hat', name: 'Bucket Hat', price: 48, area: 'accessories', type: 'cap',
    description: 'A soft cotton bucket hat with a sloped stitched brim, small air eyelets and a packable crown for travel.',
    sizes: ['One size'], colors: [bone, onyx, moss], position: [5.02, 1.00, -.70], rotation: .35, height: .14,
    camera: [3.55, 1.65, .55],
  },
  {
    id: 'messenger-bag', name: 'Field Messenger', price: 148, area: 'accessories', type: 'bag',
    description: 'A canvas messenger bag with a wide flap, two clip buckles, a reflective strip and a padded cross-body strap sized for a laptop.',
    sizes: ['One size'], colors: [carbon, onyx, moss], position: [3.35, .95, .10], rotation: -.22, height: .22,
    camera: [2.15, 1.62, 1.35],
  },
  {
    id: 'shirt-relic', name: 'Relic Tee', price: 54, area: 'accessories', type: 'relic',
    description: 'A single archival piece pulled straight from scan, print and all, and kept exactly as found rather than remade in-house.',
    sizes: ['One size'], colors: [{ name: 'As scanned', hex: '#aeada3' }], position: [4.0, 1.75, -.90], rotation: .4, height: .80,
    camera: [2.60, 1.65, .30],
  },
  {
    id: 'sunglasses-field', name: 'Field Sunglasses', price: 86, area: 'accessories', type: 'relic',
    description: 'A single found pair kept exactly as scanned, with its own frame finish and lens tint rather than ours.',
    sizes: ['One size'], colors: [{ name: 'As scanned', hex: '#aeada3' }], position: [3.55, 1.00, -.50], rotation: .3, height: .055,
    camera: [2.45, 1.55, .40],
  },
  {
    id: 'shoe-street', name: 'Street Shoe', price: 118, area: 'accessories', type: 'relic',
    description: 'A single found pair kept exactly as scanned, with its own colourway and branding rather than ours.',
    sizes: ['One size'], colors: [{ name: 'As scanned', hex: '#aeada3' }], position: [2.55, 0, 1.3], rotation: -.2, height: .12,
    camera: [1.45, 1.40, 1.9],
  },
  {
    id: 'signal-ring', name: 'Signal Ring', price: 890, area: 'accessories', type: 'ring',
    description: 'A solitaire-cut stone set in a polished band. Choose platinum, yellow gold or rose gold.',
    sizes: ['5', '6', '7', '8', '9'], colors: [platinum, yellowGold, roseGold], position: [4.25, 1.00, -.33], rotation: .15, height: .022,
    camera: [2.85, 1.64, .50],
  },
]

export const products: Product[] = collection.map(product => ({ ...product, image: `/images/${product.id}.webp` }))
export const productById = Object.fromEntries(products.map(product => [product.id, product])) as Record<string, Product>
export const dollars = (value: number) => `$${value.toFixed(2)}`

export const areas: { id: Area; name: string; title: string; pose: Pose }[] = [
  { id: 'overview', name: 'Overview', title: 'THE SHOWROOM', pose: { position: [.88, 1.69, 4.66], target: [.18, 1.86, -4.33], fov: 53 } },
  { id: 'tees', name: 'T-Shirts', title: 'COTTON JERSEY', pose: { position: [-2.72, 1.70, 2.36], target: [-5.78, 1.63, -.62], fov: 51 } },
  { id: 'hoodies', name: 'Hoodies', title: 'OUTERWEAR', pose: { position: [2.72, 1.69, 2.34], target: [5.74, 1.63, -.39], fov: 51 } },
  { id: 'featured', name: 'Featured', title: 'FEATURED LOOKS', pose: { position: [.54, 1.72, .99], target: [.38, 1.63, -4.78], fov: 47 } },
  { id: 'accessories', name: 'Accessories', title: 'ACCESSORIES', pose: { position: [2.06, 1.69, 1.39], target: [4.04, .95, -.51], fov: 50 } },
]

export const overview = areas[0].pose
