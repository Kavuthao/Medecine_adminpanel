import { get } from './client'
import { loginRequest } from './hooks'

export { get }
export const loginRequestForTest = (u: 'admin' | 'doctor' | 'pharma') =>
  loginRequest({ username: u, password: `${u}123` })
