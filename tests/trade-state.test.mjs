import { assertEqual, loadClassicScripts, report, stateUrl } from "./helpers.mjs";

const { Poe2TradeState: TradeState } = await loadClassicScripts(["src/trade-state.js"]);
let checks = 0;

const state = {
  status: { option: "securable" },
  type: "Ancestral Mail",
  filters: { type_filters: { filters: { category: { option: "armour.chest" } } } },
  stats: [
    { type: "and", filters: [] },
    { type: "weight2", filters: [{ id: "explicit.stat_3299347043" }, { id: "pseudo.pseudo_total_fire_resistance", disabled: true }] }
  ]
};

const decoded = await TradeState.readState(stateUrl(state, "Conquerors of Wraeclast"));
assertEqual(JSON.stringify(decoded), JSON.stringify(state), "decodes gzip+base64url state");
assertEqual(await TradeState.readState(stateUrl(state)), decoded, "cached decode returns the same object");
checks += 2;

const context = TradeState.itemContextFromState(decoded);
assertEqual(context.category, "armour.chest", "category from state");
assertEqual(context.base, "Ancestral Mail", "base type from state");
assertEqual(TradeState.itemContextFromState({ type: { option: "Gelid Staff" } }).base, "Gelid Staff", "base as option object");
assertEqual(TradeState.itemContextFromState(null).category, null, "no state, no context");
checks += 4;

const groups = TradeState.statGroupsFromState(decoded);
assertEqual(groups.length, 2, "two stat groups");
assertEqual(groups[1].type, "weight2", "group type");
assertEqual(groups[1].filters[1].id, "pseudo.pseudo_total_fire_resistance", "filter ids in order");
assertEqual(groups[1].filters[1].disabled, true, "disabled flag");
checks += 4;

assertEqual(await TradeState.readState("https://www.pathofexile.com/trade2/search/poe2/Standard/Ab12Cd"), null, "search ids are not state");
assertEqual(await TradeState.readState("https://www.pathofexile.com/trade2/search/poe2/Standard/H4sIbroken"), null, "corrupt state is ignored");
checks += 2;

assertEqual(TradeState.groupTypeFromTitle("Weighted Sum v2"), "weight2", "v2 title");
assertEqual(TradeState.groupTypeFromTitle(" Weighted  Sum "), "weight", "v1 title");
assertEqual(TradeState.groupTypeFromTitle("Stat Filters"), "and", "and title");
assertEqual(TradeState.isWeightGroupType("weight2"), true, "weight2 is weighted");
assertEqual(TradeState.isWeightGroupType("count"), false, "count is not weighted");
checks += 5;

report("trade state", checks);
