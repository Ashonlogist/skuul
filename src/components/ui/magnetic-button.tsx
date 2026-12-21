import { Button, type ButtonProps } from './index'

export interface MagneticButtonProps extends Omit<ButtonProps, 'variant'> {
  variant?: 'primary' | 'ghost' | 'danger' | 'secondary' | 'outline' | 'gold'
}

export function MagneticButton({ variant = 'primary', ...props }: MagneticButtonProps) {
  return <Button variant={variant} {...props} />
}
