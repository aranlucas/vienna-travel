import { z } from "zod";

const optionalNumber = z.number().optional();
const optionalText = z.string().optional();

const dayWeatherWindowSchema = z.object({
  /** Human-readable activity window at the forecast point. */
  label: z.string(),
  /** Inclusive local hours in Europe/Vienna time. */
  startHour: z.number(),
  endHour: z.number(),
});

export type DayWeatherWindow = z.infer<typeof dayWeatherWindowSchema>;

const weatherValuesSchema = z.object({
  weatherHighC: optionalNumber,
  weatherLowC: optionalNumber,
  weatherFeelsHighC: optionalNumber,
  weatherFeelsLowC: optionalNumber,
  weatherPrecipPct: optionalNumber,
  weatherPrecipMm: optionalNumber,
  weatherPrecipHours: optionalNumber,
  weatherCode: optionalNumber,
  weatherWindKph: optionalNumber,
  weatherGustKph: optionalNumber,
  weatherWindDirectionDeg: optionalNumber,
  weatherUvMax: optionalNumber,
  /** Days between the forecast run and this trip day. */
  weatherForecastLeadDays: optionalNumber,
  weather: optionalText,
  weatherNote: optionalText,
  weatherSunrise: optionalText,
  weatherSunset: optionalText,
  /** Hourly forecast aggregated across the activity window. */
  weatherExposure: dayWeatherWindowSchema
    .extend({
      highC: z.number(),
      lowC: z.number(),
      feelsHighC: optionalNumber,
      feelsLowC: optionalNumber,
      precipPct: optionalNumber,
      precipMm: optionalNumber,
      windKph: optionalNumber,
      gustKph: optionalNumber,
    })
    .optional(),
});

export type WeatherValues = z.infer<typeof weatherValuesSchema>;

export const forecastValuesSchema = weatherValuesSchema.required({
  weather: true,
  weatherHighC: true,
  weatherLowC: true,
});

const weatherFields = weatherValuesSchema.keyof().options;

/** Project weather fields and clear seasonal values for measurements the forecast omits. */
export function weatherValues(day: WeatherValues): WeatherValues {
  return Object.fromEntries(weatherFields.map((field) => [field, day[field]]));
}
