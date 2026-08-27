import { gravatarUrl } from '../../utils/gravatar'

export default function Avatar({
  email,
  name,
  size = 32,
}: {
  email: string
  name?: string
  size?: number
}) {
  return (
    <img
      src={gravatarUrl(email, size * 2)}
      alt={name || email}
      width={size}
      height={size}
      className="rounded-full bg-gray-200"
      referrerPolicy="no-referrer"
    />
  )
}
