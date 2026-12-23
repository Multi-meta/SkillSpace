import { CircleAlert } from 'lucide-react'
export default function ErrorMessage({ message }) { return message ? <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"><CircleAlert size={17} className="mt-0.5 shrink-0"/>{message}</div> : null }
export const apiError = (error) => error.response?.data?.message || error.message || 'Something went wrong. Please try again.'
