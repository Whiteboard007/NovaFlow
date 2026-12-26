import api from './api'

interface RegisterParams {
  username: string
  password: string
  email?: string
}

interface LoginParams {
  username: string
  password: string
}

interface LoginResponse {
  access_token: string
  token_type: string
}

interface RegisterResponse {
  message: string
  user_id: number
}

export const authApi = {
  register(params: RegisterParams) {
    return api.post<RegisterResponse>('/user/register', params)
  },

  login(params: LoginParams) {
    return api.post<LoginResponse>('/user/login', params)
  },
}
