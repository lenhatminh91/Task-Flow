import { mockApi } from './mockApi';
import { httpApi } from './httpApi';

export const usingMock = !import.meta.env.VITE_API_URL;
export const api = usingMock ? mockApi : httpApi;
export { ApiError } from './ApiError';
