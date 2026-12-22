const RATE_API_URL = 'https://open.er-api.com/v6/latest/EUR';

export interface FetchedRate {
  value: number;
  updatedAt: string;
}

export async function fetchEuroRate(signal?: AbortSignal): Promise<FetchedRate> {
  const response = await fetch(RATE_API_URL, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error(`Rate request failed: ${response.status}`);
  const data: unknown = await response.json();
  if (typeof data !== 'object' || data === null) throw new Error('Unexpected rate response');
  const rub = (data as { rates?: { RUB?: unknown } }).rates?.RUB;
  const value = typeof rub === 'number' ? rub : Number(rub);
  if (!Number.isFinite(value) || value <= 0 || value > 100000) {
    throw new Error('Invalid RUB rate');
  }
  return { value, updatedAt: new Date().toISOString() };
}
