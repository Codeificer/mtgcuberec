# Testing Guide

This document provides comprehensive information about testing the MTG Cube Recommendation Platform.

## Table of Contents

- [Testing Stack](#testing-stack)
- [Running Tests](#running-tests)
- [Test Structure](#test-structure)
- [Writing Tests](#writing-tests)
- [Test Coverage](#test-coverage)
- [E2E Testing](#e2e-testing)
- [Best Practices](#best-practices)

## Testing Stack

The application uses the following testing tools:

- **Jest**: JavaScript testing framework
- **React Testing Library**: Testing utilities for React components
- **@testing-library/jest-dom**: Custom Jest matchers for DOM assertions
- **Playwright** (optional): End-to-end testing framework

## Running Tests

### Unit and Integration Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm test -- --watch

# Run tests with coverage
npm test -- --coverage

# Run specific test file
npm test -- validators.test.ts

# Run tests matching pattern
npm test -- --testNamePattern="Button Component"
```

### E2E Tests (if implemented)

```bash
# Run Playwright tests
npx playwright test

# Run in UI mode
npx playwright test --ui

# Run specific browser
npx playwright test --project=chromium
```

## Test Structure

```
__tests__/
├── components/          # Component tests
│   ├── ui/             # UI component tests
│   └── features/       # Feature component tests
├── lib/                # Utility function tests
│   ├── validators.test.ts
│   └── utils.test.ts
├── server/             # Server-side tests
│   └── routers/        # tRPC router tests
└── integration/        # Integration tests
```

## Writing Tests

### Unit Tests

Test individual functions and utilities:

```typescript
// __tests__/lib/validators.test.ts
import { cubeFormSchema } from '@/lib/validators';

describe('cubeFormSchema', () => {
  it('should validate correct cube data', () => {
    const validData = {
      name: 'Test Cube',
      size: 360,
      format: 'VINTAGE',
      powerLevel: 'POWERED',
    };
    
    const result = cubeFormSchema.safeParse(validData);
    expect(result.success).toBe(true);
  });
});
```

### Component Tests

Test React components with React Testing Library:

```typescript
// __tests__/components/ui/button.test.tsx
import { render, screen } from '@testing-library/react';
import { Button } from '@/components/ui/button';

describe('Button Component', () => {
  it('should render with text', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });
});
```

### Integration Tests

Test multiple components working together:

```typescript
// __tests__/integration/cube-creation.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import CubeCreatePage from '@/app/cubes/create/page';

describe('Cube Creation Flow', () => {
  it('should create a cube with valid data', async () => {
    render(<CubeCreatePage />);
    
    // Fill form
    fireEvent.change(screen.getByLabelText('Cube Name'), {
      target: { value: 'My Test Cube' }
    });
    
    // Submit
    fireEvent.click(screen.getByText('Create Cube'));
    
    // Assert success
    await screen.findByText('Cube created successfully');
  });
});
```

### API/Router Tests

Test tRPC routers:

```typescript
// __tests__/server/routers/cubes.test.ts
import { createCaller } from '@/server/routers/cubes';

describe('Cubes Router', () => {
  it('should create a cube', async () => {
    const caller = createCaller({
      session: { user: { id: 'test-user' } },
      db: mockDb,
    });
    
    const cube = await caller.create({
      name: 'Test Cube',
      size: 360,
      format: 'VINTAGE',
      powerLevel: 'POWERED',
    });
    
    expect(cube.name).toBe('Test Cube');
  });
});
```

## Test Coverage

### Current Coverage Goals

- **Unit Tests**: 80%+ coverage for utilities and validators
- **Component Tests**: 70%+ coverage for UI components
- **Integration Tests**: Key user flows covered
- **E2E Tests**: Critical paths tested

### Viewing Coverage

```bash
npm test -- --coverage
```

Coverage reports are generated in `coverage/` directory.

### Coverage Reports

- **HTML Report**: `coverage/lcov-report/index.html`
- **Terminal Summary**: Displayed after running tests with `--coverage`

## E2E Testing

### Setup Playwright (Optional)

```bash
npm install -D @playwright/test
npx playwright install
```

### Example E2E Test

```typescript
// e2e/cube-workflow.spec.ts
import { test, expect } from '@playwright/test';

test('complete cube creation workflow', async ({ page }) => {
  await page.goto('http://localhost:3000');
  
  // Login
  await page.click('text=Sign In');
  await page.fill('input[type="email"]', 'test@example.com');
  await page.click('text=Send Code');
  
  // Create cube
  await page.click('text=Create Cube');
  await page.fill('input[name="name"]', 'E2E Test Cube');
  await page.selectOption('select[name="format"]', 'VINTAGE');
  await page.click('text=Create');
  
  // Verify creation
  await expect(page.locator('text=E2E Test Cube')).toBeVisible();
});
```

## Best Practices

### 1. Test Behavior, Not Implementation

❌ **Bad**: Testing internal state
```typescript
expect(component.state.count).toBe(5);
```

✅ **Good**: Testing user-visible behavior
```typescript
expect(screen.getByText('Count: 5')).toBeInTheDocument();
```

### 2. Use Descriptive Test Names

❌ **Bad**:
```typescript
it('works', () => { ... });
```

✅ **Good**:
```typescript
it('should display error message when cube name is empty', () => { ... });
```

### 3. Arrange-Act-Assert Pattern

```typescript
it('should add card to cube', () => {
  // Arrange
  const cube = createTestCube();
  const card = createTestCard();
  
  // Act
  const result = addCardToCube(cube, card);
  
  // Assert
  expect(result.cards).toContain(card);
});
```

### 4. Mock External Dependencies

```typescript
// Mock Scryfall API
jest.mock('@/lib/api/scryfall', () => ({
  searchCards: jest.fn().mockResolvedValue({
    data: [{ id: '1', name: 'Lightning Bolt' }]
  })
}));
```

### 5. Test Edge Cases

```typescript
describe('Cube Size Validation', () => {
  it('should accept minimum size (180)', () => { ... });
  it('should accept maximum size (1000)', () => { ... });
  it('should reject size below minimum', () => { ... });
  it('should reject size above maximum', () => { ... });
});
```

### 6. Keep Tests Independent

Each test should be able to run in isolation:

```typescript
beforeEach(() => {
  // Reset state before each test
  jest.clearAllMocks();
});
```

### 7. Use Test Utilities

Create helper functions for common test scenarios:

```typescript
// __tests__/utils/test-helpers.ts
export function createTestCube(overrides = {}) {
  return {
    id: 'test-cube-id',
    name: 'Test Cube',
    size: 360,
    format: 'VINTAGE',
    ...overrides,
  };
}
```

## Testing Checklist

When adding new features, ensure:

- [ ] Unit tests for new utilities/functions
- [ ] Component tests for new UI components
- [ ] Integration tests for new user flows
- [ ] API tests for new tRPC procedures
- [ ] Edge cases are covered
- [ ] Error scenarios are tested
- [ ] Tests are documented
- [ ] Coverage meets minimum thresholds

## Continuous Integration

Tests run automatically on:

- Every pull request
- Every push to main branch
- Before deployment

### CI Configuration

```yaml
# .github/workflows/test.yml
name: Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: npm ci
      - run: npm test -- --coverage
      - run: npm run lint
```

## Troubleshooting

### Common Issues

**Issue**: Tests fail with "Cannot find module"
**Solution**: Check `moduleNameMapper` in `jest.config.js`

**Issue**: Async tests timeout
**Solution**: Increase timeout or use `waitFor` from Testing Library

**Issue**: Mock not working
**Solution**: Ensure mock is defined before importing the module

### Debug Mode

Run tests in debug mode:

```bash
node --inspect-brk node_modules/.bin/jest --runInBand
```

Then open `chrome://inspect` in Chrome.

## Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/)
- [Playwright Documentation](https://playwright.dev/)
- [Testing Best Practices](https://kentcdodds.com/blog/common-mistakes-with-react-testing-library)

---

For questions or issues with testing, please refer to the main README or open an issue on GitHub.