/** Erro vindo da API no formato ProblemDetails (RFC 9457). */
export class ApiError extends Error {
  readonly status: number
  /** Erros por campo (chaves normalizadas em minúsculas: "password", "bio"...). */
  readonly fieldErrors: Record<string, string[]>

  constructor(status: number, message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }

  fieldError(field: string): string | undefined {
    return this.fieldErrors[field.toLowerCase()]?.[0]
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  formData?: FormData
  token?: string | null
  signal?: AbortSignal
}

/**
 * Chamada à API. Sempre caminho relativo ("/api/..."): o proxy do Vite (e da Vercel no deploy)
 * leva até a API .NET no mesmo domínio, então o cookie do login segue junto.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (options.token) headers.Authorization = `Bearer ${options.token}`

  let response: Response
  try {
    response = await fetch(path, {
      method: options.method ?? 'GET',
      headers,
      body: options.formData ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
      signal: options.signal,
      credentials: 'same-origin',
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new ApiError(0, 'Sem conexão com o servidor.')
  }

  if (!response.ok) throw await toApiError(response)
  if (response.status === 204 || response.headers.get('Content-Length') === '0') return undefined as T
  return (await response.json()) as T
}

export function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return apiRequest<T>(path, { signal })
}

async function toApiError(response: Response): Promise<ApiError> {
  if (response.status === 429) return new ApiError(429, 'Muitas tentativas. Espere um minuto e tente de novo.')

  try {
    const problem = (await response.json()) as {
      detail?: string
      title?: string
      errors?: Record<string, string[]>
    }
    const fieldErrors = Object.fromEntries(
      Object.entries(problem.errors ?? {}).map(([key, value]) => [key.toLowerCase(), value]),
    )
    const firstFieldError = Object.values(fieldErrors)[0]?.[0]
    return new ApiError(response.status, problem.detail ?? firstFieldError ?? problem.title ?? 'Algo deu errado.', fieldErrors)
  } catch {
    return new ApiError(response.status, 'Não foi possível falar com o servidor.')
  }
}
