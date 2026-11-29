export type RuleDefinition = {
  id: string;
  title: string;
  checks: string;
  interpretation: string;
};

export const RULE_BOOK_VERSION = "1.0.0";

export const DASHAGOCHAR_RULE_BOOK: RuleDefinition[] = [
  {
    id: "NATAL_HOUSE_LORD",
    title: "Natal house-lord promise",
    checks: "Find each selected topic house, identify its sign lord, then inspect that lord's natal house placement.",
    interpretation: "The natal house lord establishes the baseline promise for the selected life area.",
  },
  {
    id: "NATAL_OCCUPANCY",
    title: "Natal house occupancy",
    checks: "Find planets placed in the selected topic houses in the D1 whole-sign chart.",
    interpretation: "Occupants modify the house and must be read with their functional nature and condition.",
  },
  {
    id: "FUNCTIONAL_LORDSHIP",
    title: "Functional lordship",
    checks: "Calculate each planet's houses owned from the saved natal Lagna and classify its functional role.",
    interpretation: "A planet is judged in the context of the chart, not only by its natural benefic or malefic label.",
  },
  {
    id: "PLANETARY_DIGNITY",
    title: "Planetary dignity",
    checks: "Check exaltation, debilitation, own sign and Moolatrikona using the planet's sidereal longitude.",
    interpretation: "Dignity modifies a planet's ability to deliver its significations; it does not independently promise an event.",
  },
  {
    id: "SHADBALA_STRENGTH",
    title: "Shadbala strength",
    checks: "Read the calculated Shadbala grade for the topic house lords and active Dasha lords.",
    interpretation: "Strength is used as a supporting or limiting factor, not as a standalone prediction.",
  },
  {
    id: "VIMSHOTTARI_MD_LINK",
    title: "Mahadasha lord activation",
    checks: "Check whether the running Mahadasha lord owns or occupies a selected topic house; inspect its role, dignity and Shadbala.",
    interpretation: "The Mahadasha supplies the broad period context.",
  },
  {
    id: "VIMSHOTTARI_AD_LINK",
    title: "Antardasha lord activation",
    checks: "Apply the same house-link and planetary-condition checks to the running Antardasha lord.",
    interpretation: "The Antardasha refines the Mahadasha context.",
  },
  {
    id: "VIMSHOTTARI_PD_LINK",
    title: "Pratyantardasha lord activation",
    checks: "Apply the same house-link and planetary-condition checks to the running Pratyantardasha lord.",
    interpretation: "The Pratyantardasha adds a shorter active-period layer.",
  },
  {
    id: "GOCHAR_FROM_LAGNA",
    title: "Gochar from natal Lagna",
    checks: "Place each transiting planet by whole-sign house from the natal Ascendant and test selected topic houses.",
    interpretation: "Transit occupancy is treated as current activation of the natal house framework.",
  },
  {
    id: "GOCHAR_FROM_MOON",
    title: "Gochar from natal Moon",
    checks: "Place each transiting planet by whole-sign house from the natal Moon and test selected topic houses.",
    interpretation: "The Moon reference adds the traditional experiential and mental-context layer.",
  },
  {
    id: "PARASHARI_GRAHA_DRISHTI",
    title: "Parashari graha drishti",
    checks: "Check the implemented whole-sign special aspects of Mars, Jupiter and Saturn and the seventh aspect of other planets.",
    interpretation: "Aspects modify a house even when the transiting planet is not occupying it.",
  },
  {
    id: "GOCHAR_ACTIVE_DASHA_CONTACT",
    title: "Transit contact to active Dasha lords",
    checks: "Find transiting planets within a 3-degree conjunction orb of natal active Dasha lords and selected topic house lords.",
    interpretation: "Close contacts are treated as timing activators, with their tone depending on the natal planet and period.",
  },
  {
    id: "SARVASHTAKAVARGA_BINDU",
    title: "Sarvashtakavarga support",
    checks: "Read Sarvashtakavarga bindus in the signs corresponding to the selected houses from natal Lagna.",
    interpretation: "Bindus add a comparative transit-support layer and are never used alone.",
  },
];
