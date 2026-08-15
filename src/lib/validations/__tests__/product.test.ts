/**
 * Product validation tests
 */

import { describe, it, expect } from 'vitest'
import {
  validateProduct,
  validateProductName,
  validateProductDescription,
  validateProductPrice,
  validateProductCurrency,
  sanitizeProductData,
  formatValidationErrors,
  VALIDATION_RULES,
  ERROR_CODES,
} from '../product';

describe('Product Validation', () => {
  describe('validateProductName', () => {
    it('should pass for valid names', () => {
      const errors = validateProductName('Valid Product Name');
      expect(errors).toHaveLength(0);
    });

    it('should fail for empty names', () => {
      const errors = validateProductName('');
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe(ERROR_CODES.REQUIRED_FIELD);
    });

    it('should fail for names that are too long', () => {
      const longName = 'a'.repeat(VALIDATION_RULES.NAME.MAX_LENGTH + 1);
      const errors = validateProductName(longName);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe(ERROR_CODES.INVALID_LENGTH);
    });

    it('should fail for names with invalid characters', () => {
      const errors = validateProductName('Product <script>');
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe(ERROR_CODES.INVALID_FORMAT);
    });

    it('should trim whitespace', () => {
      const errors = validateProductName('  Valid Name  ');
      expect(errors).toHaveLength(0);
    });
  });

  describe('validateProductPrice', () => {
    it('should pass for valid prices', () => {
      const errors = validateProductPrice(99.99);
      expect(errors).toHaveLength(0);
    });

    it('should fail for zero price', () => {
      const errors = validateProductPrice(0);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe(ERROR_CODES.INVALID_VALUE);
    });

    it('should fail for negative prices', () => {
      const errors = validateProductPrice(-10);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe(ERROR_CODES.INVALID_VALUE);
    });

    it('should fail for prices that are too high', () => {
      const errors = validateProductPrice(VALIDATION_RULES.PRICE.MAX_VALUE + 1);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe(ERROR_CODES.INVALID_VALUE);
    });

    it('should fail for non-numeric prices', () => {
      const errors = validateProductPrice(NaN);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe(ERROR_CODES.INVALID_FORMAT);
    });

    it('should fail for prices with too many decimal places', () => {
      const errors = validateProductPrice(99.999);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe(ERROR_CODES.INVALID_FORMAT);
    });
  });

  describe('validateProductDescription', () => {
    it('should pass for valid descriptions', () => {
      const errors = validateProductDescription('A valid description');
      expect(errors).toHaveLength(0);
    });

    it('should pass for undefined descriptions', () => {
      const errors = validateProductDescription(undefined);
      expect(errors).toHaveLength(0);
    });

    it('should fail for descriptions that are too long', () => {
      const longDescription = 'a'.repeat(VALIDATION_RULES.DESCRIPTION.MAX_LENGTH + 1);
      const errors = validateProductDescription(longDescription);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe(ERROR_CODES.INVALID_LENGTH);
    });
  });

  describe('validateProductCurrency', () => {
    it('should pass for valid currencies', () => {
      VALIDATION_RULES.CURRENCY.ALLOWED_CURRENCIES.forEach(currency => {
        const errors = validateProductCurrency(currency);
        expect(errors).toHaveLength(0);
      });
    });

    it('should fail for invalid currencies', () => {
      const errors = validateProductCurrency('INVALID');
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe(ERROR_CODES.INVALID_CURRENCY);
    });

    it('should pass for undefined currency', () => {
      const errors = validateProductCurrency(undefined);
      expect(errors).toHaveLength(0);
    });
  });

  describe('validateProduct', () => {
    const validProduct = {
      name: 'Test Product',
      description: 'A test product',
      price: 99.99,
      currency: 'INR' as const,
      isActive: true,
    };

    it('should pass for valid product data', () => {
      const result = validateProduct(validProduct);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should fail for invalid product data', () => {
      const invalidProduct = {
        name: '',
        description: 'a'.repeat(600),
        price: -10,
        currency: 'INVALID' as any,
        isActive: true,
      };

      const result = validateProduct(invalidProduct);
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe('sanitizeProductData', () => {
    it('should trim strings and set defaults', () => {
      const input = {
        name: '  Test Product  ',
        description: '  Test Description  ',
        price: 99.999,
        currency: undefined,
        isActive: undefined,
      };

      const result = sanitizeProductData(input);

      expect(result.name).toBe('Test Product');
      expect(result.description).toBe('Test Description');
      expect(result.price).toBe(100); // Rounded to 2 decimal places
      expect(result.currency).toBe('INR');
      expect(result.isActive).toBe(true);
    });

    it('should handle undefined description', () => {
      const input = {
        name: 'Test',
        description: undefined,
        price: 99.99,
        currency: 'USD' as const,
        isActive: false,
      };

      const result = sanitizeProductData(input);
      expect(result.description).toBeUndefined();
    });
  });

  describe('formatValidationErrors', () => {
    it('should format errors correctly', () => {
      const errors = [
        { field: 'name', message: 'Name is required', code: ERROR_CODES.REQUIRED_FIELD },
        { field: 'price', message: 'Price is invalid', code: ERROR_CODES.INVALID_VALUE },
      ];

      const result = formatValidationErrors(errors);

      expect(result).toEqual({
        name: 'Name is required',
        price: 'Price is invalid',
      });
    });
  });
});