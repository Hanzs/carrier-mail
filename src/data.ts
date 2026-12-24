import cs from "../rules/cs.json" with { type: "json" };
import en from "../rules/en.json" with { type: "json" };
import hu from "../rules/hu.json" with { type: "json" };
import pl from "../rules/pl.json" with { type: "json" };
import sk from "../rules/sk.json" with { type: "json" };
import type { LanguageRules } from "./types.ts";

export { carriers, sentences } from "./data.generated.ts";
export const languages = [cs, sk, pl, hu, en] as LanguageRules[];
