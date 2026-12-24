import Button from "@/components/shared/Button";

interface Props {
  /** What could not be loaded, as the start of a sentence: "Your campaigns". */
  what: string;
  retry: () => void;
}

/**
 * Said out loud. A page that keeps spinning, or a panel that quietly
 * disappears, looks like the feature is broken or was never there.
 */
export default function LoadFailed({ what, retry }: Props) {
  return (
    <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-danger">
      {what} could not be loaded.
      <Button size="sm" onClick={retry}>Try again</Button>
    </p>
  );
}
