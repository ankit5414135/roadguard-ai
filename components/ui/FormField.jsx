// Label + input + error message, wired together for accessibility.
// `children` is a render function so the input receives the right id and aria attributes:
//   <FormField id="email" label="Email" error={errors.email}>
//     {(inputProps) => <Input {...inputProps} />}
//   </FormField>
export default function FormField({ id, label, error, hint, children }) {
  const messageId = `${id}-message`;
  const hasMessage = Boolean(error || hint);

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": error ? "true" : undefined,
        "aria-describedby": hasMessage ? messageId : undefined,
      })}
      {error ? (
        <p id={messageId} className="mt-1.5 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
