import type { ButtonProps, CardProps, InputProps } from 'antd';
import { Button as AntButton, Card as AntCard, Input as AntInput } from 'antd';

/** Shared admin controls backed by Ant Design. */
export function Button({ className, ...props }: ButtonProps) {
  return <AntButton type="primary" className={className} {...props} />;
}

export function Input({ className, ...props }: InputProps) {
  return <AntInput className={className} {...props} />;
}

export function Card({ className, ...props }: CardProps) {
  return <AntCard className={className} {...props} />;
}
