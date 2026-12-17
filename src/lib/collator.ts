/** One shared Korean collator: building it is the slow part of String.localeCompare, so sorts reuse it. */
export const koCollator = new Intl.Collator('ko')
