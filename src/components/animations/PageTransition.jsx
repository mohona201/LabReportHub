import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { pageVariants } from './variants';

export default function PageTransition({ children, className = '', style = {} }) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return (
      <div className={className} style={{ width: '100%', ...style }}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      initial="initial"
      animate="animate"
      exit="exit"
      variants={pageVariants}
      className={className}
      style={{
        width: '100%',
        boxSizing: 'border-box',
        ...style
      }}
    >
      {children}
    </motion.div>
  );
}

