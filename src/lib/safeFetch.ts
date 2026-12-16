export interface SafeJsonResult<T = Record<string, any>> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
}

export async function safePostJson<T = Record<string, any>>(
  url: string,
  body: unknown,
  timeoutMs = 26000
): Promise<SafeJsonResult<T>> {
  let lastError = 'So‘rov bajarilmadi. Qaytadan urinib ko‘ring.';

  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timer);

      const rawText = await res.text();
      let parsed: any = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = null;
      }

      if (res.status >= 502 && attempt === 0) {
        await new Promise((r) => setTimeout(r, 700));
        continue;
      }

      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          data: parsed,
          error:
            (parsed && typeof parsed.error === 'string' && parsed.error) ||
            'Server vaqtincha band. Bir soniyadan keyin qayta urinib ko‘ring.',
        };
      }

      return {
        ok: true,
        status: res.status,
        data: parsed as T,
      };
    } catch (err) {
      clearTimeout(timer);
      lastError =
        err instanceof DOMException && err.name === 'AbortError'
          ? 'So‘rov vaqti tugadi. Internet yoki Telegram javobini tekshirib qayta urining.'
          : 'Qisqa uzilish yuz berdi. Qaytadan urinib ko‘ring.';
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 650));
      }
    }
  }

  return {
    ok: false,
    status: 0,
    data: null,
    error: lastError,
  };
}
