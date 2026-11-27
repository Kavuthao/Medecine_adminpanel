import { AxiosError, AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { getResponse } from 'msw'
import { handlers } from './handlers'

/**
 * Axios adapter that answers requests straight from the MSW handlers, in-process.
 * No service worker is needed, so the fake API works on any static host.
 */
export const mockAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  const base = new URL(config.baseURL ?? '/api', window.location.origin).href.replace(/\/$/, '')
  const url = new URL(`${base}/${(config.url ?? '').replace(/^\//, '')}`)
  for (const [k, v] of Object.entries(config.params ?? {}))
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))

  const method = (config.method ?? 'get').toUpperCase()
  const headers = new Headers()
  for (const [k, v] of Object.entries(AxiosHeaders.from(config.headers).toJSON()))
    if (typeof v === 'string') headers.set(k, v)
  const body =
    method === 'GET' || config.data == null
      ? undefined
      : typeof config.data === 'string'
        ? config.data
        : JSON.stringify(config.data)

  const request = new Request(url, { method, headers, body })
  const res = await getResponse(handlers, request)
  if (!res) throw new AxiosError(`No mock handler for ${method} ${url.pathname}`, 'ERR_NETWORK', config)

  const text = await res.text()
  let data: unknown = text
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    // non-JSON body: keep the text
  }
  const response = {
    data,
    status: res.status,
    statusText: res.statusText,
    headers: Object.fromEntries(res.headers.entries()),
    config,
    request,
  }
  if (config.validateStatus && !config.validateStatus(res.status))
    throw new AxiosError(`Request failed with status code ${res.status}`, undefined, config, request, response)
  return response
}
