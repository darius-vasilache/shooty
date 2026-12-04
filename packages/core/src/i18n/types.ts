/** Plural forms (CLDR categories). English uses one/other; Romanian adds few. */
export interface PluralMessage {
  one: string;
  few?: string;
  other: string;
}

export type Message = string | PluralMessage;

export type Catalog<K extends string = string> = { readonly [P in K]: Message };
