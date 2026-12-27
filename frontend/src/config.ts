// Settings that change per store or per environment. They come from the .env file.

const env = import.meta.env

/**
 * True while the app runs on demo data. A plain constant, so that the build for the real server
 * can leave out the demo data and the demo accounts completely.
 */
export const IS_DEMO = import.meta.env.VITE_API_MODE !== 'live'

export const config = {
  apiBase: env.VITE_API_BASE || '/api/v1',
  currency: env.VITE_CURRENCY || 'SYP',
  taxRate: Number(env.VITE_TAX_RATE || '0.05'),
  storeName: env.VITE_STORE_NAME || 'AYBOS Supermarket',
  autoPrint: env.VITE_AUTO_PRINT === 'true',
}
