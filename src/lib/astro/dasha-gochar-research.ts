import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import type { AnnualActivationChart, DashaGocharRequest, DashaGocharReport, ResearchProfileInput } from "./dasha-gochar-types";

export type { DashaGocharRequest, DashaGocharReport, ResearchProfileInput } from "./dasha-gochar-types";

function validDateParts(value: ResearchProfileInput): boolean {
  const { year, month, day, hour, minute, second, lat, lon } = value;
  if (![year, month, day, hour, minute, second, lat, lon].every(Number.isFinite)) return false;
  if (year < 1800 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) return false;
  return lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}

function parseRequest(value: unknown): DashaGocharRequest {
  if (!value || typeof value !== "object") throw new Error("Choose a saved birth chart first.");
  const raw = value as Partial<DashaGocharRequest>;
  const profile = raw.profile as ResearchProfileInput | undefined;
  if (!profile || typeof profile !== "object" || !validDateParts(profile)) {
    throw new Error("The selected birth profile is incomplete or invalid. Review it in Birth charts.");
  }
  if (!profile.tz || profile.tz.length > 100 || !profile.label || profile.label.length > 160) {
    throw new Error("The selected birth place is invalid. Review it in Birth charts.");
  }
  if (!["lahiri", "raman", "kp"].includes(profile.ayanamsa) || !["true", "mean"].includes(profile.node)) {
    throw new Error("The selected chart settings are invalid.");
  }
  const analysisDate = String(raw.analysisDate ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(analysisDate)) throw new Error("Choose a valid analysis date.");
  const focus = raw.focus ?? "overall";
  const validFocus = ["overall", "career", "wealth", "relationships", "education", "home", "wellbeing", "travel"];
  if (!validFocus.includes(focus)) throw new Error("Choose a valid analysis area.");
  return { profile, analysisDate, focus: focus as DashaGocharRequest["focus"] };
}

export const generateDashaGocharReport = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((value: unknown) => parseRequest(value))
  .handler(async ({ data }): Promise<DashaGocharReport> => {
    const { generateDashaGocharReportServer } = await import("./dasha-gochar-research.server");
    return generateDashaGocharReportServer(data);
  });


export const generateAnnualDashaGocharChart = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((value: unknown) => parseRequest(value))
  .handler(async ({ data }): Promise<AnnualActivationChart> => {
    const { generateAnnualDashaGocharChartServer } = await import("./dasha-gochar-research.server");
    return generateAnnualDashaGocharChartServer(data);
  });
