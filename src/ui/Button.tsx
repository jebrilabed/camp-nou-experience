import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  /** "alt" = the quieter grey button */
  alt?: boolean;
}

export function Button({ children, onClick, disabled, alt }: Props) {
  const look = disabled
    ? 'bg-white/10 text-white/40 cursor-not-allowed'
    : alt
      ? 'bg-white/10 hover:bg-white/20'
      : 'bg-linear-to-r from-[#004d98] to-[#a50044] hover:brightness-125';
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      disabled={disabled}
      className={`w-full rounded-xl px-4 py-3 font-semibold transition ${look}`}
    >
      {children}
    </motion.button>
  );
}
