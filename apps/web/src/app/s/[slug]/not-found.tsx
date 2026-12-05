import { ButtonLink, EmptyState } from "@/components/ui/primitives";

/** A story link that was never shared, or was taken down by its owner. */
export default function StoryNotFound() {
  return (
    <div className="mx-auto max-w-xl py-6">
      <EmptyState
        title="This story isn't shared any more"
        body="Its owner may have taken it down, or the link is incomplete. Stories can only be read while they're shared."
        action={
          <ButtonLink href="/log" variant="primary" cartouche>
            Play today&apos;s Log instead
          </ButtonLink>
        }
      />
    </div>
  );
}
