import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useClients, sanitizeClientPayload } from '../useClients';
import api from '@/lib/axios';

vi.mock('@/lib/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
  },
}));

describe('sanitizeClientPayload', () => {
  it('omits empty fields and strips totalContributions on create', () => {
    const cleaned = sanitizeClientPayload(
      {
        firstName: 'MARIA',
        email: '',
        secondaryPhone: '',
        totalContributions: 500,
      },
      false,
    );

    expect(cleaned).toEqual({ firstName: 'MARIA' });
  });

  it('converts cleared optional fields to explicit null on update so backend clears them', () => {
    const cleaned = sanitizeClientPayload(
      {
        firstName: 'MARIA',
        email: '',
        secondaryPhone: '',
        employerCompany: '',
        totalContributions: 500,
      },
      true,
    );

    expect(cleaned).toEqual({
      firstName: 'MARIA',
      email: null,
      secondaryPhone: null,
      employerCompany: null,
    });
  });
});

describe('useClients hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should initialize with default states', () => {
    const { result } = renderHook(() => useClients());

    expect(result.current.clients).toEqual([]);
    expect(result.current.pagination).toEqual({ total: 0, page: 1, limit: 10, lastPage: 1 });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('should parse pagination metadata correctly when backend returns data with meta', async () => {
    const mockApiResponse = {
      data: {
        data: [
          { id: '1', firstName: 'Juan', lastName: 'Pérez', memberCode: 'SOC-000001' },
          { id: '2', firstName: 'María', lastName: 'López', memberCode: 'SOC-000002' },
        ],
        meta: {
          total: 21,
          page: 2,
          limit: 10,
          totalPages: 3,
        },
      },
    };

    vi.mocked(api.get).mockResolvedValueOnce(mockApiResponse);

    const { result } = renderHook(() => useClients());

    await act(async () => {
      await result.current.fetchClients({ page: 2 });
    });

    expect(result.current.clients).toHaveLength(2);
    expect(result.current.pagination).toEqual({
      total: 21,
      page: 2,
      limit: 10,
      lastPage: 3,
    });
    expect(result.current.error).toBeNull();
  });

  it('should handle flat array responses gracefully', async () => {
    const mockApiResponse = {
      data: [{ id: '1', firstName: 'Carlos', lastName: 'Gómez' }],
    };

    vi.mocked(api.get).mockResolvedValueOnce(mockApiResponse);

    const { result } = renderHook(() => useClients());

    await act(async () => {
      await result.current.fetchClients();
    });

    expect(result.current.clients).toHaveLength(1);
    expect(result.current.pagination.total).toBe(1);
    expect(result.current.pagination.lastPage).toBe(1);
  });

  it('sends PATCH /clients/:id/status with status and reason', async () => {
    vi.mocked(api.patch).mockResolvedValueOnce({
      data: { id: 'c-1', status: 'BLOCKED' },
    });

    const { result } = renderHook(() => useClients());

    let response: unknown;
    await act(async () => {
      response = await result.current.updateClientStatus(
        'c-1',
        'BLOCKED',
        'Bloqueo por auditoría',
      );
    });

    expect(api.patch).toHaveBeenCalledWith('/clients/c-1/status', {
      status: 'BLOCKED',
      reason: 'Bloqueo por auditoría',
    });
    expect(response.error).toBeNull();
    expect(response.data.status).toBe('BLOCKED');
  });
});
