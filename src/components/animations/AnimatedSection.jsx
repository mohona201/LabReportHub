import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { sectionVariants } from './variants';

export default function AnimatedSection({
  children,
  className = '',
  style = {},
  delay = 0,
  as = 'div'
}) {
  const shouldReduceMotion = useReducedMotion();
  const Component = motion[as] || motion.div;

  if (shouldReduceMotion) {
    const Tag = as;
    return <Tag className={className} style={style}>{children}</Tag>;
  }

  return (
    <Component
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-30px' }}
      variants={{
        hidden: sectionVariants.hidden,
        visible: {
          ...sectionVariants.visible,
          transition: {
            ...sectionVariants.visible.transition,
            delay
          }
        }
      }}
      className={className}
      style={{
        boxSizing: 'border-box',
        ...style
      }}
    >
      {children}
    </Component>
  );
}

