import { useTheme } from "next-themes"
import { toast, Toaster as Sonner, type ToasterProps } from "sonner"
import { createPortal } from "react-dom"

const _originalError = toast.error.bind(toast)
toast.error = (message, options) => _originalError(message, { duration: 16000, ...options })

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return typeof document !== "undefined"
    ? createPortal(
      <Sonner
        theme={theme as ToasterProps["theme"]}
        closeButton
        className="toaster group fixed z-[999999] pointer-events-auto"
        style={{
          "--normal-bg": "var(--color-card)",
          "--normal-text": "var(--color-card-foreground)",
          "--normal-border": "var(--color-border)",
          zIndex: 100000,
        } as React.CSSProperties}
        toastOptions={{
          style: {
            background: "var(--color-card)",
            color: "var(--color-card-foreground)",
            border: "1px solid var(--color-border)",
          } as React.CSSProperties,
        }}
        {...props}
      />,
      document.body
    )
    : null
}

export { Toaster }
