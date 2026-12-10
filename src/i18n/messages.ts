import en from "../../messages/en.json";
import es from "../../messages/es.json";
import fr from "../../messages/fr.json";
import type { Locale } from "./config";

/** All translations. English is the reference: every key must exist in en.json. */
export const MESSAGES: Record<Locale, typeof en> = { en, es, fr };
