import type { ComponentProps, ReactNode } from "react";

/** Floating light-teal panel used across the app (see CLAUDE.md design rules). */
export function Panel({ className = "", ...props }: ComponentProps<"div">) {
  return <div className={`rounded-2xl bg-panel p-6 shadow-lg ring-1 ring-white/10 sm:p-8 ${className}`} {...props} />;
}

export function Button({ className = "", ...props }: ComponentProps<"button">) {
  return (
    <button
      className={`rounded-full bg-accent px-6 py-3 font-bold text-on-accent shadow-md transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:translate-y-0 disabled:opacity-60 ${className}`}
      {...props}
    />
  );
}

type FieldProps = ComponentProps<"input"> & {
  label: string;
  name: string;
  errors?: string[];
  hint?: ReactNode;
};

export function Field({ label, name, errors, hint, className = "", ...props }: FieldProps) {
  const errorId = errors?.length ? `${name}-error` : undefined;
  return (
    <label className="flex flex-col gap-1">
      <span>{label}</span>
      <input
        name={name}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={errorId}
        className={`rounded-xl border-2 border-panel-active bg-field px-4 py-2.5 outline-none placeholder:text-muted focus-visible:border-accent focus-visible:ring-4 focus-visible:ring-accent/30 ${className}`}
        {...props}
      />
      {hint && !errors?.length && <span className="text-sm text-muted">{hint}</span>}
      {errors?.length ? (
        <span id={errorId} className="text-sm text-ticket">
          {errors[0]}
        </span>
      ) : null}
    </label>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-xl bg-ticket/10 px-4 py-3 text-sm text-ticket">
      {children}
    </p>
  );
}
