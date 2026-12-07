/** Keep a heading dash with the word before it, and keep "Jenna White" and "Kansas City MO" on one line. */
export function lockHeading(text: string): string {
  return text
    .replace(/ —/g, "\u00A0—")
    .replace(/Jenna White/g, "Jenna\u00A0White")
    .replace(/Kansas City MO/g, "Kansas\u00A0City\u00A0MO");
}

/** Keep a trailing two-letter state code on the same line as its city. */
export function lockState(text: string): string {
  return text.replace(/, ([A-Z]{2})$/, ",\u00A0$1");
}
