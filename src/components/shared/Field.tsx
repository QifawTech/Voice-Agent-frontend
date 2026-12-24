import { cloneElement, isValidElement, useId } from "react";
import type { ReactElement, ReactNode } from "react";

interface Props {
  label: string;
  /** Helper text below the control, in the interface's voice. */
  hint?: string;
  /** Validation / error message; replaces the hint and turns it danger-toned. */
  error?: string;
  children: ReactNode;
}

/**
 * A labelled form field — visible label above the control, optional hint or
 * error below. The shared form primitive for every Detail/Form screen so
 * labels, spacing, and error treatment stay identical across the app.
 *
 * The label is tied to the control: a screen reader says "Business name, edit
 * text" instead of only "edit text", and clicking the label moves into the
 * field. When the control is more than one element (a row of chips, a box with
 * buttons under it), the label names the whole group instead.
 */
export default function Field({ label, hint, error, children }: Props) {
  const auto = useId();
  const note = error || hint ? `${auto}-note` : undefined;
  const single =
    isValidElement(children) &&
    typeof children.type === "string" &&
    ["input", "select", "textarea"].includes(children.type)
      ? (children as ReactElement<{ id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean }>)
      : null;
  const controlId = single?.props.id ?? auto;
  return (
    <div {...(single ? {} : { role: "group", "aria-labelledby": `${auto}-label` })}>
      <label
        id={`${auto}-label`}
        htmlFor={single ? controlId : undefined}
        className="mb-1.5 block text-sm text-text-muted"
      >
        {label}
      </label>
      {single
        ? cloneElement(single, {
            id: controlId,
            "aria-describedby": single.props["aria-describedby"] ?? note,
            "aria-invalid": error ? true : single.props["aria-invalid"],
          })
        : children}
      {error ? (
        <p id={note} className="mt-1.5 text-xs text-danger">{error}</p>
      ) : hint ? (
        <p id={note} className="mt-1.5 text-xs text-text-dim">{hint}</p>
      ) : null}
    </div>
  );
}
