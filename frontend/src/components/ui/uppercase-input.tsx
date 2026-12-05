import * as React from "react";
import { Input } from "./input";
import { cn } from "@/lib/utils";

export interface UppercaseInputProps extends React.ComponentProps<"input"> {}

export const UppercaseInput = React.forwardRef<HTMLInputElement, UppercaseInputProps>(
  ({ onChange, className, ...props }, ref) => {
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const start = e.target.selectionStart;
      const end = e.target.selectionEnd;
      const upper = e.target.value.toUpperCase();
      if (e.target.value !== upper) {
        e.target.value = upper;
        if (start !== null && end !== null) {
          e.target.setSelectionRange(start, end);
        }
      }
      onChange?.(e);
    };

    return (
      <Input
        ref={ref}
        onChange={handleChange}
        className={cn("uppercase", className)}
        {...props}
      />
    );
  }
);
UppercaseInput.displayName = "UppercaseInput";
