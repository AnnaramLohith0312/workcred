
import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Attach the appropriate authentication token to protected requests.
api.interceptors.request.use(
  (config) => {
    // Preserve an explicitly supplied Authorization header.
    // Important for registration-token requests.
    const hasExplicitAuthorization =
      Boolean(config.headers?.Authorization)

    if (hasExplicitAuthorization) {
      return config
    }

    const isAdminRequest = config.url?.startsWith('/admin/')

    const token = isAdminRequest
      ? sessionStorage.getItem('workcred_admin_access_token')
      : sessionStorage.getItem('workcred_access_token')

    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    return config
  },
  (error) => Promise.reject(error)
)

export default api
