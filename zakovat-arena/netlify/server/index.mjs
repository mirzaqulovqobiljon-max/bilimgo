// Netlify uzoq yashovchi HTTP serveri; portni platforma boshqaradi.
import { createServer } from '../../src/server.js';
export default createServer();
export const config = { path: '/api/*', region: 'fra', size: 'small', scale: { min: 0, max: 1 } };
