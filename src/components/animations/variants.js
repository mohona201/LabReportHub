/**
 * Centralized Framer Motion Animation Variants & Spring Configurations
 * Designed for clinical dark theme, low-overhead performance, and reduced-motion compliance.
 */

// Spring configurations
export const springs = {
  snappy: { type: 'spring', stiffness: 450, damping: 30 },
  gentle: { type: 'spring', stiffness: 280, damping: 25 },
  bouncy: { type: 'spring', stiffness: 350, damping: 15 },
  smooth: { duration: 0.28, ease: [0.16, 1, 0.3, 1] }
};

// Page transitions (subtle fade + upward translation without layout shifts)
export const pageVariants = {
  initial: {
    opacity: 0,
    y: 8
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.24,
      ease: [0.16, 1, 0.3, 1]
    }
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: {
      duration: 0.16,
      ease: 'easeIn'
    }
  }
};

// Scroll-reveal section variants
export const sectionVariants = {
  hidden: {
    opacity: 0,
    y: 18
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.35,
      ease: [0.16, 1, 0.3, 1]
    }
  }
};

// Interactive card hover variants
export const cardHoverVariants = {
  initial: { y: 0, boxShadow: 'var(--shadow-sm)' },
  hover: {
    y: -3,
    boxShadow: 'var(--shadow-md)',
    transition: { duration: 0.2, ease: 'easeOut' }
  },
  tap: {
    scale: 0.99,
    transition: { duration: 0.1 }
  }
};

// Button micro-interaction variants
export const buttonVariants = {
  initial: { scale: 1 },
  hover: {
    y: -1.5,
    transition: { duration: 0.18, ease: 'easeOut' }
  },
  tap: {
    scale: 0.97,
    y: 0,
    transition: { duration: 0.08 }
  }
};

// Modal animation variants
export const modalBackdropVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.2, ease: 'easeOut' }
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.15, ease: 'easeIn' }
  }
};

export const modalContentVariants = {
  hidden: {
    opacity: 0,
    scale: 0.96,
    y: 10
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      type: 'spring',
      damping: 26,
      stiffness: 340
    }
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: 8,
    transition: {
      duration: 0.15,
      ease: 'easeIn'
    }
  }
};

// Dropdown menu variants
export const dropdownVariants = {
  hidden: {
    opacity: 0,
    scale: 0.95,
    y: -6,
    transformOrigin: 'top right'
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      type: 'spring',
      damping: 22,
      stiffness: 380
    }
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: -4,
    transition: {
      duration: 0.12,
      ease: 'easeIn'
    }
  }
};

// Staggered list container & items
export const staggerContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.02
    }
  }
};

export const listItemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.25, ease: [0.16, 1, 0.3, 1] }
  }
};

