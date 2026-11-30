import { serializeJsonLd, type JsonLdObject } from "@/components/structuredData";

/** Structured data for search engines, rendered as a JSON-LD script tag. */
export function JsonLd({ data }: { data: JsonLdObject | JsonLdObject[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
