/** What the e-mail says happened to the parcel. */
export type ShipmentEvent =
  | "label_created"
  | "in_transit"
  | "redirected"
  | "delivery_estimate"
  | "out_for_delivery"
  | "pickup_ready"
  | "pickup_reminder"
  | "delivered"
  | "picked_up"
  | "delivery_failed"
  | "returned"
  | "damaged_or_lost"
  | "cancelled"
  | "unknown";

export type Language = "cs" | "sk" | "pl" | "hu" | "en";

export interface EmailInput {
  subject?: string;
  /** Sender address or full From header. */
  from?: string;
  text?: string;
  html?: string;
  /** Fills in a missing year and turns "today" and "tomorrow" into a date. */
  receivedAt?: string | Date;
}

export interface EventEvidence {
  event: Exclude<ShipmentEvent, "unknown">;
  /** The sentence, copied from the e-mail as it is. */
  text: string;
  source: "subject" | "body";
  language: Language;
  /** True for "if you do not collect it, we will return it". Never decides the result. */
  hypothetical: boolean;
  /** GitHub name of the person who added the phrase. Missing for the original ones. */
  addedBy?: string;
}

/** One phrase. In sentences/<language>/*.json the folder gives the language and `example` is its test. */
export interface Sentence {
  language: Language;
  event: Exclude<ShipmentEvent, "unknown">;
  /** See src/phrases.ts for the syntax. */
  phrase: string;
  /** An invented sentence with the phrase. */
  example?: string;
  /** Who writes it, for example "GLS". Only a note. */
  carrier?: string;
  /** GitHub name of the person who added it. */
  by?: string;
}

export interface Options {
  /** Your own phrases, used together with the built-in ones. A phrase with a wrong syntax throws an error. */
  sentences?: Sentence[];
}

export interface TrackingNumber {
  /** Without spaces, upper case. Leading zeros are kept. */
  value: string;
  carrier: string | null;
  /** "format" = the shape is enough, "label" = it follows words such as "tracking number". */
  basis: "format" | "label";
  evidence: string;
}

export interface CarrierMatch {
  id: string;
  name: string;
  basis: "tracking_number" | "sender" | "text";
}

export interface Extracted {
  value: string;
  evidence: string;
}

export interface Deadline {
  /** The date as the carrier wrote it. */
  text: string;
  /** ISO date, or null when the year is unknown or only a number of days is given. */
  date: string | null;
  time: string | null;
  evidence: string;
}

export type Warning =
  | "conflicting_events"
  | "multiple_tracking_numbers"
  | "multiple_pickup_codes"
  | "no_readable_content"
  /** A message from a person or a dispute. It may quote a status, so none is reported. */
  | "conversation";

export interface ShipmentEmail {
  event: ShipmentEvent;
  confidence: "high" | "medium" | "low" | "none";
  language: Language | null;
  carrier: CarrierMatch | null;
  trackingNumbers: TrackingNumber[];
  pickupCode: Extracted | null;
  pickupDeadline: Deadline | null;
  pickupPoint: Extracted | null;
  evidence: EventEvidence[];
  /** True when a person should look at the e-mail before anything is sent to a customer. */
  needsReview: boolean;
  warnings: Warning[];
}

/** Shape of rules/<language>.json */
export interface LanguageRules {
  language: Language;
  /** Common words, used only to recognise the language. */
  words: string[];
  conditional: string[];
  future: string[];
  /** A sentence with one of these says nothing about the parcel ("this e-mail was sent automatically"). */
  ignore: string[];
  /** Subjects of messages written by people. */
  conversation: string[];
  events: Partial<Record<Exclude<ShipmentEvent, "unknown">, string[]>>;
  labels: {
    trackingNumber: string[];
    /** Words before numbers that are never a parcel number, such as an order or invoice number. */
    otherNumber: string[];
    pickupCode: string[];
    pickupDeadline: string[];
    pickupPoint: string[];
  };
  months: Record<string, number>;
  /** "today" and "tomorrow" as a number of days. */
  days: Record<string, number>;
}

/** Shape of carriers/<id>.json */
export interface CarrierRules {
  id: string;
  name: string;
  countries: string[];
  aliases: string[];
  domains: string[];
  trackingNumbers: {
    pattern: string;
    /** Distinctive formats are found anywhere, the others only after a label or in an e-mail from the carrier itself. */
    distinctive: boolean;
    checksum?: "s10";
    example: string;
    source: string;
  }[];
}
