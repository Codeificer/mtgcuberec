import { describe, it, expect } from '@jest/globals';
import {
  cubeFormSchema,
  addCardSchema,
  searchCubesSchema,
  updateProfileSchema,
} from '@/lib/validators';

describe('Validators', () => {
  describe('cubeFormSchema', () => {
    it('should validate a valid cube form', () => {
      const validData = {
        name: 'Test Cube',
        description: 'A test cube',
        size: 360,
        format: 'VINTAGE',
        powerLevel: 'POWERED',
        singleton: true,
        visibility: 'PUBLIC',
        packSize: 15,
        numPacks: 3,
      };

      const result = cubeFormSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should reject invalid cube size', () => {
      const invalidData = {
        name: 'Test Cube',
        size: 100, // Too small
        format: 'VINTAGE',
        powerLevel: 'POWERED',
      };

      const result = cubeFormSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should reject invalid format', () => {
      const invalidData = {
        name: 'Test Cube',
        size: 360,
        format: 'INVALID_FORMAT',
        powerLevel: 'POWERED',
      };

      const result = cubeFormSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe('addCardSchema', () => {
    it('should validate a valid card addition', () => {
      const validData = {
        cubeId: 'clx1234567890abcdef',
        scryfallId: '12345678-1234-1234-1234-123456789012',
        tags: ['removal', 'instant'],
        notes: 'Great card for control',
      };

      const result = addCardSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should reject invalid Scryfall ID', () => {
      const invalidData = {
        cubeId: 'clx1234567890abcdef',
        scryfallId: 'not-a-uuid',
      };

      const result = addCardSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe('searchCubesSchema', () => {
    it('should validate search with all parameters', () => {
      const validData = {
        query: 'vintage',
        format: ['VINTAGE', 'LEGACY'],
        powerLevel: ['POWERED'],
        sizeMin: 360,
        sizeMax: 540,
        sortBy: 'name',
        sortOrder: 'asc',
        page: 1,
        pageSize: 20,
      };

      const result = searchCubesSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should use default values for optional fields', () => {
      const minimalData = {};

      const result = searchCubesSchema.safeParse(minimalData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.page).toBe(1);
        expect(result.data.pageSize).toBe(20);
        expect(result.data.sortBy).toBe('updatedAt');
        expect(result.data.sortOrder).toBe('desc');
      }
    });
  });

  describe('updateProfileSchema', () => {
    it('should validate profile updates', () => {
      const validData = {
        name: 'John Doe',
        email: 'john@example.com',
      };

      const result = updateProfileSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should reject invalid email', () => {
      const invalidData = {
        email: 'not-an-email',
      };

      const result = updateProfileSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should reject invalid phone number', () => {
      const invalidData = {
        phone: '0123', // E.164 numbers cannot start with zero
      };

      const result = updateProfileSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });
});
