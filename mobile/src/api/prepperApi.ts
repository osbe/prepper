import type {
  Category,
  CurrentUser,
  Product,
  ProductRequest,
  StockEntry,
  StockEntryRequest,
  StockEntryPatch
} from '../types/inventory';

export interface ApiConfig {
  baseUrl: string;
  username?: string;
  password?: string;
}

export class ApiError extends Error {
  status: number;
  violations?: Array<{ field: string; message: string }>;

  constructor(message: string, status: number, violations?: Array<{ field: string; message: string }>) {
    super(message);
    this.status = status;
    this.violations = violations;
    this.name = 'ApiError';
  }
}

function getAuthHeader(username?: string, password?: string): Record<string, string> {
  if (!username) return {};
  const encoded = btoa(`${username}:${password || ''}`);
  return { Authorization: `Basic ${encoded}` };
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (res.status === 204) {
    return {} as T;
  }

  if (!res.ok) {
    if (res.status === 401) {
      throw new ApiError('Invalid credentials (401)', 401);
    }
    if (res.status === 403) {
      throw new ApiError('Forbidden - write operations require admin role (403)', 403);
    }
    if (res.status === 404) {
      throw new ApiError('Resource not found (404)', 404);
    }
    if (res.status === 400) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const json = await res.json();
        const violations = (json.violations || []).map((v: any) => {
          const rawField = v.field || '';
          const cleanField = rawField.includes('.') ? rawField.split('.').pop() : rawField;
          return { field: cleanField, message: v.message };
        });
        throw new ApiError(json.title || 'Constraint Violation', 400, violations);
      } else {
        const text = await res.text();
        throw new ApiError(text || 'Invalid request', 400);
      }
    }
    throw new ApiError(`HTTP request failed with status ${res.status}`, res.status);
  }

  return res.json() as Promise<T>;
}

export const prepperApi = {
  async checkHealth(baseUrl: string): Promise<boolean> {
    try {
      const cleanUrl = baseUrl.replace(/\/+$/, '');
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`${cleanUrl}/q/health/live`, {
        method: 'GET',
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      if (res.ok) return true;
      if (res.status === 404) {
        const pingController = new AbortController();
        const pingTimeout = setTimeout(() => pingController.abort(), 4000);
        const pingRes = await fetch(`${cleanUrl}/products`, {
          method: 'GET',
          signal: pingController.signal
        }).catch(() => null);
        clearTimeout(pingTimeout);
        return pingRes !== null && (pingRes.ok || pingRes.status < 500);
      }
      return false;
    } catch {
      return false;
    }
  },

  async getMe(config: ApiConfig): Promise<CurrentUser> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/me`, {
      headers: {
        ...getAuthHeader(config.username, config.password),
        'Accept': 'application/json'
      }
    });
    return handleResponse<CurrentUser>(res);
  },

  async getProducts(config: ApiConfig, category?: Category): Promise<Product[]> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const url = new URL(`${cleanUrl}/products`);
    if (category) {
      url.searchParams.set('category', category);
    }
    const res = await fetch(url.toString(), {
      headers: {
        ...getAuthHeader(config.username, config.password),
        'Accept': 'application/json'
      }
    });
    return handleResponse<Product[]>(res);
  },

  async getProduct(config: ApiConfig, id: number | string): Promise<Product> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/products/${id}`, {
      headers: {
        ...getAuthHeader(config.username, config.password),
        'Accept': 'application/json'
      }
    });
    return handleResponse<Product>(res);
  },

  async createProduct(config: ApiConfig, body: ProductRequest): Promise<Product> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/products`, {
      method: 'POST',
      headers: {
        ...getAuthHeader(config.username, config.password),
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(body)
    });
    return handleResponse<Product>(res);
  },

  async updateProduct(config: ApiConfig, id: number | string, body: ProductRequest): Promise<Product> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/products/${id}`, {
      method: 'PUT',
      headers: {
        ...getAuthHeader(config.username, config.password),
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(body)
    });
    return handleResponse<Product>(res);
  },

  async deleteProduct(config: ApiConfig, id: number | string): Promise<void> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/products/${id}`, {
      method: 'DELETE',
      headers: {
        ...getAuthHeader(config.username, config.password)
      }
    });
    await handleResponse<void>(res);
  },

  async getProductStock(config: ApiConfig, productId: number | string): Promise<StockEntry[]> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/products/${productId}/stock`, {
      headers: {
        ...getAuthHeader(config.username, config.password),
        'Accept': 'application/json'
      }
    });
    return handleResponse<StockEntry[]>(res);
  },

  async createStockEntry(config: ApiConfig, productId: number | string, body: StockEntryRequest): Promise<StockEntry> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/products/${productId}/stock`, {
      method: 'POST',
      headers: {
        ...getAuthHeader(config.username, config.password),
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(body)
    });
    return handleResponse<StockEntry>(res);
  },

  async updateStockEntry(config: ApiConfig, stockId: number | string, body: StockEntryRequest): Promise<StockEntry> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/stock/${stockId}`, {
      method: 'PUT',
      headers: {
        ...getAuthHeader(config.username, config.password),
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(body)
    });
    return handleResponse<StockEntry>(res);
  },

  async patchStockEntry(config: ApiConfig, stockId: number | string, body: StockEntryPatch): Promise<StockEntry> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/stock/${stockId}`, {
      method: 'PATCH',
      headers: {
        ...getAuthHeader(config.username, config.password),
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(body)
    });
    return handleResponse<StockEntry>(res);
  },

  async deleteStockEntry(config: ApiConfig, stockId: number | string): Promise<void> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/stock/${stockId}`, {
      method: 'DELETE',
      headers: {
        ...getAuthHeader(config.username, config.password)
      }
    });
    await handleResponse<void>(res);
  },

  async getExpiredStock(config: ApiConfig): Promise<StockEntry[]> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/stock/expired`, {
      headers: {
        ...getAuthHeader(config.username, config.password),
        'Accept': 'application/json'
      }
    });
    return handleResponse<StockEntry[]>(res);
  },

  async getExpiringStock(config: ApiConfig, days: number = 30): Promise<StockEntry[]> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/stock/expiring?days=${days}`, {
      headers: {
        ...getAuthHeader(config.username, config.password),
        'Accept': 'application/json'
      }
    });
    return handleResponse<StockEntry[]>(res);
  },

  async getLowStock(config: ApiConfig): Promise<Product[]> {
    const cleanUrl = config.baseUrl.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/stock/low`, {
      headers: {
        ...getAuthHeader(config.username, config.password),
        'Accept': 'application/json'
      }
    });
    return handleResponse<Product[]>(res);
  }
};
