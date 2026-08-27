import { FileText, LogOut } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { logout } from '../../features/auth/authSlice'
import Avatar from '../ui/Avatar'

export default function Header() {
  const user = useAppSelector((s) => s.auth.user)
  const dispatch = useAppDispatch()
  const navigate = useNavigate()

  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
      <div className="flex h-14 items-center justify-between px-4 sm:px-6">
        <Link to="/dashboard" className="flex items-center gap-2">
          <FileText className="text-blue-600" size={22} />
          <span className="text-lg font-semibold text-gray-900">Paperly</span>
        </Link>

        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-gray-600 sm:block">
            {user?.display_name}
          </span>
          {user && <Avatar email={user.email} name={user.display_name} />}
          <button
            onClick={() => {
              dispatch(logout())
              navigate('/login')
            }}
            className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
            title="Log out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </header>
  )
}
