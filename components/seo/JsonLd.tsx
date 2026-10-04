/**
 * Renders a JSON-LD payload as the `<script type="application/ld+json">` block
 * that search engines read.
 *
 * `dangerouslySetInnerHTML` is the only way to emit JSON inside a script tag —
 * React would otherwise escape the braces into text a crawler cannot parse.
 * The payload is not user input: every value comes from `lib/seo.ts`, which is
 * built from our own constants. The one character that could still break out of
 * the element is a literal `<`, so it is escaped to its JSON `<` form,
 * which parses back to the same string.
 */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, '\\u003c'),
      }}
    />
  );
}
