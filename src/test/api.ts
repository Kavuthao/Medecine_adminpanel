/** Test helper: call the mock API with an optional login. */
export async function call<T = unknown>(
  method: string,
  path: string,
  opts: { body?: unknown; token?: string } = {},
): Promise<{ status: number; data: T }> {
  const res = await fetch(`http://localhost/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
  const text = await res.text()
  return { status: res.status, data: (text ? JSON.parse(text) : null) as T }
}

export async function loginAs(username: 'admin' | 'doctor' | 'pharma') {
  const { data } = await call<{ token: string }>('POST', '/auth/login', {
    body: { username, password: `${username}123` },
  })
  return data.token
}
