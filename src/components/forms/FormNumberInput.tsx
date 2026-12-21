import { forwardRef, type InputHTMLAttributes } from 'react';
import { FormInput } from './FormInput';

interface FormNumberInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  error?: string;
  hint?: string;
}

export const FormNumberInput = forwardRef<HTMLInputElement, FormNumberInputProps>(
  ({ step = 'any', min = 0, ...props }, ref) => {
    return <FormInput ref={ref} type="number" step={step} min={min} {...props} />;
  }
);
FormNumberInput.displayName = 'FormNumberInput';
