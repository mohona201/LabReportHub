import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cardHoverVariants } from './variants';

export default function AnimatedCard({
  children,
  className = '',
  style = {},
  interactive = true,
  onClick,
  ...props
}) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion || !interactive) {
    return (
      <div
        className={`card ${className}`}
        style={style}
        onClick={onClick}
        {...props}
      >
        {children}
      </div>
    );
  }

  return (
    <motion.div
      initial="initial"
      whileHover="hover"
      whileTap={onClick ? 'tap' : undefined}
      variants={cardHoverVariants}
      className={`card ${className}`}
      style={{
        cursor: onClick ? 'pointer' : 'default',
        boxSizing: 'border-box',
        ...style
      }}
      onClick={onClick}
      {...props}
    >
      {children}
    </motion.div>
  );
}

