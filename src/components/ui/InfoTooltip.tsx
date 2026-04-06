import { Info } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

interface InfoTooltipProps {
    message: string
    side?: 'top' | 'bottom' | 'left' | 'right'
}

export const InfoTooltip = ({ message, side = 'top' }: InfoTooltipProps) => (
    <TooltipProvider>
        <Tooltip>
            <TooltipTrigger asChild>
                <Info className='w-3 h-3 text-muted-foreground cursor-pointer' />
            </TooltipTrigger>
            <TooltipContent side={side}>{message}</TooltipContent>
        </Tooltip>
    </TooltipProvider>
)
