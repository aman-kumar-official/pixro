import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import ProductsPage from '../page';
import { getUserProducts } from '@/action/product';

// Mock the getUserProducts action
vi.mock('@/action/product', () => ({
  getUserProducts: vi.fn(),
}));

// Mock the ProductList component
vi.mock('@/components/ReusableComponent/Product/ProductList', () => ({
  default: ({ products, isLoading, error, onProductUpdate, onRetry }: any) => (
    <div data-testid="product-list">
      <div data-testid="loading">{isLoading ? 'Loading...' : 'Not Loading'}</div>
      <div data-testid="products-count">{products.length} products</div>
      {error.error && <div data-testid="error">{error.error}</div>}
      <button onClick={onProductUpdate} data-testid="update-button">Update</button>
      <button onClick={onRetry} data-testid="retry-button">Retry</button>
    </div>
  ),
}));

const mockGetUserProducts = getUserProducts as any;

describe('ProductsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state initially', () => {
    mockGetUserProducts.mockResolvedValue({
      success: true,
      products: [],
    });

    render(<ProductsPage />);
    
    expect(screen.getByTestId('loading')).toHaveTextContent('Loading...');
  });

  it('renders products when loaded successfully', async () => {
    const mockProducts = [
      {
        id: '1',
        name: 'Test Product',
        description: 'Test Description',
        price: 100,
        currency: 'INR',
        userId: 'user1',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      },
    ];

    mockGetUserProducts.mockResolvedValue({
      success: true,
      products: mockProducts,
    });

    render(<ProductsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('Not Loading');
      expect(screen.getByTestId('products-count')).toHaveTextContent('1 products');
    });
  });

  it('renders error state when loading fails', async () => {
    mockGetUserProducts.mockResolvedValue({
      success: false,
      error: 'Failed to load products',
      code: 'LOAD_ERROR',
    });

    render(<ProductsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('Failed to load products');
    });
  });

  it('handles retry functionality', async () => {
    mockGetUserProducts
      .mockResolvedValueOnce({
        success: false,
        error: 'Network error',
        code: 'NETWORK_ERROR',
      })
      .mockResolvedValueOnce({
        success: true,
        products: [],
      });

    render(<ProductsPage />);

    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('Network error');
    });

    // Click retry button
    screen.getByTestId('retry-button').click();

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('Not Loading');
      expect(screen.getByTestId('products-count')).toHaveTextContent('0 products');
    });

    expect(mockGetUserProducts).toHaveBeenCalledTimes(2);
  });
});