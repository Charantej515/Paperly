import { FileText } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { useAppDispatch } from '../app/hooks'
import { requestOtp, verifyOtp } from '../features/auth/authApi'
import { setUser } from '../features/auth/authSlice'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import { useToast } from '../components/ui/Toast'

type Stage = 'email' | 'otp'

export default function RegisterPage() {
  const [stage, setStage] = useState<Stage>('email')
  const [email, setEmail] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const toast = useToast()

  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault()
    if (password !== confirmPassword) {
      toast.error('Passwords do not match')
      return
    }
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters')
      return
    }
    setLoading(true)
    try {
      await requestOtp(email)
      setStage('otp')
      toast.info('Enter the verification code sent to your email')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send OTP')
    } finally {
      setLoading(false)
    }
  }

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const data = await verifyOtp(
        email,
        code,
        firstName,
        lastName,
        password,
        confirmPassword,
      )
      dispatch(setUser(data.user))
      navigate('/dashboard')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2">
          <FileText className="text-blue-600" size={28} />
          <span className="text-2xl font-semibold text-gray-900">Paperly</span>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-gray-900">
            {stage === 'email' ? 'Create your account' : 'Verify your email'}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {stage === 'email'
              ? 'We will send a verification code to your email'
              : `Enter the 6-digit code sent to ${email}`}
          </p>

          {stage === 'email' ? (
            <form onSubmit={handleRequestOtp} className="mt-5 space-y-4">
              <Input
                label="Email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="First name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
                <Input
                  label="Last name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
              <Input
                label="Password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
              <Input
                label="Confirm password"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                autoComplete="new-password"
              />
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Sending...' : 'Send verification code'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerify} className="mt-5 space-y-4">
              <Input
                label="Verification code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="6-digit code"
                inputMode="numeric"
                maxLength={6}
              />
              <div className="rounded-md bg-blue-50 p-2.5 text-center text-xs text-blue-700">
                We've emailed a 6-digit code to {email}. It expires in 10 minutes.
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Verifying...' : 'Verify & continue'}
              </Button>
              <button
                type="button"
                onClick={() => setStage('email')}
                className="w-full text-center text-sm text-gray-500 hover:underline"
              >
                Change email
              </button>
            </form>
          )}
        </div>
        <p className="mt-4 text-center text-sm text-gray-600">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-blue-600 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
