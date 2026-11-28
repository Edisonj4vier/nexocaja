import * as React from "react";
import { Input } from "./input";
import { cn } from "@/lib/utils";

export interface UppercaseInputProps extends React.ComponentProps<"input"> {}

export const UppercaseInput = React.forwardRef<HTMLInputElement, UppercaseInputProps>(
  ({ onChange, className, ...props }, ref) => {
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      e.target.value = e.target.value.toUpperCase();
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

