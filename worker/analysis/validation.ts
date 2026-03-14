import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";

import analysisSchema from "../../schemas/competitor-analysis.schema.json";

const ajv = new Ajv2020({
  allErrors: true,
  strict: false
});

addFormats(ajv);

const validateAnalysisPayload = ajv.compile(analysisSchema);

export function validateRawAnalysisPayload(payload: unknown) {
  const valid = validateAnalysisPayload(payload);

  return {
    valid: Boolean(valid),
    errors: validateAnalysisPayload.errors || []
  };
}

export function topLevelSectionsFromErrors(
  errors: Array<{ instancePath?: string; params?: Record<string, unknown> }>
) {
  return Array.from(
    new Set(
      errors
        .map((error) => {
          const path = error.instancePath || "";
          const firstSegment = path.split("/").filter(Boolean)[0];

          if (firstSegment) {
            return firstSegment;
          }

          const missingProperty = error.params?.missingProperty;

          return typeof missingProperty === "string" ? missingProperty : null;
        })
        .filter((segment): segment is string => Boolean(segment))
    )
  );
}
