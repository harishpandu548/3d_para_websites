import { Box, Check, Minus, Plus, ShoppingBag, X } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { brand, dollars, productById, type Colorway, type Product } from './catalog'
import { maxQuantity, type useBag } from './store'

export function Mark({ size = 31 }: { size?: number }) {
  return <svg viewBox="0 0 90 82" width={size} height={size} fill="currentColor" aria-hidden="true">
    <path d="M0 0h27l18 38L64 0h26L58 65H32L0 0Zm14 53h27L27 80 14 53Zm52 2h23L76 80H53l13-25Z" />
  </svg>
}

function Quantity({ number, onChange, title = 'Quantity' }: { number: number; onChange: (delta: number) => void; title?: string }) {
  return <div className="quantity" role="group" aria-label={title}>
    <button type="button" onClick={() => onChange(-1)} disabled={number <= 1} aria-label={`Decrease ${title.toLowerCase()}`}><Minus size={15} /></button>
    <span aria-live="polite">{number}</span>
    <button type="button" onClick={() => onChange(1)} disabled={number >= maxQuantity} aria-label={`Increase ${title.toLowerCase()}`}><Plus size={15} /></button>
  </div>
}

export function ProductPanel({ product, blocked, onClose, onColor, onAdd }: {
  product: Product; blocked: boolean; onClose: () => void; onColor: (color: Colorway) => void;
  onAdd: (product: Product, size: string, color: string, quantity: number) => number
}) {
  const shouldReduce = useReducedMotion()
  const [size, setSize] = useState(product.sizes.length === 1 ? product.sizes[0] : '')
  const [color, setColor] = useState(product.colors[0])
  const [quantity, setQuantity] = useState(1)
  const [message, setMessage] = useState('')
  const [added, setAdded] = useState(false)
  const close = useRef<HTMLButtonElement>(null)
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    close.current?.focus({ preventScroll: true })
    return () => clearTimeout(feedbackTimer.current)
  }, [])

  return <motion.aside className="drawer product-drawer" role="dialog" aria-labelledby="product-heading" inert={blocked}
    initial={{ x: '100%', opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: '100%', opacity: 0 }}
    transition={{ duration: shouldReduce ? 0 : .41, ease: [0.23, 1, 0.32, 1] }}>
    <header className="drawer-header"><span className="eyebrow"><Box size={15} /> Product inspection</span>
      <button type="button" ref={close} className="icon-button" onClick={onClose} aria-label="Close product"><X size={21} /></button></header>
    <div className="drawer-scroll">
      <div className="product-photo"><img src={product.image} alt={product.name} /><span>{brand.drop} / {brand.mark}</span></div>
      <div className="product-copy">
        <div className="product-title"><h2 id="product-heading">{product.name}</h2><span>{dollars(product.price)}</span></div>
        <p>{product.description}</p>
      </div>
      <fieldset className="variants">
        <legend>Color <span>{color.name}</span></legend>
        <div className="swatches">{product.colors.map(option => (
          <button type="button" key={option.name} aria-pressed={option.name === color.name} aria-label={option.name}
            title={option.name} onClick={() => { setColor(option); onColor(option) }}>
            <span style={{ background: option.hex }} />
          </button>
        ))}</div>
      </fieldset>
      <fieldset className="variants">
        <legend>Size <span>{size}</span></legend>
        <div className="sizes">{product.sizes.map(option => (
          <button type="button" key={option} aria-pressed={option === size} onClick={() => { setSize(option); setMessage('') }}>{option}</button>
        ))}</div>
      </fieldset>
    </div>
    <footer className="drawer-footer">
      {message && <p role="status" className="variant-message">{message}</p>}
      <div className="purchase">
        <Quantity number={quantity} onChange={delta => setQuantity(value => Math.max(1, Math.min(maxQuantity, value + delta)))} />
        <button className="action" type="button" onClick={() => {
          if (!size) { setMessage('Select a size to add this item.'); return }
          if (!onAdd(product, size, color.name, quantity)) { setMessage('This variant has reached the bag quantity limit.'); return }
          setMessage('')
          setAdded(true)
          clearTimeout(feedbackTimer.current)
          feedbackTimer.current = setTimeout(() => setAdded(false), 1150)
        }}>{added ? <Check size={18} /> : <ShoppingBag size={17} />}{added ? 'Added to bag' : 'Add to bag'}</button>
      </div>
    </footer>
  </motion.aside>
}

export function BagPanel({ bag, onClose }: { bag: ReturnType<typeof useBag>; onClose: () => void }) {
  const shouldReduce = useReducedMotion()
  const [checkout, setCheckout] = useState(false)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => { close.current?.focus({ preventScroll: true }) }, [])
  return <motion.aside className="drawer bag-drawer" role="dialog" aria-labelledby="bag-heading"
    initial={{ x: '100%', opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: '100%', opacity: 0 }}
    transition={{ duration: shouldReduce ? 0 : .41, ease: [0.23, 1, 0.32, 1] }}>
    <header className="drawer-header">
      <h2 id="bag-heading">YOUR BAG <small>{String(bag.count).padStart(2, '0')}</small></h2>
      <button type="button" ref={close} className="icon-button" onClick={onClose} aria-label="Close bag"><X size={21} /></button>
    </header>
    {!bag.lines.length ? <div className="bag-empty">
      <ShoppingBag size={37} strokeWidth={1} /><h3>Your bag is empty.</h3>
      <button className="outline-action" type="button" onClick={onClose}>Explore the showroom</button>
    </div> : <>
      <div className="drawer-scroll bag-lines">{bag.lines.map(line => {
        const product = productById[line.id]
        return <article className="bag-line" key={line.key}>
          <img src={product.image} alt="" />
          <div className="bag-line-copy">
            <div className="bag-line-heading"><h3>{product.name}</h3><span>{dollars(product.price * line.quantity)}</span></div>
            <p>{line.color} / {line.size}</p>
            <div className="bag-line-actions">
              <Quantity number={line.quantity} title={`${product.name} quantity`} onChange={delta => { setCheckout(false); bag.change(line.key, delta) }} />
              <button className="text-action" type="button" aria-label={`Remove ${product.name}`} onClick={() => { setCheckout(false); bag.remove(line.key) }}>Remove</button>
            </div>
          </div>
        </article>
      })}</div>
      <footer className="drawer-footer bag-footer">
        <p className="subtotal"><span>Subtotal</span><strong>{dollars(bag.subtotal)}</strong></p>
        <button type="button" className="action" onClick={() => setCheckout(true)}>{checkout ? <Check size={17} /> : <ShoppingBag size={17} />}{checkout ? 'Demo checkout complete' : 'Simulate checkout'}</button>
        {checkout && <p className="checkout-status" role="status">Simulation complete. Your bag is still available to edit.</p>}
      </footer>
    </>}
  </motion.aside>
}
