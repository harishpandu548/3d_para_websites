import { AnimatePresence, motion } from 'motion/react'
import {
  Asterisk, ChevronDown, CircleHelp, Crosshair, Grid2X2, Move, Plus, RotateCcw, ShoppingBag, X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { DefaultLoadingManager } from 'three'
import { areas, brand, dollars, overview, products, type Area, type Colorway, type Pose, type Product } from './catalog'
import { BagPanel, Mark, ProductPanel } from './Panels'
import { inspectionPose, reducedMotion, viewDuration, type Controls } from './showroom/camera'
import { Scene, preloadScene } from './showroom/Scene'
import { useBag } from './store'

type Phase = 'loading' | 'intro' | 'explore' | 'unavailable'

function App() {
  const bag = useBag()
  const rig = useRef<Controls | null>(null)
  const markerNodes = useRef(new Map<string, HTMLButtonElement>())
  const [fonts, setFonts] = useState(false)
  const [phase, setPhase] = useState<Phase>('loading')
  const phaseRef = useRef<Phase>('loading')
  const [sceneReady, setSceneReady] = useState(false)
  const [loadPercent, setLoadPercent] = useState(0)
  const skip = useRef(false)
  const [skipRequested, setSkipRequested] = useState(false)
  const [area, setArea] = useState<Area>('overview')
  const [moving, setMoving] = useState(false)
  const [selected, setSelected] = useState<Product | undefined>()
  const [variant, setVariant] = useState<Colorway | undefined>()
  const [panelOpen, setPanelOpen] = useState(false)
  const [bagOpen, setBagOpen] = useState(false)
  const [shopOpen, setShopOpen] = useState(false)
  const [creditsOpen, setCreditsOpen] = useState(false)
  const [hovered, setHovered] = useState<string | undefined>()
  const [dragging, setDragging] = useState(false)
  const [toast, setToast] = useState<{ text: string; id: number } | undefined>()
  const lastPose = useRef<Pose | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const gesture = useRef<{ id: number; x: number; y: number; startX: number; startY: number; dragged: boolean } | null>(null)
  const pressedMarker = useRef<{ x: number; y: number } | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const shop = useRef<HTMLButtonElement>(null)
  const bagButton = useRef<HTMLButtonElement>(null)
  const credits = useRef<HTMLDialogElement>(null)
  const lastFocus = useRef<HTMLElement | null>(null)
  const areaInfo = areas.find(entry => entry.id === area)!

  const changePhase = useCallback((value: Phase) => {
    phaseRef.current = value
    setPhase(value)
  }, [])

  useEffect(() => {
    const update = (_: string, loaded: number, total: number) => {
      setLoadPercent(value => Math.max(value, Math.min(97, Math.floor(loaded / total * 96))))
    }
    DefaultLoadingManager.onProgress = update
    const families = document.fonts
    preloadScene()
    Promise.allSettled([families.load('800 72px "Barlow Condensed"'), families.load('14px "Space Mono"')]).then(() => setFonts(true))
    return () => {
      DefaultLoadingManager.onProgress = () => {}
      clearTimeout(toastTimer.current)
    }
  }, [])

  const assign = useCallback((controls: Controls) => { rig.current = controls }, [])
  const ready = useCallback(() => {
    if (phaseRef.current !== 'loading') return
    setLoadPercent(100)
    setSceneReady(true)
    if (skip.current || reducedMotion()) {
      rig.current?.cut(overview)
      changePhase('explore')
    } else {
      changePhase('intro')
      rig.current?.fly(overview, 2.65, () => changePhase('explore'))
    }
  }, [changePhase])
  const fail = useCallback(() => changePhase('unavailable'), [changePhase])
  const finishIntro = () => {
    skip.current = true
    setSkipRequested(true)
    if (phaseRef.current === 'intro') {
      rig.current?.cut(overview)
      changePhase('explore')
    }
  }

  function goTo(id: Area) {
    if (!sceneReady) return
    if (phaseRef.current === 'intro') finishIntro()
    setArea(id)
    setShopOpen(false)
    setPanelOpen(false)
    setSelected(undefined)
    setVariant(undefined)
    setHovered(undefined)
    lastPose.current = null
    setMoving(true)
    rig.current?.fly(areas.find(entry => entry.id === id)!.pose, viewDuration(), () => setMoving(false))
  }

  function inspect(product: Product) {
    if (!sceneReady || moving || selected || bagOpen || creditsOpen) return
    if (phaseRef.current === 'intro') finishIntro()
    lastPose.current = rig.current?.snapshot() ?? overview
    const focused = document.activeElement
    lastFocus.current = focused instanceof HTMLElement && focused.closest('.shop-menu') ? shop.current
      : focused instanceof HTMLElement && focused !== document.body ? focused : stage.current
    setSelected(product)
    setShopOpen(false)
    setHovered(undefined)
    setVariant(product.colors[0])
    setMoving(true)
    rig.current?.fly(inspectionPose(product), reducedMotion() ? 0 : 1.30, () => {
      setMoving(false)
      setPanelOpen(true)
    })
  }

  function closeProduct() {
    setPanelOpen(false)
    setSelected(undefined)
    setVariant(undefined)
    const pose = lastPose.current
    lastPose.current = null
    if (pose) {
      setMoving(true)
      rig.current?.fly(pose, viewDuration(), () => {
        setMoving(false)
        lastFocus.current?.focus({ preventScroll: true })
      })
    }
  }

  function closeBag() {
    setBagOpen(false)
    bagButton.current?.focus({ preventScroll: true })
  }

  function toggleBag() {
    if (bagOpen) { closeBag(); return }
    setShopOpen(false)
    setBagOpen(true)
  }

  function addItem(product: Product, size: string, color: string, quantity: number) {
    const added = bag.add(product, size, color, quantity)
    if (added) {
      setToast({ text: `${product.name} added to your bag`, id: Date.now() })
      clearTimeout(toastTimer.current)
      toastTimer.current = setTimeout(() => setToast(undefined), 3000)
    }
    return added
  }

  useEffect(() => {
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || creditsOpen) return
      if (bagOpen) closeBag()
      else if (shopOpen) { setShopOpen(false); shop.current?.focus() }
      else if (selected) closeProduct()
      else if (phase === 'intro') finishIntro()
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  })

  function down(event: PointerEvent<HTMLDivElement>) {
    if (!sceneReady || selected || moving || bagOpen || creditsOpen || event.button !== 0) return
    if (phaseRef.current === 'intro') finishIntro()
    if (shopOpen) setShopOpen(false)
    stage.current?.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, dragged: false }
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const input = gesture.current
    if (input && input.id === event.pointerId) {
      if (!input.dragged && Math.hypot(event.clientX - input.startX, event.clientY - input.startY) >= 5) {
        input.dragged = true
        setDragging(true)
        setHovered(undefined)
      }
      if (input.dragged) rig.current?.drag(event.clientX - input.x, event.clientY - input.y)
      input.x = event.clientX
      input.y = event.clientY
    } else if (phase === 'explore' && !selected && !moving && !bagOpen && !shopOpen && !creditsOpen) {
      setHovered(rig.current?.pick(event.clientX, event.clientY)?.id)
    }
  }
  function end(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const input = gesture.current
    if (!input || input.id !== event.pointerId) return
    gesture.current = null
    setDragging(false)
    if (!cancelled && !input.dragged) {
      const product = rig.current?.pick(event.clientX, event.clientY)
      if (product) inspect(product)
    }
  }
  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== stage.current || phase !== 'explore' || moving || selected || bagOpen) return
    const keys: Record<string, [number, number]> = { ArrowLeft: [34, 0], ArrowRight: [-34, 0], ArrowUp: [0, 23], ArrowDown: [0, -23] }
    if (keys[event.key]) {
      event.preventDefault()
      rig.current?.drag(...keys[event.key])
    }
    if (event.key.toLowerCase() === 'r') goTo('overview')
  }

  const markerEnabled = phase === 'explore' && !selected && !moving && !dragging && !shopOpen && !bagOpen && !creditsOpen
  const showCaption = sceneReady && !selected && !bagOpen && !dragging

  return <main className={`experience phase-${phase}`} style={{ '--accent': brand.accent } as React.CSSProperties}>
    <header className="topbar">
      <button type="button" className="brand" aria-label={`${brand.name} overview`} onClick={() => goTo('overview')} disabled={!sceneReady}>
        <Mark /><span>{brand.name}</span>
      </button>
      <div className="top-status"><span className="status-dot" /> <span>Virtual showroom</span></div>
      <div className="top-actions">
        <button type="button" ref={shop} className="shop-toggle" aria-expanded={shopOpen} aria-controls="shop-menu" disabled={!sceneReady}
          onClick={() => {
            if (selected) closeProduct()
            if (bagOpen) closeBag()
            setShopOpen(value => !value)
          }}><Grid2X2 size={15} /><span>Shop</span><ChevronDown size={15} /></button>
        <button type="button" ref={bagButton} className="bag-toggle" aria-label={`Open bag, ${bag.count} items`} aria-expanded={bagOpen} onClick={toggleBag}>
          <ShoppingBag size={17} /><span>Bag</span>
          <motion.b className="bag-count" key={bag.count} initial={toast && !reducedMotion() ? { scale: 1.25 } : false} animate={{ scale: 1 }}>{String(bag.count).padStart(2, '0')}</motion.b>
        </button>
      </div>
    </header>

    <section className="showroom-frame" aria-label="VOID FORM interactive showroom">
      <div className={`scene-stage${dragging ? ' is-dragging' : ''}${hovered ? ' is-hovering' : ''}`}
        ref={stage} tabIndex={0} aria-label="3D view. Drag or use the arrow keys to look around. Press R to reset."
        onPointerDown={down} onPointerMove={move} onPointerUp={event => end(event)}
        onPointerCancel={event => end(event, true)} onLostPointerCapture={event => end(event, true)}
        onPointerLeave={() => { if (!gesture.current) setHovered(undefined) }} onKeyDown={keyboard}>
        {fonts && <Scene assign={assign} onReady={ready} onFail={fail} markerNodes={markerNodes.current}
          hovered={hovered} selection={selected?.id} color={variant?.hex} />}
      </div>
      <div className="scene-shade" aria-hidden="true" />
      <span className="corner top-left" /><span className="corner top-right" />
      <span className="corner bottom-left" /><span className="corner bottom-right" />

      <div className="scene-markers" data-enabled={markerEnabled}>
        {products.map(product => <button type="button" key={product.id} data-area={product.area} className="marker"
          tabIndex={markerEnabled ? 0 : -1} aria-label={`Inspect ${product.name}`} data-hovered={hovered === product.id}
          ref={node => {
            if (node) markerNodes.current.set(product.id, node)
            else markerNodes.current.delete(product.id)
          }} onPointerDown={event => { pressedMarker.current = { x: event.clientX, y: event.clientY } }}
          onClick={event => {
            const start = pressedMarker.current
            pressedMarker.current = null
            if (!event.detail || !start || Math.hypot(event.clientX - start.x, event.clientY - start.y) < 5) inspect(product)
          }} onPointerEnter={() => setHovered(product.id)} onPointerLeave={() => setHovered(undefined)}
          onFocus={() => setHovered(product.id)} onBlur={() => setHovered(undefined)}>
          <Plus size={16} strokeWidth={1.7} />
          <span className="marker-label"><b>{product.name}</b><span>{dollars(product.price)}</span></span>
        </button>)}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {showCaption && <motion.div className="scene-caption" key={area} data-area={area} initial={{ opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }} transition={{ duration: reducedMotion() ? 0 : .28 }}>
          <p className="eyebrow"><span /> {brand.drop} <i>/</i> {brand.collection}</p>
          <h1>{areaInfo.title}</h1>
        </motion.div>}
      </AnimatePresence>
      {sceneReady && !selected && !bagOpen && <div className="drag-hint"><Move size={15} /> <span>Drag to explore</span></div>}
      {phase === 'intro' && <button type="button" className="skip in-scene" onClick={finishIntro}>Skip intro</button>}

      <AnimatePresence>
        {shopOpen && <motion.nav className="shop-menu" id="shop-menu" aria-label="Shop the collection"
          initial={{ opacity: 0, y: -9 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -9 }}
          transition={{ duration: reducedMotion() ? 0 : .24 }}>
          <div className="shop-heading"><div><p className="eyebrow">{brand.drop}</p><h2>{brand.collection}</h2></div>
            <button type="button" className="icon-button" onClick={() => { setShopOpen(false); shop.current?.focus() }} aria-label="Close shop"><X size={20} /></button></div>
          <div className="shop-products">{products.map(product => (
            <button type="button" key={product.id} disabled={moving} onClick={() => inspect(product)}>
              <img src={product.image} alt="" /><span>{product.name}</span><small>{dollars(product.price)}</small><Plus size={15} />
            </button>
          ))}</div>
        </motion.nav>}
      </AnimatePresence>
      <AnimatePresence>
        {panelOpen && selected && <ProductPanel key={selected.id} product={selected} blocked={bagOpen} onClose={closeProduct} onColor={setVariant} onAdd={addItem} />}
      </AnimatePresence>
      <AnimatePresence>
        {bagOpen && <BagPanel key="bag" bag={bag} onClose={closeBag} />}
      </AnimatePresence>
      <AnimatePresence>
        {toast && !bagOpen && <motion.div className="toast" key={toast.id} role="status"
          initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}>
          <Asterisk size={17} /><span>{toast.text}</span><button type="button" onClick={toggleBag}>View bag</button>
        </motion.div>}
      </AnimatePresence>
    </section>

    <footer className="dock">
      <div className="dock-label"><Crosshair size={18} /><span>Viewpoints</span></div>
      <nav className="area-nav" aria-label="Showroom viewpoints">
        {areas.map((entry, i) => <button type="button" key={entry.id} disabled={!sceneReady}
          aria-current={entry.id === area && !selected ? 'location' : undefined} onClick={() => goTo(entry.id)}>
          <span className="area-index">{String(i + 1).padStart(2, '0')}</span>{entry.name}
        </button>)}
      </nav>
      <div className="dock-actions">
        <button type="button" className="reset" onClick={() => goTo('overview')} disabled={!sceneReady}><RotateCcw size={15} /><span>Reset view</span></button>
        <button type="button" className="icon-button credit-button" onClick={() => { credits.current?.showModal(); setCreditsOpen(true) }}
          aria-label="Controls and asset credits" title="Controls and asset credits"><CircleHelp size={18} /></button>
      </div>
    </footer>

    <dialog className="credits" ref={credits} onClose={() => setCreditsOpen(false)}>
      <div className="drawer-header"><h2>SHOWROOM CONTROLS</h2>
        <button type="button" className="icon-button" onClick={() => credits.current?.close()} aria-label="Close controls and asset credits"><X size={21} /></button></div>
      <div className="credits-copy">
        <p>Drag or focus the 3D view and use the arrow keys to look around. Choose a viewpoint below the showroom or press <kbd>R</kbd> to return to the overview. Select a product or its marker to inspect it.</p>
        <h3>Asset credits</h3>
        <p>T-Shirt, Hoodie, Bomber Jacket, Baseball Cap, Belt Bag, Cargo Pants and Court Sneaker by <a href="https://vinish.dev/free-3d-models/" target="_blank" rel="noreferrer">vinish.dev</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Garment drape, colorways and VOID FORM graphics adapted for the showroom.</p>
        <p>Full Mannequin Form by <a href="https://3dassets.dev/assets/clothing-rail-and-wardrobe-mannequin-full-form-e937795f" target="_blank" rel="noreferrer">3DAssets.dev</a>. Surface maps and studio HDRI by <a href="https://polyhaven.com/" target="_blank" rel="noreferrer">Poly Haven</a>. CC0.</p>
      </div>
    </dialog>

    <AnimatePresence>
      {(phase === 'loading' || phase === 'unavailable') && <motion.div className="loading"
        exit={{ opacity: 0 }} transition={{ duration: reducedMotion() ? 0 : .65 }}>
        <div className="load-identity"><Mark size={47} /><strong>{brand.name}</strong><span>{brand.collection}</span></div>
        {phase === 'loading' ? <div className="loader-status">
          <div className="loader-meta"><span>Preparing showroom</span><output>{String(loadPercent).padStart(2, '0')}%</output></div>
          <div className="progress" role="progressbar" aria-label="Showroom assets" aria-valuenow={loadPercent}><span style={{ width: `${loadPercent}%` }} /></div>
          <button type="button" className="skip" aria-pressed={skipRequested} onClick={finishIntro}>
            {skipRequested ? 'Intro will be skipped' : 'Skip intro'}
          </button>
        </div> : <div className="loader-status unavailable">
          <p>The 3D showroom could not start. Open it in a desktop browser with WebGL 2 enabled, or try reloading.</p>
          <button type="button" className="outline-action" onClick={() => location.reload()}>Reload showroom</button>
        </div>}
      </motion.div>}
    </AnimatePresence>
  </main>
}

export default App
