import axios, { AxiosError } from 'axios'
import { useAuth } from '@/stores/auth'
import type { ApiError } from './types'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = useAuth.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (r) => r,
  (error: AxiosError<ApiError>) => {
    if (error.response?.status === 401 && !error.config?.url?.endsWith('/auth/login')) {
      useAuth.getState().logout()
    }
    return Promise.reject(error)
  },
)

export function apiError(e: unknown): ApiError {
  if (e instanceof AxiosError && e.response?.data && typeof e.response.data === 'object')
    return e.response.data as ApiError
  return { message: e instanceof Error ? e.message : String(e) }
}

export const get = <T>(url: string, params?: Record<string, unknown>) =>
  api.get<T>(url, { params }).then((r) => r.data)
export const post = <T>(url: string, body?: unknown) => api.post<T>(url, body).then((r) => r.data)
export const put = <T>(url: string, body?: unknown) => api.put<T>(url, body).then((r) => r.data)
export const del = <T>(url: string) => api.delete<T>(url).then((r) => r.data)
