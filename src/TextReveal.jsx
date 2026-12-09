import { Fragment } from 'react';
import { motion, useReducedMotion } from 'motion/react';

const hidden = { y: '70%', opacity: 0, filter: 'blur(12px)' };
const visible = { y: '0%', opacity: 1, filter: 'blur(0px)' };
const rise = { type: 'spring', stiffness: 140, damping: 26, mass: 1.2 };
const fade = { type: 'tween', duration: 0.45, ease: 'easeOut' };

export function TextReveal({ text, delay = 0.42, stagger = 0.025, slowdown = 1 }) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) return <span dir="auto">{text}</span>;

  const wordRise = {
    ...rise,
    stiffness: rise.stiffness / slowdown ** 2,
    damping: rise.damping / slowdown,
  };
  const wordFade = { ...fade, duration: fade.duration * slowdown };
  let wordIndex = 0;

  return (
    <span key={text} dir="auto">
      {text.split(/(\s+)/u).map((part, index) => {
        if (index % 2 === 1 || !part) {
          return <Fragment key={index}>{part}</Fragment>;
        }

        const wordDelay = delay + wordIndex * stagger;
        wordIndex += 1;

        return (
          <motion.span
            key={index}
            style={{ display: 'inline-block' }}
            initial={hidden}
            animate={visible}
            transition={{
              y: { ...wordRise, delay: wordDelay },
              opacity: { ...wordFade, delay: wordDelay },
              filter: { ...wordFade, delay: wordDelay },
            }}
          >
            {part}
          </motion.span>
        );
      })}
    </span>
  );
}
