/** Erro vindo da API no formato ProblemDetails (RFC 9457). */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** GET em JSON. Sempre caminho relativo ("/api/..."): o proxy do Vite/Vercel leva até a API. */
export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal, headers: { Accept: 'application/json' } })

  if (!response.ok) {
    let message = 'Não foi possível falar com o servidor.'
    try {
      const problem = (await response.json()) as { detail?: string; title?: string }
      message = problem.detail ?? problem.title ?? message
    } catch {
      // resposta sem corpo JSON: mantém a mensagem padrão
    }
    throw new ApiError(response.status, message)
  }

  return (await response.json()) as T
}
