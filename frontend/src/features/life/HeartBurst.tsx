import { motion, useReducedMotion } from 'motion/react'
import { Heart } from 'lucide-react'

export interface Burst { id: number; x: number; y: number }

export function HeartBurst({ x, y, onDone }: Burst & { onDone: () => void }) {
  const reduced = useReducedMotion()
  return <motion.div aria-hidden className="pointer-events-none absolute z-20 size-0"
    style={{ left: x, top: y }} initial={{ opacity: 1 }}
    animate={{ opacity: 0, y: reduced ? 0 : -24 }} transition={{ duration: .28, delay: .48 }}
    onAnimationComplete={onDone}>
    {!reduced && Array.from({ length: 8 }, (_, i) => {
      const angle = i / 8 * Math.PI * 2
      return <motion.span key={i} className="absolute -left-1 -top-1 size-2 rounded-full bg-white"
        initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: Math.cos(angle) * 50, y: Math.sin(angle) * 50, opacity: 0, scale: 0 }}
        transition={{ duration: .58, ease: 'easeOut' }} />
    })}
    <motion.div className="absolute -left-10 -top-10 drop-shadow-lg"
      initial={{ scale: reduced ? 1 : 0, rotate: reduced ? 0 : -12 }}
      animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 460, damping: 18 }}>
      <Heart className="size-20 fill-white text-white" strokeWidth={1.3} />
    </motion.div>
  </motion.div>
}
