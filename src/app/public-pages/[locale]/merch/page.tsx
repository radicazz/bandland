import type { Metadata } from "next";

import { EmptyNotice, PageIntro, PageSection } from "@/components/PageSection";
import { MerchCard } from "@/components/MerchCard";
import { getMerchItems } from "@/content/merch";
import { publicPageMetadata } from "@/i18n/metadata";
import { getTranslations } from "@/i18n/server";

// Pinned to a wall, not laid in a grid: each card leans a little differently.
const MERCH_TILTS = ["left", "none", "right"] as const;

type MerchPageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: MerchPageProps): Promise<Metadata> {
  const { labels, locale } = getTranslations((await params).locale);
  return publicPageMetadata(locale, "/merch", {
    title: labels.merch.title,
    description: labels.merch.introPrefix + labels.merch.introSuffix,
  });
}

// A storage error throws, so a failed regeneration keeps the last good page.
export default async function MerchPage({ params }: MerchPageProps) {
  const { labels } = getTranslations((await params).locale);
  const merchItems = await getMerchItems();
  return (
    <PageSection>
      <PageIntro
        title={labels.merch.title}
        description={labels.merch.introPrefix + labels.merch.introSuffix}
        photo="/photos/03-drummer-wide.webp"
      />
      {merchItems.length === 0 ? (
        <EmptyNotice message={labels.merch.empty} photo="/photos/01-guitar-bass-wide.webp" />
      ) : (
        <ul className="mt-14 grid items-start gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
          {merchItems.map((item, index) => (
            <li key={item.id} className="min-w-0">
              <MerchCard
                item={item}
                labels={labels.merch}
                newTabLabel={labels.common.opensInNewTab}
                tilt={MERCH_TILTS[index % MERCH_TILTS.length] ?? "none"}
              />
            </li>
          ))}
        </ul>
      )}
    </PageSection>
  );
}
