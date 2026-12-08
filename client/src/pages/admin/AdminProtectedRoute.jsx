
import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { LoaderCircle, ShieldCheck } from 'lucide-react'
import api from '../../lib/api'

function AdminProtectedRoute() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isChecking, setIsChecking] = useState(true)

  useEffect(() => {
    let isMounted = true

    const validateAdminSession = async () => {
      const token = sessionStorage.getItem('workcred_admin_access_token')

      if (!token) {
        if (isMounted) {
          setIsAuthenticated(false)
          setIsChecking(false)
        }
        return
      }

      try {
        const response = await api.get('/admin/me')

        if (!response.data?.success) {
          throw new Error('Admin session validation failed.')
        }

        if (isMounted) {
          if (response.data.data?.admin) {
            sessionStorage.setItem(
              'workcred_admin_profile',
              JSON.stringify(response.data.data.admin)
            )
          }

          setIsAuthenticated(true)
        }
      } catch {
        sessionStorage.removeItem('workcred_admin_access_token')
        sessionStorage.removeItem('workcred_admin_profile')

        if (isMounted) {
          setIsAuthenticated(false)
        }
      } finally {
        if (isMounted) {
          setIsChecking(false)
        }
      }
    }

    validateAdminSession()

    return () => {
      isMounted = false
    }
  }, [])

  if (isChecking) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F7F6]">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E5F3F0]">
          <ShieldCheck size={30} className="text-[#176B63]" />
        </div>

        <LoaderCircle
          size={22}
          className="animate-spin text-[#176B63]"
        />

        <p className="mt-3 text-sm font-medium text-[#425653]">
          Verifying admin session...
        </p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />
  }

  return <Outlet />
}

export default AdminProtectedRoute
