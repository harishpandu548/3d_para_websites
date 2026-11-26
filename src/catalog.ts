export const brand = { name: 'VOID FORM', mark: 'VF', drop: 'DROP 01', collection: 'Industrial Studies', accent: '#d9fa42' }

export type Point = [number, number, number]
export type Area = 'overview' | 'tees' | 'hoodies' | 'featured' | 'accessories'
export type Garment = 'tee' | 'hoodie' | 'jacket' | 'cap' | 'bag'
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
  graphic: 'signal' | 'offset' | 'wordmark' | 'archive' | 'label' | 'mark'
  camera: Point
  image: string
}

const onyx = { name: 'Onyx', hex: '#292b29' }
const bone = { name: 'Bone', hex: '#d1c9b4' }
const alloy = { name: 'Alloy', hex: '#777a74' }
const moss = { name: 'Moss', hex: '#626a48' }
const carbon = { name: 'Carbon', hex: '#464642' }
const clay = { name: 'Clay', hex: '#8b6553' }
const sizes = ['XS', 'S', 'M', 'L', 'XL']
const left = Math.PI * 0.39
const right = -Math.PI * 0.39

const collection: Omit<Product, 'image'>[] = [
  {
    id: 'signal-tee', name: 'Signal Tee', price: 58, area: 'tees', type: 'tee',
    description: 'Heavyweight 260 GSM cotton jersey with a screen-printed signal graphic. Cut boxy, with dropped shoulders and a ribbed crew neck.',
    sizes, colors: [bone, onyx, moss], position: [-6.0, 1.2, 1.82], rotation: left, height: .78,
    graphic: 'signal', camera: [-3.59, 1.71, 1.95],
  },
  {
    id: 'offset-tee', name: 'Offset Tee', price: 64, area: 'tees', type: 'tee',
    description: 'Pigment-dyed cotton with a dry hand and a wide, cropped fit. The oversized Offset print is designed to soften with wear.',
    sizes, colors: [carbon, bone, clay], position: [-6.0, 1.2, -1.72], rotation: left, height: .78,
    graphic: 'offset', camera: [-3.89, 1.71, -.86],
  },
  {
    id: 'core-hoodie', name: 'Core Hoodie', price: 118, area: 'hoodies', type: 'hoodie',
    description: 'A dense brushed-cotton fleece hoodie with rib cuffs, a kangaroo pocket and a double-layer hood. Finished with a small VOID FORM chest print.',
    sizes, colors: [onyx, alloy, bone], position: [6.0, 1.11, 1.87], rotation: right, height: 1.03,
    graphic: 'wordmark', camera: [3.85, 1.81, 2.64],
  },
  {
    id: 'archive-hoodie', name: 'Archive Hoodie', price: 132, area: 'hoodies', type: 'hoodie',
    description: 'Brushed fleece in a relaxed fit with a worn-in pigment wash and an oversized Archive print. The deep rib hem keeps its shape.',
    sizes, colors: [alloy, clay, onyx], position: [6.0, 1.11, -1.7], rotation: right, height: 1.03,
    graphic: 'archive', camera: [3.72, 1.81, 1.30],
  },
  {
    id: 'transit-jacket', name: 'Transit Bomber', price: 196, area: 'featured', type: 'jacket',
    description: 'A compact nylon flight jacket with brushed hardware, ribbed trims and angled hand pockets. Cut to sit just below the waist.',
    sizes: ['S', 'M', 'L', 'XL'], colors: [moss, onyx, clay], position: [-1.26, 1.29, -2.85], rotation: .12, height: .80,
    graphic: 'label', camera: [-.56, 1.80, -.58],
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
]

export const products: Product[] = collection.map(product => ({ ...product, image: `/images/${product.id}.webp` }))
export const productById = Object.fromEntries(products.map(product => [product.id, product])) as Record<string, Product>
export const dollars = (value: number) => `$${value.toFixed(2)}`

export const areas: { id: Area; name: string; title: string; pose: Pose }[] = [
  { id: 'overview', name: 'Overview', title: 'THE SHOWROOM', pose: { position: [-.21, 1.76, 4.70], target: [.05, 1.90, -4.2], fov: 59 } },
  { id: 'tees', name: 'T-Shirts', title: 'T-SHIRT DISPLAY', pose: { position: [-2.74, 1.78, 2.25], target: [-5.89, 1.61, -.79], fov: 58 } },
  { id: 'hoodies', name: 'Hoodies', title: 'HOODIES & OUTERWEAR', pose: { position: [2.72, 1.81, 2.34], target: [5.89, 1.62, -.39], fov: 57 } },
  { id: 'featured', name: 'Featured', title: 'FEATURED LOOKS', pose: { position: [0, 1.81, -.13], target: [0, 1.66, -4.75], fov: 53 } },
  { id: 'accessories', name: 'Accessories', title: 'ACCESSORIES', pose: { position: [2.06, 1.72, 1.39], target: [4.04, .90, -.51], fov: 54 } },
]

export const overview = areas[0].pose
