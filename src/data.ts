// Add a new language or carrier here after creating its JSON file.
import cs from "../rules/cs.json" with { type: "json" };
import en from "../rules/en.json" with { type: "json" };
import hu from "../rules/hu.json" with { type: "json" };
import pl from "../rules/pl.json" with { type: "json" };
import sk from "../rules/sk.json" with { type: "json" };
import allegroOne from "../carriers/allegro-one.json" with { type: "json" };
import ceskaPosta from "../carriers/ceska-posta.json" with { type: "json" };
import dhl from "../carriers/dhl.json" with { type: "json" };
import dpd from "../carriers/dpd.json" with { type: "json" };
import foxpost from "../carriers/foxpost.json" with { type: "json" };
import gls from "../carriers/gls.json" with { type: "json" };
import inpost from "../carriers/inpost.json" with { type: "json" };
import packeta from "../carriers/packeta.json" with { type: "json" };
import ppl from "../carriers/ppl.json" with { type: "json" };
import type { CarrierRules, LanguageRules } from "./types.ts";

export const languages = [cs, sk, pl, hu, en] as LanguageRules[];
export const carriers = [packeta, foxpost, allegroOne, dpd, ceskaPosta, ppl, gls, inpost, dhl] as CarrierRules[];
