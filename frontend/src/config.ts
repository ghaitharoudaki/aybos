// Settings that change per store or per environment. They come from the .env file.

const env = import.meta.env

export const config = {
  apiBase: env.VITE_API_BASE || '/api/v1',
  currency: env.VITE_CURRENCY || 'SYP',
  storeName: env.VITE_STORE_NAME || 'AYBOS Supermarket',
  autoPrint: env.VITE_AUTO_PRINT === 'true',
}
