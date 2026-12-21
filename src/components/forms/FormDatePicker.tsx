import { forwardRef, type InputHTMLAttributes } from 'react';
import { FormInput } from './FormInput';

interface FormDatePickerProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  error?: string;
  hint?: string;
}

export const FormDatePicker = forwardRef<HTMLInputElement, FormDatePickerProps>(
  (props, ref) => {
    return <FormInput ref={ref} type="date" {...props} />;
  }
);
FormDatePicker.displayName = 'FormDatePicker';
