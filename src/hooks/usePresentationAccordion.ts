import { useState } from 'react'

export function usePresentationAccordion(presentationId: number | null) {
    const key = `stock_lot_open_${presentationId}`

    const [isOpen, setIsOpen] = useState<boolean>(() => {
        if (!presentationId) return false
        return localStorage.getItem(key) === 'true'
    })

    const toggle = (next: boolean) => {
        setIsOpen(next)
        if (presentationId) localStorage.setItem(key, String(next))
    }

    return { isOpen, toggle }
}
