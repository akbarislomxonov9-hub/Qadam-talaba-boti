export interface SafeFetchResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  errorMessage: string | null;
}

/**
 * Safely parses HTTP responses that might return HTML/plain text (e.g. proxy 404/502
 * "The page could not be found" or offline service-worker errors) without ever
 * throwing raw `Unexpected token ... is not valid JSON`.
 */
export async function safeFetchJson<T = Record<string, unknown>>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<SafeFetchResult<T>> {
  try {
    const res = await fetch(input, init);
    const rawText = await res.text();
    let parsed: T | null = null;
    if (rawText) {
      const trimmed = rawText.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          parsed = JSON.parse(trimmed) as T;
        } catch {
          parsed = null;
        }
      }
    }

    if (!res.ok) {
      const errFromBody =
        parsed && typeof parsed === 'object' && 'error' in parsed
          ? String((parsed as Record<string, unknown>).error)
          : null;
      return {
        ok: false,
        status: res.status,
        data: parsed,
        errorMessage:
          errFromBody ||
          (res.status === 404
            ? 'Server manzili topilmadi (offline yoki qayta yuklanmoqda).'
            : `Server xatosi (${res.status})`),
      };
    }

    if (!parsed) {
      return {
        ok: false,
        status: res.status,
        data: null,
        errorMessage: 'Server JSON o‘rniga boshqa javob qaytardi.',
      };
    }

    return { ok: true, status: res.status, data: parsed, errorMessage: null };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      errorMessage: 'Tarmoq bilan aloqa uzildi.',
    };
  }
}
