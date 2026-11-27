import { useAuth } from '@/stores/auth'
import { get, loginRequestForTest } from './testExports'

describe('api client & auth store', () => {
  beforeEach(() => useAuth.getState().logout())

  it('can() reflects role permissions', async () => {
    useAuth.getState().login(await loginRequestForTest('doctor'))
    expect(useAuth.getState().can('prescriptions.write')).toBe(true)
    expect(useAuth.getState().can('stock.receive')).toBe(false)
    expect(useAuth.getState().can(['stock.receive', 'drugs.read'])).toBe(true)
  })

  it('attaches the token and falls back to the Admin session on 401', async () => {
    useAuth.getState().login(await loginRequestForTest('pharma'))
    await expect(get('/drugs')).resolves.toBeInstanceOf(Array)
    useAuth.setState({ token: 'mock.999' })
    await expect(get('/drugs')).rejects.toThrow()
    expect(useAuth.getState().token).toBe('mock.1')
  })
})
