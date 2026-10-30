import { describe, it } from 'node:test';
import assert from 'node:assert';
import authService from '../src/services/authService.js';
import {
  springs,
  pageVariants,
  sectionVariants,
  cardHoverVariants,
  buttonVariants,
  modalBackdropVariants,
  modalContentVariants,
  dropdownVariants
} from '../src/components/animations/variants.js';

describe('Auth Workflow & Utilities Test Suite', () => {
  it('authService exposes required methods including resendConfirmation', () => {
    assert.strictEqual(typeof authService.signUp, 'function');
    assert.strictEqual(typeof authService.signIn, 'function');
    assert.strictEqual(typeof authService.signOut, 'function');
    assert.strictEqual(typeof authService.resendConfirmation, 'function');
    assert.strictEqual(typeof authService.resetPassword, 'function');
    assert.strictEqual(typeof authService.updatePassword, 'function');
  });

  it('animation variants structure satisfies framer-motion expectations', () => {
    // Page variants
    assert.ok(pageVariants.initial);
    assert.ok(pageVariants.animate);
    assert.ok(pageVariants.exit);
    assert.strictEqual(pageVariants.initial.opacity, 0);
    assert.strictEqual(pageVariants.animate.opacity, 1);

    // Section reveal variants
    assert.ok(sectionVariants.hidden);
    assert.ok(sectionVariants.visible);
    assert.strictEqual(sectionVariants.hidden.opacity, 0);
    assert.strictEqual(sectionVariants.visible.opacity, 1);

    // Card hover variants
    assert.ok(cardHoverVariants.initial);
    assert.ok(cardHoverVariants.hover);
    assert.ok(cardHoverVariants.tap);

    // Button variants
    assert.ok(buttonVariants.initial);
    assert.ok(buttonVariants.hover);
    assert.ok(buttonVariants.tap);

    // Modal variants
    assert.ok(modalBackdropVariants.hidden);
    assert.ok(modalBackdropVariants.visible);
    assert.ok(modalContentVariants.hidden);
    assert.ok(modalContentVariants.visible);

    // Dropdown variants
    assert.ok(dropdownVariants.hidden);
    assert.ok(dropdownVariants.visible);
    assert.ok(dropdownVariants.exit);

    // Spring physics presets
    assert.ok(springs.snappy);
    assert.strictEqual(springs.snappy.type, 'spring');
    assert.ok(springs.snappy.stiffness > 0);
    assert.ok(springs.snappy.damping > 0);
  });
});
